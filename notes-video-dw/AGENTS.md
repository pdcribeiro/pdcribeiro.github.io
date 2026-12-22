# notes-video-dw

One-click Instagram video grab for Obsidian — rope database of aerial tricks and sequences.
Two-phase workflow, local LLM naming via pi. While viewing an IG post, click a bookmarklet:
the video is downloaded into a review folder. Later the user reviews the videos (player,
deletes rejects), then a command processes all staged videos in one batch LLM call (rename
with date+name, move to the user's folder, insert the note entry sorted newest first).

Lives inside the `toolbox` repo (deployed Pages site) but is **not** a web tool: nothing here is
served. Keep it a plain Python 3 tool; do not wire it into `index.html`/service worker.

## Status

`server.py` implemented (~390 lines, stdlib ThreadingHTTPServer + pi subprocess). Two-phase
per contract below; accepts IG urls (any `p|reel|reels` form, handle optional) and **any
other video url** (youtube etc. — yt-dlp resolves id/uploader itself).

Verified live (2026-12-22): real youtube e2e (download → one pi batch call →
`2005-04-24__me_at_the_zoo.mp4` → `jawed.md` with the real youtube url); IG flow tested with
seeded artifacts (insertion top/mid/bottom/same-day, undated heading year from embed,
share-link uploader rename, idempotency via note url, staged-copy drop, LLM garbage
fallback). Machine requirements resolved during tests: yt-dlp 2026.12.12 — the update fixed
youtube SABR-only streams (#12482) — plus `deno` for the youtube JS challenge solver; both
installed. NOT verified: a real IG download (browser cookies not yet exercised live).

## Architecture

```
browser tab (IG post) --bookmarklet fetch--> http://127.0.0.1:8765/grab?url=...
  │ (202 immediately, download in background thread)
  ▼
phase 1: yt-dlp -> downloadRoot/{handle}__{id}.mp4 + .info.json   (no LLM, no note)
  │  user reviews in a player, deletes rejects
  ▼
phase 2 (python3 server.py process):
  scan downloadRoot -> ONE pi batch call names all -> move to videoRoot/<user>/<date>__<name>.mp4
  -> insert note entry (descending) -> delete staged files
```

- Single file `server.py`, Python 3 stdlib only (`ThreadingHTTPServer`), calls `yt-dlp` CLI and
  `pi -p --no-tools --no-session --no-extensions --no-mcp --no-context-files --no-skills
  --no-prompt-templates --thinking off` for the LLM (no ollama/model setup; pi's own auth).
- Daemon binds `127.0.0.1` only. Config `config.json` in this directory (gitignored; copy
  `config.example.json`). Log `grab.log` here (gitignored).
- Bookmarklet uses `window.open('http://127.0.0.1:8765/grab?...')`: IG's CSP (`connect-src`)
  blocks `fetch()` even in `no-cors` mode. The daemon's 202 response is a page that closes
  its own tab.
- Share links (`instagram.com/p/{id}/`, no handle in URL) resolve `{handle}` from yt-dlp's
  `uploader_id` after download (daemon) or at process time.

## Live DB facts (2026-12)

- Videos `~/home/media/rope/{user}/` are Syncthing-mirrored into the vault
  `~/home/notes/media/rope/{user}/`; sequence notes `~/home/notes/rope/reference/sequences/{user}.md`.
- Naming `{YYYY-MM-DD}__{name}.mp4`, date = IG post date (verified vs og:description; one
  manual outlier). Prefixes `sequence_`/`tech_`; old undated files are pre-tool artifacts, ignored.
- Note entry: `## d mmm [yyyy] - title` heading, `> [!tip]- Video` callout with
  `![[media/rope/{user}/{file}.mp4]]` embed, `/p/{id}` URL, relevant caption lines; `---` HR
  between entries, newest first.

## Contract

1. **URL parse**: ig post `instagram.com/[{handle}/](p|reel|reels)/{id}` — handle optional;
   ANY other http(s) url is a generic video download. Reject the rest with 400.
2. **Phase 1 (daemon `/grab`)**: 202 immediately; yt-dlp downloads into `downloadRoot`:
   ig → `{handle}__{id}.mp4`; any other site → `{video id}.mp4`, prefixed `{uploader}__`
   from `uploader_id` after download (handles may carry `@`; sanitized later for
   directories). Flags: `--write-info-json --no-overwrites --merge-output-format mp4` +
   cookies (`cookiesFile` wins over `cookiesFromBrowser`). Already downloaded → no-op.
3. **Phase 2 (`python3 server.py process`)**: scan `downloadRoot` for all `*.mp4`; handle
   from filename or info.json `uploader_id` (skipped+logged when unresolvable).
4. **Batch LLM**: ONE call: `pi -p --no-tools --no-session …` with fix contract + `cfg.prompt`
   (or per-user override… per video) + JSON `{id, handle, name, ig title, description}` per
   video. Expected: JSON array `[{"id", "file", "title", "relevant"}]`. Parsing enforced by the
   app; per-video invalid/missing entry → fallback `file = title = id`, `relevant = []`.
   **pi failure → abort before moving anything.**
5. **Per video**: post date = info.json `timestamp` (epoch) → `upload_date` (`YYYYMMDD`,
   youtube) → ig og `"on Month d, yyyy:"` regex → grab date. Move to
   `videoRoot/<user>/{date}__{file}.mp4` (collision → `-2`, `-3`).
   Already-processed check: the post's URL in the user's note → delete staged copy,
   skip (note is the completion record).
6. **Note**: `{noteRoot}/{name}.md` — flat, one per user. Missing → `templates/{template}.md`
   (empty preamble by default). Entry from `templates/{template}.entry.md`
   (`{{heading_date}}` = `d mmm yyyy`, `{{title}}`, `{{embed}}` = `{embedRoot}/{name}/{file}`,
   `{{url}}` = `/p/{id}/`, `{{description}}` = relevant lines) inserted in descending
   post-date position: before the first older section; equal dates directly below the newest
   same-date entry. Sections split at top-level `## `; dates from
   `## d mmm [yyyy] - title`, year from the section's `![[…]]` embed filename. Preamble
   preserved; `---` separators normalized at section boundaries. Missing template → error.
   `{{url}}`: IG → `/p/{id}/` shortlink (db convention); other sites → `webpage_url`.
7. **Errors**: log to `grab.log` (url/file + step); failed videos stay staged. Staged
   `.info.json` deleted after success (vault mirrors videoRoot — keep it clean).

## Config (`config.example.json`)

`prompt` is free text steering filename style and which description parts are kept; inserted
verbatim into the batch LLM prompt. `model` is gone — pi's own model config is used.

## Risks / gotchas

- ig requires login for most content → `cookiesFromBrowser`; `cookiesFile` (wins when set).
- IG CSP blocks fetch/XHR to localhost from instagram.com (seen 2026-12). `window.open` from a
  bookmarklet click is allowed; the response page self-closes. If IG ever blocks popups too:
  fallback is a tiny browser extension hitting the daemon.
- Note insertion rewrites the whole note file. Concurrent manual edits while `process` runs
  could be lost (low likelihood, last-write-wins). Acceptable; process is quick after staging.
- Syncthing mirror lag: embed may be broken until the vault copy lands in
  `~/home/notes/media/rope/`; self-heals. Don't delete a video from `videoRoot` until the
  mirror shows it.
- pi needs a working provider auth; if `pi -p` fails, `process` aborts with staging untouched.
- **yt-dlp 2026.12.x + deno**: youtube needs the JS challenge solver (`deno`, node not
  supported) and a current yt-dlp (SABR-only stream fix, #12482). Update the binary
  (`yt-dlp -U`) before debugging anything else. Current: 2026.12.12 + deno 2.9.9. Standalone
  macos binary lives at `~/home/bin/yt-dlp_macos`, symlinked as `yt-dlp` in the same dir.
- `uploader_id`/`timestamp` field names are yt-dlp details; if IG extraction changes them,
  staged files are skipped with a log (recoverable by renaming manually).

## Conventions

- Follow repo/global rules: minimal, comments only for non-obvious WHYs (constraints,
  risks, tradeoffs), lowercase short commit messages (`add notes-video-dw scaffold`).
- No comments or doc restating what code does. Update this file and README when the
  contract changes.

## Next steps (new session)

1. `config.json` already in place (~/home paths). Add remaining IG handles to `users` as
   needed; mkdir the download folder if missing.
2. End-to-end IG test: grab one reel via bookmarklet (real IG download still unverified),
   review in a player, run `process`, check video + note entry + log clean. Syncthing may
   lag before embeds resolve.
3. Bookmarklet installed in the browser(s); allow the localhost permission prompt once.
4. Non-IG naming: current prompt is rope-specific — add more `users`/prompt entries when
   processing videos from other accounts/sources.
