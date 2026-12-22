#!/usr/bin/env python3
"""Instagram grab tool, two-phase (see AGENTS.md contract).

  daemon:  python3 server.py          -> bookmarklet grabs download only into downloadRoot
  review:  user looks through downloadRoot in a player, deletes what they don't want
  process: python3 server.py process  -> one batch LLM call (pi) names them, moves each
                                         video to videoRoot/<user>/ and inserts the note
                                         entry in the right chronological position.

Single file, Python 3 stdlib only. Serves 127.0.0.1 only.
"""

import json
import logging
import os
import re
import shutil
import subprocess
import sys
import threading
import urllib.parse
import urllib.request
from datetime import date, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
URL_RE = re.compile(
    r"https?://(?:www\.)?instagram\.com/(?:([A-Za-z0-9._]+)/)?(?:p|reel|reels)/([A-Za-z0-9_-]+)")
PI_ARGS = ["pi", "-p", "--no-tools", "--no-session", "--no-extensions", "--no-mcp",
           "--no-context-files", "--no-skills", "--no-prompt-templates", "--thinking", "off"]

# Fixed batch JSON contract; user prompt only shapes content, never the format
# (parsing is enforced here, not by the prompt)
LLM_CONTRACT = (
    'Reply with only a JSON array, one object per input video, echoing its id:'
    ' [{"id": "<id>", "file": "<name>", "title": "<display name>",'
    ' "relevant": ["<description line worth keeping>", ...]}].'
    ' file: lowercase snake_case, no extension, no date (the app prepends the post date).'
    ' Prefix file with sequence_ for a full choreography or tech_ for a technique explanation.'
    ' title: the same name in readable lowercase words.'
    ' relevant is an empty array when nothing in the description is worth keeping.')
MONTH_ABBR = {1: "jan", 2: "feb", 3: "mar", 4: "apr", 5: "may", 6: "jun",
              7: "jul", 8: "aug", 9: "sep", 10: "oct", 11: "nov", 12: "dec"}
MONTH_NUM = {v: k for k, v in MONTH_ABBR.items()}
# existing convention: "## 24 nov 2025 - black friday" (year sometimes omitted by hand)
HEADING_RE = re.compile(r"^##\s+(\d{1,2})\s+([A-Za-z]+)\s*(\d{4})?\s*[-\u2013\u2014]\s*", re.I)
EMBED_DATE_RE = re.compile(r"!\[\[[^\]]*?(\d{4}-\d{2}-\d{2})__")  # year fallback from embed filename
ONDATE_RE = re.compile(r"on ([A-Za-z]+ \d{1,2}, \d{4}):")  # "on February 14, 2026:" in og metadata
# site handles in filenames; "@" (youtube handles) is allowed here and sanitized later
HANDLE_RE = re.compile(r"[A-Za-z0-9@._]+")


def load_cfg():
    path = ROOT / "config.json"
    if not path.exists():
        raise SystemExit(f"missing {path} — copy config.example.json and fill it in")
    cfg = json.loads(path.read_text())
    missing = [k for k in ("videoRoot", "noteRoot", "downloadRoot") if not cfg.get(k)]
    if missing:
        raise SystemExit(f"config.json missing keys: {', '.join(missing)}")
    cfg.setdefault("port", 8765)
    cfg.setdefault("prompt", "")
    cfg.setdefault("embedRoot", "media/rope")  # videoRoot inside the vault, for ![[embed]] links
    return cfg


cfg = load_cfg()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s",
                    filename=str(ROOT / "grab.log"))
log = logging.getLogger("grab")


def sanitize(raw):
    # display name -> safe path segment
    return re.sub(r"[^A-Za-z0-9 _-]", "", raw).strip()


def sanitize_file(raw):
    stem = re.sub(r"\s+", "-", str(raw).lower())
    stem = re.sub(r"[^a-z0-9-_]", "_", stem).strip("_-")
    return stem[:80].strip("_-")


def user_dir(root_key, name):
    return Path(os.path.expanduser(cfg[root_key])) / name


def resolve_user(handle):
    meta = cfg.get("users", {}).get(handle, {})
    name = sanitize(meta.get("name") or handle) or handle
    return {
        "name": name,
        "video_dir": user_dir("videoRoot", name),
        "note_file": Path(os.path.expanduser(cfg["noteRoot"])) / f"{name}.md",  # flat, one per user
        "template": meta.get("template") or "default",
        "prompt": meta.get("prompt") or cfg["prompt"],
    }


def _prefix_from_info(dl_root, stem):
    # rename {stem}.mp4 -> {uploader}__{stem}.mp4 using info.json; used by share links
    # (no handle in ig url) and generic sites; on failure the file stays as {stem}
    try:
        h = json.loads((dl_root / f"{stem}.info.json").read_text()).get("uploader_id")
        h = h if isinstance(h, str) and HANDLE_RE.fullmatch(h) else None
        if h:
            for ext in ("mp4", "info.json"):
                src = dl_root / f"{stem}.{ext}"
                dest = dl_root / f"{h}__{stem}.{ext}"
                if src.exists() and not dest.exists():
                    src.replace(dest)
    except (OSError, ValueError):
        pass


def download(url, handle, post_id):
    # phase 1: grab into the review folder, nothing else. ig urls -> {handle}__{id}.mp4
    # (share links prefixed from info.json after download); any other site -> yt-dlp's
    # own {video id}.mp4, prefixed with uploader when it has one.
    dl_root = Path(os.path.expanduser(cfg["downloadRoot"]))
    dl_root.mkdir(parents=True, exist_ok=True)
    out_id = f"{handle}__{post_id}" if handle else "%(" + "id)s"
    if handle is None and post_id and (dl_root / f"{post_id}.mp4").exists():
        log.info("already downloaded id=%s", post_id)
        return
    cmd = ["yt-dlp", "--write-info-json", "--no-overwrites", "--merge-output-format", "mp4",
           "-o", str(dl_root / f"{out_id}.%(ext)s")]
    if cfg.get("cookiesFile"):  # wins over cookiesFromBrowser
        cmd += ["--cookies", os.path.expanduser(cfg["cookiesFile"])]
    elif cfg.get("cookiesFromBrowser"):
        cmd += ["--cookies-from-browser", cfg["cookiesFromBrowser"]]
    cmd.append(url)
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"yt-dlp exit {r.returncode}: {(r.stderr or r.stdout)[-500:]}")
    if handle is None:
        # ig share link (id known) and generic sites (yt-dlp names the file by its own video
        # id): prefix with uploader so process() can route. single-click usage keeps the
        # newest-file heuristic safe for the generic case.
        stem = post_id
        if not stem:
            fresh = [f for f in dl_root.glob("*.mp4") if "__" not in f.stem]
            if not fresh:
                raise RuntimeError("yt-dlp produced no mp4")
            stem = max(fresh, key=lambda p: p.stat().st_mtime).stem
        elif not (dl_root / f"{stem}.mp4").exists():
            raise RuntimeError("yt-dlp produced no mp4")
        _prefix_from_info(dl_root, stem)


def grab(url, handle, post_id):
    # thread entry point: errors land in grab.log instead of a bare stderr traceback
    try:
        download(url, handle, post_id)
    except Exception as e:
        log.error("step=download url=%s err=%r missing=%s", url, e, getattr(e, "filename", None) or "")


def llm_batch(items):
    # one pi call for all staged videos; raises -> caller aborts without moving anything
    prompt = (f"{LLM_CONTRACT}\nUser instructions: {cfg['prompt']}\n"
              f"Videos: {json.dumps(items)}")
    r = subprocess.run(PI_ARGS + [prompt], capture_output=True, text=True, timeout=600)
    if r.returncode != 0:
        raise RuntimeError(f"pi exit {r.returncode}: {(r.stderr or r.stdout)[-500:]}")
    return parse_names(r.stdout)


def parse_names(text):
    # accept a bare array or object, with or without markdown fences
    s = text.strip()
    start = min((i for i in (s.find("["), s.find("{")) if i >= 0), default=-1)
    end = max(s.rfind("]"), s.rfind("}"))
    if start < 0 or end <= start:
        raise RuntimeError(f"no JSON in pi output: {text[:200]!r}")
    data = json.loads(s[start:end + 1])
    if isinstance(data, dict):
        data = data.get("videos") or [data]
    names = {}
    if isinstance(data, list):
        for e in data:
            if not isinstance(e, dict) or "id" not in e:
                continue
            slug = sanitize_file(str(e.get("file", "")))
            title = re.sub(r"\s+", " ", str(e.get("title") or "")).strip()
            rel = e.get("relevant")
            relevant = [str(x) for x in rel if str(x).strip()] if isinstance(rel, list) else []
            slug = slug or str(e["id"])
            names[str(e["id"])] = (slug, title or slug, relevant)
    return names


def post_date(info):
    # yt-dlp's upload metadata covers most sites; the og "on Month d, yyyy:" pattern is
    # ig-specific; today is the last resort
    try:
        return date.fromtimestamp(int(info["timestamp"]))
    except (KeyError, TypeError, ValueError, OSError, OverflowError):
        pass
    try:  # youtube-style YYYYMMDD string
        return datetime.strptime(str(info["upload_date"]), "%Y%m%d").date()
    except (KeyError, TypeError, ValueError):
        pass
    for src in (info.get("title"), info.get("description")):
        m = ONDATE_RE.search(str(src))
        if m:
            try:
                return datetime.strptime(m.group(1), "%B %d, %Y").date()
            except ValueError:
                pass
    return None


def move_video(src, dest_dir, dest_stem):
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{dest_stem}{src.suffix}"
    n = 2
    while dest.exists():  # same date+name, different post -> suffix like the live DB
        dest = dest_dir / f"{dest_stem}-{n}{src.suffix}"
        n += 1
    shutil.move(str(src), str(dest))
    return dest


def strip_sep(s):
    # chunks are rejoined with their own '---' separators; drop trailing ones verbatim
    return re.sub(r"(?:\s*---)+\s*$", "", s.rstrip())


def fill(tpl, mapping):
    for k, v in mapping.items():
        tpl = tpl.replace("{{" + k + "}}", v)
    return tpl


def write_note(user, note_url, video_name, post, title, relevant):
    tpl = ROOT / "templates"
    entry = (tpl / f'{user["template"]}.entry.md').read_text()
    skeleton = (tpl / f'{user["template"]}.md').read_text()
    note_file = user["note_file"]
    note_file.parent.mkdir(parents=True, exist_ok=True)
    text = note_file.read_text() if note_file.exists() else skeleton
    block = fill(entry, {
        "heading_date": f"{post.day} {MONTH_ABBR[post.month]} {post.year}",
        "title": title,
        "url": note_url,
        "embed": f'{cfg["embedRoot"]}/{user["name"]}/{video_name}',
        "description": "\n".join(relevant),
    }).strip("\n")

    # split at top-level '## ' headings: [preamble, entry sections...]
    heads = [m.start() for m in re.finditer(r"^## ", text, re.M)]
    chunks = [text[i:j] for i, j in zip(heads, heads[1:] + [len(text)])]
    preamble, sections = (text[:heads[0]], chunks) if heads else (text, [])
    dated = []
    for body in sections:
        d = None
        m = HEADING_RE.match(body)
        if m:
            mon = MONTH_NUM.get(m.group(2).lower()[:3])
            if mon:
                y = int(m.group(3) or 0) or None  # hand-written headings may omit the year
                if not y:
                    e = EMBED_DATE_RE.search(body)
                    y = int(e.group(1)[:4]) if e else None
                if y:
                    try:
                        d = date(y, mon, int(m.group(1)))
                    except ValueError:
                        d = None
        dated.append(d)

    # descending chronology: before the first section older than the post, else at the end
    pos = len(sections)
    for i, d in enumerate(dated):
        if d and d < post:
            pos = i
            break
    sections.insert(pos, block)

    rebuilt = "\n\n---\n\n".join(
        p for p in [strip_sep(preamble)] + [strip_sep(s) for s in sections] if p.strip())
    note_file.write_text(rebuilt + "\n")


def staged_handle(f):
    # {handle}__{id}.mp4 from the url, or the handle recovered from info.json for share links
    if "__" in f.stem:
        return f.stem.split("__", 1)
    info = {}
    try:
        info = json.loads(f.with_suffix(".info.json").read_text())
    except (OSError, ValueError):
        pass
    h = info.get("uploader_id")
    return (h, f.stem) if isinstance(h, str) and HANDLE_RE.fullmatch(h) else (None, f.stem)


def process():
    dl_root = Path(os.path.expanduser(cfg["downloadRoot"]))
    staged = sorted(dl_root.glob("*.mp4"))
    if not staged:
        print("nothing to process in", dl_root)
        return

    items, meta = [], []
    for f in staged:
        handle, post_id = staged_handle(f)
        if not handle:
            log.warning("process skipped %s: no handle (url or info.json)", f.name)
            continue
        info = {}
        ifj = f.with_suffix(".info.json")
        if ifj.exists():
            try:
                info = json.loads(ifj.read_text())
            except ValueError:
                pass
        u = resolve_user(handle)
        items.append({"id": post_id, "handle": handle, "name": u["name"],
                      "ig title": str(info.get("title") or "")[:200],
                      "description": str(info.get("description") or "")[:4000]})
        meta.append((f, handle, post_id, u, info, ifj))

    try:
        names = llm_batch(items)
    except Exception as e:
        log.error("step=llm abort, nothing processed err=%r", e)
        sys.exit(f"LLM batch call failed, nothing processed — fix and re-run ({e})")

    moved, skipped, failed = [], [], []
    for f, handle, post_id, u, info, ifj in meta:
        post = post_date(info) or date.today()
        is_ig = "instagram" in str(info.get("extractor_key") or info.get("extractor") or "").lower()
        if is_ig:  # db convention: /p/ shortlink, even for reels
            note_url = f"https://www.instagram.com/p/{post_id}/"
        else:
            note_url = str(info.get("webpage_url") or info.get("original_url") or "").strip()
        # re-grab of an already-processed post: the note is the completion record
        if note_url and u["note_file"].exists() and note_url in u["note_file"].read_text():
            log.info("already processed id=%s (note has url), dropping staged copy", post_id)
            f.unlink(missing_ok=True)
            ifj.unlink(missing_ok=True)
            skipped.append(f.name)
            continue
        slug, title, relevant = names.get(post_id) or (post_id, post_id, [])
        try:
            dest = move_video(f, u["video_dir"], f"{post.isoformat()}__{slug}")
            write_note(u, note_url, dest.name, post, title, relevant)
            ifj.unlink(missing_ok=True)  # vault mirrors videoRoot; keep it clean
            moved.append(dest.name)
            log.info("processed id=%s video=%s", post_id, dest.name)
        except Exception as e:
            failed.append((f.name, repr(e)))
            log.error("step=process id=%s file=%s err=%r", post_id, f.name, e)

    print(f"moved {len(moved)}, already processed {len(skipped)}, failed {len(failed)}")
    for n in moved:
        print(" +", n)
    for n, e in failed:
        print(" !", n, e)


class Handler(BaseHTTPRequestHandler):
    # CSP on instagram.com blocks fetch() to localhost; window.open works, and this
    # response page closes its own tab
    QUEUE_PAGE = ('<!doctype html><title>grab queued</title>'
                  '<script>window.close()</script>grab queued (download only)'
                  '<br><a href="javascript:window.close()">close tab</a>')

    def _reply(self, code, text, ctype="text/plain; charset=utf-8"):
        body = text.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parts = urllib.parse.urlsplit(self.path)
        if parts.path != "/grab":
            self._reply(404, "not found")
            return
        target = (urllib.parse.parse_qs(parts.query).get("url") or [""])[0]
        m = URL_RE.match(target)
        if m:  # ig post: handle routes the video, share links get it from info.json later
            handle, post_id = m.groups()
        else:  # any other video url (youtube, ...): yt-dlp resolves id + uploader itself
            parts_u = urllib.parse.urlsplit(target)
            if parts_u.scheme not in ("http", "https") or not parts_u.netloc:
                log.warning("rejected url=%s", target[:300])
                self._reply(400, "invalid video url")
                return
            handle, post_id = None, ""
        self._reply(202, self.QUEUE_PAGE, "text/html; charset=utf-8")
        threading.Thread(target=grab, args=(target, handle, post_id),
                         daemon=True).start()

    def log_message(self, *args):
        pass  # per-request noise goes to grab.log only via pipeline logs


if __name__ == "__main__":
    if sys.argv[1:2] == ["process"]:
        process()
    else:
        httpd = ThreadingHTTPServer(("127.0.0.1", cfg["port"]), Handler)
        print(f"notes-video-dw on http://127.0.0.1:{cfg['port']} "
              f"(log: {ROOT / 'grab.log'}, downloads: {cfg['downloadRoot']})")
        httpd.serve_forever()
