"use strict";
// 霧夜守線 BGM 管理。SFX 之後也可接在同一個 FoglineAudio 上（playBgm / stopBgm 已預留）。
// 曲目皆為自製的東方原曲粉絲編曲，不是從原作遊戲取出的音源。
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
  const STORE_VOL = "fogline-bgm-vol";
  const STORE_MUTE = "fogline-bgm-mute";
  const players = new Map();
  let currentId = null;
  let fadeTimer = 0;
  let volume = Number(localStorage.getItem(STORE_VOL));
  if (!Number.isFinite(volume)) volume = 0.55;
  volume = Math.max(0, Math.min(1, volume));
  let muted = localStorage.getItem(STORE_MUTE) === "1";
  let unlocked = false;

  function destVol() {
    return muted ? 0 : volume;
  }

  function get(id) {
    const file = TRACKS[id];
    if (!file) return null;
    let audio = players.get(id);
    if (!audio) {
      audio = new Audio(BASE + file);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = 0;
      players.set(id, audio);
    }
    return audio;
  }

  function clearFade() {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = 0;
    }
  }

  function fadeTo(audio, target, ms, onEnd) {
    clearFade();
    const start = audio.volume;
    const dur = Math.max(40, ms || 600);
    const t0 = performance.now();
    fadeTimer = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / dur);
      audio.volume = Math.max(0, Math.min(1, start + (target - start) * p));
      if (p >= 1) {
        clearFade();
        if (target <= 0.001) {
          audio.pause();
          audio.volume = 0;
        }
        if (onEnd) onEnd();
      }
    }, 40);
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    const id = currentId;
    if (id) {
      const audio = get(id);
      if (audio && audio.paused) {
        audio.play().catch(() => {});
      }
    }
  }

  const unlockOnce = () => {
    unlock();
    window.removeEventListener("pointerdown", unlockOnce);
    window.removeEventListener("keydown", unlockOnce);
  };
  window.addEventListener("pointerdown", unlockOnce);
  window.addEventListener("keydown", unlockOnce);

  function playBgm(id, opts) {
    if (!TRACKS[id]) return;
    const fade = opts && opts.fade === 0 ? 0 : (opts && opts.fade) || 800;
    if (currentId === id) {
      const audio = get(id);
      if (audio.paused) audio.play().catch(() => {});
      fadeTo(audio, destVol(), Math.max(200, fade / 2));
      return;
    }
    const previous = currentId ? players.get(currentId) : null;
    const next = get(id);
    currentId = id;
    next.currentTime = 0;
    next.volume = fade ? 0 : destVol();
    const start = () => {
      next.play().catch(() => { unlocked = false; });
      if (fade) fadeTo(next, destVol(), fade);
    };
    if (previous && !previous.paused) {
      fadeTo(previous, 0, fade, start);
    } else {
      start();
    }
  }

  function stopBgm(opts) {
    const fade = opts && opts.fade === 0 ? 0 : (opts && opts.fade) || 600;
    const audio = currentId ? players.get(currentId) : null;
    currentId = null;
    if (!audio) return;
    if (!fade) {
      audio.pause();
      audio.volume = 0;
      return;
    }
    fadeTo(audio, 0, fade);
  }

  function pauseBgm() {
    const audio = currentId ? players.get(currentId) : null;
    if (audio && !audio.paused) audio.pause();
  }

  function resumeBgm() {
    const audio = currentId ? players.get(currentId) : null;
    if (audio && audio.paused) {
      audio.volume = destVol();
      audio.play().catch(() => {});
    }
  }

  function setBgmVolume(value) {
    volume = Math.max(0, Math.min(1, Number(value) || 0));
    localStorage.setItem(STORE_VOL, String(volume));
    const audio = currentId ? players.get(currentId) : null;
    if (audio && !audio.paused) audio.volume = destVol();
    refreshMuteButton();
  }

  function toggleBgmMute() {
    muted = !muted;
    localStorage.setItem(STORE_MUTE, muted ? "1" : "0");
    const audio = currentId ? players.get(currentId) : null;
    if (audio && !audio.paused) audio.volume = destVol();
    refreshMuteButton();
    return muted;
  }

  function refreshMuteButton() {
    const btn = document.getElementById("bgmMute");
    if (!btn) return;
    btn.textContent = muted || volume <= 0 ? "音樂 關" : "音樂 開";
    btn.setAttribute("aria-pressed", muted || volume <= 0 ? "true" : "false");
    btn.title = muted ? "開啟背景音樂" : "關閉背景音樂";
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
    if (mode === "play" || mode === "intro" || mode === "upgrade") resumeBgm();
  }

  window.addEventListener("DOMContentLoaded", refreshMuteButton);

  return {
    playBgm,
    stopBgm,
    pauseBgm,
    resumeBgm,
    setBgmVolume,
    toggleBgmMute,
    isBgmMuted: () => muted,
    getBgmVolume: () => volume,
    syncForMode,
    tracks: TRACKS,
    refreshMuteButton,
  };
})();
