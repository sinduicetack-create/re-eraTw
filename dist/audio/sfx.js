// 霧夜守線動作音效（Web Audio）。接到已有的 FoglineAudio 上，不改動 BGM 的 playBgm／stopBgm。
// 素材來自 Kenney（kenney.nl），CC0。見 ATTRIBUTION.md。
(() => {
  const BASE = "audio/sfx/";
  const STORE_MUTE = "fogline-sfx-mute";
  const STORE_VOL = "fogline-sfx-vol";
  const SOUNDS = {
    slash: { files: ["slash.ogg", "slash2.ogg"], throttle: 0.08, detune: 0.1, volume: 0.7, voices: 3 },
    kick: { files: ["kick.ogg"], throttle: 0.08, detune: 0.1, volume: 0.7, voices: 3 },
    punch: { files: ["punch.ogg"], throttle: 0.1, detune: 0.08, volume: 0.8, voices: 3 },
    dash: { files: ["dash.ogg"], throttle: 0.15, detune: 0.06, volume: 0.8, voices: 2 },
    knife: { files: ["knife.ogg"], throttle: 0.06, detune: 0.1, volume: 0.55, voices: 4 },
    shoot: { files: ["shoot.ogg", "shoot2.ogg"], throttle: 0.045, detune: 0.12, volume: 0.4, voices: 4 },
    orb: { files: ["orb.ogg"], throttle: 0.1, detune: 0.1, volume: 0.5, voices: 4 },
    hit: { files: ["hit.ogg"], throttle: 0.04, detune: 0.14, volume: 0.55, voices: 5 },
    hit_metal: { files: ["hit_metal.ogg"], throttle: 0.04, detune: 0.12, volume: 0.55, voices: 5 },
    death: { files: ["death.ogg"], throttle: 0.07, detune: 0.12, volume: 0.7, voices: 4 },
    hurt: { files: ["hurt.ogg"], throttle: 0.2, detune: 0.06, volume: 0.85, voices: 2 },
    ult: { files: ["ult.ogg"], throttle: 0.5, detune: 0.03, volume: 0.8, voices: 1 },
    explode: { files: ["explode.ogg"], throttle: 0.12, detune: 0.08, volume: 0.75, voices: 3 },
    stone: { files: ["stone.ogg"], throttle: 0.1, detune: 0.08, volume: 0.8, voices: 3 },
    squeak: { files: ["squeak.ogg"], throttle: 0.12, detune: 0.18, volume: 0.45, voices: 3 },
    bite: { files: ["bite.ogg"], throttle: 0.08, detune: 0.15, volume: 0.6, voices: 3 },
    hop: { files: ["hop.ogg"], throttle: 0.2, detune: 0.08, volume: 0.6, voices: 2 },
    lunatic: { files: ["lunatic.ogg"], throttle: 0.15, detune: 0.06, volume: 0.5, voices: 2 }
  };

  let ctx = null, master = null, sfxGain = null, bgmGain = null;
  let bgmEl = null, bgmNode = null, bgmUrl = null;
  const DEFAULT_VOLUME = 0.75;
  let muted = false, volume = DEFAULT_VOLUME, loadPromise = null;
  const buffers = {};
  const lastAt = {};
  const voices = {};
  // Local file previews cannot fetch buffers. Some WebKit ports only expose HTML audio.
  const useMediaEffects = !(window.AudioContext || window.webkitAudioContext) || window.location?.protocol === "file:";
  const mediaVoices = [];
  let nextVoice = 0;

  try { muted = localStorage.getItem(STORE_MUTE) === "1"; } catch {}
  try {
    const raw = localStorage.getItem(STORE_VOL);
    const saved = Number(raw);
    if (raw !== null && raw !== "" && Number.isFinite(saved) && saved >= 0 && saved <= 1) volume = saved;
  } catch {}

  function now() { return ctx ? ctx.currentTime : performance.now() / 1000; }

  function applyGain() {
    for (const slot of mediaVoices) {
      if (slot.priming) continue;
      slot.audio.muted = muted || volume === 0;
      slot.audio.volume = volume * slot.level;
    }
    if (!master) return;
    master.gain.value = muted ? 0 : volume;
  }

  function syncMuteUi() {
    const button = document.getElementById?.("sfxMute");
    if (!button) return;
    const off = muted || volume === 0;
    button.setAttribute("aria-pressed", String(off));
    button.textContent = off ? "音效 關" : "音效 開";
    button.title = off ? "開啟音效" : "關閉音效";
  }

  function remember() {
    try { localStorage.setItem(STORE_MUTE, muted ? "1" : "0"); } catch {}
    try { localStorage.setItem(STORE_VOL, String(volume)); } catch {}
  }

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      // Keep effects on the media playback route even when BGM is switched off.
      try { if (window.navigator?.audioSession) window.navigator.audioSession.type = "playback"; } catch {}
      ctx = new AC();
      master = ctx.createGain();
      sfxGain = ctx.createGain();
      bgmGain = ctx.createGain();
      sfxGain.connect(master);
      bgmGain.connect(master);
      master.connect(ctx.destination);
      applyGain();
      ctx.onstatechange = () => { if (ctx.state === "running") stopListening(); else listen(); };
    }
    return ctx;
  }

  function allFiles() {
    const names = new Set();
    for (const def of Object.values(SOUNDS)) for (const file of def.files) names.add(file);
    return [...names];
  }

  // Ogg 解不開（較舊的 iPhone／iPad Safari）就改抓同名 .m4a（AAC），之後全部直接用 .m4a。
  const probe = new Audio();
  const preferM4a = probe.canPlayType && !probe.canPlayType('audio/ogg; codecs="vorbis"');
  async function decodeOne(name) {
    const res = await fetch(BASE + name);
    if (!res.ok) throw new Error("sfx missing: " + name);
    const data = await res.arrayBuffer();
    return ctx.decodeAudioData(data.slice(0));
  }
  async function decodeFile(file) {
    const m4a = file.replace(/\.ogg$/, ".m4a");
    const [first, fallback] = preferM4a ? [m4a, file] : [file, m4a];
    try {
      return await decodeOne(first);
    } catch {
      return decodeOne(fallback);
    }
  }

  function load() {
    if (useMediaEffects) return Promise.resolve(true);
    if (loadPromise) return loadPromise;
    if (!ensure()) {
      loadPromise = Promise.resolve(false);
      return loadPromise;
    }
    loadPromise = Promise.all(allFiles().map(async file => {
      if (buffers[file]) return;
      buffers[file] = await decodeFile(file);
    })).then(() => true).catch(err => {
      console.warn("FoglineAudio sfx load failed", err);
      loadPromise = null;
      return false;
    });
    return loadPromise;
  }

  function stopVoice(entry) {
    try { entry.source.stop(); } catch {}
    entry.ended = true;
  }

  function primeMedia() {
    while (mediaVoices.length < 4) {
      const audio = new Audio();
      audio.preload = "auto";
      mediaVoices.push({ audio, ready: false, priming: false, level: 1 });
    }
    for (const slot of mediaVoices) {
      if (slot.ready || slot.priming) continue;
      const audio = slot.audio;
      slot.priming = true;
      audio.muted = true;
      audio.src = BASE + (preferM4a ? "hit.m4a" : "hit.ogg");
      audio.play().then(() => {
        if (slot.priming) audio.pause();
        slot.ready = true;
      }).catch(() => {}).finally(() => { slot.priming = false; });
    }
  }

  function playMedia(file, level, rate) {
    const slot = mediaVoices.find(v => v.ready && (v.audio.paused || v.audio.ended)) ||
      mediaVoices[nextVoice++ % mediaVoices.length];
    if (!slot) return false;
    const audio = slot.audio;
    slot.priming = false;
    slot.level = level;
    audio.src = BASE + (preferM4a ? file.replace(/\.ogg$/, ".m4a") : file);
    audio.volume = volume * level;
    audio.muted = false;
    audio.playbackRate = rate;
    audio.play().then(() => { slot.ready = true; }).catch(err => {
      if (err.name === "NotAllowedError") { slot.ready = false; listen(); }
    });
    return true;
  }

  function play(name, opts = {}) {
    const def = SOUNDS[name];
    if (!def || muted || volume === 0 || document.hidden) return false;
    if (useMediaEffects ? !mediaVoices.length : ctx?.state !== "running") return false;
    const t = now();
    const throttle = opts.throttle ?? def.throttle;
    if (t - (lastAt[name] || -99) < throttle) return false;
    lastAt[name] = t;
    const file = def.files[Math.floor(Math.random() * def.files.length)];
    const detune = opts.detune ?? def.detune ?? 0;
    const rate = Math.max(0.5, Math.min(2, (opts.rate ?? 1) * (1 + (Math.random() * 2 - 1) * detune)));
    const level = Math.max(0, Math.min(1, opts.volume ?? def.volume ?? 1));
    if (useMediaEffects) return playMedia(file, level, rate);
    const buf = buffers[file];
    if (!buf) { load(); return false; }
    const list = voices[name] || (voices[name] = []);
    const live = list.filter(v => !v.ended);
    const limit = def.voices ?? 4;
    if (live.length >= limit) stopVoice(live[0]);
    voices[name] = list.filter(v => !v.ended);
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(gain).connect(sfxGain);
    const entry = { source, ended: false };
    source.onended = () => { entry.ended = true; };
    try { source.start(); } catch { return false; }
    voices[name].push(entry);
    return true;
  }

  // Fallback BGM，只在尚未有 audio-manager.js 時使用；既有 playBgm 不會被覆蓋。
  function stopBgmFallback() {
    if (bgmEl) {
      try { bgmEl.pause(); } catch {}
      bgmEl.removeAttribute("src");
      try { bgmEl.load(); } catch {}
      bgmEl = null;
    }
    bgmNode = null;
    bgmUrl = null;
  }

  function playBgmFallback(url, opts = {}) {
    if (!url) return false;
    if (!ensure()) return false;
    const loop = opts.loop !== false;
    const level = opts.volume ?? 0.45;
    if (bgmEl && bgmUrl === url) {
      bgmEl.loop = loop;
      bgmGain.gain.value = level;
      if (bgmEl.paused) bgmEl.play().catch(() => {});
      return true;
    }
    stopBgmFallback();
    bgmUrl = url;
    bgmEl = new Audio(url);
    bgmEl.loop = loop;
    bgmEl.preload = "auto";
    try { bgmNode = ctx.createMediaElementSource(bgmEl); } catch {
      bgmEl = null;
      bgmUrl = null;
      return false;
    }
    bgmNode.connect(bgmGain);
    bgmGain.gain.value = level;
    bgmEl.play().catch(() => {});
    return true;
  }

  function setSfxMuted(next) {
    muted = Boolean(next);
    if (!muted && volume === 0) volume = DEFAULT_VOLUME;
    applyGain();
    remember();
    syncMuteUi();
    return muted;
  }

  function toggleSfxMute() { return setSfxMuted(!(muted || volume === 0)); }

  function setSfxVolume(next) {
    volume = Math.max(0, Math.min(1, Number(next) || 0));
    applyGain();
    remember();
    syncMuteUi();
    return volume;
  }

  function unlock() {
    if (muted || volume === 0 || document.hidden) return;
    if (useMediaEffects) { primeMedia(); return; }
    if (!ensure()) return;
    if (ctx.state === "suspended" || ctx.state === "interrupted") {
      ctx.resume().catch(listen);
    }
    load();
  }

  function bindUi() {
    syncMuteUi();
    const button = document.getElementById?.("sfxMute");
    if (button && !button.dataset.bound) {
      button.dataset.bound = "1";
      button.addEventListener("click", event => {
        event.preventDefault();
        toggleSfxMute();
        unlock();
      });
    }
  }

  // iOS Safari 只在 touchend／click 中允許 AudioContext 開始出聲（pointerdown、touchstart 不算），
  // 也可能在來電或切換 App 後變成 suspended／interrupted，所以一直監聽到真的 running 為止，之後再暫停時也會重新接上。
  const GESTURES = ["touchend", "click", "pointerup", "keydown"];
  let listening = false;
  function onGesture() {
    unlock();
    if (ctx?.state === "running" || (mediaVoices.length && mediaVoices.every(v => v.ready))) stopListening();
  }
  function listen() {
    if (listening || typeof window === "undefined") return;
    listening = true;
    for (const type of GESTURES) window.addEventListener(type, onGesture, true);
  }
  function stopListening() {
    if (!listening) return;
    listening = false;
    for (const type of GESTURES) window.removeEventListener(type, onGesture, true);
  }

  if (typeof window !== "undefined") {
    listen();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) for (const slot of mediaVoices) slot.audio.pause();
      if (!ctx) return;
      if (document.hidden) {
        for (const list of Object.values(voices)) for (const voice of list) if (!voice.ended) stopVoice(voice);
      } else unlock();
    });
    window.addEventListener("pageshow", () => { if (ctx) unlock(); });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindUi);
    else bindUi();
  }

  const sfxApi = {
    play,
    toggleSfxMute,
    setSfxMuted,
    setSfxVolume,
    isSfxMuted: () => muted,
    getSfxVolume: () => volume,
    unlockSfx: unlock,
    loadSfx: load,
    sounds: SOUNDS
  };

  const host = (typeof FoglineAudio === "object" && FoglineAudio) ? FoglineAudio : {};
  if (typeof host.playBgm !== "function") {
    sfxApi.playBgm = playBgmFallback;
    sfxApi.stopBgm = stopBgmFallback;
  }
  Object.assign(host, sfxApi);
  if (typeof FoglineAudio !== "object") {
    if (typeof window !== "undefined") window.FoglineAudio = host;
    if (typeof globalThis !== "undefined") globalThis.FoglineAudio = host;
  }
})();
