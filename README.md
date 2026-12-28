# netlify link / how i got the site working but yes u do need the extension which u can download as a .zip look through the read me to understand instructions on how to use the tool             https://tiktok-scraper-tool.netlify.app


# TikTok Studio (`tiktok-scraper-tool`)

A dual-system workflow for scraping TikTok video links in Microsoft Edge, managing a shared queue on the web, and downloading videos with `yt-dlp` without re-downloading duplicates.

## What's Inside

- **Edge Extension (`tiktok-scraper`)**: Scrapes video links from open `tiktok.com` tabs, stores shared queue/path settings in `chrome.storage.local` (with `localStorage` fallback), and exports `tiktok_urls.txt` or JSON.
- **Web Companion (`netlifyfolder` / `app.html`)**: Static web UI for managing paths, queue items, exports, and PowerShell command previews.
- **Duplicate-Free Downloads (`yt-dlp` + `archive.txt`)**: Tracks downloaded TikTok video IDs so repeat runs skip files you already have.

## Prerequisites (Windows)

1. **Microsoft Edge** (Developer Mode enabled for unpacked extensions).
2. **`yt-dlp.exe`** (for example at `C:\yt-dlp\yt-dlp.exe` or `C:\Users\<you>\Downloads\yt-dlp\yt-dlp.exe`).
3. **Git for Windows** (only needed if you want to clone, commit, or push code changes).

## Setup 1: Load the Edge Extension

1. Download or clone the repository so you have the extension folder (`tiktok-scraper`).
2. Open `edge://extensions` in Microsoft Edge.
3. Turn on **Developer mode** (bottom-left).
4. Click **Load unpacked** and select the `tiktok-scraper` folder.
5. Confirm **TikTok Studio Scraper** appears with no errors. After editing any extension file, click **Reload**.

## Setup 2: Deploy the Web Companion to Netlify

Keep the unpacked extension folder clean—Netlify only needs the web files at the root of your deploy folder:

- `index.html` (redirects `/` to `./app.html`)
- `app.html`
- `app.js`
- `store.js`
- `auth.js`

### Option A: Drag-and-Drop (Fastest)

1. Copy the files above into a dedicated deploy folder (for example, `Downloads\netlifyfolder`).
2. Open Netlify and drag that folder onto **Drop files to deploy** (or **Drop new files** on an existing project).
3. Open the live URL and confirm `/` loads into `app.html`.

### Option B: Git-Connected Deploys

1. Make sure your publish directory in Netlify points to the folder containing `index.html` and `app.html`.
2. Push changes to `main` so Netlify builds from Git.

> **Note:** Browser extension APIs (`chrome.tabs`, `chrome.downloads`, `content.js` scraping) only work inside the loaded Edge extension—not on the hosted Netlify page.

## Setup 3: Download Without Duplicates (`yt-dlp` + `archive.txt`)

1. Export or save your links to `tiktok_urls.txt` (one URL per line).
2. Run PowerShell and point `yt-dlp.exe` at an archive file inside your output folder:

```powershell
& "C:\yt-dlp\yt-dlp.exe" --no-overwrites --download-archive "$env:USERPROFILE\Downloads\tiktok\archive.txt" -o "$env:USERPROFILE\Downloads\tiktok\%(uploader)s_%(id)s.%(ext)s" -a "$env:USERPROFILE\Downloads\tiktok_urls.txt"
```

### Seed `archive.txt` From Existing `.mp4` Files

If you already have `uploader_id.mp4` files in `Downloads\tiktok` from earlier runs:

```powershell
Get-ChildItem "$env:USERPROFILE\Downloads\tiktok\*.mp4" | ForEach-Object {
  if ($_.BaseName -match '_(\d+)$') { "tiktok $($Matches[1])" }
} | Sort-Object -Unique | Set-Content "$env:USERPROFILE\Downloads\tiktok\archive.txt"
```

## Git Workflow (Updating Code Safely)

```powershell
git status
git add .
git commit -m "Update scraper or web sync logic"
git push
```

Keep local media and lists out of Git using `.gitignore`:

```gitignore
*.mp4
*.zip
archive.txt
tiktok_urls.txt
tiktok_queue.json
```

## Troubleshooting

- **CSP / blocked external script in Edge:** MV3 extensions block external CDN scripts (`script-src 'self'`). Keep auth/storage local and remove any external `<script src="https://...">` tags.
- **404 on Netlify root (`/`):** Ensure `index.html` is at the root of the deployed folder, not buried in a subfolder.
- **Git commit asks for identity:** Set `git config --global user.name` and `git config --global user.email` once, then retry `git commit`.
- **Content script not responding:** Refresh the `tiktok.com` tab and reload the extension in `edge://extensions`.
