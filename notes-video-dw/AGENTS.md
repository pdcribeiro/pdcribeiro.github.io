# notes-video-dw

One-click Instagram video grab: bookmarklet on an IG post → local daemon downloads the video,
renames it via a small local LLM, and appends a templated entry to an Obsidian note.
Per-IG-user mapping: handle → display name → video folder + note file.

Lives inside the `toolbox` repo (deployed Pages site) but is **not** a web tool: nothing here is
served. Keep it a plain Python 3 tool; do not wire it into `index.html`/service worker.

## Status

Scaffold only — no `server.py` yet. Docs + config example + note template define the contract.

## Architecture

```
browser tab (IG post) --bookmarklet fetch--> http://127.0.0.1:8765/grab?url=...
                                                    │  (202 immediately, work in background thread)
                                                    ▼
server.py pipeline:  parse URL → resolve user → yt-dlp download → Ollama → rename → append to note
```

- Single file `server.py`, Python 3 stdlib only (`ThreadingHTTPServer`), calls `yt-dlp` CLI and
  Ollama's HTTP API (`http://127.0.0.1:11434`). No pip dependencies.
- Daemon binds `127.0.0.1` only. Config `config.json` in this directory (gitignored; copy
  `config.example.json`). Log `grab.log` here (gitignored).
- Bookmarklet uses `fetch(url, {mode:'no-cors'})` and ignores the response; the daemon's reply
  is opaque anyway (cross-origin). See README for the snippet and browser caveats.

## Contract

1. **URL parse**: `instagram.com/{handle}/(p|reel)/{id}` → `(handle, id)`. Reject others with 400.
2. **User resolve**: `users[handle].name` else `handle`. `name` is sanitized before use as a path
   segment. Optional per-user `template` (default `"default"`) and `prompt` override.
3. **Download**: `yt-dlp --cookies-from-browser <cfg> --write-info-json -o "{videoRoot}/{name}/{id}.%(ext)s" <url>`.
   Keep `{id}.info.json` beside the video: raw description cache, allows re-running the LLM step
   without re-downloading. Skip download if `{id}.mp4` already exists (idempotent re-grabs).
4. **LLM**: Ollama `POST /api/generate`, `{"model": cfg.model, "format": "json", "stream": false, "prompt": ...}`.
   Prompt = fixed output contract + `cfg.prompt` (user's filename/description instructions, or
   per-user override) + JSON `{handle, name, title, description}`. Expected output:
   `{"file": "<snake_case>", "relevant": ["<line>", ...]}`.
   The contract is enforced by the app, not the prompt: validate types, sanitize `file`
   (lowercase, `[a-z0-9-_]`, max ~80 chars, non-empty), on any failure fall back to
   `file = id`, `relevant = []`. Never fail the grab because of the LLM.
5. **Rename**: `{id}.mp4` → `{videoRoot}/{name}/{file}.mp4` (collision → suffix `-2`, `-3`).
6. **Note**: `{noteRoot}/{name}/{name}.md`. Missing file → create from `templates/{template}.md`
   (note skeleton). Append one block per video rendered from `templates/{template}.entry.md`
   (URL, date, title, file name, `{{description}}` = `relevant` lines, empty if none; `{{video_path}}`
   absolute). Append-only; never rewrite existing content. Missing template → error, no fallback
   template (user must choose one explicitly).
7. **Errors**: log to `grab.log` with URL + step; never leave partial files except `{id}.part`
   (yt-dlp's own temp suffix).

## Config (`config.example.json`)

`prompt` is free text the user writes to steer filename style and which description parts are
worth keeping. It is inserted verbatim into the LLM prompt; the JSON contract around it is
fixed by the app. Keep the example prompt short and concrete — it is the default users copy.

## Risks / gotchas

- yt-dlp IG extraction breaks periodically (medium × high). Mitigation: pin yt-dlp version in
  README; `gallery-dl` is the documented fallback. High ROI.
- IG requires login for most content (high × high) → `cookiesFromBrowser`; fallback already in
  config: `cookiesFile` (wins when set).
- Browser may block https→http://127.0.0.1 fetch (Chrome Local Network Access permission prompt).
  Mitigation: allow for instagram.com; fallback: bookmarklet → `window.open(url)` or a tiny
  extension. Document, don't pre-build.
- `yt-dlp` is not installed on this machine yet; no small Ollama model pulled (only
  `nomic-embed-text`). Both are README setup steps, not code.

## Conventions

- Follow repo/global rules: minimal, comments only for non-obvious WHYs (constraints,
  risks, tradeoffs), lowercase short commit messages (`add notes-video-dw scaffold`).
- No comments or doc restating what code does. Update this file and README when the
  contract changes.

## Next steps (new session)

1. `cp config.example.json config.json`, fill real paths.
2. Implement `server.py` per contract (≈150 lines). Verify: `python3 -m py_compile server.py`,
   then `curl 'http://127.0.0.1:8765/grab?url=https://www.instagram.com/<handle>/reel/<id>'`.
3. End-to-end test with one real reel: video renamed, note block appended, log clean.
4. Install bookmarklet (README), confirm browser allows the localhost fetch.
