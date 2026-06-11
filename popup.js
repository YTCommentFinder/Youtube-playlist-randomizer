// popup.js – PlaylistShuffle v1 UI logic

// ─── Helpers ─────────────────────────────────────────────────────────────────

const $ = (id) => document.getElementById(id);
const msg = (type, payload) =>
  new Promise((resolve) =>
    chrome.runtime.sendMessage({ type, ...payload }, resolve)
  );

function showToast(text, duration = 2400) {
  const t = $("toast");
  t.textContent = text;
  t.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add("hidden"), duration);
}

function formatNum(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

function extractPlaylistId(input) {
  input = (input || "").trim();
  const listMatch = input.match(/[?&]list=([^&]+)/);
  if (listMatch) return listMatch[1];
  // Raw playlist ID formats: PLxxxxxxx, UUxxxxxxx, FLxxxxxxx, RDxxxxxxx
  if (/^(PL|UU|FL|RD|LL|WL)[a-zA-Z0-9_-]+$/.test(input)) return input;
  return null;
}

function setStatus(text, type = "") {
  const el = $("setupStatus");
  el.textContent = text;
  el.className = "status-msg" + (type ? " " + type : "");
}

// ─── State ───────────────────────────────────────────────────────────────────

let currentPlaylistId = null;
let videoPool = [];
let recentlyPlayed = [];
let playlistLoaded = false;

// ─── Init ─────────────────────────────────────────────────────────────────────

(async function init() {
  const { hasKey } = await msg("CHECK_API_KEY");
  if (hasKey) {
    showView("main");
    autoDetectPlaylist();
  } else {
    showView("setup");
  }
  bindEvents();
  loadRecentlyPlayed();
})();

// ─── Views ────────────────────────────────────────────────────────────────────

function showView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.add("hidden"));
  $(`view-${name}`).classList.remove("hidden");
}

// ─── Recently played (persisted in storage) ───────────────────────────────────

function loadRecentlyPlayed() {
  chrome.storage.local.get(["_recentVideos"], (r) => {
    recentlyPlayed = r._recentVideos || [];
  });
}

function saveRecentlyPlayed() {
  // Keep last 50 played video IDs
  const trimmed = recentlyPlayed.slice(-50);
  chrome.storage.local.set({ _recentVideos: trimmed });
}

// ─── Auto-detect playlist ─────────────────────────────────────────────────────

async function autoDetectPlaylist() {
  $("detectingState").classList.remove("hidden");
  $("noPlaylistState").classList.add("hidden");
  $("playlistCard").classList.add("hidden");
  $("shuffleBtn").disabled = true;
  playlistLoaded = false;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) throw new Error("No tab");

    // Try content script first
    const response = await chrome.tabs.sendMessage(tab.id, { type: "GET_PLAYLIST_ID" }).catch(() => null);
    const pid = response?.playlistId || extractPlaylistId(tab.url || "");

    if (pid) {
      await loadPlaylist(pid);
    } else {
      $("detectingState").classList.add("hidden");
      $("noPlaylistState").classList.remove("hidden");
    }
  } catch {
    $("detectingState").classList.add("hidden");
    $("noPlaylistState").classList.remove("hidden");
  }
}

// ─── Events ───────────────────────────────────────────────────────────────────

function bindEvents() {
  // Settings toggle
  $("settingsBtn").addEventListener("click", () => {
    const isMain = !$("view-main").classList.contains("hidden");
    if (isMain) {
      chrome.storage.local.get(["_psk"], (r) => {
        if (r._psk) try { $("apiKeyInput").value = atob(r._psk); } catch {}
      });
      showView("setup");
    } else {
      msg("CHECK_API_KEY").then(({ hasKey }) => {
        if (hasKey) { showView("main"); autoDetectPlaylist(); }
        else showView("setup");
      });
    }
  });

  // Toggle key visibility
  $("toggleKeyVisibility").addEventListener("click", () => {
    const input = $("apiKeyInput");
    input.type = input.type === "password" ? "text" : "password";
  });

  // Save API key
  $("saveApiKeyBtn").addEventListener("click", async () => {
    const key = $("apiKeyInput").value.trim();
    if (!key || !key.startsWith("AIza")) {
      setStatus("Enter a valid YouTube Data API v3 key (starts with AIza…)", "error");
      return;
    }
    setStatus("Saving…");
    const res = await msg("SAVE_API_KEY", { apiKey: key });
    if (res.success) {
      setStatus("Key saved securely ✓", "success");
      setTimeout(() => { showView("main"); autoDetectPlaylist(); }, 800);
    } else {
      setStatus("Failed to save. Try again.", "error");
    }
  });

  $("clearApiKeyBtn").addEventListener("click", async () => {
    await msg("CLEAR_API_KEY");
    $("apiKeyInput").value = "";
    setStatus("API key cleared.");
  });

  $("refreshPlaylistBtn").addEventListener("click", autoDetectPlaylist);
  $("shuffleBtn").addEventListener("click", runShuffle);
  $("reshuffleBtn").addEventListener("click", runReshuffle);
  $("copyResultsBtn").addEventListener("click", copyResults);
}

// ─── Load playlist ────────────────────────────────────────────────────────────

async function loadPlaylist(playlistId) {
  currentPlaylistId = null;
  videoPool = [];
  playlistLoaded = false;
  $("playlistCard").classList.add("hidden");
  $("shuffleBtn").disabled = true;
  $("resultsSection").classList.add("hidden");
  $("poolInfo").classList.add("hidden");
  $("detectingState").classList.remove("hidden");
  $("noPlaylistState").classList.add("hidden");

  const info = await msg("GET_PLAYLIST_INFO", { payload: { playlistId } });
  $("detectingState").classList.add("hidden");

  if (info.error) {
    $("noPlaylistState").classList.remove("hidden");
    showToast("⚠ " + info.error, 4000);
    return;
  }

  currentPlaylistId = playlistId;
  $("playlistTitle").textContent = info.title;
  $("playlistChannel").textContent = info.channel;
  $("playlistCount").textContent = formatNum(info.videoCount);
  if (info.thumbnail) $("playlistThumb").src = info.thumbnail;
  $("playlistCard").classList.remove("hidden");
  $("shuffleBtn").disabled = false;
}

// ─── Shuffle ──────────────────────────────────────────────────────────────────

async function runShuffle() {
  if (!currentPlaylistId) return;

  const maxResults = parseInt($("fetchLimit").value, 10);
  const pickCount = Math.max(1, Math.min(50, parseInt($("pickCount").value, 10) || 1));

  // Only re-fetch if pool is empty or fetch limit changed
  if (!playlistLoaded || videoPool.length === 0) {
    showLoading("Loading playlist videos…");
    $("shuffleBtn").disabled = true;
    $("resultsSection").classList.add("hidden");
    $("poolInfo").classList.add("hidden");

    const result = await msg("FETCH_PLAYLIST", {
      payload: { playlistId: currentPlaylistId, maxResults },
    });

    hideLoading();
    $("shuffleBtn").disabled = false;

    if (result.error) {
      showToast("⚠ " + result.error, 4000);
      return;
    }

    videoPool = result.videos;
    playlistLoaded = true;

    if (!videoPool.length) {
      showToast("No videos found in this playlist.", 3500);
      return;
    }

    $("poolInfo").classList.remove("hidden");
    $("poolCount").textContent = formatNum(videoPool.length);
  }

  await runSlotMachineAndPick(pickCount);
}

async function runReshuffle() {
  if (!videoPool.length) { runShuffle(); return; }
  const pickCount = Math.max(1, Math.min(50, parseInt($("pickCount").value, 10) || 1));
  await runSlotMachineAndPick(pickCount);
}

// ─── Slot Machine Animation ───────────────────────────────────────────────────

async function runSlotMachineAndPick(pickCount) {
  const avoidRecent = $("avoidRecentToggle").checked;
  const autoPlay = $("autoPlayToggle").checked;

  let available = videoPool;
  if (avoidRecent && recentlyPlayed.length > 0) {
    const filtered = available.filter((v) => !recentlyPlayed.includes(v.id));
    // Only apply filter if it doesn't empty the pool
    if (filtered.length >= pickCount) available = filtered;
  }

  if (!available.length) {
    showToast("No videos available. Try adjusting options.", 3000);
    return;
  }

  const n = Math.min(pickCount, available.length);
  const shuffled = shuffle([...available]);
  const picks = shuffled.slice(0, n);

  // Show slot machine
  $("resultsSection").classList.add("hidden");
  $("slotMachine").classList.remove("hidden");

  // Build reel from pool titles
  const reelItems = shuffle([...available]).slice(0, Math.min(60, available.length));
  const reel = $("slotReel");
  reel.innerHTML = "";
  reel.style.transform = "translateY(0)";

  // Triple the items for smooth scrolling
  [...reelItems, ...reelItems, ...reelItems].forEach((v) => {
    const div = document.createElement("div");
    div.className = "slot-item";
    div.innerHTML = `
      <div class="slot-item-thumb">
        ${v.thumbnail
          ? `<img src="${v.thumbnail}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:3px;" onerror="this.parentElement.innerHTML='🎬'"/>`
          : "🎬"}
      </div>
      <div class="slot-item-name">${escapeHtml(v.title)}</div>
    `;
    reel.appendChild(div);
  });

  // Animate
  await animateReel(reel);

  await new Promise((r) => setTimeout(r, 150));

  // Hide slot machine
  $("slotMachine").classList.add("hidden");
  $("slotProgressBar").style.width = "0%";

  // Record recently played
  picks.forEach((v) => {
    if (!recentlyPlayed.includes(v.id)) recentlyPlayed.push(v.id);
  });
  saveRecentlyPlayed();

  // Render results
  renderResults(picks, videoPool.length);

  // Auto-open first video
  if (autoPlay && picks.length > 0) {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab?.url?.includes("youtube.com")) {
        chrome.tabs.sendMessage(tab.id, {
          type: "PLAY_VIDEO",
          videoId: picks[0].id,
          playlistId: currentPlaylistId,
        }).catch(() => {
          // Fallback: open in current tab
          chrome.tabs.update(tab.id, {
            url: `https://www.youtube.com/watch?v=${picks[0].id}&list=${currentPlaylistId}`,
          });
        });
      } else {
        chrome.tabs.create({
          url: `https://www.youtube.com/watch?v=${picks[0].id}&list=${currentPlaylistId}`,
        });
      }
    });
  }

  // 🎉 Confetti
  launchConfetti();
}

function animateReel(reel) {
  return new Promise((resolve) => {
    const progressBar = $("slotProgressBar");
    const itemHeight = 60;
    const itemCount = reel.children.length;
    const target = Math.floor(itemCount * 0.55) * itemHeight;
    const duration = 2400;
    const start = performance.now();

    function easeOutQuart(t) {
      return 1 - Math.pow(1 - t, 4);
    }

    function frame(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutQuart(progress);

      reel.style.transform = `translateY(-${eased * target}px)`;
      progressBar.style.width = `${progress * 100}%`;

      if (progress < 1) requestAnimationFrame(frame);
      else resolve();
    }

    requestAnimationFrame(frame);
  });
}

// ─── Confetti ─────────────────────────────────────────────────────────────────

function launchConfetti() {
  const canvas = $("confettiCanvas");
  const ctx = canvas.getContext("2d");
  canvas.width = canvas.offsetWidth;
  canvas.height = canvas.offsetHeight;

  const colors = ["#7b2fff", "#00b4ff", "#ffd700", "#ff3b5c", "#00ff88", "#ff69b4", "#fff"];
  const pieces = Array.from({ length: 130 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height * 0.5,
    w: Math.random() * 11 + 5,
    h: Math.random() * 5 + 3,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * 360,
    rotSpeed: (Math.random() - 0.5) * 7,
    vy: Math.random() * 3.5 + 2,
    vx: (Math.random() - 0.5) * 3,
    opacity: 1,
  }));

  let frame = 0;
  const maxFrames = 160;

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    frame++;
    pieces.forEach((p) => {
      p.y += p.vy;
      p.x += p.vx;
      p.rot += p.rotSpeed;
      if (frame > maxFrames * 0.6) p.opacity = Math.max(0, p.opacity - 0.02);
      ctx.save();
      ctx.globalAlpha = p.opacity;
      ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    if (frame < maxFrames) requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(draw);
}

// ─── Render results ───────────────────────────────────────────────────────────

function renderResults(videos, poolSize) {
  const count = videos.length;
  $("resultsCount").textContent = count;
  $("resultsPluralS").textContent = count > 1 ? "s" : "";
  $("resultsMeta").textContent = `From ${formatNum(poolSize)} videos in playlist`;

  const list = $("videoList");
  list.innerHTML = "";

  videos.forEach((v, i) => {
    const el = document.createElement("div");
    el.className = "winner-card winner-card-enter";
    el.style.animationDelay = `${i * 80}ms`;
    el.style.cursor = "pointer";
    el.title = "Click to watch";

    const thumbHtml = v.thumbnail
      ? `<img class="winner-avatar" src="${v.thumbnail}" alt="" style="border-radius:5px;width:56px;height:36px;object-fit:cover;" onerror="this.style.display='none'"/>`
      : `<div class="winner-avatar-fallback">🎬</div>`;

    const badge = count > 1
      ? `<span class="winner-badge">#${i + 1}</span>`
      : `<span class="winner-badge">🎲 Random</span>`;

    el.innerHTML = `
      ${thumbHtml}
      <div class="winner-body">
        <div class="winner-name">
          ${escapeHtml(v.title)}
          ${badge}
        </div>
        <div class="winner-comment">${escapeHtml(v.channel || "")}</div>
      </div>
    `;

    // Click to open video
    el.addEventListener("click", () => {
      chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
        const ytUrl = `https://www.youtube.com/watch?v=${v.id}&list=${currentPlaylistId}`;
        if (tab?.url?.includes("youtube.com")) {
          chrome.tabs.update(tab.id, { url: ytUrl });
        } else {
          chrome.tabs.create({ url: ytUrl });
        }
      });
    });

    list.appendChild(el);
  });

  $("resultsSection").classList.remove("hidden");
}

function copyResults() {
  const items = document.querySelectorAll("#videoList .winner-card");
  const lines = [];
  items.forEach((card, i) => {
    const title = card.querySelector(".winner-name")?.textContent
      ?.replace(/Random|#\d+|🎲/g, "").trim();
    lines.push(`${i + 1}. ${title}`);
  });
  navigator.clipboard
    .writeText(lines.join("\n"))
    .then(() => showToast("Copied to clipboard ✓"));
}

// ─── Loading helpers ──────────────────────────────────────────────────────────

function showLoading(text = "Loading…") {
  $("loadingText").textContent = text;
  $("loadingState").classList.remove("hidden");
}
function hideLoading() {
  $("loadingState").classList.add("hidden");
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function escapeHtml(str) {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
