# notes-video-dw

One-click Instagram video grab for Obsidian. While viewing an IG post, click a bookmarklet:
the video is downloaded into a folder mapped to the IG user, renamed by a small local LLM,
and an entry (URL + relevant parts of the description) is appended to that user's Obsidian note.

```
IG tab --click--> bookmarklet --> http://127.0.0.1:8765/grab?url=<post url>
                                         │
                                         ▼
   yt-dlp download ──► Ollama (filename + relevant description) ──► rename ──► append to note
```

## Setup

```bash
sudo apt install ffmpeg            # or brew
python3 -m pip install -U yt-dlp    # pin: note the version that works, update when IG breaks
ollama pull qwen2.5:3b              # any small model that follows JSON output

cp config.example.json config.json  # fill paths, browser, users, prompt
```

Instagram requires a login for most content: `cookiesFromBrowser` reads your browser's cookies
(make sure you are logged in to IG in that browser). Fallback: export `cookies.txt` and set
`cookiesFile`.

## Run

```bash
python3 server.py                   # serves http://127.0.0.1:8765, logs to grab.log
```

## Bookmarklet

Create a bookmark with this as the URL, click it on any IG post or reel:

```js
javascript:(()=>{fetch('http://127.0.0.1:8765/grab?url='+encodeURIComponent(location.href),{mode:'no-cors'});})()
```

If the browser shows a "local network access" permission prompt, allow it for instagram.com.

## Config (`config.json`)

| key | meaning |
|---|---|
| `port` | daemon port (default `8765`) |
| `videoRoot` | videos go to `videoRoot/<name>/` |
| `noteRoot` | notes go to `noteRoot/<name>/<name>.md` |
| `model` | Ollama model tag |
| `cookiesFromBrowser` | `firefox`, `chrome`, … (yt-dlp `--cookies-from-browser`) |
| `cookiesFile` | optional `cookies.txt` path, wins over `cookiesFromBrowser` |
| `prompt` | your instructions for the filename and for which description parts are relevant |
| `users` | `handle → {name, prompt?, template?}`; unmapped handles use the handle as name |

`prompt` example: *"Filename: 3-6 lowercase snake_case words naming the topic, no dates,
no handle. Relevant: only practical instructions, ingredients, quantities, names of people or
places mentioned. Skip hashtags, emojis, calls to follow, music credits."*

The app always expects `{"file": "...", "relevant": ["..."]}` from the model; your prompt shapes
the content, not the format. Bad output falls back to the post ID as filename and no description.

## Templates

- `templates/<template>.md` — skeleton for a new note (`{{name}}`, `{{handle}}`).
- `templates/<template>.entry.md` — block appended per video: `{{url}}`, `{{date}}`, `{{title}}`,
  `{{file}}`, `{{video_path}}` (absolute local path), `{{description}}` (relevant lines, empty if none).

## Troubleshooting

- `grab.log` has the URL, the failing step and yt-dlp/Ollama output.
- yt-dlp cannot extract: update yt-dlp; if still broken, `gallery-dl` is the fallback.
- Re-grabbing the same URL is a no-op if the video already exists.
