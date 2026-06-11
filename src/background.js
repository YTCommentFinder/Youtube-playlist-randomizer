// Background service worker – PlaylistShuffle v1
// Handles API key storage and YouTube Playlist API calls

chrome.runtime.onInstalled.addListener(() => {
  console.log("PlaylistShuffle v1 installed");
});

// ─── Message router ──────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {

  if (request.type === "OPEN_POPUP") {
    if (chrome.action && chrome.action.openPopup) {
      chrome.action.openPopup()
        .then(() => sendResponse({ success: true }))
        .catch(() => sendResponse({ success: false }));
    } else {
      sendResponse({ success: false });
    }
    return true;
  }

  if (request.type === "FETCH_PLAYLIST") {
    handleFetchPlaylist(request.payload).then(sendResponse).catch((err) => {
      sendResponse({ error: err.message });
    });
    return true;
  }

  if (request.type === "GET_PLAYLIST_INFO") {
    handleGetPlaylistInfo(request.payload).then(sendResponse).catch((err) => {
      sendResponse({ error: err.message });
    });
    return true;
  }

  if (request.type === "SAVE_API_KEY") {
    const encoded = btoa(request.apiKey);
    chrome.storage.local.set({ _psk: encoded }, () => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (request.type === "CHECK_API_KEY") {
    chrome.storage.local.get(["_psk"], (result) => {
      sendResponse({ hasKey: !!result._psk });
    });
    return true;
  }

  if (request.type === "CLEAR_API_KEY") {
    chrome.storage.local.remove(["_psk"], () => {
      sendResponse({ success: true });
    });
    return true;
  }
});

// ─── API key helper ───────────────────────────────────────────────────────────

async function getApiKey() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(["_psk"], (result) => {
      if (!result._psk) {
        reject(new Error("No API key found. Please add your YouTube API key in Settings."));
        return;
      }
      try {
        resolve(atob(result._psk));
      } catch {
        reject(new Error("Invalid API key stored. Please re-enter your API key."));
      }
    });
  });
}

// ─── Playlist info ────────────────────────────────────────────────────────────

async function handleGetPlaylistInfo({ playlistId }) {
  const apiKey = await getApiKey();
  const url = `https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&id=${encodeURIComponent(playlistId)}&key=${apiKey}`;

  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `YouTube API error: ${res.status}`);
  }
  const data = await res.json();
  if (!data.items?.length) throw new Error("Playlist not found or is private.");

  const item = data.items[0];
  return {
    title: item.snippet.title,
    channel: item.snippet.channelTitle,
    description: item.snippet.description,
    thumbnail:
      item.snippet.thumbnails?.medium?.url ||
      item.snippet.thumbnails?.default?.url ||
      null,
    videoCount: item.contentDetails.itemCount,
  };
}

// ─── Fetch all playlist videos ────────────────────────────────────────────────

async function handleFetchPlaylist({ playlistId, maxResults }) {
  const apiKey = await getApiKey();

  let allVideos = [];
  let nextPageToken = null;
  const perPage = 50; // max allowed by YouTube API
  const maxPages = Math.ceil(Math.min(maxResults, 5000) / perPage);

  for (let page = 0; page < maxPages; page++) {
    let url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(playlistId)}&maxResults=50&key=${apiKey}`;
    if (nextPageToken) url += `&pageToken=${nextPageToken}`;

    const res = await fetch(url);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `YouTube API error: ${res.status}`);
    }
    const data = await res.json();

    const items = (data.items || [])
      .filter((item) => {
        // Skip deleted/private videos
        const status = item.snippet?.title;
        return status && status !== "Deleted video" && status !== "Private video";
      })
      .map((item) => ({
        id: item.contentDetails.videoId,
        title: item.snippet.title,
        channel: item.snippet.videoOwnerChannelTitle || "",
        thumbnail:
          item.snippet.thumbnails?.medium?.url ||
          item.snippet.thumbnails?.default?.url ||
          null,
        position: item.snippet.position,
        publishedAt: item.contentDetails.videoPublishedAt || null,
      }));

    allVideos = allVideos.concat(items);
    nextPageToken = data.nextPageToken || null;
    if (!nextPageToken) break;
  }

  return {
    videos: allVideos,
    total: allVideos.length,
    hasMore: !!nextPageToken,
  };
}
