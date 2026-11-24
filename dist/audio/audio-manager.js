"use strict";
// 霧夜守線 BGM 管理。SFX 接在同一個 FoglineAudio 上（見 sfx.js）。
// 曲目皆為自製的東方原曲粉絲編曲，不是從原作遊戲取出的音源。
//
// iPhone／iPad（iOS Safari）注意事項：
// - <audio>.volume 在 iOS 是唯讀的（永遠 1），所以靜音用 pause／muted，淡入淡出在 iOS 上只是直接切換。
// - 只有在使用者點擊（touchend／click）裡呼叫過 play() 的 <audio> 之後才能自由播放，
//   因此全部曲目共用同一個 <audio>，換曲只換 src，解鎖一次就一直有效。
const FoglineAudio = (() => {
  const BASE = "audio/bgm/";
  const TRACKS = {
    map: "chinese_tea.ogg",
    meiling: "chinese_tea_battle.ogg",
    sakuya: "pocket_watch.ogg",
    tenshi: "septette.ogg",
    bamboo: "usa_banner.ogg",
    tewi: "usa_banner_battle.ogg",
    reisen: "invisible_moon.ogg",
  };
  // 不能播 Ogg Vorbis 的瀏覽器（較舊的 iPhone／iPad Safari）改用同名 .m4a（AAC）。
  let ext = "ogg";
  try {
    const probe = new Audio();
    if (probe.canPlayType && !probe.canPlayType('audio/ogg; codecs="vorbis"')) ext = "m4a";
  } catch {}
  function srcFor(id) {
    return BASE + TRACKS[id].replace(/\.ogg$/, "." + ext);
  }
  const DEFAULT_VOLUME = 0.55;
  const STORE_VOL = "fogline-bgm-vol";
  const STORE_MUTE = "fogline-bgm-mute";

  function stored(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }

  // 舊版把「沒有存過音量」讀成 0（Number(null) === 0），導致音樂一開始就淡出並暫停。
  const savedVol = stored(STORE_VOL);
  let volume = savedVol === null || savedVol === "" ? DEFAULT_VOLUME : Number(savedVol);
  if (!Number.isFinite(volume) || volume <= 0) volume = DEFAULT_VOLUME;
  volume = Math.min(1, volume);
  let muted = stored(STORE_MUTE) === "1";

  let el = null;          // 唯一的 BGM <audio>
  let currentId = null;   // 目前應該播放的曲目（null = 停止）
  let loadedId = null;    // el 目前載入的曲目
  let wantPlaying = false; // 依遊戲狀態是否該出聲（暫停、結束時為 false）
  let unlocked = false;   // 是否已在使用者點擊中成功播放過
  let fadeTimer = 0;

  function player() {
    if (!el) {
      el = new Audio();
      el.loop = true;
      el.preload = "auto";
      el.setAttribute?.("playsinline", "");
      el.volume = volume;
      // 宣稱支援 Ogg 但實際解不開時，換成 .m4a 再試一次。
      el.addEventListener?.("error", () => {
        if (ext !== "ogg" || !loadedId) return;
        ext = "m4a";
        loadedId = null;
        apply(0, false);
      });
    }
    return el;
  }

  function clearFade() {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = 0;
    }
  }

  // 只改音量；iOS 上音量唯讀，這裡等於單純延遲 ms 後呼叫 onEnd。
  function fadeTo(target, ms, onEnd) {
    clearFade();
    const audio = player();
    const start = audio.volume;
    const dur = Math.max(40, ms || 0);
    const t0 = performance.now();
    fadeTimer = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / dur);
      try { audio.volume = Math.max(0, Math.min(1, start + (target - start) * p)); } catch {}
      if (p >= 1) {
        clearFade();
        if (onEnd) onEnd();
      }
    }, 40);
  }

  function audible() {
    return Boolean(currentId) && wantPlaying && !muted;
  }

  // 依目前狀態播放或暫停。fromGesture=true 表示正在使用者點擊的處理函式中。
  function apply(fade, fromGesture) {
    const audio = player();
    audio.muted = muted;
    if (!audible()) {
      clearFade();
      if (!audio.paused) audio.pause();
      return;
    }
    if (loadedId !== currentId) {
      const swap = () => {
        loadedId = currentId;
        audio.src = srcFor(currentId);
        audio.currentTime = 0;
        try { audio.volume = fade ? 0 : volume; } catch {}
        start(fade);
      };
      // 桌機：先淡出舊曲再換；iOS 淡出無效但一樣等待後切換。點擊中則立刻換，避免離開點擊情境後被 iOS 擋下。
      if (loadedId && !audio.paused && fade && !fromGesture) fadeTo(0, Math.min(fade, 700), swap);
      else swap();
      return;
    }
    if (audio.paused) {
      try { audio.volume = fade ? 0 : volume; } catch {}
      start(fade);
    } else if (fadeTimer || Math.abs(audio.volume - volume) > 0.01) {
      fadeTo(volume, 300); // 例如淡出途中又要求同一首：改回淡入，避免停在 0 音量
    }
  }

  function start(fade) {
    const audio = player();
    const attempt = audio.play();
    if (attempt && typeof attempt.then === "function") {
      attempt.then(() => {
        unlocked = true;
        detachUnlock();
      }).catch(() => {
        // 還沒有使用者點擊；等下一次 touchend／click 再試。
        unlocked = false;
        attachUnlock();
      });
    }
    if (fade) fadeTo(volume, fade);
    else { clearFade(); try { audio.volume = volume; } catch {} }
  }

  // iOS 只把 touchend／click（不是 pointerdown／touchstart）當成可以開聲音的點擊。
  const UNLOCK_EVENTS = ["touchend", "click", "keydown", "pointerup"];
  let unlockAttached = false;
  function onGesture() {
    if (audible()) apply(0, true);
    else if (!unlocked) {
      // 靜音中或暫停中也先替 <audio> 解鎖，之後開聲音才不會被擋。
      const audio = player();
      if (!audio.src && currentId) { audio.src = srcFor(currentId); loadedId = currentId; }
      if (audio.src) {
        audio.muted = true;
        const attempt = audio.play();
        if (attempt && attempt.then) attempt.then(() => {
          unlocked = true;
          if (!audible()) audio.pause();
          audio.muted = muted;
          detachUnlock();
        }).catch(() => {});
      }
    }
  }
  function attachUnlock() {
    if (unlockAttached || typeof window === "undefined") return;
    unlockAttached = true;
    for (const type of UNLOCK_EVENTS) window.addEventListener(type, onGesture, true);
  }
  function detachUnlock() {
    if (!unlockAttached) return;
    unlockAttached = false;
    for (const type of UNLOCK_EVENTS) window.removeEventListener(type, onGesture, true);
  }
  attachUnlock();

  function playBgm(id, opts) {
    if (!TRACKS[id]) return;
    const fade = opts && opts.fade === 0 ? 0 : (opts && opts.fade) || 800;
    currentId = id;
    wantPlaying = true;
    apply(fade, false);
  }

  function stopBgm(opts) {
    const fade = opts && opts.fade === 0 ? 0 : (opts && opts.fade) || 600;
    currentId = null;
    wantPlaying = false;
    const audio = player();
    if (audio.paused) return;
    if (!fade) {
      clearFade();
      audio.pause();
      return;
    }
    fadeTo(0, fade, () => { if (!audible()) audio.pause(); });
  }

  function pauseBgm() {
    wantPlaying = false;
    apply(0, false);
  }

  function resumeBgm() {
    wantPlaying = true;
    apply(0, false);
  }

  function setBgmVolume(value) {
    volume = Math.max(0, Math.min(1, Number(value) || 0));
    store(STORE_VOL, String(volume));
    if (el && !el.paused && !fadeTimer) { try { el.volume = volume; } catch {} }
    refreshMuteButton();
  }

  function setBgmMuted(next) {
    muted = Boolean(next);
    store(STORE_MUTE, muted ? "1" : "0");
    apply(0, true); // 由按鈕／M 鍵呼叫，處於使用者點擊中
    refreshMuteButton();
    return muted;
  }

  function toggleBgmMute() {
    return setBgmMuted(!muted);
  }

  function refreshMuteButton() {
    const btn = typeof document !== "undefined" && document.getElementById ? document.getElementById("bgmMute") : null;
    if (!btn) return;
    btn.textContent = muted ? "音樂 關" : "音樂 開";
    btn.setAttribute("aria-pressed", muted ? "true" : "false");
    btn.title = muted ? "開啟背景音樂" : "關閉背景音樂";
  }

  function bindButton() {
    refreshMuteButton();
    const btn = typeof document !== "undefined" && document.getElementById ? document.getElementById("bgmMute") : null;
    if (!btn || btn.dataset.bound) return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", event => {
      event.preventDefault();
      toggleBgmMute();
      btn.blur();
    });
  }

  function syncForMode(mode, info) {
    const kit = info && info.kit;
    const mapId = info && info.map && TRACKS[info.map] ? info.map : "map";
    if (mode === "paused") {
      pauseBgm();
      return;
    }
    if (mode === "over") {
      stopBgm({ fade: 1200 });
      return;
    }
    if (mode === "ready" || mode === "codex") {
      playBgm("map", { fade: 900 });
      return;
    }
    if (mode === "victory") {
      playBgm(mapId, { fade: 1400 });
      return;
    }
    const id = kit && TRACKS[kit] ? kit : mapId;
    playBgm(id, { fade: mode === "intro" ? 500 : 800 });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindButton);
    else bindButton();
  }

  return {
    playBgm,
    stopBgm,
    pauseBgm,
    resumeBgm,
    setBgmVolume,
    setBgmMuted,
    toggleBgmMute,
    isBgmMuted: () => muted,
    getBgmVolume: () => volume,
    isBgmPlaying: () => Boolean(el && !el.paused),
    currentBgm: () => currentId,
    bgmFormat: () => ext,
    syncForMode,
    tracks: TRACKS,
    refreshMuteButton,
  };
})();
