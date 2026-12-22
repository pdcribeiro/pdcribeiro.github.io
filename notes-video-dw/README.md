# notes-video-dw

Two-phase Instagram video grab for the rope database in Obsidian. While viewing an IG post,
click a bookmarklet: the video is downloaded into a review folder. Later, look through the
videos in a player, delete what you don't want, then run `python3 server.py process`: a
single batch LLM call (pi) names them, each video moves to its user's folder, and an entry
is inserted in chronological position (newest first) into that user's note.

The same bookmarklet accepts **any other video url** (youtube, etc.): the download is
identical, yt-dlp resolves id/uploader, and `process` routes the video under the uploader's
handle — same rule as an unmapped IG handle. If the uploader can't be resolved, the file
stays staged with a log line.

```
IG tab --click--> bookmarklet --> http://127.0.0.1:8765/grab?url=<post url>
                                         │
                                         ▼
  phase 1: yt-dlp download only --> media/downloaded/{handle}__{id}.mp4 (+ .info.json)
                                         │  review in a video player; delete rejects
                                         ▼
  python3 server.py process
    one pi -p call naming ALL staged videos ──► move to media/rope/<user>/<post date>__<name>.mp4
    ──► insert note entry sorted newest first ──► staging files deleted
```

Example: reel posted 7 Oct 2026, caption "Piso y giros 💃🏼 #circus…" →
`media/rope/perfuratrix/2026-10-07__sequence_piso_y_giros.mp4`, note entry `## 7 oct 2026 - piso y giros`.

## Layout (matches the live database)

- Review folder: `$downloadRoot/{handle}__{id}.mp4` — e.g. `~/home/media/downloaded`
- Videos: `$videoRoot/<user>/YYYY-MM-DD__<name>.mp4` — `~/home/media/rope`, Syncthing-mirrored into the vault at `~/home/notes/media/rope`
- Notes: `$noteRoot/<user>.md` (flat, one note per user) — `~/home/notes/rope/reference/sequences`
- Embeds in notes point at the vault copy: `![[media/rope/<user>/<file>.mp4]]` (config `embedRoot`)

## Note entry anatomy (existing convention)

```markdown
---
## 24 nov 2025 - black friday

> [!tip]- Video
> ![[media/rope/alex/2025-11-24__sequence_black_friday.mp4]]
> 
> https://www.instagram.com/p/{id}/

<relevant caption lines>
```

Sections are separated by horizontal rules. Processing inserts before the first section with
an older post date; an equal date goes directly below the same-date entry. Section dates are
parsed from the heading (`d mmm [yyyy] - title`); a missing year is recovered from the
section's own embed filename.

## Setup

```bash
sudo apt install ffmpeg            # or brew
# yt-dlp: brew install yt-dlp, or symlink a standalone build (this Mac: ~/home/bin/yt-dlp_macos -> yt-dlp)
# deno:   brew install deno         yt-dlp's JS challenge solver needs it for youtube
# keep yt-dlp current: it breaks periodically (`yt-dlp -U` for standalone builds)

cp config.example.json config.json
```

No LLM setup: the batch naming step runs `pi -p --no-tools --no-session` using pi's own
configured model. pi must be logged in (`pi auth status`).

Instagram requires a login for most content: `cookiesFromBrowser` reads your browser's cookies
(make sure you are logged in to IG in that browser). Fallback: export `cookies.txt` and set
`cookiesFile`.

## Run

```bash
python3 server.py                   # daemon: bookmarklet grabs download only into downloadRoot
python3 server.py process           # after reviewing: name, move, insert notes (one LLM call)
```

## Bookmarklet

Create a bookmark with this as the URL, click it on any IG post or reel:

```js
javascript:window.open('http://127.0.0.1:8765/grab?url='+encodeURIComponent(location.href))
```

IG's content-security-policy blocks `fetch()` to localhost, so the bookmarklet opens a tab
instead; the daemon's response closes it by itself (a manual close if the browser refuses).

If the browser shows a "local network access" permission prompt, allow it for instagram.com.

Share links without the username (`instagram.com/p/{id}/`) also work: the handle is taken
from yt-dlp's `uploader_id` after the download.

## Config (`config.json`)

| key | meaning |
|---|---|
| `port` | daemon port (default `8765`) |
| `downloadRoot` | review folder, `{handle}__{id}.mp4` staged here |
| `videoRoot` | final videos go to `videoRoot/<name>/` |
| `noteRoot` | flat per-user notes: `noteRoot/<name>.md` |
| `embedRoot` | vault-side path for the `![[…]]` embed (default `media/rope`) |
| `cookiesFromBrowser` | `firefox`, `chrome`, … (yt-dlp `--cookies-from-browser`) |
| `cookiesFile` | optional `cookies.txt` path, wins over `cookiesFromBrowser` |
| `prompt` | your instructions for filename, title and relevant lines (also sent by `process`) |
| `users` | `handle → {name, prompt?, template?}`; unmapped handles use the handle as name |

## Batch naming (`process`)

One call to pi names every staged video at once. The app sends the contract + your prompt +
each video's `{id, handle, name, ig title, description}`, and expects a JSON array
`[{"id", "file", "title", "relevant"}, ...]`. The contract is enforced by the app, not the
prompt: bad or missing entries fall back to the post id as filename/heading and no
description. Post date comes from yt-dlp's `timestamp`, falling back to the
"on Month d, yyyy:" string in title/description, then the grab date. If the pi call fails,
**nothing is processed** — staging is untouched, fix and re-run.

- `file`: lowercase snake_case, no dates. Conventions from the database: `sequence_` prefix for
  full choreographies, `tech_` for technique explanations, none for single tricks/climbs; rope
  shorthand is welcome (`s wrap` → `swrap`, `and` → `n`, `hip key` → `hk`).
- `title`: readable form for the heading, e.g. `crucifix to s wrap`.
- `relevant`: caption lines with technique content (moves, combos, tips, drills). No hashtags,
  emojis, event lists, sale text.

## Templates

- `templates/<template>.md` — preamble for a new note (empty by default; existing notes start
  directly with the first entry).
- `templates/<template>.entry.md` — entry block: `{{heading_date}}`, `{{title}}`, `{{embed}}`,
  `{{url}}`, `{{description}}` (relevant lines, empty if none).

## Troubleshooting

- `grab.log` has the URL, the failing step and yt-dlp/pi output.
- yt-dlp cannot extract: update yt-dlp; if still broken, `gallery-dl` is the fallback.
- `process` aborts on LLM failure, prints which file failed otherwise; failures stay in
  `downloadRoot` for a re-run.
- Embeds show broken until Syncthing has mirrored `videoRoot` into the vault — then it renders.
- The heading may show the post id (e.g. `## 3 mar 2026 - DfRZLOkMdet`): the model had nothing
  valid; rename it by hand — the tool never rewrites its older entries.
