<div align="center">

<img src="icons/icon128.png" alt="PlaylistShuffle Logo" width="80" />

# PlaylistShuffle – YouTube Playlist Randomizer

**Shuffle and randomize any YouTube playlist instantly. Rediscover your music, lectures, and watchlists.**

[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white)](https://github.com)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

🌐 **Developed by:** [theytcommentfinder.com](https://theytcommentfinder.com)
🎲 **Use this tool online (no install needed):** [YouTube Playlist Randomizer](https://theytcommentfinder.com/youtube-playlist-randomizer)

</div>

---

## 📖 Table of Contents

- [Features](#-features)
- [How It Works](#-how-it-works)
- [Installation](#-installation)
- [How to Get a YouTube API Key](#-how-to-get-a-youtube-api-key)
- [How to Use](#-how-to-use)
- [Options & Settings](#-options--settings)
- [FAQ](#-faq)
- [Privacy & Security](#-privacy--security)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✨ Features

- 🔀 **Inject Shuffle button** — a "Shuffle Playlist" button appears directly on YouTube playlist pages next to the playlist header
- 📺 **Auto playlist detection** — opens with the current playlist already loaded, no copying URLs
- 🎲 **Slot machine animation** — cinematic spinning reel before revealing the random pick
- 🎉 **Confetti celebration** — colourful confetti burst when a video is picked
- ▶️ **Auto-open video** — instantly navigates to the randomly picked video in the same tab
- 🧠 **Avoid recently played** — remembers your last 50 picks so you don't repeat videos
- 🔁 **Shuffle Again** — keep picking without re-fetching the playlist
- 📋 **Copy list** — one-click copy of picked videos to clipboard
- 🔒 **Privacy-first** — your API key never leaves your browser

---

## 🔧 How It Works

PlaylistShuffle uses the **YouTube Data API v3** to fetch all videos in a playlist, then uses a **Fisher-Yates shuffle** algorithm to pick one (or more) videos at random. The result is shown with a slot machine animation, and the video can open automatically in your current tab.

---

## 🚀 Installation

### Option A — Chrome Web Store *(coming soon)*

### Option B — Load Unpacked (Developer Mode)

1. **Download** this repository:
   - Click the green **Code** button → **Download ZIP**, then unzip it
   - *Or* clone: `git clone https://github.com/YOUR_USERNAME/yt-playlist-randomizer.git`

2. Open **Google Chrome** and go to:
   ```
   chrome://extensions
   ```

3. Enable **Developer mode** (toggle in the top-right corner)

4. Click **"Load unpacked"**

5. Select the `yt-playlist-randomizer` folder (the one containing `manifest.json`)

6. The extension icon appears in your Chrome toolbar — pin it for easy access

---

## 🔑 How to Get a YouTube API Key

The extension uses the **YouTube Data API v3** (free, no billing required for basic use).

### Step-by-step:

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and sign in

2. Click **"Select a project"** → **"New Project"** → name it (e.g. `PlaylistShuffle`) → **Create**

3. In the sidebar: **APIs & Services → Library**

4. Search **"YouTube Data API v3"** → click it → **Enable**

5. Go to **APIs & Services → Credentials**

6. Click **"+ Create Credentials"** → **"API key"**

7. Copy the generated key (starts with `AIza…`)

8. *(Recommended)* Click **"Restrict Key"**:
   - Under **API restrictions** → select **YouTube Data API v3**
   - This limits the key to only YouTube API calls

9. Paste the key into PlaylistShuffle's Settings (⚙️ gear icon in the popup)

> **Free quota:** YouTube Data API gives 10,000 units/day free. Fetching a 200-video playlist costs ~4 units — enough for thousands of shuffles per day.

---

## 📋 How to Use

### Method 1 — From the YouTube Playlist Page (Recommended)

1. Open any YouTube playlist (e.g. `youtube.com/playlist?list=PL...` or a watch page with a playlist panel)
2. Look for the purple **"🔀 Shuffle Playlist"** button near the playlist header
3. Click it — the PlaylistShuffle popup opens with the playlist already loaded
4. Adjust options if needed
5. Click **"Shuffle & Pick"** and watch the slot machine spin!
6. The picked video opens automatically 🎉

### Method 2 — From the Extension Popup

1. Click the **PlaylistShuffle icon** in your Chrome toolbar while on a YouTube playlist page
2. The popup auto-detects the active playlist
3. If no playlist is detected, click **"Detect Current Playlist"**
4. Click **"Shuffle & Pick"**

### Picking Multiple Videos at Once

- Set **"Videos to pick"** to any number from 1–50
- All picks are shown as clickable cards — click any card to open that video
- Click **"Shuffle Again"** to get a fresh set without re-loading the playlist

---

## 🎛 Options & Settings

| Option | Default | Description |
|---|---|---|
| **Videos to pick** | 1 | How many random videos to select at once (1–50) |
| **Max videos to load** | 200 | How many videos to fetch from the playlist. More = wider random pool but slower |
| **Avoid recently played** | ✅ On | Skips videos you've already been given in recent sessions (remembers last 50) |
| **Open video on pick** | ✅ On | Automatically navigates your active YouTube tab to the first picked video |

---

## ❓ FAQ

**Q: The "Shuffle Playlist" button doesn't appear on the page?**
A: Make sure you're on a page with a playlist — either `youtube.com/playlist?list=...` or a watch page that has a playlist panel open. YouTube sometimes re-renders its layout; try refreshing the page. Also confirm the extension is enabled in `chrome://extensions`.

**Q: The button click does nothing?**
A: Chrome MV3 extensions require the popup to be opened by clicking the toolbar icon in some versions. Click the PlaylistShuffle icon in your Chrome toolbar — it will auto-detect the current playlist.

**Q: I see "Playlist not found or is private"?**
A: Private and unlisted playlists cannot be accessed via the YouTube API even with a valid key — this is a YouTube restriction. The playlist owner must make it public.

**Q: What's the difference between "Max videos to load" and "Videos to pick"?**
A: "Max videos to load" controls how many videos are fetched from YouTube's API (the pool). "Videos to pick" is how many random selections are made from that pool. For example: load 500 videos, pick 3 random ones.

**Q: Can it shuffle very large playlists (1000+ videos)?**
A: Yes — set "Max videos to load" to 1,000 or "All videos". Each page of 50 videos costs 1 API unit, so a 1,000-video playlist costs ~20 units (well within the 10,000/day free quota).

**Q: Why does "Avoid recently played" sometimes still show a video I've seen?**
A: It remembers the last 50 video IDs. If your playlist has fewer than 50 unique videos and you've watched most of them, it resets automatically so the pool never runs empty.

**Q: Is the shuffle truly random?**
A: Yes — PlaylistShuffle uses the Fisher-Yates algorithm, which produces a statistically unbiased uniform random shuffle.

---

## 🔒 Privacy & Security

- **Your API key is stored locally** in `chrome.storage.local` — it never leaves your browser
- **No backend server** — all API calls go directly from your browser to `googleapis.com`
- **No analytics, no tracking** — the extension collects zero data about you or your playlists
- **Minimal permissions** — only `storage`, `activeTab`, and `tabs` are requested; no broad host permissions beyond YouTube and Google APIs

---

## 🤝 Contributing

Contributions, issues and feature requests are welcome!

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m 'Add my feature'`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">

Made with ❤️ by [theytcommentfinder.com](https://theytcommentfinder.com)

🎲 **Prefer no install?** Use the tool directly at [theytcommentfinder.com/youtube-playlist-randomizer](https://theytcommentfinder.com/youtube-playlist-randomizer)

</div>
