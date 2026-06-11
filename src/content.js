// Content script – runs on YouTube pages
// Injects the "🔀 Shuffle Playlist" button and extracts playlist ID

(function () {

  // ── Message listener for popup ──
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "GET_PLAYLIST_ID") {
      const url = window.location.href;
      // Match playlist ID from URL
      const listMatch = url.match(/[?&]list=([^&]+)/);
      const playlistId = listMatch ? listMatch[1] : null;
      // Also check if we're on a playlist browse page
      const browseMatch = url.match(/playlist\?list=([^&]+)/);
      const pid = browseMatch ? browseMatch[1] : playlistId;
      sendResponse({ playlistId: pid, url });
      return true;
    }

    if (request.type === "PLAY_VIDEO") {
      // Navigate to a specific video in the playlist
      const { videoId, playlistId } = request;
      window.location.href = `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`;
      sendResponse({ success: true });
      return true;
    }
  });

  // ── Button injection ──
  let injected = false;

  function findPlaylistHeader() {
    // Playlist page header buttons area
    const selectors = [
      // Watch page — playlist panel header
      '#playlist-action-menu',
      // Playlist browse page (youtube.com/playlist?list=...)
      'ytd-playlist-header-renderer #header-buttons',
      'ytd-playlist-header-renderer',
      // Playlist panel inside watch page
      '#playlist #header',
      'ytd-playlist-panel-renderer #header',
      // Fallback: secondary action buttons on watch page
      '#secondary #playlist',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) return { el, type: 'playlist' };
    }
    return null;
  }

  function isPlaylistPage() {
    const url = window.location.href;
    return url.includes('list=') || url.includes('/playlist?');
  }

  function injectButton() {
    if (document.getElementById('playlist-shuffle-btn-wrapper')) return;
    if (!isPlaylistPage()) return;

    const found = findPlaylistHeader();
    if (!found) return;
    const { el } = found;

    const wrapper = document.createElement('div');
    wrapper.id = 'playlist-shuffle-btn-wrapper';
    wrapper.style.cssText = `
      display: inline-flex;
      align-items: center;
      margin: 6px 8px 0 0;
      vertical-align: middle;
    `;

    const btn = document.createElement('button');
    btn.id = 'playlist-shuffle-btn';
    btn.title = 'PlaylistShuffle – Randomize this playlist';
    btn.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
           stroke="currentColor" stroke-width="2.5" stroke-linecap="round"
           stroke-linejoin="round" style="margin-right:6px;flex-shrink:0;">
        <polyline points="16 3 21 3 21 8"/>
        <line x1="4" y1="20" x2="21" y2="3"/>
        <polyline points="21 16 21 21 16 21"/>
        <line x1="15" y1="15" x2="21" y2="21"/>
      </svg>
      <span>Shuffle Playlist</span>
    `;
    btn.style.cssText = `
      display: inline-flex;
      align-items: center;
      padding: 0 16px;
      height: 36px;
      border-radius: 18px;
      border: none;
      background: linear-gradient(135deg, #7b2fff 0%, #00b4ff 100%);
      color: #fff;
      font-family: 'Roboto', Arial, sans-serif;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      transition: opacity 0.15s, transform 0.15s, box-shadow 0.15s;
      box-shadow: 0 2px 10px rgba(123,47,255,0.4);
      white-space: nowrap;
      position: relative;
      z-index: 100;
    `;

    btn.addEventListener('mouseenter', () => {
      btn.style.opacity = '0.88';
      btn.style.transform = 'scale(1.04)';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.opacity = '1';
      btn.style.transform = 'scale(1)';
    });
    btn.addEventListener('mousedown', () => {
      btn.style.transform = 'scale(0.97)';
    });
    btn.addEventListener('mouseup', () => {
      btn.style.transform = 'scale(1.04)';
    });

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      chrome.runtime.sendMessage({ type: 'OPEN_POPUP' }, (response) => {
        if (chrome.runtime.lastError || !response?.success) {
          showTooltip(btn, 'Click the PlaylistShuffle icon in your toolbar ↗');
        }
      });
    });

    wrapper.appendChild(btn);
    el.insertAdjacentElement('afterend', wrapper);
    injected = true;
  }

  function showTooltip(anchor, text) {
    const tip = document.createElement('div');
    tip.textContent = text;
    tip.style.cssText = `
      position: fixed;
      bottom: 24px; right: 24px;
      background: #111;
      color: #fff;
      font-size: 13px;
      padding: 8px 16px;
      border-radius: 8px;
      z-index: 99999;
      box-shadow: 0 4px 16px rgba(0,0,0,0.4);
      pointer-events: none;
      animation: fadeIn 0.2s ease;
    `;
    document.body.appendChild(tip);
    setTimeout(() => tip.remove(), 3200);
  }

  function tryInject() {
    injected = false;
    const existing = document.getElementById('playlist-shuffle-btn-wrapper');
    if (existing) existing.remove();

    let attempts = 0;
    const iv = setInterval(() => {
      injectButton();
      attempts++;
      if (injected || attempts > 30) clearInterval(iv);
    }, 400);
  }

  // YouTube SPA navigation
  window.addEventListener('yt-navigate-finish', () => {
    setTimeout(tryInject, 600);
  });

  // MutationObserver as safety net
  const observer = new MutationObserver(() => {
    if (!document.getElementById('playlist-shuffle-btn-wrapper') && isPlaylistPage()) {
      injectButton();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // Initial
  tryInject();

})();
