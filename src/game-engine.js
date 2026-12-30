/* MapleClassicIdle (v0.7.6) — 2007년 빅뱅 이전 메이플스토리 표도(나이트로드) 스탠드얼론 엔진 */
(() => {
  "use strict";

  const DATA = window.MAPLE_DATA;
  const R = window.MAPLE_RULES;
  const Q = window.MAPLE_QUESTS;
  const L = window.MAPLE_LOOT;
  const Chat = window.MAPLE_CHAT;
  const Market = window.MAPLE_MARKET, Celebration = window.MAPLE_CELEBRATION, Appearance = window.MAPLE_APPEARANCE;
  const damageText = window.MAPLE_DAMAGE.format;
  const RAW_ASSETS = window.__MAPLE_ASSETS__ || {};
  const SAVE_KEY = "maple_classic_idle_nl_v2";

  // ===================== NUMBER & UTILITY HELPERS =====================
  function fmt(n) {
    if (!Number.isFinite(n)) return "0";
    n = Math.floor(n);
    if (n < 10000) return n.toLocaleString("ko-KR");
    if (n < 100000000) return (n / 10000).toFixed(n < 100000 ? 1 : 0) + "만";
    if (n < 1000000000000) return (n / 100000000).toFixed(n < 1000000000 ? 2 : 1) + "억";
    return (n / 1000000000000).toFixed(2) + "조";
  }

  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
  function rand(min, max) { return min + Math.random() * (max - min); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function $(id) { return document.getElementById(id); }

  function expForLevel(lv) {
    if (lv < 10) return Math.round(32 * Math.pow(lv, 1.38));
    if (lv < 30) return Math.round(62 * Math.pow(lv, 1.54));
    if (lv < 70) return Math.round(45 * Math.pow(lv, 1.80));
    if (lv < 120) return Math.round(32 * Math.pow(lv, 2.02));
    return Math.round(28 * Math.pow(lv, 2.18));
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    logLine(msg);
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2500);
  }

  // ===================== LAZY ON-DEMAND IMAGE CACHE =====================
  const _cache = {
    damage: {},
    effects: {},
    skills: {},
    char: {},
    mobs: {},
    maps: {},
    stars: {},
  };

  function makeImg(src) {
    if (!src) return null;
    const im = new Image();
    im.decoding = "async";
    im.src = src;
    return im;
  }

  function getDamageSprite(setName,key,quality=state?.dmgQuality||"retro") {
    let raw;
    if(key==="effect")raw=RAW_ASSETS.damage?.[setName]?.[key];
    else if(quality==="hd")raw=window.MAPLE_DAMAGE_HD?.[setName]?.[key];
    else if(/^\d$/.test(key)){
      // Larger original digit variant, already present in the user's game.
      // Preserve its chunky contour and authentic gradient.
      const orig=RAW_ASSETS.damage?.[setName.replace(/0$/,"1")]?.[key]||RAW_ASSETS.damage?.[setName]?.[key];
      if(orig)raw={...orig,w:orig.w*.87,h:orig.h*.87};
    }else raw=window.MAPLE_DAMAGE_CLASSIC_UNITS?.[setName]?.[key];
    raw=raw||RAW_ASSETS.damage?.[setName]?.[key]||window.MAPLE_DAMAGE_UNITS?.[setName]?.[key];
    if(!raw)return null;
    const ck=quality+":"+setName+":"+key;
    if(!_cache.damage[ck])_cache.damage[ck]={...raw,img:makeImg(raw.src)};
    return _cache.damage[ck];
  }

  function getEffectSheet(key) {
    const raw = RAW_ASSETS.effects?.[key];
    if (!raw) return null;
    if (!_cache.effects[key]) _cache.effects[key] = { ...raw, img: makeImg(raw.src) };
    return _cache.effects[key];
  }

  function getSkillIcon(id) {
    return RAW_ASSETS.skills?.[id]?.icon || "";
  }

  function getSkillSheet(id, part) {
    const raw = RAW_ASSETS.skills?.[id]?.[part];
    if (!raw || !raw.src) return null;
    const ck = `${id}:${part}`;
    if (!_cache.skills[ck]) _cache.skills[ck] = { ...raw, img: makeImg(raw.src) };
    return _cache.skills[ck];
  }

  function getStarBullet(starId) {
    const raw = RAW_ASSETS.stars?.[starId] || RAW_ASSETS.stars?.["2070000"];
    if (!raw || !raw.src) return null;
    const key = RAW_ASSETS.stars?.[starId] ? starId : "2070000";
    if (!_cache.stars[key]) _cache.stars[key] = { ...raw, img: makeImg(raw.src) };
    return _cache.stars[key];
  }

  function getActiveCharKey() {
    if (state.jobTier === 0) {
      return state.equippedWeapon === "1312004" ? "job0_axe" : "job0_sword";
    }
    return DATA.JOBS[state.jobTier].key;
  }

  function getCharSheet(jobKey, anim) {
    const rawPack = RAW_ASSETS.char?.[jobKey] || RAW_ASSETS.char?.job0_sword || RAW_ASSETS.char?.job1;
    const raw = rawPack?.[anim] || rawPack?.stand1;
    if (!raw || !raw.src) return null;
    const ck = `${jobKey}:${anim}`;
    if (!_cache.char[ck]) _cache.char[ck] = { ...raw, img: makeImg(raw.src) };
    return _cache.char[ck];
  }

  function getMobSheet(mobId, anim) {
    const rawPack = RAW_ASSETS.mobs?.[mobId];
    if (!rawPack) return null;
    const key = rawPack[anim] ? anim : "stand";
    const raw = rawPack[key];
    if (!raw || !raw.src) return null;
    const ck = `${mobId}:${key}`;
    if (!_cache.mobs[ck]) _cache.mobs[ck] = { ...raw, img: makeImg(raw.src) };
    return _cache.mobs[ck];
  }

  function getMapEntry(mapId) {
    const raw = RAW_ASSETS.maps?.[mapId];
    if (!raw) return null;
    if (typeof raw === "string") {
      if (!_cache.maps[mapId]) _cache.maps[mapId] = { src: raw, w: 840, h: 300, gy: 254, img: makeImg(raw) };
      return _cache.maps[mapId];
    }
    if (!_cache.maps[mapId]) _cache.maps[mapId] = { ...raw, img: makeImg(raw.src) };
    return _cache.maps[mapId];
  }

  function getMapImg(mapId) { return getMapEntry(mapId)?.img || null; }
  // The bundled first mentor uses an opaque red color key around the sprite.
  // Convert once for display, leaving the original asset pack untouched.
  const portraits = {};
  function getNpcSrc(id) { return portraits[id] || RAW_ASSETS.npcs?.[id] || ""; }
  function prepareMentor() {
    const id = "1052001", raw = getNpcSrc(id);
    if (!raw) return;
    const img = new Image();
    img.onload = () => {
      const surface = document.createElement("canvas");
      surface.width = img.naturalWidth;
      surface.height = img.naturalHeight;
      const g = surface.getContext("2d");
      g.drawImage(img, 0, 0);
      const pixels = g.getImageData(0, 0, surface.width, surface.height);
      const rgba = pixels.data;
      for (let i = 0; i < rgba.length; i += 4) {
        if (rgba[i] === 255 && rgba[i + 1] === 0 && rgba[i + 2] === 0) rgba[i + 3] = 0;
      }
      g.putImageData(pixels, 0, 0);
      portraits[id] = surface.toDataURL();
      document.querySelectorAll(".mentor img, .npc-box img").forEach(el => {
        if (el.src === raw) el.src = portraits[id];
      });
    };
    img.src = raw;
  }
  function getItemSrc(id) { return RAW_ASSETS.items?.[id] || ""; }
  const _itemImgs = {};
  function getItemImg(id) {
    if (!_itemImgs[id]) {
      const src = getItemSrc(id);
      if (src) _itemImgs[id] = makeImg(src);
    }
    return _itemImgs[id] || null;
  }

  function prewarmCurrentStage() {
    const st = getStage();
    getMapImg(st.mapId);
    for (const m of st.mobs) getMobSheet(m.id, "stand");
    const ck = getActiveCharKey();
    getCharSheet(ck, "stand1");
    getCharSheet(ck, "swingO1");
    if (state.jobTier === 0) getCharSheet(ck, "walk1");
    if (state.equippedStar) getStarBullet(state.equippedStar);
    for (let i = 0; i < 10; i++) {
      getDamageSprite("NoRed0", String(i));
      getDamageSprite("NoCri0", String(i));
      getDamageSprite("NoViolet0", String(i));
    }
    getDamageSprite("NoCri1", "effect");
    for(const set of ["NoRed0","NoCri0","NoViolet0"])for(const key of Object.keys(window.MAPLE_DAMAGE_UNITS[set]))getDamageSprite(set,key);
  }

  // ===================== AUDIO: REAL 2007 BGM + REAL WZ WEB AUDIO SFX =====================
  let userInteracted = false;
  let audioCtx = null;
  let sfxGain = null;
  let audioUnlockedSilent = false;
  const _sfxBuffers = {};
  const _sfxDecoding = {};
  const _sfxLastPlay = {};

  const bgmAudio = new Audio();
  bgmAudio.loop = true;
  bgmAudio.preload = "auto";
  bgmAudio.volume = 0.34;
  let currentBgmKey = null;
  let currentBgmUrl = null;
  let bgmPlaying = false;

  function updateBgmPill() {
    const pill = $("bgmHintPill");
    const btn = $("btnBgm");
    if (btn) btn.setAttribute("aria-pressed",String(state.bgm));
    if (!pill) return;
    if (!RAW_ASSETS.bgm || Object.keys(RAW_ASSETS.bgm).length === 0) {
      pill.classList.add("hidden");
      return;
    }
    pill.classList.remove("hidden");
    if (!state.bgm) pill.textContent = "♪ BGM 끔";
    else if (!userInteracted || !bgmPlaying) pill.textContent = "♪ BGM 켜기";
    else pill.textContent = `♪ ${RAW_ASSETS.bgm[currentBgmKey]?.title || currentBgmKey || ""}`;
  }

  function b64ToBlobUrl(b64, mime = "audio/mpeg") {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  }

  function b64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function desiredBgmKey() {
    if (activeBoss) return RAW_ASSETS.bgm?.boss ? "boss" : (getStage().bgmKey || "henesys_hg");
    const k = getStage().bgmKey || "henesys_hg";
    return RAW_ASSETS.bgm?.[k] ? k : (Object.keys(RAW_ASSETS.bgm || {})[0] || null);
  }

  function syncBgm(forcePlay = false) {
    if (!state.bgm) {
      bgmAudio.pause();
      bgmPlaying = false;
      updateBgmPill();
      return;
    }
    if (!userInteracted && !forcePlay) { updateBgmPill(); return; }
    const key = desiredBgmKey();
    if (!key || !RAW_ASSETS.bgm?.[key]?.b64) { updateBgmPill(); return; }
    if (currentBgmKey !== key || !currentBgmUrl) {
      try {
        const oldUrl = currentBgmUrl;
        const nextUrl = b64ToBlobUrl(RAW_ASSETS.bgm[key].b64, "audio/mpeg");
        currentBgmKey = key;
        currentBgmUrl = nextUrl;
        bgmAudio.src = nextUrl;
        bgmAudio.loop = true;
        bgmAudio.volume = 0.34;
        if (oldUrl) setTimeout(() => { try { URL.revokeObjectURL(oldUrl); } catch {} }, 400);
      } catch {
        updateBgmPill();
        return;
      }
    }
    const p = bgmAudio.play();
    if (p && typeof p.then === "function") {
      p.then(() => { bgmPlaying = true; updateBgmPill(); }).catch(() => { bgmPlaying = false; updateBgmPill(); });
    } else {
      bgmPlaying = true; updateBgmPill();
    }
  }

  function ensureAudio() {
    if (!state.sound || !userInteracted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtx = new AC();
        sfxGain = audioCtx.createGain();
        sfxGain.gain.value = 0.78;
        sfxGain.connect(audioCtx.destination);
      }
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function decodeSfxKey(key) {
    if (_sfxBuffers[key]) return Promise.resolve(_sfxBuffers[key]);
    if (_sfxDecoding[key]) return _sfxDecoding[key];
    const b64 = RAW_ASSETS.sfx?.[key];
    const c = ensureAudio();
    if (!b64 || !c) return Promise.resolve(null);
    let ab;
    try { ab = b64ToArrayBuffer(b64); } catch { return Promise.resolve(null); }
    const p = new Promise((resolve) => {
      try {
        const ret = c.decodeAudioData(
          ab.slice(0),
          (buf) => { _sfxBuffers[key] = buf; delete _sfxDecoding[key]; resolve(buf); },
          () => { delete _sfxDecoding[key]; resolve(null); }
        );
        if (ret && typeof ret.catch === "function") ret.catch(() => { delete _sfxDecoding[key]; resolve(null); });
      } catch {
        delete _sfxDecoding[key];
        resolve(null);
      }
    });
    _sfxDecoding[key] = p;
    return p;
  }

  function prewarmSfx() {
    if (!state.sound || !userInteracted || !RAW_ASSETS.sfx) return;
    const keys = new Set(["s_4001344", "meso", "levelUp", "mobHit", "click", "scrollOk", "scrollFail"]);
    if (state.jobTier === 0) {
      keys.add("swordSwing");
      keys.add("axeSwing");
      keys.add("s_0001000");
    }
    for (const s of DATA.SKILLS) {
      if (skillLv(s.id) > 0 && RAW_ASSETS.sfx[`s_${s.id}`]) keys.add(`s_${s.id}`);
    }
    if (skillLv("4121007") > 0) keys.add("s_4121007_hit");
    if (skillLv("4121003") > 0) keys.add("s_4121003_hit");
    if (skillLv("4111006") > 0) keys.add("s_4111006");
    for (const k of keys) {
      if (RAW_ASSETS.sfx[k] && !_sfxBuffers[k]) decodeSfxKey(k);
    }
  }

  function unlockAudio() {
    if (!userInteracted) userInteracted = true;
    if (state.sound) {
      const c = ensureAudio();
      if (c && !audioUnlockedSilent) {
        audioUnlockedSilent = true;
        try {
          const buf = c.createBuffer(1, 1, 22050);
          const src = c.createBufferSource();
          src.buffer = buf;
          src.connect(c.destination);
          src.start(0);
        } catch {}
      }
      prewarmSfx();
    }
    if (state.bgm && !bgmPlaying) syncBgm(true);
  }

  function playTone(freq1, freq2, dur, type = "triangle", gainPeak = 0.045) {
    const c = ensureAudio();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq1, now);
    if (freq2 !== freq1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq2), now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playBuffer(buf, vol = 0.85, jitter = false) {
    const c = ensureAudio();
    if (!c || !buf) return;
    try {
      const src = c.createBufferSource();
      src.buffer = buf;
      if (jitter) src.playbackRate.value = rand(0.96, 1.04);
      const g = c.createGain();
      g.gain.value = vol;
      src.connect(g);
      g.connect(sfxGain || c.destination);
      src.start(0);
    } catch {}
  }

  function playRealSfx(key, opts = {}) {
    if (!state.sound || !userInteracted) return;
    const { vol = 0.85, minGapMs = 65, jitter = false, fallback = null } = opts;
    const nowMs = performance.now();
    if (minGapMs > 0 && nowMs - (_sfxLastPlay[key] || 0) < minGapMs) return;
    _sfxLastPlay[key] = nowMs;
    const cached = _sfxBuffers[key];
    if (cached) { playBuffer(cached, vol, jitter); return; }
    if (RAW_ASSETS.sfx?.[key]) {
      const reqTs = nowMs;
      decodeSfxKey(key).then((buf) => {
        if (buf && state.sound && performance.now() - reqTs < 350) playBuffer(buf, vol, jitter);
      });
      return;
    }
    if (typeof fallback === "function") fallback();
  }

  // Two short, dry transients rather than a full sample for each projectile.
  // Reuse their PCM buffers so rapid throws do not keep spawning oscillators.
  const ticks = [];
  function tickSound(index) {
    const c = ensureAudio();
    if (!c) return;
    const k = index % 3;
    if (!ticks[k]) {
      const buffer = c.createBuffer(1, Math.round(c.sampleRate * .061), c.sampleRate);
      const out = buffer.getChannelData(0);
      const pitch = [1140, 860, 980][k];
      let seed = 71;
      for (let i = 0; i < out.length; i++) {
        const t = i / c.sampleRate;
        seed = (seed * 16807) % 2147483647;
        const wood = Math.sin(2*Math.PI*pitch*t) + .42*Math.sin(2*Math.PI*pitch*1.77*t);
        const snap = (seed/1073741824 - 1) * Math.exp(-t*365);
        out[i] = Math.min(1,t*3000) * (.48*wood*Math.exp(-t*97) + .45*snap);
      }
      ticks[k] = buffer;
    }
    playBuffer(ticks[k], [0.60,0.70,0.54][k]);
  }

  let uiClickSource=null,uiClickTicket=0;
  function stopUiClick(){uiClickTicket++;if(uiClickSource){try{uiClickSource.stop();}catch{}uiClickSource=null;}}
  function playUiClick(){
    if(!state.sound||!userInteracted)return;
    stopUiClick();
    const ticket=uiClickTicket,req=performance.now(),c=ensureAudio();
    if(!c)return;
    const start=buf=>{
      if(!buf||!state.sound||ticket!==uiClickTicket||performance.now()-req>350)return;
      try{
        const src=c.createBufferSource(),g=c.createGain();
        src.buffer=buf;g.gain.value=.52;src.connect(g);g.connect(sfxGain||c.destination);
        uiClickSource=src;src.onended=()=>{if(uiClickSource===src)uiClickSource=null;try{src.disconnect();g.disconnect();}catch{}};
        src.start(0);
      }catch{}
    };
    if(_sfxBuffers.click)start(_sfxBuffers.click);
    else if(RAW_ASSETS.sfx?.click)decodeSfxKey("click").then(start);
    else playTone(620,420,.05,"triangle",.02);
  }

  const SFX = {
    skill: (skillId, vol = 0.84) => playRealSfx(`s_${skillId}`, {
      vol, minGapMs: 70, jitter: true,
      fallback: () => playTone(620, 280, 0.07, "triangle", 0.025),
    }),
    skillHit: (skillId) => {
      const hitKey = `s_${skillId}_hit`;
      if (RAW_ASSETS.sfx?.[hitKey]) playRealSfx(hitKey, { vol: 0.65, minGapMs: 110, jitter: true });
      else playRealSfx("mobHit", { vol: 0.30, minGapMs: 150, jitter: true });
    },
    flashJump: () => playRealSfx("s_4111006", { vol: 0.68, minGapMs: 160 }),
    meso: () => playRealSfx("meso", { vol: 0.16, minGapMs: 320, jitter: true, fallback: () => playTone(1320, 1760, 0.08, "sine", 0.022) }),
    scrollOk: () => playRealSfx("scrollOk", { vol: 0.85, minGapMs: 100, fallback: () => { playTone(523, 784, 0.16, "triangle", 0.048); setTimeout(() => playTone(1046, 1318, 0.22, "triangle", 0.048), 90); } }),
    scrollFail: () => playRealSfx("scrollFail", { vol: 0.85, minGapMs: 100, fallback: () => playTone(260, 120, 0.22, "sawtooth", 0.032) }),
    levelUp: () => playRealSfx("levelUp", { vol: 0.95, minGapMs: 400, fallback: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, f * 1.02, 0.18, "triangle", 0.05), i * 85)) }),
    jobUp: () => playRealSfx("jobUp", { vol: 0.95, minGapMs: 500, fallback: () => [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, f, 0.26, "triangle", 0.055), i * 95)) }),
    rebirth: () => {
      playRealSfx("jobUp", { vol: 0.95, minGapMs: 0 });
      setTimeout(() => playRealSfx("levelUp", { vol: 0.75, minGapMs: 0 }), 220);
    },
    click: playUiClick,
    melee: (kind = "sword") => playRealSfx(kind === "axe" ? "axeSwing" : "swordSwing", {
      vol: 0.78, minGapMs: 80, jitter: true, fallback: () => playTone(320, 140, 0.09, "triangle", 0.03),
    }),
  };

  // ===================== DEFAULT STATE =====================
  function freshRunState(blessings = {}, prevRebirth = 0, prevCrystals = 0, statsKeep = {}, prevRebirthBonus = {}, prevStars = {}) {
    const prodigy = blessings.prodigy || 0;
    const memory = blessings.memory || 0;
    const startLv = 1 + prodigy * 2;
    const startSp = prodigy * 2;
    const startMeso = memory > 0 ? Math.floor(250 * Math.pow(2.2, memory)) : 0;
    const keptStars = prevStars && typeof prevStars === "object" ? { ...prevStars } : {};
    return {
      ...extraState(), runStart: startLv, nickname:statsKeep.nickname||"", schema:6,
      level: startLv,
      exp: 0,
      jobTier: 0,
      meso: startMeso,
      sp: startSp,
      stageIndex: 0,
      stageKills: 0,
      maxStageUnlocked: 0,
      autoBoss: false,
      difficulty: 0, records: {}, challenges: {},
      runBossKills: 0,
      upgrades: { luk: 0, att: 0, dex: 0, haste: 0, crit: 0, meso: 0, exp: 0 },
      skills: {},
      ownedWeapons: ["1302000", "1312004"],
      equippedWeapon: "1302000",
      ownedArmors: [],
      equippedHat: null,
      equippedRobe: null,
      equippedGlove: null,
      equippedCape: null,
      ownedStars: keptStars,
      equippedStar: statsKeep.equippedStar && keptStars[statsKeep.equippedStar] ? statsKeep.equippedStar : null,
      newStarAlert: false,
      scrolls: {},
      rebirthCount: prevRebirth,
      rebirthCrystals: prevCrystals,
      rebirthBonus: {
        dmgPct: prevRebirthBonus?.dmgPct || 0,
        attPct: prevRebirthBonus?.attPct || 0,
        expPct: prevRebirthBonus?.expPct || 0,
        mesoPct: prevRebirthBonus?.mesoPct || 0,
      },
      blessings: {
        shadowBook: blessings.shadowBook || 0,
        chrono: blessings.chrono || 0,
        mapleLeaf: blessings.mapleLeaf || 0,
        prodigy: blessings.prodigy || 0,
        starSeeker: blessings.starSeeker || 0,
        memory: blessings.memory || 0,
      },
      maxDamage: statsKeep.maxDamage || 0,
      totalKills: statsKeep.totalKills || 0,
      bossKills: statsKeep.bossKills || 0,
      sound: statsKeep.sound !== undefined ? statsKeep.sound : true,
      bgm: statsKeep.bgm !== undefined ? statsKeep.bgm : true,
      dmgSkin: statsKeep.dmgSkin || "classic",
      bagLayout:statsKeep.bagLayout==="list"?"list":"grid",
      dmgFormat:["brief","minimal","full"].includes(statsKeep.dmgFormat)?statsKeep.dmgFormat:"brief",
      dmgQuality:statsKeep.dmgQuality==="hd"?"hd":"retro",dmgScale:[.75,.9,1,1.15].includes(statsKeep.dmgScale)?statsKeep.dmgScale:.9,
      buyQty: 1,
      activeTab: "stats",
    };
  }

  let state = freshRunState();
  let lastSavedAt = 0;

  // ===================== RUNTIME COMBAT STATE =====================
  let canvas, ctx, canvasWrap, damageCanvas, damageCtx;
  let viewW = 390, viewH = 220;
  let groundY = 176;

  const player = {
    x: 82, y: 0, facing: 1,
    anim: "stand1", animTime: 0,
    attackTimer: 0.4, swingLock: 0,
    mp: 100, maxMp: 100, hp: 100, maxHp: 100,
    jumpCd: 4.0,
  };

  let mobs = [];
  let mobSeq = 1;
  let activeBoss = null;
  let bossReadyToasted = false;
  let dmgPopups = [];
  let vfxList = [];
  let starShots = [];
  let avengerShots = [];
  let starDrops = [];
  let slashArcs = [];
  let snailShots = [];
  let mesos = [];
  let skillCds = {};
  let buffs = {
    "4001003": 0, // Dark Sight
    "4101003": 0, // Claw Booster
    "4101004": 0, // Haste
    "4111001": 0, // Meso Up
    "4111002": 0, // Shadow Partner
    "4121000": 0, // Maple Warrior
  };
  let screenShake = 0;
  let screenFlash = 0;
  let hitHistory = [];
  let dpsWindow = [];
  let lastSkillName = "-";
  let levelUpEff = null;
  let jobUpEff = null;
  let pendingJobTier = null;
  let resetScrollConfirmId = null;

  // ===================== FORMULAS (2007 LUK/DEX/ATT CLAW & STAR) =====================
  function skillLv(id) { return state.skills[id] || 0; }

  // ---------- Expedition, loot & offline progression ----------
  const gear = [...DATA.WEAPONS, ...DATA.ARMORS].filter(item => item.cost > 0 && !item.dropOnly);
  const allItems=[...DATA.WEAPONS,...DATA.ARMORS,...DATA.THROWING_STARS];
  const itemById=Object.fromEntries(allItems.map(x=>[x.id,x]));
  const starIds=new Set(DATA.THROWING_STARS.map(x=>x.id));
  const isStar=x=>starIds.has(x?.id);
  const slotOf=x=>isStar(x)?"star":x.slot||"weapon";
  const slotFields={weapon:"equippedWeapon",hat:"equippedHat",robe:"equippedRobe",glove:"equippedGlove",cape:"equippedCape",star:"equippedStar"};
  const BAG_LIMIT=180;
  const inventory=()=>Object.values(state.lootBag||{});
  const entry=uid=>uid&&state.lootBag?.[uid]||null;
  const equippedEntry=slot=>entry(state.equipUids?.[slot]);
  const itemPic=id=>{
    const item=itemById[id];if(!item?.dropOnly)return getItemSrc(id);
    const c=["#b6d0d4","#cfaa78","#51b76f","#898be7","#a18bca","#aeeeff","#562a72","#e66f5b","#e9b83e"][item.sourceStage];
    const path=item.sourceStage===0?"M3 10H5V7H10V4H14V7H19V10H21V15H3Z M8 16H16V18H8Z":item.slot==="glove"?"M4 5H8V11H10V3H13V10H15V4H18V13H21V19H17V22H8V19H4Z":item.slot==="cape"?"M8 3H16V7H19L22 21H2L5 7H8Z":item.slot==="robe"?"M8 3H16L22 8L18 13L16 11L19 22H5L8 11L6 13L2 8Z":item.weaponType==="claw"?"M4 14L6 20H15L20 11L23 3L17 8L14 4L12 12L8 7Z":"M5 7L8 3H16L19 7L22 15H18V20H6V15H2Z";
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" shape-rendering="crispEdges"><path d="'+path+'" fill="'+c+'" stroke="#26343e" stroke-width="1.5"/><path d="M8 9H14V11H8Z M8 12H11V14H8Z" fill="#fff" opacity=".65"/></svg>';
    return 'data:image/svg+xml,'+encodeURIComponent(svg);
  };
  const itemLabel=i=>L.rarities[i.rarity].name+" "+itemById[i.id].name;
  const eligibleItem=item=>!!item&&(isStar(item)?state.jobTier>=1:state.level>=item.reqLv&&state.jobTier>=(item.reqJob||0)&&!(item.maxJob===0&&state.jobTier>=1));
  const scoreRoll=i=>i.att+i.power+i.luk*.35+i.crit*.7+i.haste*.6+i.exp*.3+i.boss*.4+i.meso*.2;
  let collectionRef,collectionCount=0,offlineRare=[];
  function catalogCount(){if(collectionRef!==state.collection){collectionRef=state.collection;collectionCount=Object.keys(state.collection||{}).length;}return collectionCount;}
  function syncOwned(){
    const items=inventory();
    state.ownedWeapons=[...new Set(items.filter(i=>slotOf(itemById[i.id])==="weapon").map(i=>i.id))];
    state.ownedArmors=[...new Set(items.filter(i=>!isStar(i)&&slotOf(itemById[i.id])!=="weapon").map(i=>i.id))];
    for(const i of items)if(isStar(i)&&!state.ownedStars[i.id])state.ownedStars[i.id]=1;
    for(const [slot,field] of Object.entries(slotFields))state[field]=equippedEntry(slot)?.id||null;
    if(!state.equippedWeapon)state.equippedWeapon=state.jobTier?"1472000":"1302000";
  }
  function markKey(stage){return state.difficulty+":"+stage;}
  function markCount(stage){return state.huntMarks[markKey(stage)]||0;}
  function nextUid(){let uid;do{uid="i"+(++state.lootSeq);}while(entry(uid));return uid;}
  function addStarter(id){const item=itemById[id];if(!item)return null;const found=inventory().find(i=>i.id===id);if(found)return found;const i=L.starter(item,nextUid());state.lootBag[i.uid]=i;return i;}
  function normalizeInventory(){
    const valid=x=>x&&typeof x==="object"&&!Array.isArray(x);
    state.lootSeq=Math.max(0,Math.min(1e9,Math.floor(+state.lootSeq||0)));
    const raw=valid(state.lootBag)?Object.values(state.lootBag).slice(0,1000):[],old={...state.equipUids},clean={};
    for(const x of raw){const i=L.normalize(x,itemById[x?.id]);if(i&&/^i[0-9]{1,12}$/.test(i.uid)&&!Object.hasOwn(clean,i.uid))clean[i.uid]=i;}
    state.lootBag=clean;
    if(!raw.length)for(const id of [...state.ownedWeapons,...state.ownedArmors,...Object.keys(state.ownedStars)])addStarter(id);
    addStarter("1302000");addStarter("1312004");
    if(state.jobTier){addStarter("1472000");addStarter("2070000");}
    state.equipUids={};
    for(const [slot,field] of Object.entries(slotFields)){
      const existing=entry(old[slot]);
      const candidate=existing&&slotOf(itemById[existing.id])===slot&&(slot==="star"||eligibleItem(itemById[existing.id]))?existing:inventory().find(i=>i.id===state[field]&&slotOf(itemById[i.id])===slot&&eligibleItem(itemById[i.id]));
      if(candidate)state.equipUids[slot]=candidate.uid;
    }
    if(!equippedEntry("weapon"))state.equipUids.weapon=addStarter(state.jobTier?"1472000":"1302000").uid;
    if(state.jobTier&&!equippedEntry("star"))state.equipUids.star=addStarter("2070000").uid;
    if(!entry(state.inheritUid)||isStar(entry(state.inheritUid)))state.inheritUid=null;
    state.collection=valid(state.collection)?Object.fromEntries(Object.keys(state.collection).filter(k=>{const [id,r]=k.split(":");return Object.hasOwn(itemById,id)&&/^[0-5]$/.test(r)&&state.collection[k]===true;}).map(k=>[k,true])):{};
    state.powder=Math.max(0,Math.min(1e9,Math.floor(+state.powder||0)));
    state.scrollStock=Object.fromEntries(Object.keys(L.scrolls).map(k=>[k,Math.max(0,Math.min(100000,Math.floor(+state.scrollStock?.[k]||0)))]));
    state.huntMarks=Object.fromEntries(R.difficulties.flatMap((_,tier)=>DATA.STAGES.map((_,i)=>{const k=tier+":"+i;return [k,Math.max(0,Math.min(99999,Math.floor(+(state.huntMarks?.[k]??(tier===0?state.huntMarks?.[i]:0))||0)))];})));
    state.wishlist=Object.hasOwn(itemById,state.wishlist)?state.wishlist:null;
    state.autoSalvage=state.autoSalvage===true;
    state.bossTimes=Object.fromEntries(Object.entries(state.bossTimes||{}).filter(([k,v])=>/^[nch][0-8]$/.test(k)&&typeof v==="number"&&Number.isFinite(v)&&v>0&&v<=30));
    if(!entry(state.newestLoot))state.newestLoot=null;
    state.lockedLoot=Object.fromEntries(Object.keys(state.lockedLoot||{}).filter(uid=>entry(uid)&&state.lockedLoot[uid]===true).map(uid=>[uid,true]));
    state.gearPresets=Object.fromEntries(["crit","haste","boss","meso"].map(mode=>[mode,Object.fromEntries(Object.keys(slotFields).filter(slot=>{const i=entry(state.gearPresets?.[mode]?.[slot]);return i&&slotOf(itemById[i.id])===slot;}).map(slot=>[slot,state.gearPresets[mode][slot]]))]));
    state.market=Market.normalize(state.market);
    state.recentLoot=Celebration.normalizeHistory(state.recentLoot);
    state.titleId=Appearance.normalizeTitle(state);
    state.nickname=Chat.normalizeNickname(state.nickname)||"";
    syncOwned();
  }
  const modes = { hunt: "사냥", boss: "보스", farm: "파밍" };
  const bestiary = DATA.STAGES.flatMap(s => [...s.mobs, s.boss]);
  const trophies = [
    ["첫 투척", s => s.jobTier >= 1], ["수집가", s => Object.keys(s.ownedStars).length >= 5],
    ["토벌대", s => s.bossKills >= 100], ["새 출발", s => s.rebirthCount > 0],
    ["도장 사범", s => s.bestFloor >= 10], ["사냥의 달인", s => s.totalKills >= 10000]
  ];
  let boost = 0, nextAim = null, queuedSkill = null, repeatDelay = 0, slow = 0, seal = 0;
  let pausedAt = null, eventLog = [], lastPortrait = "", lastGoal = "", pendingReport = "";
  function extraState() {
    return {
      quests: Q.journal(), savedAt: Date.now(), runStart: 1, autoRepeat: false, lockMap: false, autoSell: true,
      preset: "hunt", disabled: { hunt: [], boss: [], farm: [] }, pinStar: false,
      clears: {}, autoClears: {}, quality: {}, surplus: 0, surplusMeso: 0, lootCount: 0,
      cards: {}, medals: [], bestFloor: 0, petExp: 0, pet: true, lastLoot: "",
      automation: {stats:false, skills:false, job:false, strategy:"growth"},
      starStrategy:"hunt", hardShards:0, careerRewards:0,
      lootBag:{},equipUids:{},lootSeq:0,collection:{},powder:0,scrollStock:{"100":0,"60":0,"10":0},
      inheritUid:null,wishlist:null,huntMarks:{},autoSalvage:false,newestLoot:null,dojoTime:0,bossTimes:{},
      market:Market.normalize(null), recentLoot:[], lockedLoot:{}, gearPresets:{}, titleId:null,
    };
  }
  function resetBattle() {
    autoTrial=false;autoTrialRetry=0;automationClock=0;
    nextAim = queuedSkill = null;
    repeatDelay = boost = slow = seal = 0;
    activeBoss = null;
    skillCds = {};
    Object.keys(buffs).forEach(id => buffs[id] = 0);
    const cs = getComputedStats();
    player.hp = player.maxHp = cs.maxHp;
    player.mp = player.maxMp = cs.maxMp;
    player.attackTimer = .3;
    dpsWindow = []; hitHistory = []; eventLog = [];
    starShots = []; vfxList = []; dmgPopups = []; mesos = [];
    player.anim = "stand1"; player.swingLock = 0; player.jumpCd = 0;
    player.x = 76; player.facing = 1;
    screenShake = screenFlash = 0; levelUpEff = jobUpEff = null;
    slashArcs = []; snailShots = []; avengerShots = []; starDrops = [];
    if ($("fieldLog")) $("fieldLog").replaceChildren();
  }
  function normalizeExtras() {
    const valid = x => x && typeof x === "object" && !Array.isArray(x);
    for (const key of ["clears","autoClears","quality","cards","scrolls","disabled"]) {
      if (!valid(state[key])) state[key] = {};
    }
    if (!R.available(state.difficulty, state.rebirthCount)) state.difficulty = 0;
    state.challenges = Object.fromEntries(challenges.flatMap((_,i) => {
      const time = state.challenges?.[i];
      return Number.isFinite(time) && time > 0 ? [[i,time]] : [];
    }));
    const records = valid(state.records) ? state.records : {};
    state.records = Object.fromEntries(R.milestones.filter(m => records[m.key] === true ||
      state.clears[m.key] === true || state.autoClears[m.key] > 0).map(m => [m.key,true]));
    for (const key of Object.keys(modes)) {
      if (!Array.isArray(state.disabled[key])) state.disabled[key] = [];
    }
    if (!Object.hasOwn(modes, state.preset)) state.preset = "hunt";
    if (!Array.isArray(state.medals)) state.medals = [];
    state.medals = trophies.map(([title]) => title).filter(t => state.medals.includes(t));
    state.ownedStars = Object.fromEntries(DATA.THROWING_STARS
      .map(x => [x.id, Math.max(0,Math.min(99999,Math.floor(+state.ownedStars[x.id]||0)))]).filter(([,n]) => n));
    state.runStart = Math.max(1, Math.floor(+state.runStart || 1));
    state.autoRepeat = !!state.autoRepeat && state.autoBoss;
    if (!["skills","stars","equip","job","rebirth","stats","book"].includes(state.activeTab)) state.activeTab = "stats";
    state.quests = Q.journal(state.quests);
    Q.observe(state);
    state.automation = {...{stats:false, skills:false, job:false, strategy:"growth"}, ...(valid(state.automation) ? state.automation : {})};
    for (const k of ["stats","skills","job"]) state.automation[k] = state.automation[k] === true;
    if (!["growth","hunt","boss"].includes(state.automation.strategy)) state.automation.strategy = "growth";
    if (!["hunt","boss","growth"].includes(state.starStrategy)) state.starStrategy = "hunt";
    state.hardShards = Math.max(0,Math.min(9,Math.floor(+state.hardShards || 0)));
    state.careerRewards = Math.max(0,Math.min(4,Math.floor(+state.careerRewards || 0)));
    normalizeInventory();
    if (!state.pinStar) wearStrongest();
  }
  function equipLoot(uid,manual=true){
    const i=entry(uid),item=itemById[i?.id];if(!eligibleItem(item))return false;
    const slot=slotOf(item);state.equipUids[slot]=uid;state[slotFields[slot]]=item.id;
    if(slot==="star"){if(manual)state.pinStar=true;getStarBullet(item.id);}
    if(slot==="weapon")prewarmCurrentStage();
    if(manual){state.newestLoot=null;showToast(itemLabel(i)+" 장착!");renderQuickslots();saveGame(true);updateHud();renderBottomTab();}
    return true;
  }
  function starInstance(id,uid){
    const chosen=entry(uid||state.equipUids?.star);
    if(chosen?.id===id)return chosen;
    return inventory().filter(i=>i.id===id).sort((a,b)=>scoreRoll(b)-scoreRoll(a))[0]||null;
  }
  function wearStrongest(){
    if(!state.jobTier||state.pinStar)return;
    const candidates=inventory().filter(isStar);
    const best=candidates.map(i=>({i,score:starScore(i.id,state.starStrategy,i.uid)})).sort((a,b)=>b.score-a.score)[0]?.i;
    if(best)equipLoot(best.uid,false);
  }
  function starEffect(id,equipped=state.equippedStar){return state.jobTier&&equipped===id?R.star(id,1).value/100:0;}
  function protectedLoot(i){
    return Object.values(state.equipUids).includes(i.uid)||state.inheritUid===i.uid||state.lockedLoot?.[i.uid]===true||
      Object.values(state.gearPresets||{}).some(p=>Object.values(p).includes(i.uid))||
      ["1302000","1312004","1472000","2070000"].includes(i.id)&&inventory().filter(x=>x.id===i.id).length===1;
  }
  function salvage(i,quiet=false){
    if(!i||protectedLoot(i))return false;
    const n=L.salvageValue(i);state.powder+=n;delete state.lootBag[i.uid];if(state.newestLoot===i.uid)state.newestLoot=null;
    if(!quiet){syncOwned();showToast("분해 완료 · 강화 가루 +"+n);saveGame(true);renderBottomTab();}
    return true;
  }
  function tailText(t){const p=t*100;return "상위 "+(p<.01?"0.01% 미만":p<1?p.toFixed(2)+"%":p.toFixed(1)+"%");}
  function overallDropRank(i) {
    const option=L.dropRank(i),source=String(i.source).match(/^\d+:([0-2]):([01])$/);
    if(!source)return option;
    const odds=L.rarityOdds(+source[1],source[2]==="1");
    const tail=Math.min(1,odds.slice(i.rarity+1).reduce((n,p)=>n+p,0)+odds[i.rarity]*option.tail);
    return {tail,perfect:option.perfect&&i.rarity===5,label:option.label};
  }
  function lootMetric(i){
    const item=itemById[i.id],slot=slotOf(item);
    if(slot==="star")return starScore(item.id,state.starStrategy,i.uid);
    const st=getComputedStats(state.equippedStar,{[slot]:i});
    return castDamage(st)/st.castInterval*(st.bossBonus**.25)*(st.expMult**.25);
  }
  function lootDelta(i){const old=equippedEntry(slotOf(itemById[i.id]));return old?comparison(lootMetric(i),lootMetric(old)):"신규 슬롯";}
  function receiveLoot(item,boss,quiet=false,dropX=player.x+70,stage=state.stageIndex){
    const i=L.rollItem(item,nextUid(),state.difficulty,boss,Math.random,[stage,state.difficulty,boss?1:0].join(":"));
    const wasSeen=!!state.ownedStars[item.id];
    if(isStar(item)){state.ownedStars[item.id]=Math.min(99999,(state.ownedStars[item.id]||0)+1);if(!wasSeen)state.newStarAlert=true;}
    state.lootCount++;const key=L.collectionKey(i);if(!state.collection[key])state.collection={...state.collection,[key]:true};
    const tail=overallDropRank(i).tail;
    const dropInfo={uid:i.uid,itemId:i.id,name:itemLabel(i),rarity:i.rarity,summary:detailAffix(i),source:DATA.STAGES[stage]?.name+" · "+difficulty().name+(boss?" 보스":" 일반"),tail,at:Date.now()};
    state.recentLoot=Celebration.addHistory(state.recentLoot,{...dropInfo,status:"dropped"});
    if(!quiet&&(i.rarity>=3||tail<=.01))Celebration.celebrate(canvasWrap,dropInfo);
    const list=inventory();
    if(state.autoSalvage&&i.rarity<=1&&list.some(x=>x.id===i.id&&scoreRoll(x)>=scoreRoll(i))){state.powder+=L.salvageValue(i);state.recentLoot=Celebration.patchHistory(state.recentLoot,i.uid,{status:"salvaged"});return null;}
    if(list.length>=BAG_LIMIT){
      const low=list.filter(x=>!protectedLoot(x)&&x.rarity<4&&x.attempts.length===0).sort((a,b)=>a.rarity-b.rarity||scoreRoll(a)-scoreRoll(b))[0];
      if(low&&(i.rarity>low.rarity||scoreRoll(i)>scoreRoll(low)))salvage(low,true);
      else if(i.rarity<4||list.length>=1000){state.powder+=L.salvageValue(i);state.recentLoot=Celebration.patchHistory(state.recentLoot,i.uid,{status:"salvaged"});if(!quiet&&i.rarity>=4)showToast("가방 최대 보관량 · "+itemLabel(i)+" 분해 정산");return null;}
    }
    state.lootBag[i.uid]=i;
    state.recentLoot=Celebration.patchHistory(state.recentLoot,i.uid,{status:"stored"});
    if(quiet&&i.rarity>=4){offlineRare.push(i);offlineRare.sort((a,b)=>b.rarity-a.rarity||scoreRoll(b)-scoreRoll(a));offlineRare=offlineRare.slice(0,8);}
    const old=equippedEntry(slotOf(item)),improve=!quiet&&eligibleItem(item)&&(!old||lootMetric(i)>lootMetric(old)*1.005);
    state.newestLoot=i.uid;state.lastLoot=itemLabel(i);syncOwned();
    if(!quiet){
      if(i.rarity>=4||tail<=.01)Chat.systemLoot(state.nickname,item.name,L.rarities[i.rarity].name,tail<=.01);
      if(improve||i.rarity>=3||state.wishlist===i.id||!wasSeen&&isStar(i))showLoot(i,improve);
      starDrops.push({starId:item.icon||item.id,x:dropX,y:groundY-22,vx:rand(-45,45),vy:i.rarity>=4?-210:-175,age:0,collected:false,rare:i.rarity>=4||tail<=.01,rarity:i.rarity,top:tail<=.01});
      showToast("획득 · "+itemLabel(i));
    }
    if(isStar(i)&&!state.pinStar&&!quiet)wearStrongest();
    return i;
  }
  function gearPool(stage){
    const map=DATA.STAGES[stage];return gear.filter(x=>x.id!=="1002357"&&x.reqLv<=map.reqLv+18&&x.reqLv>=Math.max(1,map.reqLv-18)&&(!x.reqJob||state.jobTier>=x.reqJob)).slice(-12);
  }
  function signatureRate(stage,boss){return gearPool(stage).length?(boss?.65:.35):1;}
  function collectGear(count,boss,quiet=false,dropX=player.x+70){
    if(!count)return 0;
    const stage=state.stageIndex,pool=gearPool(stage),signature=DATA.FIELD_GEAR[stage];
    for(let n=0;n<count;n++){
      let item=Math.random()<signatureRate(stage,boss)||!pool.length?signature:pick(pool);
      if(boss&&stage===8&&Math.random()<.12)item=itemById["1002357"];
      receiveLoot(item,boss,quiet,dropX,stage);
    }
    if(!quiet&&state.activeTab==="equip"&&!document.activeElement?.closest("#lootDetail"))renderEquipTab($("tabBody"));
    return count;
  }
  function showLoot(i,improve){
    const banner=$("lootBanner");if(!banner)return;
    if(!banner.classList.contains("hidden")&&banner.dataset.important==="true"&&!improve&&i.rarity<4)return;
    const img=itemPic(i.id);banner.replaceChildren();
    if(img){const ic=document.createElement("img");ic.src=img;ic.alt="";banner.append(ic);}
    const body=document.createElement("div"),name=document.createElement("b"),desc=document.createElement("small");
    name.textContent=itemLabel(i);desc.textContent=(improve?"▲ 추천 "+lootDelta(i)+" · ":"")+"드롭 "+tailText(overallDropRank(i).tail);
    body.append(name,desc);
    const actions=document.createElement("div");actions.className="loot-actions";
    const eq=document.createElement("button");eq.className="btn-amber";eq.textContent=eligibleItem(itemById[i.id])?"즉시 장착":"장착 조건 미충족";eq.disabled=!eligibleItem(itemById[i.id]);eq.onclick=()=>{if(equipLoot(i.uid))banner.classList.add("hidden");};
    const hold=document.createElement("button");hold.className="btn-blue";hold.textContent="보관";hold.onclick=()=>banner.classList.add("hidden");actions.append(eq,hold);body.append(actions);banner.append(body);
    banner.dataset.rare=String(i.rarity>=4);banner.dataset.rarity=String(i.rarity);banner.dataset.important=String(improve||i.rarity>=4);
    banner.classList.remove("hidden","loot-pop");void banner.offsetWidth;banner.classList.add("loot-pop");
    clearTimeout(lootTimeout);lootTimeout=setTimeout(()=>banner.classList.add("hidden"),improve||i.rarity>=4?15000:7000);
  }
  let lootTimeout;
  function addStar(star,amount,st,quiet=false,dropX=player.x+70){
    for(let n=0;n<amount;n++)receiveLoot(star,true,quiet,dropX,star.sourceStage);
    if(quiet&&!state.pinStar)wearStrongest();
    if(state.activeTab==="stars"&&!quiet)renderStarsTab($("tabBody"));
  }
  function logLine(message) {
    eventLog.unshift(message.replace(/^[^가-힣a-zA-Z0-9]+/u, ""));
    eventLog.length = Math.min(eventLog.length, 5);
    $("fieldLog").replaceChildren(...eventLog.map(msg => {
      const line = document.createElement("li"); line.textContent = msg; return line;
    }));
  }
  function petLevel() { return state.rebirthCount < 3 ? 0 : Math.min(30, 1 + Math.floor(Math.sqrt(state.petExp / 100))); }
  function checkMedals() {
    for (const [title, earned] of trophies) if (earned(state) && !state.medals.includes(title)) {
      state.medals.push(title);
      logLine("업적 달성 · " + title);
    }
  }
  function cardBonus() { return state.rebirthCount >= 5 ? Object.keys(state.cards).length * .005 : 0; }
  let knownRecords, permanentStats;
  function permanentBonuses() {
    if (knownRecords !== state.records) {
      knownRecords = state.records;
      permanentStats = R.mapBonuses(knownRecords);
    }
    return permanentStats;
  }
  function difficulty() { return R.difficulties[state.difficulty]; }
  function clearKey() { return difficulty().id + state.stageIndex; }
  function fieldPool(map) { return map.mobs.filter(m => !m.spawnLv || state.level >= m.spawnLv); }
  function fieldAverage(map, key, fallback) {
    const pool = fieldPool(map);
    if(!pool.length)return fallback;
    return pool.reduce((sum,m) => sum + (m[key] || fallback),0) / pool.length;
  }
  function allowAutoBoss() {
    return $("stageModal").classList.contains("hidden") && $("bossModal").classList.contains("hidden") && $("jobModal").classList.contains("hidden");
  }
  function canRepeat() { return state.autoBoss && state.autoRepeat && state.clears[clearKey()]; }

  // Estimate at the current map, ignoring tap buffs, casting cooldown skills and advancement.
  function settleAway(since) {
    if (!Number.isFinite(since) || Date.now() - since < 60000) return;
    offlineRare=[];
    const st = getComputedStats(), map = getStage(), start = state.level;
    const basic = state.jobTier && ["4121007","4001344"].find(id =>
      skillLv(id) && !state.disabled[state.preset].includes(id));
    const skill = DATA.SKILLS.find(s => s.id === (basic || "0000000"));
    const hit = (st.statAttackMin + st.statAttackMax) / 2 * (skill.basePow + skill.perLvPow * skillLv(skill.id))
      * skill.hits * (1 + st.critRate / 100 * (st.critMult - 1));
    const hp = fieldAverage(map, "hp", map.baseHp) * difficulty().hp;
    const record = state.autoClears[clearKey()];
    const result = R.away({
      elapsed: (Date.now() - since) / 1000,
      mobSeconds: Math.ceil(hp / hit) * st.castInterval,
      bossSeconds: Math.max(record || 0, Math.ceil(map.baseHp * difficulty().boss * 14 / (hit * st.bossBonus)) * st.castInterval),
      cleared: !!record, auto: state.autoBoss, repeat: canRepeat(), rebirths: state.rebirthCount
    });
    if (!result) return;
    const { mobs: normal, bosses, rate, time, gearRate } = result;
    const before = state.meso;
    const exp = Math.floor((normal * fieldAverage(map,"exp",map.baseExp) + bosses * 10 * map.baseExp) * st.expMult * rate);
    state.meso += Math.floor((normal * fieldAverage(map,"meso",map.baseMeso) + bosses * 12 * map.baseMeso) * st.mesoMult * rate);
    state.totalKills += normal + bosses;
    Q.credit(state.quests, "hunt", normal);
    Q.credit(state.quests, "boss", bosses);
    state.bossKills += bosses;
    state.runBossKills += bosses;
    state.huntMarks[markKey(state.stageIndex)]=markCount(state.stageIndex)+bosses;
    if (petLevel() && state.pet) state.petExp += normal + bosses;
    const found = [];
    for (const star of DATA.THROWING_STARS.filter(s => s.sourceStage === state.stageIndex)) {
      const n = R.trials(bosses, Math.min(.95, star.dropRate * st.starDropMult));
      if (n) { addStar(star, n, st,true); found.push(star.name + " " + n + "개"); }
    }
    const drops = collectGear(R.trials(normal, .015 * gearRate), false, true)
      + collectGear(R.trials(bosses, difficulty().gear * gearRate), true, true);
    grantHard(bosses,true);
    gainExp(exp, true);
    checkMedals();
    for(const i of offlineRare.slice(0,3))Chat.systemLoot(state.nickname,itemById[i.id].name,L.rarities[i.rarity].name);
    pendingReport = [
      map.name + " · " + Math.floor(time / 3600) + "시간 " + Math.floor(time / 60 % 60) + "분",
      `자리를 비운 사이   Lv.${start} → Lv.${state.level}`,
      `일반 ${fmt(normal)}마리  ·  보스 ${fmt(bosses)}마리`,
      `경험치 +${fmt(exp)}  ·  메소 +${fmt(state.meso - before)}`,
      "장비 " + drops + "개" + (found.length ? "  ·  " + found.join(", ") : ""),
      ...(offlineRare.length?["희귀 득템: "+offlineRare.slice(0,3).map(i=>itemLabel(i)+" ("+tailText(overallDropRank(i).tail)+")").join(", ")]:[]),
      `최대 12시간 · 경험치와 메소 ${Math.round(rate*100)}% · 장비 50%`
    ].join("\n");
    saveGame(true);
  }
  function showReport() {
    if (!pendingReport) return;
    $("awayText").textContent = pendingReport; pendingReport = "";
    openModal("awayModal");
  }
  function suspend() {
    if (pausedAt !== null) return;
    pausedAt = Date.now();
    saveGame(true);
  }
  function resume() {
    if (pausedAt === null || document.hidden) return;
    const since = pausedAt;
    pausedAt = null; lastTs = performance.now();
    if (Date.now() - since >= 60000) {
      resetBattle();
      settleAway(since);
      resetBattle();
      populateField(); updateHud(); renderBottomTab(); showReport();
    }
  }

  // ---------- Battle decisions and encounters ----------
  function beginPattern(stage, floor = 0) {
    Object.assign(activeBoss, { pattern: stage, floor, pulse: 4, arms: stage === 8 ? 8 : 0,
      assisted: boost > 0 || queuedSkill !== null, phase: 1, warn: "" });
    slow = seal = 0;
  }
  function castBoost(x) {
    boost = 3; nextAim = x;
    if (activeBoss) activeBoss.assisted = true;
  }
  function failFight(message) {
    const trial = activeBoss?.trialJobTier;
    if (activeBoss && !activeBoss.isTrial) {
      state.autoRepeat = false; repeatDelay = 0; delete state.autoClears[clearKey()];
    }
    slow = seal = 0; activeBoss = null;
    state.stageKills = 0; player.hp = player.maxHp; player.mp = player.maxMp;
    populateField(); showToast(message); saveGame(true);
    const wasAutomatic = autoTrial; autoTrial=false;
    if (wasAutomatic) autoTrialRetry=45;
    if (trial && !wasAutomatic && !document.querySelector(".modal-backdrop:not(.hidden)")) {
      openJobModal(trial);
      $("jobModalTitle").textContent = "전직 시험 재도전";
      $("jobModalDesc").textContent = message + " 스탯과 스킬을 정비한 뒤 다시 도전해 보세요.";
      $("btnJobAction").textContent = "다시 도전";
    }
  }
  function phaseGuard(mob) {
    const b = activeBoss;
    if (!b || mob.uid !== b.uid || mob.hp > 0) return;
    if (b.pattern === 5 && b.phase === 1) {
      b.phase = 2; mob.hp = Math.floor(mob.maxHp * .4);
      mob.id = "6130103"; b.name = "페페 · 2단계"; mob.name = b.name;
      b.pulse = 1.8; showToast("페페가 분리되었습니다!");
    }
  }
  function bossStep(dt) {
    const b = activeBoss;
    const enemy = mobs.find(m => m.uid === b.uid);
    if (!enemy || enemy.snared > 0) return;
    b.pulse -= dt;
    if (b.pulse > 0) return;
    const p = b.pattern;
    b.pulse = (b.phase === 2 || (b.challenge === 1 && b.wave)) ? 2.4 : 4;
    if (p === 0 && mobs.filter(m => !m.dying).length < 3) {
      const buddy = createMobEntity(DATA.STAGES[0].mobs[4], false, {customHp: Math.ceil(b.maxHp * .05)});
      buddy.add = true; mobs.push(buddy);
    }
    if (p === 1) player.mp = Math.max(0, player.mp - player.maxMp * .45);
    if (p === 3) slow = 1.6;
    if (p === 4) b.hp = enemy.hp = Math.min(enemy.maxHp, enemy.hp + Math.floor(.04 * enemy.maxHp));
    if (p === 6) seal = 1.4;
    const dodge = Math.min(.5, skillLv("4000000") * .006 + skillLv("4120002") * .007 + (buffs["4001003"] > 0 ? .2 : 0));
    if (Math.random() >= dodge) {
      const pct = [.09,.14,.17,.18,.19,.2,.26,.14,.22][p];
      const strikes = p === 7 ? 2 : 1;
      player.hp = Math.max(0, player.hp - player.maxHp * pct * strikes);
      screenShake = .12;
      if (player.hp <= 0) failFight("체력이 바닥났어요. 사냥터에서 회복합니다.");
    } else logLine("회피 성공 · " + b.name);
  }
  // A single clock spans all waves. These encounters never count as field clears.
  const challenges = [
    {name:"보스 러시", unlock:15, waves:[0,1,2,3,4,5,6,7,8], seconds:90, prize:15,
      hint:"보스 9연전 · 전투 사이 체력 유지", hp:n => 18000*(n+1)},
    {name:"자쿰 레이드", unlock:20, waves:[8,8], seconds:70, prize:30,
      hint:"두 번의 팔 파괴 · 2단계에서 공격 가속", hp:n => 1800000*(n+1)},
    {name:"폭풍의 심장", unlock:30, waves:[3,6,7], seconds:90, prize:50,
      hint:"시간 정지 → 봉인 → 강풍", hp:n => 3000000*(n+1)}
  ];
  function enterChallenge(id, wave = 0, time = challenges[id].seconds) {
    const c = challenges[id];
    if (state.rebirthCount < c.unlock || (!wave && activeBoss)) return;
    const pattern = c.waves[wave];
    const template = id === 2 ? {id:"storm", name:c.name, lv:160} : DATA.STAGES[pattern].boss;
    const hp = c.hp(wave);
    const mob = createMobEntity(template,true,{customHp:hp,isTrial:true});
    mobs = [mob];
    repeatDelay = 0;
    activeBoss = {uid:mob.uid, name:(wave+1)+"/"+c.waves.length+" "+mob.name,
      challenge:id, wave, hp, maxHp:hp, timer:time, maxTimer:c.seconds, isTrial:true};
    beginPattern(pattern);
    if (id === 1 && wave) activeBoss.pulse = 2.4;
    syncBgm(); updateBossHud();
  }
  function finishWave() {
    const {challenge:id, wave, timer} = activeBoss;
    const c = challenges[id];
    if (wave+1 < c.waves.length) return enterChallenge(id,wave+1,timer);
    const best = state.challenges[id];
    const time = Math.max(.01, c.seconds-timer);
    if (!best) state.rebirthCrystals += c.prize;
    state.challenges[id] = Math.min(best || Infinity,time);
    populateField(); saveGame(true); renderBottomTab();
    showToast(c.name+" 돌파 · "+time.toFixed(2)+"초"+(best?"":" · 결정 +"+c.prize));
  }

  // Original floating storm core with articulated crystal fins.
  function drawStormCore(m, worldScale) {
    const phase = activeBoss?.wave || 0;
    const tint = ["#53e7ff","#e099ff","#ffb651"][phase];
    const t = m.animTime;
    ctx.save();
    ctx.translate(m.x,groundY-47*worldScale+Math.sin(t*3)*4);
    ctx.scale(worldScale,worldScale);
    const facet = (color, ...points) => {
      ctx.beginPath();ctx.moveTo(points[0],points[1]);
      for (let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
    };
    ctx.shadowBlur=12;ctx.shadowColor=tint;
    for (const side of [-1,1]) {
      ctx.save();ctx.scale(side,1);ctx.rotate(.12*Math.sin(t*4));
      for(let i=0;i<3;i++) {
        ctx.rotate(.42);
        facet("#21274f",12,-13,31,-48,36,-21,20,3);
        facet(tint,17,-13,30,-41,32,-24,21,-6);
        facet("#fff",21,-15,30,-41,27,-21);
      }
      ctx.restore();
    }
    facet("#292753",0,-36,25,-4,0,36,-25,-4);
    facet(tint,0,-31,21,-4,0,30,-21,-4);
    facet("#fff9",0,-31,0,30,-21,-4);
    facet("#27345a",-17,-3,0,-15,17,-3,0,13);
    facet(m.hitFlash>0?"#fff":tint,0,-11,7,-3,0,9,-7,-3);
    ctx.restore();
  }

  function startFloor(replay=false) {
    if (state.rebirthCount < 1 || activeBoss || (replay&&!state.bestFloor)) return;
    const floor = replay?state.bestFloor:state.bestFloor + 1;
    const idx = floor===5?4:floor%5===0?Math.min(8,4+Math.floor(floor/5)):(floor - 1) % DATA.STAGES.length;
    const map = DATA.STAGES[idx];
    const hp = Math.floor(5000 * Math.pow(1.50, floor - 1));
    if (!Number.isFinite(hp)) return;
    const mob = createMobEntity(map.boss, true, { customHp: hp, isTrial: true });
    mobs = [mob];
    activeBoss = { uid: mob.uid, name: "무릉 " + floor + "층 · " + (floor%5===0?"관문 ":"") + mob.name, lv: mob.lv, hp, maxHp: hp, timer: 30, maxTimer: 30, isTrial: true,replay };
    repeatDelay = 0;
    beginPattern(idx, floor); syncBgm(); updateBossHud();
  }
  function finishFloor() {
    const seconds=Math.max(.01,30-activeBoss.timer),replay=activeBoss.replay,previous=state.bestFloor;
    if(replay)state.dojoTime=Math.min(state.dojoTime||Infinity,seconds);
    else{
      state.dojoTime=seconds;state.bestFloor++;state.rebirthCrystals+=Math.max(1,Math.ceil(state.bestFloor/3));
      if(state.bestFloor%5===0){state.rebirthCrystals+=5+Math.floor(state.bestFloor/5);state.scrollStock["10"]+=1;state.scrollStock["60"]+=2;}
    }
    activeBoss=null;populateField();saveGame(true);renderBottomTab();
    const message=replay?"무릉 "+previous+"층 · "+seconds.toFixed(2)+"초 (최고 "+state.dojoTime.toFixed(2)+"초)":"무릉 "+state.bestFloor+"층 돌파! 결정 +"+Math.max(1,Math.ceil(state.bestFloor/3));
    showToast(message+(!replay&&state.bestFloor%5===0?" · 관문 보상 결정 +"+(5+Math.floor(state.bestFloor/5))+" · 10% 주문서 1장 · 60% 2장":""));
    if(!replay&&state.bestFloor%5===0)Chat.shareLoot?.(state.nickname,"무릉도장",state.bestFloor+"층 관문 돌파 · "+seconds.toFixed(2)+"초");
  }
  function dotTick(mob, dt) {
    if (!mob.burn || mob.dying) return;
    mob.burn.timer -= dt;
    if (mob.burn.timer > 0) return;
    const hit = Math.max(1, Math.floor(mob.burn.amount / mob.burn.ticks));
    mob.burn.amount -= hit; mob.burn.timer += 1;
    if (--mob.burn.ticks === 0) mob.burn = null;
    mob.hp -= hit;
    addDamagePopup(mob.x, groundY - 60, hit, { crit: false, stackIndex: 1, isViolet: false });
    phaseGuard(mob);
    if (mob.hp <= 0) killMob(mob, getComputedStats());
    else if (mob.isBoss && activeBoss) activeBoss.hp = mob.hp;
  }
  function updateDiary() {
    const job = getActiveCharKey();
    if (job !== lastPortrait) {
      const sheet = RAW_ASSETS.char[job]?.stand1;
      if (sheet) Object.assign($("portrait").style, { backgroundImage: "url(" + sheet.src + ")",
        width: sheet.fw+"px", height: sheet.fh+"px" });
      lastPortrait = job;
    }
    const next = getNextJob();
    const hint = next ? (state.level >= next.reqLv ? next.name + " 전직 가능" : "Lv." + next.reqLv + "  " + next.name + " 전직")
      : "표창 도감  " + getUniqueStarCount() + " / 11";
    const title=Appearance.selectedTitle(state);
    const playerTag = (title?"["+title.name+"] ":"")+(state.nickname?state.nickname+" · ":"")+DATA.JOBS[state.jobTier].name + "  Lv." + state.level;
    const s = getComputedStats();
    const goal = [hint, playerTag, s.totalATT, s.totalLuk, s.totalDex, s.critRate, s.starInfo.total, state.equippedStar].join("|");
    if (goal !== lastGoal) {
      $("nextGoal").textContent = hint;
      $("heroTitle").textContent = playerTag;
      $("playerSheet").innerHTML = [["ATT",s.totalATT],["LUK",s.totalLuk],["DEX",s.totalDex],["크리",s.critRate.toFixed(1)+"%"]]
        .map(([key,n])=>`<span>${key}<b>${n}</b></span>`).join("");
      $("starLabel").textContent = s.starInfo.star ? s.starInfo.star.name + " +" + s.starInfo.total : "검과 손도끼";
      lastGoal = goal;
    }
    $("boostTag").textContent = boost > 0 ? "가속 +30%  " + boost.toFixed(1) + "초" : "화면 터치 · 가속";
    $("boostTag").classList.toggle("lit",boost > 0);
    $("planLabel").textContent = modes[state.preset] + (state.lockMap || state.autoRepeat ? " · 고정" : "");
    $("petDot").classList.toggle("hidden", !petLevel() || !state.pet);
    $("petDot").style.transform = `translate(${Math.max(6,player.x - 48)}px,${groundY - 32}px)`;
  }
  function renderBookTab(container) {
    checkMedals();
    const level = petLevel(), count = Object.keys(state.cards).length;
    const rows = bestiary.map((m,i) => {
      const has = state.cards[i], sheet = RAW_ASSETS.mobs[m.id]?.stand;
      const thumb = sheet ? `<i style="width:${sheet.fw}px;height:${sheet.fh}px;background-image:url('${sheet.src}');transform:scale(${Math.min(1,42/sheet.fw,34/sheet.fh)})"></i>` : "";
      return `<div class="folio ${has ? "obtained" : ""}"><div>${thumb}</div>${m.name}<small>${has ? fmt(has)+"회" : "미발견"}</small></div>`;
    }).join("");
    container.innerHTML = `<div class="stack">
      <div class="info-bar"><strong>모험 기록</strong>몬스터 ${fmt(state.totalKills)} · 보스 ${fmt(state.bossKills)} <button id="rankJump" class="btn-blue">랭킹</button></div>
      <div class="map-records">${mapSummary()}</div>
      <div class="medals">${trophies.map(([t])=>`<span class="badge ${state.medals.includes(t) ? "badge-gold" : ""}">${state.medals.includes(t) ? "★" : "☆"} ${t}</span>`).join("")}</div>
      <div class="card-grid">
      <div class="item-card"><div><b>단풍 씨앗 ${level ? "Lv."+level : ""}</b><div class="card-sub">${level ? "함께 사냥하면 성장 · 메소 +"+level+"%" : "3회 환생하면 부화합니다."}</div></div>
      <button id="petToggle" class="btn-blue" ${level?"":"disabled"}>${!level?"알":state.pet?"쉬기":"동행"}</button></div>
      <div class="item-card"><div><b>무릉도장 · 최고 ${state.bestFloor}층</b><div class="card-sub">${state.rebirthCount>=1?"첫 돌파 결정 · 5층마다 추가 결정 및 10%·60% 주문서":"첫 환생 후 도전할 수 있습니다."}</div></div>
      <div class="loot-controls"><button id="dojoReplay" class="btn-blue" ${state.bestFloor<1?"disabled":""}>기록 재도전</button><button id="dojo" class="btn-amber" ${state.rebirthCount<1?"disabled":""}>${state.bestFloor+1}층 도전</button></div></div></div>
      <div class="sec-title">원정 · 최초 돌파 시 결정 지급</div>
      ${challenges.map((c,i) => `<div class="item-card">
        <div class="card-text"><b>${c.name}</b> · ${c.seconds}초
        <div class="card-sub">${c.hint}</div>
        <div class="ability">${state.challenges[i] ? "최고 기록 "+state.challenges[i].toFixed(2)+"초" : "첫 돌파 ✦ +"+c.prize}</div></div>
        <button class="btn-amber" data-challenge="${i}" ${state.rebirthCount<c.unlock?"disabled":""}>${state.rebirthCount<c.unlock?c.unlock+"회 환생":"도전"}</button>
      </div>`).join("")}
      <div id="rankMount"></div><div class="sec-title">칭호·훈장</div><div id="titleMount"></div><div class="sec-title">최근 득템 기록</div><div id="recentLootMount"></div><div class="sec-title">필드 보스 개인 최고 기록</div><div id="bossTimesMount"></div><div class="sec-title">나의 희귀 장비 전시관</div><div id="showcaseMount"></div><div class="sec-title">몬스터 카드　${count} / ${bestiary.length}</div>
      <div class="hint-box">필드에서 직접 처치하면 등록됩니다. ${state.rebirthCount>=5 ? "최종 피해 +"+(cardBonus()*100).toFixed(1)+"%" : "5회 환생부터 카드당 최종 피해 +0.5%"}</div>
      <div class="folio-grid">${rows}</div></div>`;
    container.querySelectorAll("[data-challenge]").forEach(btn => btn.onclick = () =>
      activeBoss ? showToast("진행 중인 전투를 먼저 끝내세요.") : enterChallenge(+btn.dataset.challenge));
    refreshRank();
    Celebration.renderHistory($("recentLootMount"),state.recentLoot,{limit:20,hasItem:uid=>!!entry(uid),
      onInspect:row=>{const i=entry(row.uid);if(!i)return;const k=isStar(i)?"stars":"gear";lootSelected[k]=i.uid;lootView[k]="bag";lootCompact[k]=false;state.activeTab=isStar(i)?"stars":"equip";renderBottomTab();},
      onShare:row=>{Chat.shareLoot(state.nickname,row.name,"드롭 "+tailText(row.tail??1)+" · "+row.summary);showToast("획득 기록을 채팅에 자랑했습니다.");}});
    const titles=$("titleMount");
    const list=Appearance.titles(state);
    titles.innerHTML='<div class="hint-box">획득 조건 달성 시 해금 · 현재 칭호는 캐릭터 머리 위에 표시됩니다.</div><button class="btn-muted" id="titleClear">칭호 해제</button>'+list.map(t=>'<div class="loot-card"><span><b style="color:#3b5367">'+t.name+'</b><small>'+t.description+' · '+t.progress+'/'+t.target+'</small></span><button class="btn-blue" data-title-id="'+t.id+'" '+(!t.unlocked?'disabled':'')+'>'+(!t.unlocked?'잠김':state.titleId===t.id?'착용 중':'착용')+'</button></div>').join("");
    titles.querySelectorAll("[data-title-id]").forEach(b=>b.onclick=()=>{if(list.some(t=>t.id===b.dataset.titleId&&t.unlocked)){state.titleId=b.dataset.titleId;saveGame(true);renderBookTab(container);}});
    $("titleClear").onclick=()=>{state.titleId=null;saveGame(true);renderBookTab(container);};
    $("rankJump").onclick=()=>$("rankMount").scrollIntoView({block:"start",behavior:"smooth"});
    $("bossTimesMount").innerHTML=DATA.STAGES.map((st,idx)=>'<div class="loot-card boss-record"><span><b>'+st.boss.name+'</b><small>'+st.name+'</small></span>'+R.difficulties.map(d=>'<small><b>'+d.name[0]+'</b> '+(state.bossTimes[d.id+idx]?state.bossTimes[d.id+idx].toFixed(2)+"s":"—")+'</small>').join("")+'</div>').join("");
    const gallery=$("showcaseMount"),best=inventory().filter(i=>i.source!=="starter").sort((a,b)=>(b.rarity*100+L.dropScore(b)+b.power*10)-(a.rarity*100+L.dropScore(a)+a.power*10)).slice(0,6);
    gallery.innerHTML=best.length?best.map(i=>'<div class="loot-card"><div class="icon-box">'+iconHTML(i.id)+'</div><span><b style="color:'+L.rarities[i.rarity].color+'">'+itemLabel(i)+'</b><small>'+bagRankText(i)+(i.attempts.length?' · 강화 '+tailText(L.rank(i).tail):'')+'</small></span><button data-showcase="'+i.uid+'" class="btn-amber">자랑</button></div>').join(""):'<div class="hint-box">득템하거나 강화한 장비가 있으면 여기에서 자랑할 수 있습니다.</div>';
    gallery.querySelectorAll("[data-showcase]").forEach(b=>b.onclick=()=>{const i=entry(b.dataset.showcase);if(i){Chat.shareLoot(state.nickname,itemLabel(i),bagRankText(i)+(i.attempts.length?" · 강화 "+tailText(L.rank(i).tail):"")+" · "+detailAffix(i));showToast("채팅에 장비를 자랑했습니다!");}});
    $("petToggle").onclick = () => { state.pet = !state.pet; saveGame(true); renderBookTab(container); };
    $("dojoReplay").onclick=()=>activeBoss?showToast("진행 중인 전투를 먼저 끝내세요."):startFloor(true);
    $("dojo").onclick = () => activeBoss ? showToast("진행 중인 전투를 먼저 끝내세요.") : startFloor();
  }


  function refreshRank(){if(!$("rankMount"))return;window.MAPLE_LEADERBOARD?.render($("rankMount"),{nickname:state.nickname,bestFloor:state.bestFloor,dojoTime:state.dojoTime,bossRushTime:state.challenges[0],maxDamage:state.maxDamage,collectionCount:catalogCount(),showcaseScore:Math.round(Object.keys(slotFields).reduce((n,slot)=>n+Math.max(0,...inventory().filter(i=>slotOf(itemById[i.id])===slot).map(i=>i.rarity*100+L.dropScore(i)+i.power*10)),0))});}

  function getStarData(starId) {
    return DATA.THROWING_STARS.find(s => s.id === starId) || DATA.THROWING_STARS[0];
  }

  function getStarEffectiveAtt(starId,uid){
    const def=getStarData(starId),i=starInstance(def.id,uid);
    const roll=i?i.att+i.power:0;
    return {base:def.att,stackBonus:roll,count:state.ownedStars[def.id]||0,total:def.att+roll,star:def,instance:i};
  }
  function getUniqueStarCount() {
    return Object.values(state.ownedStars || {}).filter(v => v > 0).length;
  }

  function getComputedStats(equipped = state.equippedStar, gearOverride = {}, starUid) {
    const job = DATA.JOBS[state.jobTier];
    const worn=Object.fromEntries(Object.keys(slotFields).filter(k=>k!=="star").map(slot=>[slot,gearOverride[slot]||equippedEntry(slot)]));
    const defs=Object.fromEntries(Object.entries(worn).map(([k,i])=>[k,itemById[i?.id]]));
    const eqW=defs.weapon||itemById[state.equippedWeapon]||DATA.WEAPONS[0];
    const items=Object.values(worn).filter(Boolean);
    const baseGear=[eqW,...Object.entries(defs).filter(([k])=>k!=="weapon").map(([,v])=>v)].filter(Boolean);
    const starRoll=state.jobTier&&equipped?starInstance(equipped,starUid):null;
    const allRolls=[...items,starRoll].filter(Boolean);
    const bonusStat=k=>allRolls.reduce((n,i)=>n+(i[k]||0),0);
    const mwMult=buffs["4121000"]>0?1+skillLv("4121000")*.01:1,bonuses=permanentBonuses();
    const rawLuk=14+bonuses.luk+state.level*4+state.upgrades.luk*4+baseGear.reduce((n,i)=>n+(i.luk||0),0)+bonusStat("luk");
    const rawDex = 10 + state.level * 1 + state.upgrades.dex * 2 + Math.floor(skillLv("4000000") * 1.2);
    const totalLuk = Math.floor(rawLuk * mwMult);
    const totalDex = Math.floor(rawDex * mwMult);

    const starInfo=state.jobTier&&equipped?getStarEffectiveAtt(equipped,starUid):{total:0,base:0,stackBonus:0,count:0,star:null,instance:null};
    const scrollATT=items.reduce((n,i)=>n+i.power,0);

    const keenLv = skillLv("4000001");
    const mastLv = skillLv("4100000");
    const hasteLv = skillLv("4101004");
    const dsLv = skillLv("4001003");
    const fakeLv = skillLv("4120002");
    const starSeekLv = state.blessings.starSeeker || 0;
    const rb = state.rebirthBonus || { dmgPct: 0, attPct: 0, expPct: 0, mesoPct: 0 };

    let baseATT=baseGear.reduce((n,i)=>n+(i.att||0),0)+items.reduce((n,i)=>n+i.att,0)+starInfo.total+
      bonuses.att+scrollATT+state.upgrades.att*3+(job.bonusATT||0)+keenLv+mastLv+Math.floor(fakeLv*.8);
    if (buffs["4101004"] > 0 && hasteLv > 0) baseATT += hasteLv;
    baseATT *= 1 + starSeekLv * 0.10;
    baseATT *= 1 + (rb.attPct || 0) / 100;
    if (buffs["4001003"] > 0 && dsLv > 0) baseATT *= 1 + (0.10 + dsLv * 0.01);
    const totalATT = Math.max(8, Math.floor(baseATT));

    const mastery = clamp(0.60 + starEffect("2070000", equipped) + Math.min(0.18, totalDex * 0.0012) + Math.min(0.16, keenLv * 0.02 + mastLv * 0.015), 0.60, 0.95);

    const shadowBookMult = 1 + (state.blessings.shadowBook || 0) * 0.35;
    const venomMult = 1 + skillLv("4120005") * 0.018;
    const starCollCount = getUniqueStarCount();
    const starCollMult = 1 + starCollCount * 0.03;
    const rebirthDmgMult = 1 + (rb.dmgPct || 0) / 100;
    const finalMult = shadowBookMult * venomMult * starCollMult * rebirthDmgMult * (1 + cardBonus()) * (1 + (bonuses.dmg+Math.min(20,catalogCount()*.10))/100);

    // Classic 2007 Claw formula vibe: (LUK * 3.6 + DEX) * ATT / 100
    const rawMax = ((totalLuk * 3.6 + totalDex) * totalATT / 100) * 1.15 * finalMult;
    const statAttackMax = Math.max(2, Math.floor(rawMax));
    const statAttackMin = Math.max(1, Math.floor(statAttackMax * mastery));

    const critRate = clamp(
      (state.jobTier ? 8 : 0) + bonusStat('crit') + bonuses.crit + 100 * starEffect("2070003", equipped) + state.upgrades.crit * 1.2 + skillLv("4000000") * 0.5 + skillLv("4100001") * 1.2 + skillLv("4111006") * 0.5 + (state.blessings.prodigy || 0) * 2,
      0, 95
    );
    const critMult = 1.60 + starEffect("2070016", equipped) + skillLv("4100001") * 0.025;
    const bossBonus = 1 + bonusStat('boss')/100 + starEffect("2070006", equipped) + skillLv("4110000") * 0.02 + fakeLv * 0.015;

    let atkSpeed = 1 + bonusStat('haste')/100 + starEffect("2070004", equipped) + state.upgrades.haste * 0.03 + skillLv("4111006") * 0.012;
    if (buffs["4101003"] > 0 && skillLv("4101003") > 0) atkSpeed += 0.24 + skillLv("4101003") * 0.015;
    if (buffs["4101004"] > 0 && hasteLv > 0) atkSpeed += 0.10 + hasteLv * 0.008;
    const castInterval = clamp(1.08 / atkSpeed, 0.26, 1.10);

    const cdMult = Math.max(0.30, 1 - starSeekLv * 0.02);
    const mesoUpBuff = buffs["4111001"] > 0 ? 1 + 0.20 + skillLv("4111001") * 0.025 : 1;
    const mesoMult = (1+bonusStat('meso')/100)*(1 + starEffect("2070001", equipped)) * (1 + (state.pet ? petLevel() : 0)/100) * (1 + state.upgrades.meso * 0.08) * (1 + skillLv("4110000") * 0.02) * mesoUpBuff * (1 + (state.blessings.mapleLeaf || 0) * 0.45) * (1 + ((rb.mesoPct || 0) + bonuses.meso) / 100) * (state.rebirthCount ? difficulty().meso : 1);
    const expMult = (1+bonusStat('exp')/100)*(1 + starEffect("2070002", equipped)) * (1 + state.upgrades.exp * 0.08) * (1 + skillLv("4121003") * 0.01) * (1 + (state.blessings.chrono || 0) * 0.45) * (1 + ((rb.expPct || 0) + bonuses.exp) / 100) * difficulty().exp;
    const equipDiscount = Math.max(0.25, 1 - (state.blessings.memory || 0) * 0.04);
    const starDropMult = difficulty().drop * (1 + starSeekLv * 0.12 + skillLv("4121003") * 0.01);

    const maxHp = Math.floor(130 + state.level * 24 + totalLuk * 0.35);
    const maxMp = Math.floor(140 + state.level * 26 + totalDex * 1.2);

    return {
      totalLuk, totalDex, totalATT, starInfo, starCollCount,
      statAttackMin, statAttackMax, mastery,
      finalMult, bossBonus, critRate, critMult,
      atkSpeed, castInterval, cdMult,
      mesoMult, expMult, equipDiscount, starDropMult,
      maxHp, maxMp,
    };
  }

  // Approximate steady single-target output: excludes AoE, movement, boss patterns and cooldown skills.
  function castDamage(st, equipped = state.equippedStar) {
    const id = state.jobTier ? (skillLv("4121007") ? "4121007" : "4001344") : "0000000";
    const skill = DATA.SKILLS.find(x=>x.id===id);
    const hits = skill.hits + (state.jobTier ? starEffect("2070018",equipped) : 0);
    const crit = Math.min(1,(st.critRate+(id==="4121007"?10:0))/100);
    const shadow = buffs["4111002"] > 0 ? 1.50+skillLv("4111002")*.01 : 1;
    return (st.statAttackMin+st.statAttackMax)/2 *(skill.basePow+Math.max(1,skillLv(id))*skill.perLvPow)*hits*(1+crit*(st.critMult-1))*shadow*(1+starEffect("2070007",equipped));
  }
  function starScore(id,strategy,uid) {
    const st=getComputedStats(id,{},uid), dps=castDamage(st,id)/st.castInterval;
    if (strategy==="boss") return dps*st.bossBonus;
    if (strategy==="growth") return st.expMult / (Math.max(1,Math.ceil(fieldAverage(getStage(),"hp",getStage().baseHp)*difficulty().hp/Math.max(1,castDamage(st,id))))*st.castInterval+.15);
    return dps*(1+starEffect("2070005",id)*.65);
  }
  function comparison(next, now) {
    const pct=(next/Math.max(.001,now)-1)*100;
    return (pct>=0?"+":"")+pct.toFixed(1)+"%";
  }
  function estimateStage(map,tier) {
    const st=getComputedStats(), mode=R.difficulties[tier], current=difficulty();
    return R.estimateFarm({hp:fieldAverage(map,"hp",map.baseHp)*mode.hp,
      bossHp:map.baseHp*14*mode.boss,damage:castDamage(st),bossDamage:castDamage(st)*st.bossBonus,
      interval:st.castInterval,exp:fieldAverage(map,"exp",map.baseExp),meso:fieldAverage(map,"meso",map.baseMeso),
      expMult:st.expMult/current.exp*mode.exp,
      mesoMult:st.mesoMult/(state.rebirthCount?current.meso:1)*(state.rebirthCount?mode.meso:1)});
  }
  function grantHard(bosses,quiet=false) {
    if (state.difficulty!==2 || !bosses) return;
    const award=R.hardReward(state.hardShards,bosses);
    state.hardShards=award.shards; state.rebirthCrystals+=award.crystals;
    if (award.crystals && !quiet) showToast("별빛 조각 완성 · 결정 +"+award.crystals);
  }
  function statUpgradeCost(u, curLv) { return Math.floor(u.baseCost * Math.pow(u.growth, curLv)); }

  function calcBulkUpgrade(u, qtyMode) {
    const startLv = state.upgrades[u.key] || 0;
    if (startLv >= u.maxLv) return { count: 0, total: 0 };
    const limit = qtyMode === "max" ? 500 : qtyMode;
    let count = 0, total = 0, lv = startLv;
    while (count < limit && lv < u.maxLv) {
      const c = statUpgradeCost(u, lv);
      if (qtyMode === "max" && total + c > state.meso) break;
      total += c; lv++; count++;
    }
    if (qtyMode === "max" && count === 0 && startLv < u.maxLv) {
      return { count: 1, total: statUpgradeCost(u, startLv) };
    }
    return { count, total };
  }

  function blessingCost(b, lv) { return Math.floor(b.baseCost * Math.pow(b.growth, lv)); }

  function calcRebirthPreview() {
    const upgradeTotal = Object.values(state.upgrades || {}).reduce((a, b) => a + (b || 0), 0);
    const scrollTotal = inventory().filter(i=>!isStar(i)).reduce((n,i)=>n+i.attempts.filter(a=>a.gain>0).length,0);
    const starPts = getUniqueStarCount() * 14;
    const lvPts = Math.pow(Math.max(0, state.level - 20), 1.38) * 0.45;
    const jobPts = [0, 12, 35, 85, 180][state.jobTier] || 0;
    const stagePts = state.maxStageUnlocked * 22;
    const upPts = Math.min(240, Math.floor(upgradeTotal * 0.85));
    const scrollPts = Math.min(120, scrollTotal * 4);
    const growthScore = Math.floor(lvPts + jobPts + stagePts + upPts + scrollPts + starPts);
    const unlocked = state.level >= R.requiredLevel(state.runStart);
    const baseCrystals = unlocked ? Math.max(2, Math.floor(2 + Math.pow(growthScore / 14, 1.18))) : 0;
    const best = R.bestCleared(state.clears);
    const crystals = Math.round(baseCrystals * (100 + best.crystals) / 100);
    const gainDmgPct = unlocked ? Math.max(4, Math.round(state.level * 0.35 + ([0, 4, 12, 26, 52][state.jobTier] || 0) + state.maxStageUnlocked * 4)) : 0;
    const gainAttPct = unlocked ? Math.max(2, Math.round(upgradeTotal * 0.14 + scrollTotal * 0.8 + getUniqueStarCount() * 1.5 + state.jobTier * 3)) : 0;
    const gainExpPct = unlocked ? Math.max(3, Math.round(state.maxStageUnlocked * 4.5 + state.level * 0.18)) : 0;
    const gainMesoPct = unlocked ? Math.max(3, Math.round(state.maxStageUnlocked * 4 + Math.min(40, (state.runBossKills || 0) * 3) + upgradeTotal * 0.08)) : 0;
    const grade = growthScore >= 700 ? "SS (전설)" : growthScore >= 380 ? "S (영웅)" : growthScore >= 190 ? "A (고수)" : growthScore >= 85 ? "B (숙련)" : "C (초기)";
    return { best, unlocked, growthScore, grade, crystals, gainDmgPct, gainAttPct, gainExpPct, gainMesoPct, upgradeTotal, scrollTotal };
  }


  function getNextJob() { return state.jobTier >= 4 ? null : DATA.JOBS[state.jobTier + 1]; }
  function getStage() { return DATA.STAGES[state.stageIndex] || DATA.STAGES[0]; }

  // ===================== SPAWNING & MONSTERS =====================
  function createMobEntity(template, isBoss, opts = {}) {
    const st = getStage();
    const sm = isBoss ? difficulty().boss : difficulty().hp;
    const maxHp = opts.customHp || Math.max(10, Math.floor((template.hp || st.baseHp) * sm * (isBoss ? 14 : template.hp ? 1 : rand(0.88, 1.18))));
    const baseExp = Math.max(5, Math.floor((template.exp || st.baseExp) * (isBoss ? 10 : rand(0.9, 1.15))));
    const baseMeso = Math.max(5, Math.floor((template.meso || st.baseMeso) * (isBoss ? 12 : rand(0.85, 1.2))));
    const spawnX = opts.x !== undefined ? opts.x : (isBoss ? Math.min(viewW - 86, viewW * 0.72) : rand(viewW * 0.42, viewW - 44));
    return {
      uid: mobSeq++, id: template.id,
      lv: opts.customLv || template.lv || 1,
      name: opts.customName || template.name,
      hp: maxHp, maxHp, exp: baseExp, meso: baseMeso,
      isBoss: !!isBoss, isTrial: !!opts.isTrial, trialJobTier: opts.trialJobTier || null,
      x: spawnX, y: 0,
      patrolMin: Math.max(95, viewW * 0.34), patrolMax: Math.max(160, viewW - 38),
      vx: isBoss ? (Math.random() < 0.5 ? -18 : 18) : (Math.random() < 0.5 ? -26 : 26),
      facing: -1, anim: "move", animTime: Math.random() * 2,
      hitFlash: 0, snared: 0, dying: false, dieTime: 0,
    };
  }

  function populateField() {
    mobs = []; activeBoss = null; slow = seal = repeatDelay = 0; bossReadyToasted = false;
    const st = getStage();
    getMapImg(st.mapId);
    for (let i = 0; i < 4; i++) {
      const m = createMobEntity(pick(fieldPool(st)), false, { x: clamp(viewW * (0.44 + i * 0.14) + rand(-12, 12), viewW * 0.38, viewW - 36) });
      mobs.push(m);
    }
    updateBossHud();
    syncBgm();
  }

  function spawnFieldBoss(stageIdx = state.stageIndex) {
    if (activeBoss) return;
    repeatDelay = 0;
    if (stageIdx !== state.stageIndex && stageIdx >= 0 && stageIdx < DATA.STAGES.length) {
      state.stageIndex = stageIdx;
      state.stageKills = 0;
      getMapImg(getStage().mapId);
    }
    bossReadyToasted = false;
    const st = getStage();
    mobs = [];
    const boss = createMobEntity(st.boss, true);
    mobs.push(boss);
    activeBoss = { uid: boss.uid, name: boss.name, lv: boss.lv, hp: boss.hp, maxHp: boss.maxHp, timer: 30, maxTimer: 30, isTrial: false };
    beginPattern(stageIdx);
    updateBossHud();
    syncBgm();
    showToast(`⚠️ 보스 출현: Lv.${boss.lv} ${boss.name}!`);
  }

  // The portrait dialogue and the encounter share the same trial values.
  function trialInfo(job) {
    const map = DATA.STAGES[{ 2: 2, 3: 5, 4: 7 }[job.tier]];
    return {
      hp: Math.floor(map.baseHp * 11 * job.trialHpMult),
      trialLv: map.boss.lv,
      // The shadow double slows attacks instead of splitting into a field monster.
      pattern: job.tier === 3 ? 3 : map.id, seconds: 45
    };
  }

  function spawnTrialBoss(job) {
    mobs = [];
    const { hp, trialLv, pattern, seconds } = trialInfo(job);
    const boss = createMobEntity(
      { id: job.trialMobId, name: job.trialName, lv: trialLv },
      true,
      { isTrial: true, trialJobTier: job.tier, customHp: hp, customName: job.trialName, customLv: trialLv }
    );
    mobs.push(boss);
    activeBoss = { uid: boss.uid, name: boss.name, lv: boss.lv, hp: boss.hp, maxHp: boss.maxHp, timer: seconds, maxTimer: seconds, isTrial: true, trialJobTier: job.tier };
    repeatDelay = 0;
    beginPattern(pattern);
    updateBossHud();
    syncBgm();
    showToast(`⚔ 전직 시험 시작: ${job.trialName}!`);
  }

  function ensureMobs() {
    if (activeBoss || repeatDelay > 0) return;
    const alive = mobs.filter(m => !m.dying).length;
    const st = getStage();
    for (let i = alive; i < 4; i++) mobs.push(createMobEntity(pick(fieldPool(st)), false));
  }

  // ===================== COMBAT & NIGHT LORD SKILLS =====================
  function chooseReadySkill(forced) {
    const ready = id => (skillCds[id] || 0) <= 0 && (id === "0000000" || skillLv(id) > 0);
    const choice = DATA.SKILLS.find(s => s.id === forced && s.type === "active" && ready(s.id) && s.mpCost <= player.mp);
    let id;
    if (seal > 0) id = "0000000";
    else if (choice) id = forced;
    else if (!state.jobTier) id = ready("0001000") && !state.disabled[state.preset].includes("0001000") && player.mp >= 6 ? "0001000" : "0000000";
    else id = R.choose(state.preset, state.skills, skillCds, mobs.filter(m=>!m.dying).length,
      player.hp / player.maxHp, state.disabled[state.preset], player.mp);
    const skill = DATA.SKILLS.find(s => s.id === id);
    // Even with no MP, a claw user makes a single ranged basic attack.
    return state.jobTier && id === "0000000" ? { ...skill, elem: "star" } : skill;
  }

  function autoMaintainBuffs() {
    const st = getComputedStats();
    for (const s of DATA.SKILLS) {
      if (s.jobTier > state.jobTier || skillLv(s.id) <= 0) continue;
      if (!state.disabled[state.preset].includes(s.id) && s.type === "buff" && (buffs[s.id] || 0) <= 0 && (skillCds[s.id] || 0) <= 0) {
        triggerBuff(s, st, true);
      }
    }
  }

  function triggerBuff(skill, st, silent = false) {
    if (seal > 0 || player.mp < skill.mpCost || skillLv(skill.id) <= 0 || (skillCds[skill.id] || 0) > 0) return false;
    st = st || getComputedStats();
    skillCds[skill.id] = skill.cd * st.cdMult;
    player.mp -= skill.mpCost;
    buffs[skill.id] = skill.dur;
    addVfx(skill.id, "effect", player.x, groundY - 4, 0.95);
    if (!silent) showToast(`✨ ${skill.name} 발동!`);
    SFX.skill(skill.id, 0.78);
    return true;
  }

  function addVfx(skillId, part, x, y, scale = 1.0) {
    const pack = getSkillSheet(skillId, part);
    if (!pack) return;
    vfxList.push({
      sheet: pack, x, y, scale, t: 0,
      dur: Math.max(0.28, (pack.delays.reduce((a, b) => a + b, 0) / 1000) * 0.95),
    });
  }

  function addDamagePopup(x, y, amount, { crit, stackIndex, isViolet }) {
    dmgPopups.push({
      x: x + rand(-1.25, 1.25),
      y, stackIndex,
      amount: Math.floor(amount),
      crit: !!crit,
      isViolet: !!isViolet,
      age: 0,
      life: 0.92,
    });
  }

  function recordHit(skill, mobName, dmg, crit) {
    const now = performance.now();
    dpsWindow.push({ ts: now, dmg });
    if (dmg > state.maxDamage) state.maxDamage = Math.floor(dmg);
    lastSkillName = skill.name;
    hitHistory.unshift({ skillId: skill.id, skillName: skill.name, mobName, dmg: Math.floor(dmg), crit, ts: now });
    if (hitHistory.length > 26) hitHistory.pop();
  }

  function performCast(forcedSkillId = null, tapX = null) {
    const alive = mobs.filter(m => !m.dying);
    if (alive.length === 0) return;

    const st = getComputedStats();
    const skill = chooseReadySkill(forcedSkillId);
    const lv = Math.max(1, skillLv(skill.id));

    player.mp = Math.max(0, player.mp - skill.mpCost);
    if (skill.cd > 0) skillCds[skill.id] = skill.cd * st.cdMult;

    const sorted = [...alive].sort((a, b) =>
      tapX !== null ? Math.abs(a.x - tapX) - Math.abs(b.x - tapX) : Math.abs(a.x - player.x) - Math.abs(b.x - player.x)
    );
    const chain = Math.random() < starEffect("2070005");
    const targets = sorted.slice(0, Math.max(chain ? 3 : 1, skill.targets || 1));
    const primary = targets[0];

    // Flash Jump reposition for Hermit+
    if (skillLv("4111006") > 0 && player.jumpCd <= 0 && Math.abs(primary.x - player.x) > 155) {
      player.x = clamp(primary.x - 125, 42, Math.max(95, viewW * 0.38));
      player.jumpCd = Math.max(2.6, 5.5 - skillLv("4111006") * 0.14);
      SFX.flashJump();
    }

    player.facing = primary.x >= player.x ? 1 : -1;
    player.anim = "swingO1";
    player.animTime = 0;
    player.swingDuration = state.jobTier ? clamp(st.castInterval * .83, .21, .36) : .30;
    player.swingLock = player.swingDuration;

    const hasShadow = buffs["4111002"] > 0 && skillLv("4111002") > 0;
    const isStarSkill = skill.elem === "star" || skill.elem === "drain";
    const baseHits = (skill.hits || 1) + Number(isStarSkill && Math.random() < starEffect("2070018"));
    const activeStar = state.equippedStar;
    const freeze = starEffect("2070010"), fire = starEffect("2070007");
    const cloneDamage = .50 + skillLv("4111002") * .01;
    const basePow = skill.basePow + lv * skill.perLvPow;
    const skillCritBonus = skill.id === "4121007" ? 10 : 0;

    if (skill.elem === "melee") {
      if (Math.abs(primary.x - player.x) > 54) {
        player.x = clamp(primary.x - (primary.x >= player.x ? 34 : -34), 28, viewW - 28);
      }
      const wKind = state.equippedWeapon === "1312004" ? "axe" : "sword";
      SFX.melee(wKind);
      setTimeout(() => SFX.skillHit("0000000"), 90);
      slashArcs.push({ x: player.x + player.facing * 20, y: groundY - 22, facing: player.facing, kind: wKind, age: 0, life: 0.22 });
    } else if (skill.elem === "snail") {
      SFX.skill("0001000", 0.80);
      setTimeout(() => SFX.skillHit("0001000"), 120);
      snailShots.push({ x1: player.x + player.facing * 12, y1: groundY - 26, x2: primary.x, y2: groundY - 20, age: 0, life: 0.24 });
    } else if (skill.elem === "avenger") {
      SFX.skill("4111005", 0.88);
      addVfx("4111005", "effect", player.x + player.facing * 8, groundY - 20, 0.82);
      const avSheet = getSkillSheet("4111005", "ball");
      avengerShots.push({
        sheet: avSheet,
        x1: player.x + player.facing * 12,
        y: groundY - 26,
        x2: Math.max(...targets.map(t => t.x)) + player.facing * 28,
        age: 0, life: 0.34, facing: player.facing,
      });
    } else if (skill.elem === "web") {
      SFX.skill("4111003", 0.80);
      addVfx("4111003", "effect", primary.x, groundY - 8, 1.0);
    } else if (skill.elem === "ambush") {
      screenShake = 0.28;
      screenFlash = 0.20;
      SFX.skill("4121004", 0.90);
      addVfx("4121004", "effect", (player.x + primary.x) / 2, groundY - 12, 1.05);
    } else {
      // The source strip has the raised claw at frame 2 and extension at frame 1.
      // Launch on extension, stagger each projectile, then resolve the hit on contact.
      const scale = computeMapViewport().worldScale;
      // Secondary lanes from an area attack stay on their own targets.
      const relay = skill.targets === 1 && baseHits > 1;
      const gap = Math.min(.082, player.swingDuration * .60 / Math.max(1,baseHits-1));
      for (const mob of targets) {
        const life = clamp(Math.abs(mob.x - player.x) / 1900, .10, .235);
        for (let i = 0; i < baseHits; i++) {
          for (let copy = 0; copy <= Number(hasShadow); copy++) {
            const shadow = !!copy;
            const from = player.x + player.facing * (15 * scale - copy*24);
            starShots.push({
              starId: activeStar, mob, x1: from, y1: groundY - (27 + i*2)*scale,
              age: -(player.swingDuration * .30 + i*gap + copy*.038), life,
              isShadow: shadow, isDrain: skill.elem === "drain",
              redirect: relay && mob === primary && i > 0
                ? previous => R.followupTarget(previous, alive, targets) : null,
              launch() {
                if (skill.id !== "0000000" && !i && !copy && mob === primary) addVfx(skill.id,"effect",from,groundY-12,.7);
              },
              impact() {
                if (mob === primary && !shadow) tickSound(i);
                const victim = this.mob;
                if (victim.dying) return;
                const moved = victim !== mob;
                strike(victim, (moved ? 0 : i) + copy*baseHits, shadow, moved);
                if (moved && victim.dying && !victim.isBoss && !victim.add && !victim.isTrial) {
                  Q.credit(state.quests, "relay");
                }
              }
            });
          }
        }
      }
      return;
    }
    for (const mob of targets) if (!mob.dying && mobs.includes(mob)) strike(mob, 0, false);

    function strike(mob, index, shadow, redirected = false) {
      if (Math.random() < freeze) mob.snared = Math.max(1.4, mob.snared);
      if (skill.elem === "star" || skill.elem === "drain") {
        addVfx(skill.id, "hit", mob.x, groundY - 18, mob.isBoss ? 1.12 : 0.9);
      }
      if (skill.snare > 0) mob.snared = Math.max(mob.snared, skill.snare);
      mob.hitFlash = 0.14;
      const guard = mob.isBoss && activeBoss?.pattern === 2 && mob.hp < mob.maxHp/2;
      const bossMult = mob.isBoss ? st.bossBonus * (guard ? .65 : 1) : (chain && !redirected && mob !== primary ? .65 : 1);
      const startHp = mob.hp;

      let totalHitIdx = index;
      const runHit = (mult, isShadow) => {
        const roll = rand(st.statAttackMin, st.statAttackMax);
        const crit = Math.random() * 100 < clamp(st.critRate + skillCritBonus, 0, 100);
        const dmg = Math.max(1, Math.floor(roll * basePow * mult * bossMult * (crit ? st.critMult : 1.0)));
        if (mob.isBoss && activeBoss?.arms > 0) {
          activeBoss.arms--;
          addDamagePopup(mob.x, groundY - 80, 0, { crit:false, stackIndex:totalHitIdx++,isViolet:true });
          return;
        }
        mob.hp -= dmg;
        if (skill.elem === "drain" && !isShadow) {
          player.hp = Math.min(player.maxHp, player.hp + Math.min(player.maxHp * 0.25, dmg * 0.4));
        }
        addDamagePopup(mob.x, groundY - (mob.isBoss ? 76 : 50), dmg, {
          crit,
          stackIndex: totalHitIdx++,
          isViolet: isShadow || (state.dmgSkin === "violet" && !crit),
        });
        recordHit(skill, `Lv.${mob.lv} ${mob.name}`, dmg, crit);
      };

      if (isStarSkill) runHit(shadow ? cloneDamage : 1, shadow);
      else {
        for (let h = 0; h < baseHits; h++) runHit(1, false);
        if (hasShadow && skill.elem === "avenger") runHit(cloneDamage, true);
      }

      if (fire && startHp > mob.hp) mob.burn = { amount: (mob.burn?.amount || 0) + (startHp - mob.hp)*fire, ticks: 3, timer: mob.burn?.timer ?? 1 };
      phaseGuard(mob);
      if (mob.hp <= 0 && !mob.dying) killMob(mob, st);
      if (activeBoss && mob.uid === activeBoss.uid) activeBoss.hp = Math.max(0, mob.hp);
    }
    updateBossHud();
  }

  function rollBossStarDrops(stageIdx, mobX, st, firstReward) {
    const candidates = DATA.THROWING_STARS.filter(s => s.sourceStage === stageIdx);
    const announce = msg => showToast(firstReward ? firstReward + " · " + msg : msg);
    if (!candidates.length) { if (firstReward) showToast(firstReward); return; }
    let droppedAny = false;
    for (const star of candidates) {
      const effRate = clamp(star.dropRate * st.starDropMult, 0, 0.95);
      if (Math.random() < effRate) {
        droppedAny = true;
        starDrops.push({ starId: star.id, x: mobX + rand(-18, 18), y: groundY - 22, vx: rand(-65, 65), vy: rand(-185, -135), age: 0, collected: false });
        addStar(star,1,st,false,mobX);
        if(firstReward)showToast(firstReward);
      }
    }
    if (!droppedAny) {
      const best = candidates[0];
      const effPct = Math.round(clamp(best.dropRate * st.starDropMult, 0, 0.95) * 100);
      announce(`보스 처치! 표창이 나오지 않았어요. (${best.name} ${effPct}%)`);
    }
  }

  function killMob(mob, st) {
    mob.dying = true;
    mob.dieTime = 0;
    mob.hp = 0;
    if (mob.add) return;
    if (mob.isBoss && activeBoss?.challenge != null) return finishWave();
    if (mob.isBoss && activeBoss?.floor) { finishFloor(); return; }
    if (!mob.isTrial) {
      Q.credit(state.quests, mob.isBoss ? "boss" : "hunt");
      const idx = bestiary.indexOf(mob.isBoss ? getStage().boss : getStage().mobs.find(m=>m.id === mob.id));
      if (idx >= 0) {
        state.cards[idx] = (state.cards[idx] || 0) + 1;
        if (state.cards[idx] === 1 && state.activeTab === "book") renderBookTab($("tabBody"));
      }
      if (petLevel() && state.pet) state.petExp++;
      if (Math.random() < (mob.isBoss ? difficulty().gear : .015)) collectGear(1, mob.isBoss,false,mob.x);
    }
    state.totalKills += 1;

    const mesoGain = Math.floor(mob.meso * st.mesoMult);
    state.meso += mesoGain;
    const coins = mob.isBoss ? 5 : (Math.random() < 0.7 ? 2 : 1);
    for (let i = 0; i < coins; i++) {
      const tier = mesoGain > 100000 ? 3 : mesoGain > 5000 ? 2 : mesoGain > 250 ? 1 : 0;
      mesos.push({ tier, x: mob.x + rand(-14, 14), y: groundY - 12, vx: rand(-55, 55), vy: rand(-130, -80), age: 0, collected: false });
    }
    SFX.meso();
    gainExp(Math.floor(mob.exp * st.expMult));

    if (activeBoss && mob.uid === activeBoss.uid) {
      state.bossKills += 1;
      state.runBossKills = (state.runBossKills || 0) + 1;
      const wasTrial = activeBoss.isTrial;
      const trialTier = activeBoss.trialJobTier;
      const killedStageIdx = state.stageIndex;
      let firstReward = "";
      if (!wasTrial) {
        const key = clearKey();
        if (!state.records[key]) {
          state.records = { ...state.records, [key]:true };
          firstReward = difficulty().name + " 최초 클리어 · 영구 " + R.milestones.find(m => m.key === key).label;
        }
        state.clears[key] = true;
        const elapsed=Math.max(.01,activeBoss.maxTimer-activeBoss.timer);state.bossTimes[key]=Math.min(state.bossTimes[key]||Infinity,elapsed);
        grantHard(1);
        state.huntMarks[markKey(killedStageIdx)]=markCount(killedStageIdx)+1;
        if(Math.random()<.20)state.scrollStock["60"]++;
        if(Math.random()<.04)state.scrollStock["10"]++;
        if (!activeBoss.assisted) state.autoClears[clearKey()] = Math.max(.5, activeBoss.maxTimer - activeBoss.timer);
      }
      mobs = mobs.filter(m => !m.add);
      slow = seal = 0;
      activeBoss = null;
      updateBossHud();
      if (wasTrial && trialTier) {
        completeJobAdvancement(trialTier,autoTrial); autoTrial=false;
      } else {
        rollBossStarDrops(killedStageIdx, mob.x, st, firstReward);
        if (state.stageIndex < DATA.STAGES.length - 1) {
          const nextIdx = state.stageIndex + 1;
          const nextSt = DATA.STAGES[nextIdx];
          state.maxStageUnlocked = Math.max(state.maxStageUnlocked, nextIdx);
          if (!state.lockMap && !state.autoRepeat && state.level >= nextSt.reqLv && state.stageIndex === killedStageIdx) {
            state.stageIndex = nextIdx;
            getMapImg(nextSt.mapId);
          }
        }
        state.stageKills = 0;
      }
      if (!wasTrial && canRepeat()) repeatDelay = .85;
      bossReadyToasted = false;
      syncBgm();
      saveGame(true);
      updateNotifDots();
      renderBottomTab();
    } else if (!activeBoss) {
      state.stageKills = Math.min(10, state.stageKills + 1);
      if (state.stageKills >= 10) {
        if (state.autoBoss && allowAutoBoss()) spawnFieldBoss(state.stageIndex);
        else if (!bossReadyToasted && allowAutoBoss()) {
          bossReadyToasted = true;
          showToast("⚔ 보스 입장 준비 완료! 왼쪽 위 [보스 도전]을 눌러주세요!");
        }
      }
    }
  }

  function gainExp(amount, quiet = false) {
    const prevLv = state.level;
    state.exp += amount;
    let leveled = false, guard = 0;
    while (guard++ < (quiet ? 100000 : 30)) {
      const need = expForLevel(state.level);
      if (state.exp < need) break;
      state.exp -= need;
      state.level += 1;
      state.sp += state.jobTier === 0 ? 1 : (state.jobTier === 1 ? 2 : 3);
      leveled = true;
    }
    if (leveled) Q.observe(state);
    if (leveled && !quiet) {
      const st = getComputedStats();
      player.maxHp = st.maxHp; player.maxMp = st.maxMp; player.hp = st.maxHp; player.mp = st.maxMp;
      levelUpEff = { t: 0, dur: 1.0 };
      SFX.levelUp();
      const newlyOpen = DATA.STAGES.find((s, idx) => idx <= state.maxStageUnlocked && prevLv < s.reqLv && state.level >= s.reqLv);
      if (newlyOpen) showToast(`🗺 신규 사냥터 개방: ${newlyOpen.name} (${newlyOpen.recLv})!`);
      else showToast(`🎉 LEVEL UP! Lv.${state.level} (SP 획득!)`);
      updateNotifDots();
      renderBottomTab();
      saveGame(true);
    }
  }

  function completeJobAdvancement(tier, automatic = false) {
    const job = DATA.JOBS[tier];
    if (!job || state.jobTier >= tier) return;
    state.jobTier = tier;
    Q.observe(state);
    state.sp += job.spReward;
    if (tier === 1) {
      equipLoot(addStarter("1472000").uid,false);
      if(!equippedEntry("star"))equipLoot(addStarter("2070000").uid,false);
      state.ownedStars["2070000"]=Math.max(1,state.ownedStars["2070000"]||0);
      syncOwned();wearStrongest();
      player.x = clamp(76, 48, Math.max(90, viewW * 0.25));
      player.anim = "stand1";
      getStarBullet(state.equippedStar);
    }
    for (const id of jobSkills[tier]) state.skills[id] = Math.max(1, skillLv(id));
    getCharSheet(job.key, "stand1");
    getCharSheet(job.key, "swingO1");
    prewarmSfx();
    jobUpEff = { t: 0, dur: 1.3 };
    screenFlash = 0.4;
    SFX.jobUp();
    logLine(job.name + " 전직 성공! SP +" + job.spReward);
    if (!automatic && !autoTrial && !document.querySelector(".modal-backdrop:not(.hidden)")) openJobModal(tier, true);
    else showToast(job.name + " 전직 성공!");
    renderQuickslots();
    updateNotifDots();
    renderBottomTab();
    saveGame(true);
  }

  function doRebirth() {
    const pv = calcRebirthPreview();
    if (!pv.unlocked || pv.crystals <= 0) return;
    const prevKeep = {
      maxDamage: state.maxDamage,
      totalKills: state.totalKills,
      bossKills: state.bossKills,
      sound: state.sound,
      bgm: state.bgm,
      dmgSkin: state.dmgSkin,dmgQuality:state.dmgQuality,dmgScale:state.dmgScale,dmgFormat:state.dmgFormat,bagLayout:state.bagLayout,
      equippedStar: state.equippedStar, nickname:state.nickname,
    };
    const prevRb = state.rebirthBonus || { dmgPct: 0, attPct: 0, expPct: 0, mesoPct: 0 };
    const nextRebirthBonus = {
      dmgPct: (prevRb.dmgPct || 0) + pv.gainDmgPct,
      attPct: (prevRb.attPct || 0) + pv.gainAttPct,
      expPct: (prevRb.expPct || 0) + pv.gainExpPct,
      mesoPct: (prevRb.mesoPct || 0) + pv.gainMesoPct,
    };
    const nextRebirth = state.rebirthCount + 1;
    const nextCrystals = state.rebirthCrystals + pv.crystals;
    // Keep farmed throwing star collection permanently across rebirths!
    const { records, challenges, cards, medals, bestFloor, petExp, pet, autoSell, disabled, preset, pinStar, quests, automation, starStrategy, hardShards, careerRewards,
      lootSeq,collection,scrollStock,inheritUid,wishlist,huntMarks,autoSalvage,dojoTime,bossTimes,market,recentLoot,lockedLoot,gearPresets,titleId } = state;
    const kept=inventory().filter(i=>isStar(i)||i.uid===inheritUid);
    const powder=state.powder+inventory().filter(i=>!isStar(i)&&i.uid!==inheritUid&&itemById[i.id].cost>0).reduce((n,i)=>n+L.salvageValue(i),0);
    const starUid=state.equipUids.star;
    state = freshRunState({ ...state.blessings }, nextRebirth, nextCrystals, prevKeep, nextRebirthBonus, state.ownedStars);
    Object.assign(state, { records, challenges, cards, medals, bestFloor, petExp, pet, autoSell, disabled, preset, pinStar, quests, automation, starStrategy, hardShards, careerRewards,
      lootSeq,collection,powder,scrollStock,inheritUid,wishlist,huntMarks,autoSalvage,dojoTime,bossTimes,market,recentLoot,lockedLoot,gearPresets,titleId,lootBag:Object.fromEntries(kept.map(i=>[i.uid,i])),equipUids:{star:starUid} });
    normalizeInventory();
    $("lootBanner")?.classList.add("hidden");
    Q.observe(state);
    resetBattle();
    state.activeTab = "rebirth";
    resetScrollConfirmId = null;
    populateField();
    jobUpEff = { t: 0, dur: 1.35 };
    screenFlash = 0.6;
    SFX.rebirth();
    showToast(`✦ ${nextRebirth}차 환생(${pv.grade})! 결정 +${pv.crystals} · 최종뎀 +${pv.gainDmgPct}% (표창 유지!)`);
    closeModal("rebirthModal");
    renderQuickslots();
    renderBottomTab();
    updateNotifDots();
    saveGame(true);
  }

  // ===================== IFRAME-SAFE SIZING & CANVAS =====================
  function syncShellHeight() {
    const shell = $("appShell");
    const topPane = $("topPane");
    if (!shell || !topPane) return;
    shell.style.setProperty("--screen", Math.max(570, window.innerHeight || 740) + "px");
  }

  const FLYING_MOBS = new Set(["8150000", "8150300", "8150301"]);

  function computeMapViewport() {
    const st = getStage();
    const mapEntry = getMapEntry(st.mapId);
    const mw = mapEntry?.w || 840;
    const mh = mapEntry?.h || 300;
    const mgy = mapEntry?.gy || 254;
    const worldScale = Math.max(viewH / mh, viewW / mw);
    const dw = mw * worldScale;
    const dh = mh * worldScale;
    const dx = Math.round((viewW - dw) / 2);
    const dy = clamp(Math.round(viewH * 0.85 - mgy * worldScale), Math.round(viewH - dh), 0);
    const gy = Math.round(dy + mgy * worldScale);
    return { mapEntry, mw, mh, mgy, worldScale, dw, dh, dx, dy, gy };
  }

  function resizeCanvas() {
    if (!canvasWrap || !canvas || !ctx) return;
    const rect = canvasWrap.getBoundingClientRect();
    const w = Math.floor(rect.width || canvasWrap.clientWidth || 390);
    const h = Math.floor(rect.height || canvasWrap.clientHeight || 200);
    if (w < 40 || h < 40) return;
    if (viewW !== w) {
      const scale = w / viewW;
      for (const m of mobs) { m.x *= scale; m.patrolMin *= scale; m.patrolMax *= scale; }
      player.x *= scale;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    viewW = w; viewH = h;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if(damageCanvas&&damageCtx){
      const hdDpr=Math.min(window.devicePixelRatio||1,state.dmgQuality==="hd"?3:1.5);
      damageCanvas.width=Math.round(w*hdDpr);damageCanvas.height=Math.round(h*hdDpr);
      damageCtx.setTransform(hdDpr,0,0,hdDpr,0,0);damageCtx.imageSmoothingEnabled=true;damageCtx.imageSmoothingQuality="high";
    }
    groundY = computeMapViewport().gy;
    player.x = clamp(player.x, 48, Math.max(90, viewW * 0.30));
    player.y = groundY;
    for (const m of mobs) {
      m.patrolMin = Math.max(95, viewW * 0.32);
      m.patrolMax = Math.max(160, viewW - 38);
      m.x = clamp(m.x, m.patrolMin, m.patrolMax);
    }
  }

  function drawSheet(sheet, x, y, progress, flipX = false, scale = 1.0, alpha = 1.0, tilt = 0) {
    if (!sheet || !sheet.img || !sheet.img.complete || sheet.img.naturalWidth === 0) return false;
    const idx = Math.min(sheet.frames - 1, Math.max(0, Math.floor(progress) % sheet.frames));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    if (tilt) ctx.rotate(tilt);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(sheet.img, idx * sheet.fw, 0, sheet.fw, sheet.fh, -sheet.ax * scale, -sheet.ay * scale, sheet.fw * scale, sheet.fh * scale);
    ctx.restore();
    return true;
  }

  // Classic and HD use separate, sprite-derived silhouette and baseline metrics.
  function damageLayout(d){
    const ratio=clamp(d.age/d.life,0,1);
    const popScale=d.age<.05?.88+(d.age/.05)*.17:d.age<.11?1.05-((d.age-.05)/.06)*.05:1;
    const str=window.MAPLE_DAMAGE.popup(d.amount,state.dmgFormat),large=d.amount>=10000;
    const setName=d.crit?"NoCri0":d.isViolet?"NoViolet0":"NoRed0";
    const retro=state.dmgQuality!=="hd",size=state.dmgScale||.9;
    const run=window.MAPLE_DAMAGE.measure(str,window.MAPLE_DAMAGE_SPACING[retro?"retro":"hd"][setName]);
    const sprites=[];let ready=!!run,nominalW=0;
    for(const [i,item] of (run?.glyphs||[]).entries()){
      const sp=getDamageSprite(setName,item.ch);
      if(!sp){ready=false;break;}
      if(!sp.img?.complete||!sp.img.naturalWidth)ready=false;
      sprites.push({sp,x:item.x,y:item.y});
      nominalW+=i===str.length-1?sp.w:large?sp.w-(/^[0-9]$/.test(item.ch)?3:2):Math.max(12,sp.w-4);
    }
    const refH=run?.height||(d.crit?39:33);
    if(!run){ctx.font="bold "+refH+"px sans-serif";nominalW=ctx.measureText(str).width;}
    const totalW=run?.width||nominalW;
    const widthLimit=large?Math.max(96,viewW*(activeBoss?(retro?.55:.60):(retro?.49:.54)))*size:Math.max(42,viewW*(activeBoss?.35:.15))*size;
    const ds=clamp((d.worldScale||.9)*.95,.62,.95);
    // Keep the previous font size even at the width cap: fitting against only
    // the newly kerned width would enlarge the glyphs and undo compact tracking.
    const scale=Math.min((d.crit?.90:.86)*popScale*ds*size,widthLimit/Math.max(1,totalW,nominalW));
    return {str,setName,sprites,ready,totalW,refH,scale,large,retro,
      y:d.y-Math.min(d.stackIndex||0,8)*Math.min(17,refH*scale+.75)-(1-Math.pow(1-ratio,2))*33,
      alpha:ratio>.68?1-(ratio-.68)/.32:1};
  }
  function drawMapleDamage(d,placement,layout) {
    if(d.age<0)return;
    const l=layout||damageLayout(d);
    if(!placement)return;
    const margin=l.totalW*l.scale*.5+3;
    const x=placement?placement.x:clamp(d.x,margin,viewW-margin),y=placement?placement.y:l.y;
    ctx.save();ctx.globalAlpha=l.alpha;ctx.translate(x,y);ctx.scale(l.scale,l.scale);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=l.retro?"medium":"high";
    if(!l.ready){
      // During initial image decoding only, use matching gradient and outline.
      ctx.font="bold "+l.refH+"px sans-serif";ctx.textAlign="center";ctx.textBaseline="bottom";ctx.lineJoin="round";
      const grad=ctx.createLinearGradient(0,-l.refH,0,0);
      const colors=d.crit?["#dd0000","#ff55ee"]:d.isViolet?["#7733ee","#ee11cc"]:["#ff3322","#ffee11"];
      grad.addColorStop(0,colors[0]);grad.addColorStop(1,colors[1]);
      ctx.lineWidth=5;ctx.strokeStyle="#0b0c0e";ctx.strokeText(l.str,0,0,l.totalW);
      ctx.lineWidth=3;ctx.strokeStyle="#fff";ctx.strokeText(l.str,0,0,l.totalW);
      ctx.fillStyle=grad;ctx.fillText(l.str,0,0,l.totalW);ctx.restore();return;
    }
    let cursorX=-l.totalW/2;
    if(d.crit&&l.retro){
      const eff=getDamageSprite("NoCri1","effect","retro");
      if(eff?.img?.complete&&eff.img.naturalWidth){
        const ew=l.refH*1.13,eh=l.refH*.84;
        ctx.save();ctx.globalAlpha=l.alpha*.94;ctx.drawImage(eff.img,cursorX-ew*.40,-l.refH*.94,ew,eh);ctx.restore();
      }
    }else if(d.crit){
      // Soft HD critical burst, contained within the label's own box.
      ctx.save();ctx.globalAlpha=l.alpha*.66;
      const fx=cursorX+Math.min(14,l.totalW*.25),fy=-l.refH*.58,fr=l.refH*.63;
      const g=ctx.createRadialGradient(fx,fy,0,fx,fy,fr);
      g.addColorStop(0,"#fff5c6aa");g.addColorStop(.5,"#ffb9da55");g.addColorStop(1,"#ff88ba00");
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(fx,fy,fr,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    // Do not round each advance: the shared transform keeps consecutive
    // narrow digits and the shorter Hangul baseline steady while the hit rises.
    for(const item of l.sprites)ctx.drawImage(item.sp.img,item.x,item.y,item.sp.w,item.sp.h);
    ctx.restore();
  }

  function projectilePoint(sh, scale) {
    const p = clamp(sh.age / sh.life, 0, 1);
    const toY = groundY - (sh.mob.isBoss ? 37 : 19) * scale;
    return {
      x: sh.x1 + (sh.mob.x - sh.x1) * p,
      y: sh.y1 + (toY - sh.y1) * p - Math.sin(p * Math.PI) * 4
    };
  }

  function redirectProjectile(sh) {
    const next = sh.redirect(sh.mob);
    if (!next || !mobs.includes(next)) { sh.redirect = null; return; }
    // Preserve the exact point already reached in flight. Allow extra travel time
    // for distant targets, keeping the normal double-hit rhythm at close range.
    const point = projectilePoint(sh, computeMapViewport().worldScale);
    sh.x1 = point.x;
    sh.y1 = point.y;
    sh.life = Math.max(sh.life - Math.max(sh.age, 0), clamp(Math.abs(next.x - point.x) / 2100, .05, .22));
    sh.age = Math.min(0, sh.age);
    sh.mob = next;
  }

  function renderFrame() {
    if (!ctx) return;
    if (canvasWrap && canvasWrap.clientWidth > 40 && Math.abs(canvasWrap.clientWidth - viewW) > 4) resizeCanvas();

    ctx.save();
    const shakeX=screenShake>0?rand(-screenShake*10,screenShake*10):0,shakeY=screenShake>0?rand(-screenShake*6,screenShake*6):0;
    if(screenShake>0)ctx.translate(shakeX,shakeY);

    const vp = computeMapViewport();
    const { mapEntry, worldScale, dw, dh, dx, dy } = vp;
    groundY = vp.gy;
    player.y = groundY;

    const bgImg = mapEntry?.img;
    if(activeBoss?.floor)Appearance.drawDojo(ctx,viewW,viewH,groundY,activeBoss.floor);
    else if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bgImg, dx, dy, Math.round(dw), Math.round(dh));
      const grad = ctx.createLinearGradient(0, 0, 0, viewH);
      grad.addColorStop(0, "rgba(8,15,28,0.10)");
      grad.addColorStop(0.75, "rgba(8,15,28,0.0)");
      grad.addColorStop(1, "rgba(8,15,28,0.22)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, groundY);
      sky.addColorStop(0, "#38bdf8"); sky.addColorStop(1, "#bae6fd");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, viewW, groundY);
      ctx.fillStyle = "#65a30d"; ctx.fillRect(0, groundY, viewW, 8);
      ctx.fillStyle = "#3f6212"; ctx.fillRect(0, groundY + 8, viewW, viewH - groundY);
    }

    // Shadow Partner translucent dark clone behind player
    const jobKey = getActiveCharKey();
    const charSheet = getCharSheet(jobKey, player.anim);
    const charFrame = charSheet
      ? (player.anim === "swingO1"
        ? (state.jobTier ? (player.swingLock > player.swingDuration*.70 ? 2 : player.swingLock > player.swingDuration*.20 ? 1 : 0)
          : Math.min(2, Math.floor((1 - player.swingLock / player.swingDuration) * 3)))
        : (player.anim === "walk1" ? player.animTime * 6.5 : player.animTime * 2.4))
      : 0;
    const charScale = charSheet ? (charSheet.natScale || 1) * worldScale * 0.96 : 1;

    if (buffs["4111002"] > 0 && charSheet) {
      ctx.save();
      ctx.filter = "brightness(0.28) sepia(1) hue-rotate(235deg) saturate(4.5)";
      drawSheet(charSheet, player.x - player.facing * 24, groundY + 1, Math.max(0, charFrame - 0.35), player.facing > 0, charScale, 0.58);
      ctx.restore();
    }

    // Player shadow & active buff aura
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.beginPath();
    ctx.ellipse(player.x, groundY + 1, 14 * worldScale, 3.5 * worldScale, 0, 0, Math.PI * 2);
    ctx.fill();
    if (buffs["4001003"] > 0 || buffs["4101004"] > 0 || buffs["4111002"] > 0) {
      ctx.save();
      ctx.strokeStyle = buffs["4111002"] > 0 ? "rgba(192,132,252,0.85)" : "rgba(56,189,248,0.72)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(player.x, groundY - 2, (20 + Math.sin(performance.now() * 0.01) * 3) * worldScale, 5 * worldScale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (charSheet) {
      const pAlpha = buffs["4001003"] > 0 ? 0.62 : 1.0;
      const costume={x:player.x,y:groundY+1,scale:charScale,sheet:charSheet,frame:charFrame,facing:player.facing,alpha:pAlpha,jobTier:state.jobTier,equipment:Object.fromEntries(Object.keys(slotFields).map(k=>[k,equippedEntry(k)])),title:Appearance.selectedTitle(state)};
      Appearance.drawEquipment(ctx,costume,"behind");
      drawSheet(charSheet, player.x, groundY + 1, charFrame, player.facing > 0, charScale, pAlpha);
      Appearance.drawEquipment(ctx,costume,"front");
    }

    // Monsters & Bosses
    for (const m of mobs) {
      const animKey = m.dying || m.hitFlash > 0 ? "hit1" : m.anim;
      const sheet = getMobSheet(m.id, animKey);
      const dieP = m.dying ? clamp(m.dieTime / 0.42, 0, 1) : 0;
      const alpha = m.dying ? 1 - dieP : 1;
      const isFly = FLYING_MOBS.has(String(m.id));
      const drawY = groundY + (isFly ? 0 : 1) + (m.dying ? dieP * 10 : 0);
      const tilt = m.dying ? dieP * 0.35 * (m.facing >= 0 ? 1 : -1) : 0;
      const nat = sheet?.natScale || 1;
      const mobScale = m.isBoss ? Math.min(1.35, nat) * worldScale : nat * worldScale * 0.96;
      const renderedH = sheet ? Math.round(sheet.fh * mobScale) : (m.isBoss ? 86 : 40);
      const renderedW = sheet ? Math.round(sheet.fw * mobScale) : (m.isBoss ? 82 : 40);

      ctx.fillStyle = `rgba(0,0,0,${0.28 * alpha})`;
      ctx.beginPath();
      ctx.ellipse(m.x, groundY + 1, clamp(renderedW * 0.42, 12, 46), 3.8 * worldScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (m.id === "storm") drawStormCore(m, worldScale);
      else if (sheet) drawSheet(sheet, m.x, drawY, m.animTime * 5, m.facing > 0, mobScale, alpha, tilt);

      if (m.snared > 0 && !m.dying) {
        ctx.save();
        ctx.strokeStyle = "rgba(192,132,252,0.85)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(m.x - renderedW * 0.45, groundY - renderedH * 0.8);
        ctx.lineTo(m.x + renderedW * 0.45, groundY - renderedH * 0.2);
        ctx.moveTo(m.x + renderedW * 0.45, groundY - renderedH * 0.8);
        ctx.lineTo(m.x - renderedW * 0.45, groundY - renderedH * 0.2);
        ctx.stroke();
        ctx.restore();
      }

      if (!m.dying && !m.isBoss) {
        const bw = clamp(renderedW * 0.9, 30, 48);
        const by = groundY - renderedH - 10;
        ctx.fillStyle = "rgba(0,0,0,0.75)";
        ctx.fillRect(m.x - bw / 2 - 1, by - 1, bw + 2, 6);
        const pct = clamp(m.hp / m.maxHp, 0, 1);
        ctx.fillStyle = pct > 0.35 ? "#22c55e" : "#ef4444";
        ctx.fillRect(m.x - bw / 2, by, bw * pct, 4);
      }
    }

    // Meso drops
    for (const c of mesos) {
      const ms = getEffectSheet(`meso_${c.tier}`);
      if (ms) drawSheet(ms, c.x, c.y, c.age * 10, false, (ms.natScale || 1) * worldScale * 0.9, 1);
    }

    // Glowing Star Loot Drops leaping from bosses!
    for (const sd of starDrops) {
      const im = getItemImg(sd.starId);
      ctx.save();
      ctx.translate(Math.round(sd.x), Math.round(sd.y));
      if(sd.rare){
        const tint=sd.rarity===5?"#ff79cb":sd.rarity===4?"#72f7a7":"#ffd86e";
        const beam=ctx.createLinearGradient(0,-145,0,0);beam.addColorStop(0,tint+"00");beam.addColorStop(.65,tint+"aa");beam.addColorStop(1,tint);
        ctx.fillStyle=beam;ctx.fillRect(-9,-145,18,145);
      }
      ctx.fillStyle = sd.rare ? "rgba(255,235,100,0.75)" : "rgba(250,204,21,0.35)";
      ctx.beginPath();
      ctx.arc(0, 0, 18 + Math.sin(sd.age * 14) * 3, 0, Math.PI * 2);
      ctx.fill();
      if (im && im.complete && im.naturalWidth > 0) ctx.drawImage(im, -14, -14, 28, 28);
      ctx.restore();
    }

    // Real Spinning Throwing Star Projectiles
    for (const sh of starShots) {
      if (sh.age < 0) continue;
      const p = clamp(sh.age / sh.life, 0, 1);
      const { x: sx, y: sy } = projectilePoint(sh, worldScale);
      const bSheet = getStarBullet(sh.starId);
      ctx.save();
      if (sh.isShadow) ctx.filter = "brightness(0.35) sepia(1) hue-rotate(240deg) saturate(4)";
      else if (sh.isDrain) ctx.filter = "hue-rotate(110deg) saturate(1.8)";
      ctx.globalAlpha = sh.isShadow ? 0.72 : 1.0;
      if (bSheet && bSheet.img && bSheet.img.complete && bSheet.img.naturalWidth > 0) {
        drawSheet(bSheet, sx, sy, sh.age * 25, sh.mob.x < sh.x1, (bSheet.natScale || 1) * worldScale * 0.9, sh.isShadow ? 0.7 : 1);
      } else {
        ctx.translate(Math.round(sx), Math.round(sy));
        ctx.rotate(p * Math.PI * 8);
        ctx.fillStyle = sh.isShadow ? "#a855f7" : (sh.isDrain ? "#4ade80" : "#e0f2fe");
        ctx.fillRect(-5, -2, 10, 4); ctx.fillRect(-2, -5, 4, 10);
      }
      ctx.restore();
    }

    // Giant Avenger piercing star
    for (const av of avengerShots) {
      const p = clamp(av.age / av.life, 0, 1);
      const ax = av.x1 + (av.x2 - av.x1) * p;
      if (av.sheet) drawSheet(av.sheet, ax, av.y, av.age * 18, av.facing < 0, (av.sheet.natScale || 1) * worldScale * 1.0, 0.95);
    }

    // Beginner Sword / Axe Crescent Slash Arcs
    for (const sa of slashArcs) {
      const p = clamp(sa.age / sa.life, 0, 1);
      ctx.save();
      ctx.translate(Math.round(sa.x), Math.round(sa.y));
      ctx.scale(sa.facing, 1);
      ctx.globalAlpha = 1 - p;
      ctx.lineCap = "round";
      ctx.strokeStyle = sa.kind === "axe" ? "rgba(253,186,116,0.9)" : "rgba(226,232,240,0.95)";
      ctx.lineWidth = (1 - p * 0.5) * (sa.kind === "axe" ? 7 : 5);
      ctx.beginPath();
      ctx.arc(-4, 0, 22 * worldScale + p * 8, -Math.PI * 0.45, Math.PI * 0.35);
      ctx.stroke();
      ctx.restore();
    }

    // Beginner Three Snails
    for (const ss of snailShots) {
      const p = clamp(ss.age / ss.life, 0, 1);
      const sx = ss.x1 + (ss.x2 - ss.x1) * p;
      const sy = ss.y1 + (ss.y2 - ss.y1) * p - Math.sin(p * Math.PI) * 14;
      ctx.save();
      ctx.translate(Math.round(sx), Math.round(sy));
      ctx.rotate(p * Math.PI * 4);
      ctx.fillStyle = "#f97316"; ctx.strokeStyle = "#431407"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 7 * worldScale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, 3.6 * worldScale, 0, Math.PI * 1.4); ctx.stroke();
      ctx.restore();
    }

    // Skill VFX
    for (const v of vfxList) {
      const p = v.t / v.dur;
      drawSheet(v.sheet, v.x, v.y, p * v.sheet.frames, false, v.scale * (v.sheet.natScale || 1) * worldScale * 0.85, p > 0.78 ? 1 - (p - 0.78) / 0.22 : 1);
    }

    if (levelUpEff) {
      const s = getEffectSheet("levelUp");
      if (s) drawSheet(s, player.x, groundY - 4, (levelUpEff.t / levelUpEff.dur) * s.frames, false, (s.natScale || 1) * worldScale * 0.8, 1);
    }
    if (jobUpEff) {
      const s = getEffectSheet("jobChanged");
      if (s) drawSheet(s, player.x, groundY - 6, (jobUpEff.t / jobUpEff.dur) * s.frames, false, (s.natScale || 1) * worldScale * 0.85, 1);
    }

    const mainCtx=ctx;
    if(damageCtx){ctx=damageCtx;ctx.clearRect(0,0,viewW,viewH);ctx.save();ctx.translate(shakeX,shakeY);}
    try{
      const labels=[],layouts=new Map();
      ctx.save();
      for(const d of dmgPopups.slice().reverse()){
        if(d.age<0)continue;
        d.worldScale=worldScale;
        const l=damageLayout(d);layouts.set(d,l);
        labels.push({key:d,x:d.x,y:l.y,width:l.totalW*l.scale+1,height:l.refH*l.scale+1});
      }
      ctx.restore();
      const maxBaseline=Math.max(34,groundY-25);
      // Short/narrow mobile scenes have a larger tap-safe toolbar. Keep
      // label ink below that toolbar without changing glyph size or format.
      const minBaseline=viewW<=365?Math.min(maxBaseline,Math.max(34,44+Math.max(0,...labels.map(l=>l.height)))):34;
      const placed=window.MAPLE_DAMAGE.place(labels,viewW,minBaseline,maxBaseline);
      for(const d of dmgPopups) drawMapleDamage(d,placed.get(d),layouts.get(d));
    }finally{if(damageCtx){ctx.restore();ctx=mainCtx;}}

    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(224,242,254,${screenFlash * 0.55})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    ctx.restore();
  }

  let automationClock=0, autoTrial=false, autoTrialRetry=0;
  function automationTick(dt) {
    autoTrialRetry=Math.max(0,autoTrialRetry-dt);
    automationClock+=dt;
    if(automationClock<5)return;
    automationClock=0;
    if(state.activeTab==="book")refreshRank();
    if (document.querySelector(".modal-backdrop:not(.hidden)") || activeBoss?.isTrial) return;
    const a=state.automation;
    let changed=false;
    if(a.stats && state.rebirthCount>=2) {
      const order=a.strategy==="growth"?["exp","att","luk","haste"]:a.strategy==="boss"?["att","luk","crit","haste"]:["att","luk","haste","meso"];
      // One affordable point per priority every 5s; preserve money for manual equipment.
      for(const key of order){
        const u=DATA.STAT_UPGRADES.find(x=>x.key===key), lv=state.upgrades[key]||0, cost=statUpgradeCost(u,lv);
        if(lv<u.maxLv && state.meso>=cost && (cost<=state.meso*.40 || state.meso<300)){
          state.meso-=cost; state.upgrades[key]=lv+1; changed=true;
        }
      }
    }
    if(a.skills && state.rebirthCount>=3 && state.sp>0) {
      const list=(state.jobTier ? (a.strategy==="boss"?["4121007","4111002","4100001","4001344","4101003"]:["4121004","4121007","4111005","4111002","4001344","4101004","4101003"]) : ["0001000"]);
      const eligible=[...list,...DATA.SKILLS.filter(x=>x.jobTier===state.jobTier && x.id!=="0000000").map(x=>x.id)]
        .map(id=>DATA.SKILLS.find(x=>x.id===id)).find(x=>x && x.jobTier<=state.jobTier && skillLv(x.id)<x.maxLv);
      if(eligible){const points=Math.min(5,state.sp,eligible.maxLv-skillLv(eligible.id));state.skills[eligible.id]=skillLv(eligible.id)+points;state.sp-=points;changed=true;}
    }
    if(a.job && state.rebirthCount>=5 && !activeBoss && autoTrialRetry<=0){
      const job=getNextJob();
      if(job && state.level>=job.reqLv){
        if(job.tier===1) completeJobAdvancement(1,true);
        else {
          const st=getComputedStats(), predicted=trialInfo(job).hp/Math.max(1,castDamage(st)*st.bossBonus/st.castInterval);
          if(predicted<=28){autoTrial=true;spawnTrialBoss(job);}
        }
      }
    }
    if(changed){saveGame(true);renderBottomTab();renderQuickslots();}
  }

  // ===================== MAIN LOOP =====================
  let lastTs = performance.now();
  let hudTick = 0;

  let chatClock=0;
  function simulate(dt,now) {
      chatClock+=dt;if(chatClock>=1){Chat.tick(chatClock,{map:getStage().name,level:state.level,job:DATA.JOBS[state.jobTier].name});chatClock=0;}
      automationTick(dt);

      if (screenShake > 0) screenShake = Math.max(0, screenShake - dt);
      if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt * 1.6);
      if (player.jumpCd > 0) player.jumpCd -= dt;
      for (const k of Object.keys(skillCds)) if (skillCds[k] > 0) skillCds[k] = Math.max(0, skillCds[k] - dt);
      for (const k of Object.keys(buffs)) if (buffs[k] > 0) buffs[k] = Math.max(0, buffs[k] - dt);

      player.animTime += dt;
      if (player.swingLock > 0) {
        player.swingLock -= dt;
        if (player.swingLock <= 0) player.anim = "stand1";
      }
      const st = getComputedStats();
      player.maxHp = st.maxHp; player.maxMp = st.maxMp;
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * (activeBoss ? .016 : .09) * dt);
      player.mp = Math.min(player.maxMp, player.mp + Math.max(9, player.maxMp * .048) * dt);

      if (state.jobTier === 0 && player.swingLock <= 0) {
        const living = mobs.filter(m => !m.dying);
        if (living.length > 0) {
          living.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x));
          const dist = living[0].x - player.x;
          if (Math.abs(dist) > 46) {
            player.x = clamp(player.x + Math.sign(dist) * 105 * dt, 28, Math.max(60, viewW - 28));
            player.facing = dist >= 0 ? 1 : -1;
            player.anim = "walk1";
            const snailReady = !state.disabled[state.preset].includes("0001000") && skillLv("0001000") > 0 && (skillCds["0001000"] || 0) <= 0;
            if (Math.abs(dist) > 54 && !snailReady) player.attackTimer = Math.max(player.attackTimer, 0.08);
          } else if (player.anim === "walk1") player.anim = "stand1";
        }
      } else if (state.jobTier >= 1 && player.swingLock <= 0 && player.x > Math.max(95, viewW * 0.34)) {
        const homeX = Math.min(82, viewW * 0.22);
        player.x += (homeX - player.x) * Math.min(1, dt * 4);
      }

      boost = Math.max(0, boost - dt); slow = Math.max(0, slow - dt); seal = Math.max(0, seal - dt);
      if (!activeBoss && canRepeat() && repeatDelay <= 0 && allowAutoBoss()) repeatDelay = .85;
      if (!activeBoss && repeatDelay > 0) {
        repeatDelay = Math.max(0, repeatDelay - dt);
        if (!repeatDelay && canRepeat() && allowAutoBoss()) spawnFieldBoss();
      }
      autoMaintainBuffs();
      player.attackTimer -= dt * (boost > 0 ? 1.3 : 1) * (slow > 0 ? .35 : 1);
      if (player.attackTimer <= 0 && !repeatDelay) {
        performCast(queuedSkill, nextAim);
        queuedSkill = nextAim = null;
        player.attackTimer = st.castInterval;
      }
      for (const mob of mobs) if (mob.burn) dotTick(mob, dt);
      if (activeBoss) {
        activeBoss.timer -= dt;
        if (activeBoss.timer <= 0) failFight("시간 초과 · 강화 후 다시 도전하세요.");
        else bossStep(dt);
      }

      for (const m of mobs) {
        m.animTime += dt;
        if (m.hitFlash > 0) m.hitFlash -= dt;
        if (m.snared > 0) m.snared -= dt;
        if (m.dying) { m.dieTime += dt; continue; }
        if (m.snared <= 0) {
          m.x += m.vx * dt;
          if (m.x <= m.patrolMin) { m.x = m.patrolMin; m.vx = Math.abs(m.vx); m.facing = 1; }
          if (m.x >= m.patrolMax) { m.x = m.patrolMax; m.vx = -Math.abs(m.vx); m.facing = -1; }
          m.anim = Math.abs(m.vx) > 2 ? "move" : "stand";
        }
      }
      mobs = mobs.filter(m => !(m.dying && m.dieTime > 0.44));
      ensureMobs();

      for (const c of mesos) {
        c.age += dt;
        if (c.age < 0.75) {
          c.vy += 320 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
          if (c.y > groundY - 4) { c.y = groundY - 4; c.vy = -Math.abs(c.vy) * 0.35; c.vx *= 0.65; }
        } else {
          c.x += (player.x - c.x) * Math.min(1, dt * 8);
          c.y += (groundY - 22 - c.y) * Math.min(1, dt * 8);
          if (Math.hypot(c.x - player.x, c.y - (groundY - 22)) < 16) c.collected = true;
        }
      }
      mesos = mesos.filter(c => !c.collected && c.age < 2.2);

      for (const sd of starDrops) {
        sd.age += dt;
        if (sd.age < 0.85) {
          sd.vy += 360 * dt; sd.x += sd.vx * dt; sd.y += sd.vy * dt;
          if (sd.y > groundY - 12) { sd.y = groundY - 12; sd.vy = -Math.abs(sd.vy) * 0.38; sd.vx *= 0.6; }
        } else {
          sd.x += (player.x - sd.x) * Math.min(1, dt * 7);
          sd.y += (groundY - 26 - sd.y) * Math.min(1, dt * 7);
          if (Math.hypot(sd.x - player.x, sd.y - (groundY - 26)) < 18) sd.collected = true;
        }
      }
      starDrops = starDrops.filter(sd => !sd.collected && sd.age < 2.6);

      starShots = starShots.filter(sh => {
        if (!mobs.includes(sh.mob)) return false;
        if (sh.mob.dying && sh.redirect) redirectProjectile(sh);
        if (sh.age < 0 && sh.age + dt >= 0) sh.launch();
        sh.age += dt;
        if (sh.age < sh.life) return true;
        sh.impact();
        return false;
      });
      for (const av of avengerShots) av.age += dt;
      avengerShots = avengerShots.filter(av => av.age < av.life);
      for (const v of vfxList) v.t += dt;
      vfxList = vfxList.filter(v => v.t < v.dur);
      for (const s of slashArcs) s.age += dt;
      slashArcs = slashArcs.filter(s => s.age < s.life);
      for (const s of snailShots) s.age += dt;
      snailShots = snailShots.filter(s => s.age < s.life);
      for (const d of dmgPopups) d.age += dt;
      dmgPopups = dmgPopups.filter(d => d.age < d.life);

      if (levelUpEff) { levelUpEff.t += dt; if (levelUpEff.t >= levelUpEff.dur) levelUpEff = null; }
      if (jobUpEff) { jobUpEff.t += dt; if (jobUpEff.t >= jobUpEff.dur) jobUpEff = null; }

      const cutoff = now - 5000;
      while (dpsWindow.length > 0 && dpsWindow[0].ts < cutoff) dpsWindow.shift();

  }
  function step(now) {
    try {
      if (pausedAt !== null || document.hidden) { lastTs = now; requestAnimationFrame(step); return; }
      // The offline receipt is a checkpoint: don't advance live combat until acknowledged.
      if(!$("awayModal").classList.contains("hidden")){lastTs=now;renderFrame();requestAnimationFrame(step);return;}
      const elapsed = Math.min(.50, Math.max(.001,(now-lastTs)/1000));
      lastTs=now;
      // Uniform substeps prevent low FPS from slowing combat. Bound recovery after long stalls.
      const steps=Math.ceil(elapsed/.02-1e-6), dt=elapsed/steps;
      for(let i=0;i<steps;i++) simulate(dt,now);
      renderFrame();

      hudTick += elapsed;
      if (hudTick > 0.12) {
        hudTick = 0;
        updateHud();
        if (state.activeTab === "stats") refreshLevelButtons();
        if (!$("damageWindow").classList.contains("hidden")) updateDamageWindow();
      }
      if (now - lastSavedAt > 10000) saveGame(true);
    } catch (err) {
      console.error("loop err:", err);
    }
    requestAnimationFrame(step);
  }

  // ===================== UI UPDATES =====================
  function openModal(id) {
    document.querySelectorAll(".modal-backdrop").forEach(el=>el.classList.toggle("hidden", el.id !== id));
    $(id)?.querySelector(".win-close")?.focus({preventScroll:true});
  }
  function closeModal(id) { $(id)?.classList.add("hidden"); }

  function updateBossHud() {
    const wrap = $("bossBarWrap");
    const ctrlWrap = $("bossCtrlWrap");
    const btn = $("btnChallengeBoss");
    const menuBtn = $("btnBossMenu");
    if (activeBoss) {
      const b = activeBoss;
      $("bossPattern").textContent = (b.arms ? "남은 팔 " + b.arms : seal > 0 ? "스킬 봉인!" : slow > 0 ? "시간 정지!" : R.patterns[b.pattern]) + "  ·  " + Math.ceil(b.pulse) + "초";
      wrap.classList.remove("hidden");
      ctrlWrap?.classList.add("hidden");
      $("bossName").textContent = activeBoss.lv ? `Lv.${activeBoss.lv} ${activeBoss.name}` : activeBoss.name;
      $("bossTimer").textContent = `${Math.max(0, activeBoss.timer).toFixed(1)}s`;
      $("bossHpFill").style.width = `${clamp(activeBoss.hp / activeBoss.maxHp, 0, 1) * 100}%`;
      $("bossHpText").textContent = `${fmt(activeBoss.hp)} / ${fmt(activeBoss.maxHp)}`;
    } else {
      wrap.classList.add("hidden");
      ctrlWrap?.classList.remove("hidden");
      const ready = state.stageKills >= 10;
      if (btn) {
        btn.textContent = ready ? "보스 도전!" : "보스 도전";
        btn.classList.toggle("ready", ready);
      }
      if (menuBtn) {
        menuBtn.textContent = state.autoRepeat ? "반복 ON" : state.autoBoss ? "자동 ON" : "자동 설정";
        menuBtn.classList.toggle("on", !!state.autoBoss);
      }
    }
  }

  let lastRenderedLv = -1;
  function renderLevelDigits(lv) {
    const holder = $("hudLvDigits");
    const plain = $("hudLv");
    if (plain) plain.textContent = lv;
    if (!holder || lastRenderedLv === lv) return;
    lastRenderedLv = lv;
    const digits = RAW_ASSETS.ui?.levelNo;
    const str = String(Math.max(1, Math.floor(lv)));
    if (digits && Object.keys(digits).length >= 10) {
      holder.innerHTML = str.split("").map(ch =>
        digits[ch] ? `<img src="${digits[ch]}" class="lv-digit pixelated" alt="${ch}"/>` : `<span class="lv-fallback">${ch}</span>`
      ).join("");
    } else {
      holder.innerHTML = `<span class="lv-fallback">${str}</span>`;
    }
  }

  function updateNotifDots() {
    const nextJob = getNextJob();
    const jobReady = !!(nextJob && state.level >= nextJob.reqLv);
    $("dotSkills").classList.toggle("hidden", state.sp <= 0 || (!state.jobTier && skillLv("0001000") >= 3));
    $("dotStars")?.classList.toggle("hidden", !state.newStarAlert);
    $("dotJob").classList.toggle("hidden", !jobReady);
    $("jobReadyBanner").classList.toggle("hidden", !jobReady || !!activeBoss);
    if (jobReady) $("jobReadyBanner").textContent = `${nextJob.name} 전직 의뢰`;
    $("dotRebirth").classList.toggle("hidden", !(state.level >= R.requiredLevel(state.runStart)));
    const st = getComputedStats();
    const affordableEquip = DATA.WEAPONS.some(w =>
      !w.dropOnly && !state.ownedWeapons.includes(w.id) &&
      state.jobTier >= (w.reqJob || 0) &&
      state.level >= w.reqLv &&
      state.meso >= Math.floor(w.cost * st.equipDiscount)
    );
    $("dotEquip").classList.toggle("hidden", !affordableEquip&&!entry(state.newestLoot));
  }

  function updateHud() {
    updateDiary();
    refreshQuestTracker();
    const st = getStage();
    $("stageName").textContent = st.name;
    const recEl = $("stageRecLv");
    if (recEl) recEl.textContent = st.recLv || "";
    $("stageProgress").textContent = activeBoss ? (activeBoss.floor ? `무릉 ${activeBoss.floor}층` : activeBoss.challenge != null ? "원정 중" : activeBoss.isTrial ? "전직 시험 중" : "보스전!") : `${state.stageKills}/10`;
    const meter = $("huntMeter");
    meter.hidden = !!activeBoss;
    meter.style.setProperty("--kills", Math.min(10, Math.max(0, state.stageKills)));
    const wkEl = $("stageWeakness");
    if (wkEl) {
      if (st.starBadge) {
        const mult = getComputedStats().starDropMult;
        const info = DATA.THROWING_STARS.filter(s => s.sourceStage === state.stageIndex)
          .map(s => s.name.replace(" 표창","").replace("크리스탈 일비","크일비").replace("밸런스드 퓨리","퓨리")
            + " " + Math.round(Math.min(.95, s.dropRate * mult)*100) + "%").join(" · ");
        wkEl.textContent = "★" + info; wkEl.classList.remove("hidden");
      }
      else wkEl.classList.add("hidden");
    }
    const nextIdx = state.stageIndex + 1;
    const canNext = nextIdx < DATA.STAGES.length && nextIdx <= state.maxStageUnlocked && state.level >= DATA.STAGES[nextIdx].reqLv && !activeBoss?.isTrial;
    $("btnPrevStage").disabled = state.stageIndex <= 0 || !!activeBoss?.isTrial;
    $("btnNextStage").disabled = !canNext;

    const modeBtn = $("btnDifficulty");
    modeBtn.hidden = !state.rebirthCount || !!activeBoss;
    modeBtn.classList.remove("hidden");
    modeBtn.textContent = difficulty().name + " ▾";
    modeBtn.dataset.mode = difficulty().id;
    $("hudMeso").textContent = fmt(state.meso);
    $("hudCrystals").textContent = fmt(state.rebirthCrystals);
    renderLevelDigits(state.level);
    $("hudJob").textContent = DATA.JOBS[state.jobTier].shortName;
    const rbBadge = $("hudRebirthBadge");
    if (state.rebirthCount > 0) { rbBadge.textContent = `${state.rebirthCount}환생`; rbBadge.classList.remove("hidden"); }
    else rbBadge.classList.add("hidden");

    const spInline = $("hudSpInline");
    if (spInline) spInline.textContent = `SP ${state.sp}`;

    const expPct = clamp(state.exp / expForLevel(state.level), 0, 1) * 100;
    $("hudHpFill").style.width = `${clamp(player.hp / player.maxHp, 0, 1) * 100}%`;
    $("hudHpText").textContent = `HP ${Math.floor(player.hp)}/${player.maxHp}`;
    $("hudMpFill").style.width = `${clamp(player.mp / player.maxMp, 0, 1) * 100}%`;
    $("hudMpText").textContent = `MP ${Math.floor(player.mp)}/${player.maxMp}`;
    $("hudExpFill").style.width = `${expPct}%`;
    $("hudExpText").textContent = `EXP ${fmt(state.exp)} [${expPct.toFixed(2)}%]`;

    updateBossHud();
    updateQuickslotCooldowns();
    updateNotifDots();
  }

  function getQuickslotSkills() {
    if (state.jobTier === 0) {
      return [
        DATA.SKILLS.find(s => s.id === "0000000"),
        skillLv("0001000") && DATA.SKILLS.find(s => s.id === "0001000"),
      ].filter(Boolean);
    }
    const preferred = ["4121007", "4121004", "4121003", "4111005", "4111003", "4101005", "4001344", "4111002", "4101004"];
    // Reserve quickslots for skills explicitly switched to manual use.
    const manual = state.disabled[state.preset].filter(id => DATA.SKILLS.some(
      s => s.id === id && s.type !== "passive" && s.jobTier > 0));
    const unlocked = [...new Set([...manual, ...preferred])]
      .map(id => DATA.SKILLS.find(s => s.id === id))
      .filter(s => s && s.jobTier <= state.jobTier && skillLv(s.id) > 0).slice(0, 6);
    if (unlocked.length === 0) unlocked.push(DATA.SKILLS.find(s => s.id === "4001344"));
    return unlocked;
  }

  function renderQuickslots() {
    const list = getQuickslotSkills();
    const buildHtml = () => list.map((s, idx) => {
      const icon = s.id === "0000000" ? getItemSrc(state.equippedWeapon) : getSkillIcon(s.id);
      return `<button class="quickslot" data-qskill="${s.id}" title="${s.name}">
        ${icon ? `<img src="${icon}" width="24" height="24" class="pixelated" style="pointer-events:none;" alt="${s.name}"/>` : `<span>${s.name[0]}</span>`}
        <span class="quickslot-cd" data-qcd="${s.id}" style="height:0%"></span>
        <span class="qs-key">${idx + 1}</span>
      </button>`;
    }).join("");
    $("quickslots").innerHTML = buildHtml();
    $("quickslotsMobile").innerHTML = `<div class="qs-row">${buildHtml()}</div>`;
    document.querySelectorAll("[data-qskill]").forEach(btn => {
      btn.addEventListener("click", () => {
        unlockAudio();
        const sid = btn.getAttribute("data-qskill");
        const s = DATA.SKILLS.find(x => x.id === sid);
        if (!s) return;
        if ((skillCds[s.id] || 0) > 0 || seal > 0 || player.mp < s.mpCost) return;
        if (activeBoss) activeBoss.assisted = true;
        if (s.type === "active") queuedSkill = s.id;
        else if (s.type === "buff") triggerBuff(s);
      });
    });
  }

  function updateQuickslotCooldowns() {
    document.querySelectorAll("[data-qcd]").forEach(el => {
      const sid = el.getAttribute("data-qcd");
      const s = DATA.SKILLS.find(x => x.id === sid);
      const cd = skillCds[sid] || 0;
      const pct = s && s.cd > 0 ? clamp((cd / s.cd) * 100, 0, 100) : 0;
      el.style.height = `${pct}%`;
      el.parentElement.classList.toggle("active-buff", (buffs[sid] || 0) > 0);
    });
  }

  function updateDamageWindow() {
    const st = getComputedStats();
    const dps = dpsWindow.reduce((sum, x) => sum + x.dmg, 0) / 5;
    $("dwStatRange").textContent = `${damageText(st.statAttackMin)} ~ ${damageText(st.statAttackMax)}`;
    $("dwDps").textContent = damageText(dps);
    $("dwMaxDmg").textContent = damageText(state.maxDamage);
    $("dwATT").textContent = fmt(st.totalATT);
    $("dwLukDex").textContent = `${fmt(st.totalLuk)}/${fmt(st.totalDex)}`;
    $("dwCrit").textContent = `${st.critRate.toFixed(1)}%`;
    $("dwKills").textContent = fmt(state.totalKills);
    $("dwStar").textContent = st.starInfo?.star ? `${st.starInfo.star.name} (공+${st.starInfo.total})` : "미장착 (초보자)";
    $("dwLastSkill").textContent = lastSkillName;
    $("btnDmgSkinToggle").textContent = state.dmgSkin === "violet" ? "보라" : "기본";
    $("btnDmgQuality").textContent=state.dmgQuality==="hd"?"HD":"클래식";
    $("btnDmgFormat").textContent=({brief:"간략",minimal:"최소",full:"상세"})[state.dmgFormat]||"간략";
    $("btnDmgScale").textContent=Math.round((state.dmgScale||.9)*100)+"%";

    $("dwHitLog").innerHTML = hitHistory.slice(0, 18).map(h => {
      const icon = h.skillId === "0000000" ? getItemSrc(state.equippedWeapon) : getSkillIcon(h.skillId);
      return `<div class="dw-row">
        <div style="display:flex;align-items:center;gap:5px;min-width:0;">
          ${icon ? `<img src="${icon}" width="16" height="16" class="pixelated" alt=""/>` : ""}
          <span class="truncate" style="color:#33465a;max-width:118px;">${h.skillName} → ${h.mobName}</span>
        </div>
        <span style="font-weight:800;flex-shrink:0;color:${h.crit ? "#a34308" : "#964012"};">${h.crit ? "★" : ""}${damageText(h.dmg)}</span>
      </div>`;
    }).join("") || `<div style="text-align:center;color:#53657a;padding:12px;">공격 기록 대기중...</div>`;
  }

  // ===================== BOTTOM TABS =====================
  function renderBottomTab() {
    document.querySelectorAll(".tab-btn").forEach(b => {
      const selected = b.dataset.tab === state.activeTab;
      b.classList.toggle("active", selected);
      b.setAttribute("aria-selected", String(selected));
      if (selected) $("tabTitle").textContent = b.dataset.title;
    });
    const body = $("tabBody");
    if (body.dataset.tab !== state.activeTab) body.scrollTop = 0;
    body.dataset.tab = state.activeTab;
    if (state.activeTab === "book") renderBookTab(body);
    else if (state.activeTab === "stats") renderStatsTab(body);
    else if (state.activeTab === "skills") renderSkillsTab(body);
    else if (state.activeTab === "stars") { state.newStarAlert = false; updateNotifDots(); renderStarsTab(body); }
    else if (state.activeTab === "equip") renderEquipTab(body);
    else if (state.activeTab === "job") renderJobTab(body);
    else if (state.activeTab === "rebirth") renderRebirthTab(body);
  }

  function refreshLevelButtons() {
    for (const u of DATA.STAT_UPGRADES) {
      const button = $("tabBody").querySelector(`[data-up="${u.key}"]`);
      if (!button) continue;
      const { count, total } = calcBulkUpgrade(u, state.buyQty);
      button.disabled = !count || state.meso < total;
      if (button.dataset.count === String(count) && button.dataset.total === String(total)) continue;
      button.dataset.count = count;
      button.dataset.total = total;
      button.setAttribute("aria-label", count
        ? `${u.name} ${count}레벨 올리기 · ${total} 메소` : u.name + " 최고 레벨");
      button.innerHTML = count
        ? `<b><i aria-hidden="true"></i>레벨업 +${count}</b><small>${fmt(total)}</small>`
        : "<b>MASTER</b>";
    }
  }

  function renderStatsTab(container) {
    const cs = getComputedStats();
    const qtyBtns = [{ v: 1, label: "×1" }, { v: 10, label: "×10" }, { v: "max", label: "MAX" }]
      .map(q => `<button data-qty="${q.v}" class="qty-btn ${String(state.buyQty) === String(q.v) ? "active" : ""}">${q.label}</button>`).join("");

    const rows = DATA.STAT_UPGRADES.map(u => {
      const lv = state.upgrades[u.key] || 0;
      const icon = getSkillIcon(u.icon) || getItemSrc(u.icon);
      return `<div class="item-card">
        <div class="card-left">
          <div class="icon-box">${icon ? `<img src="${icon}" class="pixelated" alt="${u.name}"/>` : ""}</div>
          <div class="card-text">
            <div class="card-title-row">
              <span class="card-title truncate">${u.name}</span>
              <span class="lv-accent tabular">Lv.${lv}</span>
            </div>
            <div class="card-sub truncate">${u.perLvLabel}</div>
          </div>
        </div>
        <button data-up="${u.key}" class="level-button tabular"></button>
      </div>`;
    }).join("");

    container.innerHTML = `<div class="stack">
      <div class="row-between stat-strip">
        <div class="tabular">피해량 <strong>${fmt(cs.statAttackMin)}~${fmt(cs.statAttackMax)}</strong> · 공격력 <strong>${fmt(cs.totalATT)}</strong></div>
        <div class="qty-group">${qtyBtns}</div>
      </div>
      <div class="card-grid">${rows}</div>
    </div>`;

    refreshLevelButtons();
    container.querySelectorAll("[data-qty]").forEach(b => b.addEventListener("click", () => {
      const raw = b.getAttribute("data-qty");
      state.buyQty = raw === "max" ? "max" : Number(raw);
      renderStatsTab(container);
    }));
    container.querySelectorAll("[data-up]").forEach(b => b.addEventListener("click", () => {
      unlockAudio();
      const key = b.getAttribute("data-up");
      const u = DATA.STAT_UPGRADES.find(x => x.key === key);
      const bulk = calcBulkUpgrade(u, state.buyQty);
      if (bulk.count > 0 && state.meso >= bulk.total) {
        state.meso -= bulk.total;
        state.upgrades[key] = (state.upgrades[key] || 0) + bulk.count;

        updateHud();
        renderStatsTab(container);
        const row = container.querySelector(`[data-up="${key}"]`).closest(".item-card");
        row.classList.add("raised");
        saveGame(true);
      }
    }));
  }

  function renderSkillsTab(container) {
    const tierColors = { 1: "#1d4ed8", 2: "#0369a1", 3: "#0e7490", 4: "#7e22ce" };
    const options = Object.entries(modes).map(([id,label])=>`<button data-mode="${id}" class="qty-btn ${state.preset===id?"active":""}">${label}</button>`).join("");
    const disabled = state.disabled[state.preset];
    const tiers = (state.jobTier ? [1,2,3,4] : [0,1,2,3,4]).map(t => {
      const job = DATA.JOBS[t];
      const unlocked = state.jobTier >= t;
      const cards = DATA.SKILLS.filter(s => s.jobTier === t && s.id !== "0000000").map(s => {
        const lv = skillLv(s.id);
        const icon = getSkillIcon(s.id);
        const canUp = unlocked && state.sp > 0 && lv < s.maxLv;
        const typeTag = s.type === "active" ? "공격" : s.type === "buff" ? "버프" : "패시브";
        return `<div class="item-card ${unlocked ? "" : "locked"}">
          <div class="card-left">
            <div class="icon-box">${icon ? `<img src="${icon}" class="pixelated" alt="${s.name}"/>` : ""}</div>
            <div class="card-text">
              <div class="card-title-row">
                <span class="card-title truncate" style="font-size:12px;">${s.name}</span>
                <span class="badge badge-sky">${typeTag}</span>
                <span class="lv-accent tabular" style="font-size:11px;">${lv}/${s.maxLv}</span>
              </div>
              <div class="card-sub">${s.desc}</div>
              ${lv && s.type !== "passive" ? `<button class="mini ${disabled.includes(s.id)?"":"on"}" data-auto="${s.id}">${disabled.includes(s.id)?"수동":"자동"}</button>` : ""}
            </div>
          </div>
          <div class="skill-ups">
            ${canUp && state.sp >= 5 ? `<button data-sk5="${s.id}" class="btn-blue" aria-label="${s.name} 5레벨 올리기">+5</button>` : ""}
            <button data-sk="${s.id}" ${!canUp ? "disabled" : ""} class="btn-amber" aria-label="${s.name} 레벨업">${lv >= s.maxLv ? "M" : "+1"}</button>
          </div>
        </div>`;
      }).join("");
      return `<div class="stack-sm">
        <div class="row-between" style="padding:0 2px;">
          <span style="font-size:12px;font-weight:800;color:${tierColors[t] || "#1d4ed8"};">${t ? t+"차 · " : ""}${job.name} (Lv.${job.reqLv}+)</span>
          <span style="font-size:11px;font-weight:800;color:${unlocked ? "#059669" : "#64748b"};">${!t ? "1 SP로 습득" : unlocked ? "전직 완료" : "미전직"}</span>
        </div>
        <div class="card-grid">${cards}</div>
      </div>`;
    }).join("");

    container.innerHTML = `<div class="stack">
      <div class="info-bar"><div class="qty-group">${options}</div><strong class="lv-accent tabular" style="font-size:14px;">${state.sp} SP</strong></div>
      ${state.jobTier === 0 ? `<div class="hint-box">현재 Lv.${state.level} <strong>초보자 (검/손도끼)</strong> — Lv.10 달성 후 <strong>전직</strong> 탭에서 다크로드에게 1차 로그 전직 시 가니어와 수비 표창을 받고 럭키 세븐을 배웁니다.</div>` : ""}
      <div class="hint-box">${{hunt:"몬스터가 여럿이면 광역기 먼저",boss:"단일 투척 우선 · 체력 55% 미만 시 드레인",farm:"쇼다운 우선 · 전리품 특화"}[state.preset]} · 스킬별 자동 사용을 설정하세요.</div>
      ${tiers}
    </div>`;

    container.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{
      state.preset = b.dataset.mode; saveGame(true); renderQuickslots(); renderSkillsTab(container);
    });
    container.querySelectorAll("[data-auto]").forEach(b=>b.onclick=()=>{
      const id = b.dataset.auto;
      state.disabled[state.preset] = disabled.includes(id) ? disabled.filter(x=>x!==id) : [id,...disabled];
      renderQuickslots();
      saveGame(true); renderSkillsTab(container);
    });
    const addSp = (sid, count) => {
      unlockAudio();
      const s = DATA.SKILLS.find(x => x.id === sid);
      if (!s || state.jobTier < s.jobTier) return;
      const give = Math.min(s.maxLv - skillLv(sid), count, state.sp);
      if (give <= 0) return;
      state.skills[sid] = skillLv(sid) + give;
      state.sp -= give;

      prewarmSfx();
      renderQuickslots();
      updateNotifDots();
      renderSkillsTab(container);
      saveGame(true);
    };
    container.querySelectorAll("[data-sk]").forEach(b => b.addEventListener("click", () => addSp(b.getAttribute("data-sk"), 1)));
    container.querySelectorAll("[data-sk5]").forEach(b => b.addEventListener("click", () => addSp(b.getAttribute("data-sk5"), 5)));
  }

  let lootView={gear:"bag",stars:"bag"},lootPage={gear:0,stars:0},lootSelected={gear:null,stars:null};
  let buildMode="boss",buildOpen=false,lootCompact={gear:false,stars:false};
  const buildNames={crit:"크리티컬",haste:"공속",boss:"보스 피해",meso:"메소 파밍"};
  function buildScore(st,id,mode){
    const dps=castDamage(st,id)/st.castInterval;
    if(mode==="crit")return st.critRate+Math.atan(dps/1000)*1e-7;
    if(mode==="haste")return (1/st.castInterval)+Math.atan(dps/1000)*1e-7;
    if(mode==="boss")return dps*st.bossBonus;
    const hp=fieldAverage(getStage(),"hp",getStage().baseHp)*difficulty().hp;
    return st.mesoMult/(Math.max(1,Math.ceil(hp/Math.max(1,castDamage(st,id))))*st.castInterval+.15);
  }
  function applyBuild(mode,saved=false){
    if(!Object.hasOwn(buildNames,mode))return;
    if(saved){
      const preset=state.gearPresets[mode]||{};let applied=0,missing=0;
      for(const [slot,uid] of Object.entries(preset)){
        const i=entry(uid);
        if(i&&slotOf(itemById[i.id])===slot&&equipLoot(uid,false))applied++;else missing++;
      }
      if(!applied){showToast("사용 가능한 저장 장비가 없습니다.");return;}
      if(preset.star&&entry(preset.star)&&state.jobTier)state.pinStar=true;
      showToast(buildNames[mode]+" 세트 "+applied+"개 장착"+(missing?" · 조건 미충족 "+missing+"개":""));
    }else{
      // Greedy coordinate ascent using the same combat formula as the game.
      // Strict crit/interval priorities; boss damage and meso efficiency are DPS-aware.
      const candidates=inventory().filter(i=>eligibleItem(itemById[i.id]));
      const metric=(slot,i)=>{const star=slot==="star"?i:equippedEntry("star"),id=star?.id||state.equippedStar;
        const st=getComputedStats(id,slot==="star"?{}:{[slot]:i},star?.uid);return buildScore(st,id,mode);};
      for(let pass=0;pass<2;pass++)for(const slot of Object.keys(slotFields)){
        let best=equippedEntry(slot);let score=best?metric(slot,best):-Infinity;
        for(const i of candidates)if(slotOf(itemById[i.id])===slot){const v=metric(slot,i);if(v>score){best=i;score=v;}}
        if(best)equipLoot(best.uid,false);
      }
      if(state.jobTier)state.pinStar=true;showToast(buildNames[mode]+" 추천 장비 장착!");
    }
    syncOwned();renderQuickslots();saveGame(true);updateHud();renderBottomTab();
  }
  function storeBuild(mode){state.gearPresets[mode]={...state.equipUids};saveGame(true);showToast(buildNames[mode]+" 세트 저장");}
  function bagRankText(i){return i.source==="starter"||i.source==="shop"?"기본/상점":i.source==="market"?"자유시장 · 옵션 "+tailText(L.dropRank(i).tail):tailText(overallDropRank(i).tail);}
  function bulkCandidates(stars){
    const list=inventory().filter(i=>isStar(i)===stars),best={};
    for(const i of list){const j=best[i.id];if(!j||i.rarity>j.rarity||i.rarity===j.rarity&&(scoreRoll(i)>scoreRoll(j)||scoreRoll(i)===scoreRoll(j)&&i.uid<j.uid))best[i.id]=i;}
    return list.filter(i=>best[i.id]!==i&&!protectedLoot(i)&&i.rarity<=1&&!i.attempts.length);
  }
  function bulkSalvage(stars){
    const items=bulkCandidates(stars);if(!items.length){showToast("분해할 낮은 등급 중복 장비가 없습니다.");return;}
    const powder=items.reduce((n,i)=>n+L.salvageValue(i),0);
    if(!window.confirm("일반·레어 미강화 중복품 "+items.length+"개를 분해할까요? 강화 가루 +"+powder+" (장착·잠금·계승·프리셋 보호)"))return;
    for(const i of items)salvage(i,true);
    syncOwned();saveGame(true);showToast(items.length+"개 분해 · 강화 가루 +"+powder);renderBottomTab();
  }
  function buildPanel(){
    const count=Object.keys(state.gearPresets[buildMode]||{}).length;
    return '<details class="build-panel" id="gearBuilds" '+(buildOpen?'open':'')+'><summary>장비 세팅 · '+buildNames[buildMode]+' <small>추천/저장/불러오기</small></summary><div class="build-mode">'+Object.entries(buildNames).map(([id,name])=>'<button data-build-mode="'+id+'" class="btn-blue" aria-pressed="'+(buildMode===id)+'">'+name+'</button>').join("")+'</div><div class="build-buttons"><button id="applyBuild" class="btn-amber">추천 장착</button><button id="saveBuild" class="btn-blue">현재 저장</button><button id="loadBuild" class="btn-blue" '+(!count?'disabled':'')+'>저장 불러오기 ('+count+')</button><button id="clearBuild" class="btn-muted" '+(!count?'disabled':'')+'>삭제</button></div><small>장착 가능한 아이템만 사용 · 저장 장비는 분해/판매 보호. 환생 시에는 표창과 계승 1개만 유지됩니다.</small></details>';
  }
  const pctBadge=(rank,kind)=>'<span class="loot-rank '+(rank.perfect?"perfect":rank.tail<=.01?"rank1":rank.tail<=.05?"rank5":rank.tail<=.30?"rank30":"")+'" title="드롭은 같은 아이템·난이도·일반/보스 조건, 옵션은 동일 등급, 강화는 주문서 조합의 이론상 확률">'+kind+' '+tailText(rank.tail)+(rank.perfect?" · PERFECT":"")+'</span>';
  const iconHTML=(id)=>itemPic(id)?'<img src="'+itemPic(id)+'" class="pixelated" alt="">':"◆";
  function detailAffix(i){
    const item=itemById[i.id],names={crit:"크리 확률",haste:"공속",exp:"경험치",boss:"보스 피해",meso:"메소"};
    return ['공격력 '+(item.att+i.att+i.power)+' (기본 '+item.att+' + 옵션 '+i.att+' + 작 '+i.power+')','LUK +'+((item.luk||0)+i.luk),...L.affixKeys.filter(k=>i[k]).map(k=>names[k]+" +"+i[k]+"%"),...(isStar(i)?[R.star(i.id,1).label]:[])].join(" · ");
  }
  function lootSource(id){
    const item=itemById[id];if(Number.isInteger(item.sourceStage))return item.sourceStage;
    if(id==="1002357")return 8;
    return null;
  }
  function lootChance(id){
    const item=itemById[id],stage=lootSource(id);
    if(stage===null)return "상점 / 일반 장비";
    if(isStar(item))return "보스 "+(Math.min(.95,item.dropRate*getComputedStats().starDropMult)*100).toFixed(1)+"%";
    if(id==="1002357")return "보스 "+(difficulty().gear*.12*100).toFixed(1)+"%";
    const p=difficulty().gear*signatureRate(stage,true)*(stage===8?.88:1);
    return "보스 "+(p*100).toFixed(1)+"% · 일반 "+(1.5*signatureRate(stage,false)).toFixed(1)+"%";
  }
  function scrollPrice(i,type){
    const item=itemById[i.id],base=Math.max(100,item.cost||150+item.att*50);
    return Math.max(type==="100"?85:190,Math.floor(base*(type==="100"?.08:.15)*(1+i.attempts.length*.18)));
  }
  const craftCosts={"100":2,"60":5,"10":12};
  function upgradeLoot(i,type){
    if(!i||!L.scrolls[type]||i.attempts.length>=L.maxAttempts)return;
    if(state.scrollStock[type]>0)state.scrollStock[type]--;
    else if(type!=="10"&&state.meso>=scrollPrice(i,type))state.meso-=scrollPrice(i,type);
    else return;
    const result=L.upgrade(i,type);
    if(!result)return;
    const text=result.ok?"강화 성공! 공격력 +"+result.gain:"강화 실패 · 기회 1회 소모";
    result.ok?SFX.scrollOk():SFX.scrollFail();showToast(text);
    if(type!=="100"||L.rank(i).tail<=.05)Chat.systemUpgrade(state.nickname,itemById[i.id].name,result.ok,result.gain);
    if(isStar(i)&&!state.pinStar)wearStrongest();
    saveGame(true);updateHud();renderBottomTab();
    const pane=$("lootDetail");if(pane)pane.classList.add(result.ok?"scroll-success":"scroll-failure");
  }
  function renderLootDetail(i,k){
    if(!i)return '<div class="hint-box">가방에서 장비를 선택하면 옵션·강화 및 비교 정보가 나타납니다.</div>';
    const item=itemById[i.id],slot=slotOf(item),eq=equippedEntry(slot),isEquipped=eq?.uid===i.uid;
    const upgrade=L.rank(i),drop=overallDropRank(i),canEquip=eligibleItem(item);
    const dps=(candidate)=>{const st=slot==="star"?getComputedStats(candidate.id,{},candidate.uid):getComputedStats(state.equippedStar,{[slot]:candidate});return castDamage(st,slot==="star"?candidate.id:state.equippedStar)/st.castInterval;};
    const change=canEquip&&!isEquipped?(eq?comparison(dps(i),dps(eq)):"신규 슬롯"):"";
    const before=canEquip&&!isEquipped&&eq?itemLabel(eq)+" · 공 "+(itemById[eq.id].att+eq.att+eq.power)+" → "+(item.att+i.att+i.power):"";
    const attempts=i.attempts.map(a=>'<span class="attempt '+(a.gain?'ok':'fail')+'">'+a.type+'%'+(a.gain?" +"+a.gain:" ×")+'</span>');
    while(attempts.length<7)attempts.push('<span class="attempt empty">◇</span>');
    return '<section id="lootDetail" class="loot-detail" data-rarity="'+i.rarity+'"><div class="loot-head"><div class="icon-box">'+iconHTML(i.id)+'</div><div><b style="color:'+L.rarities[i.rarity].color+'">'+itemLabel(i)+(i.power?" (+"+i.power+")":"")+'</b><small>'+detailAffix(i)+'</small></div></div>'
      +'<div class="rank-strip">'+((i.source==="starter"||i.source==="shop")?'<span class="loot-rank">기본/상점 장비</span>':i.source==="market"?'<span class="loot-rank">자유시장 매입</span>'+pctBadge(L.dropRank(i),"동일 등급 옵션"):pctBadge(drop,"드롭")+pctBadge(L.dropRank(i),"동일 등급 옵션"))+(i.attempts.length?pctBadge(upgrade,"강화"):'<span class="loot-rank">강화 전</span>')+'</div>'
      +'<div class="compare-row">'+(isEquipped?"장착 중":canEquip?"예상 DPS "+change+" · 현재 장비 대비":"장착 조건 · "+(isStar(i)?"로그 전직":"Lv."+item.reqLv+(item.reqJob?" · 도적":"")))+'</div>'
      +(before?'<div class="loot-old">기존: '+before+'</div>':"")
      +'<button id="compactLoot" class="btn-muted" aria-expanded="'+(!lootCompact[k])+'">'+(lootCompact[k]?"상세/강화 열기 ▾":"상세/강화 접기 ▴")+'</button><div class="loot-extra" '+(lootCompact[k]?'hidden':'')+'>'
      +'<div class="loot-controls"><button data-loot-equip="'+i.uid+'" class="btn-amber" '+(isEquipped||!canEquip?"disabled":"")+'>'+(isEquipped?"장착 중":"즉시 장착")+'</button><button data-share="'+i.uid+'" class="btn-blue">채팅에 자랑</button>'
      +(!isStar(i)?'<button data-inherit="'+i.uid+'" class="btn-blue" aria-pressed="'+(state.inheritUid===i.uid)+'">'+(state.inheritUid===i.uid?"계승 지정됨":"환생 계승 지정")+'</button>':'<span class="badge badge-sky">표창 환생 유지</span>')
      +'<button data-lock-loot="'+i.uid+'" class="btn-blue" aria-pressed="'+(state.lockedLoot[i.uid]===true)+'">'+(state.lockedLoot[i.uid]?"🔒 잠금 해제":"잠금")+'</button>'
      +'<button data-salvage="'+i.uid+'" class="btn-muted" '+(protectedLoot(i)?"disabled":"")+'>분해 +'+L.salvageValue(i)+'</button></div>'
      +'<div class="scroll-title"><b>주문서 강화 '+i.attempts.length+'/7</b><span>누적 +'+i.power+'</span></div><div class="attempt-grid">'+attempts.join("")+'</div>'
      +'<div class="scroll-choices">'+Object.entries(L.scrolls).map(([type,x])=>{
        const stock=state.scrollStock[type],cost=scrollPrice(i,type),disabled=i.attempts.length>=7||(!stock&&(type==="10"||state.meso<cost));
        return '<button data-upgrade-loot="'+i.uid+'" data-scroll-type="'+type+'" class="btn-'+(type==="10"?"purple":type==="60"?"amber":"blue")+'" '+(disabled?"disabled":"")+'><b>'+type+'%</b><span>성공 시 +'+x.min+'~'+x.max+'</span><small>'+(stock?"보유 "+stock+"장":type==="10"?"제작/드롭":fmt(cost)+" 메소")+'</small></button>';
      }).join("")+'</div><small>실패해도 횟수 소모 · 상위 백분율은 같은 등급/시도 주문서의 이론상 분포입니다. 잠금은 판매·분해 방지용이며 환생 계승과 별개입니다.</small></div></section>';
  }
  function renderLootTab(container,stars){
    const k=stars?"stars":"gear",view=lootView[k],previousMarket=view==="market"?$("freeMarket"):null,all=inventory().filter(i=>isStar(i)===stars),selection=entry(lootSelected[k]);
    if(!selection||isStar(selection)!==stars)lootSelected[k]=all.find(i=>i.uid===state.newestLoot)?.uid||all.find(i=>Object.values(state.equipUids).includes(i.uid))?.uid||all[0]?.uid;
    const selected=entry(lootSelected[k]),target=itemById[state.wishlist],targetStage=target?lootSource(target.id):null;
    const targetRow=target&&targetStage!==null?'<div class="first-rebirth"><b>★ 파밍 목표 · '+target.name+'</b><span>'+DATA.STAGES[targetStage].name+' · '+lootChance(target.id)+' · 토벌 증표 '+markCount(targetStage)+'/15</span><div class="loot-controls"><button data-farm="'+targetStage+'" class="btn-blue">목표 보스</button><button id="targetRedeem" class="btn-amber" '+(markCount(targetStage)<15?"disabled":"")+'>증표 15개 교환</button><button id="targetClear" class="btn-muted">해제</button></div></div>':'';
    const craft='<div class="craft-row"><b>강화 가루 '+fmt(state.powder)+'</b><div>'+Object.keys(craftCosts).map(type=>'<button class="btn-blue" data-craft="'+type+'" '+(state.powder<craftCosts[type]?"disabled":"")+'>'+type+'% 제작 ('+craftCosts[type]+')</button>').join("")+'</div></div>';
    let content="";
    if(view==="bag"){
      const grid=state.bagLayout!=="list",pageSize=grid?12:8;
      // Keep NEW-first then existing rarity/roll sort, and keep the grid stable
      // while selecting an item (changing selection must not reshuffle slots).
      const sorted=all.slice().sort((a,b)=>Number(b.uid===state.newestLoot)-Number(a.uid===state.newestLoot)||b.rarity-a.rarity||scoreRoll(b)-scoreRoll(a));
      const lastPage=Math.max(0,Math.ceil(sorted.length/pageSize)-1);lootPage[k]=Math.max(0,Math.min(lastPage,lootPage[k]));const page=lootPage[k];
      const cells=sorted.slice(page*pageSize,page*pageSize+pageSize).map(i=>{
        const eq=equippedEntry(slotOf(itemById[i.id]))?.uid===i.uid;
        const better=!eq&&eligibleItem(itemById[i.id])&&lootMetric(i)>(equippedEntry(slotOf(itemById[i.id]))?lootMetric(equippedEntry(slotOf(itemById[i.id])))*1.005:0);
        const tag=(eq?"장착":i.uid===state.newestLoot?"NEW":better?"추천":i.uid===state.inheritUid?"계승":"");
        const locked=!!state.lockedLoot[i.uid],pressed=i.uid===lootSelected[k];
        const label=itemLabel(i)+(i.power?" +"+i.power:"")+(locked?" · 잠금":"")+(tag?" · "+tag:"")+" · "+bagRankText(i)+" · 공 "+(itemById[i.id].att+i.att+i.power);
        const attr='data-pick-loot="'+i.uid+'" data-rarity="'+i.rarity+'" aria-pressed="'+pressed+'" aria-label="'+label.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;")+'"';
        if(grid)return '<button class="loot-slot '+(pressed?"selected":"")+'" '+attr+'><span class="loot-slot-marker">'+(locked?"🔒 ":"")+tag+'</span><div class="icon-box">'+iconHTML(i.id)+'</div>'+(i.power?'<span class="loot-slot-plus">+'+i.power+'</span>':'')+'<span class="loot-slot-rank" style="color:'+L.rarities[i.rarity].color+'">'+L.rarities[i.rarity].name+'</span></button>';
        return '<button class="loot-card '+(pressed?"selected":"")+'" '+attr+'><div class="icon-box">'+iconHTML(i.id)+'</div><span><b style="color:'+L.rarities[i.rarity].color+'">'+itemLabel(i)+(i.power?" +"+i.power:"")+'</b><small>'+bagRankText(i)+' · 공 '+(itemById[i.id].att+i.att+i.power)+'</small></span><em>'+(locked?"🔒 ":"")+tag+'</em></button>';
      });
      if(grid)while(cells.length<pageSize)cells.push('<span class="loot-slot empty" aria-hidden="true"></span>');
      content='<section class="loot-grid-mode"><div class="row-between loot-grid-toolbar"><b>가방 '+all.length+'개 · 전체 '+inventory().length+'/'+BAG_LIMIT+'</b><div class="loot-view-switch"><button data-loot-layout="grid" aria-pressed="'+grid+'">격자</button><button data-loot-layout="list" aria-pressed="'+(!grid)+'">목록</button></div></div><div class="'+(grid?"loot-grid":"loot-list")+'">'+cells.join("")+'</div><div class="strategy-row loot-grid-pages"><button data-loot-page="-1" class="btn-muted" '+(page===0?"disabled":"")+'>이전</button><span>'+(page+1)+' / '+(lastPage+1)+'</span><button data-loot-page="1" class="btn-muted" '+(page===lastPage?"disabled":"")+'>다음</button></div></section>'+renderLootDetail(selected,k)+'<button class="btn-muted" id="bulkSalvage">일반·레어 미강화 중복 일괄 분해 ('+bulkCandidates(stars).length+')</button>';
    }else if(view==="market"){content='<div id="freeMarket"></div>';
    }else if(view==="shop"){
      const items=[...DATA.WEAPONS,...DATA.ARMORS].filter(x=>!x.dropOnly&&x.cost>0&&x.id!=="1002357");
      content='<div class="shop-sign"><span><b>커닝시티 장비 상점</b><small>기본 옵션 장비 구입 · 희귀품은 사냥으로 획득</small></span></div><div class="loot-list">'+items.map(x=>'<div class="loot-card"><div class="icon-box">'+iconHTML(x.id)+'</div><span><b>'+x.name+'</b><small>Lv.'+x.reqLv+' · 공 '+x.att+' · LUK '+(x.luk||0)+'</small></span><button data-buy-loot="'+x.id+'" class="btn-amber" '+(!eligibleItem(x)||state.meso<Math.floor(x.cost*getComputedStats().equipDiscount)||inventory().length>=BAG_LIMIT?"disabled":"")+'>'+fmt(Math.floor(x.cost*getComputedStats().equipDiscount))+'</button></div>').join("")+'</div>';
    }else{
      const ids=stars?DATA.THROWING_STARS:[...DATA.FIELD_GEAR,itemById["1002357"]];
      content='<div class="hint-box">사냥터별로 획득 가능한 희귀 장비. 등급과 랜덤 옵션을 별도로 굴립니다. ★ 목표를 선택해 토벌 증표로도 교환할 수 있어요.</div><div class="loot-list">'+ids.map(x=>{
        const stage=lootSource(x.id),found=Object.keys(state.collection).filter(v=>v.startsWith(x.id+":")).length;
        return '<div class="loot-card"><div class="icon-box">'+iconHTML(x.id)+'</div><span><b>'+x.name+' · '+found+'/6등급</b><small>'+(stage===null?"전직 기본 지급":DATA.STAGES[stage].name+" · "+lootChance(x.id))+'</small></span>'+(stage===null?"":'<button class="btn-blue" data-target="'+x.id+'" aria-pressed="'+(state.wishlist===x.id)+'">★</button>')+'</div>';
      }).join("")+'</div>';
    }
    const inventoryHeader=(stars?'<div class="strategy-row"><b>표창 자동 장착</b><button class="btn-blue" id="starPin">'+(state.pinStar?"장착 고정":"자동 장착")+'</button>'+[["hunt","사냥"],["boss","보스"],["growth","성장"]].map(([id,label])=>'<button data-star-strategy="'+id+'" class="btn-blue" aria-pressed="'+(state.starStrategy===id&&!state.pinStar)+'">'+label+'</button>').join("")+'</div>':'<div class="info-bar"><b>도감 '+catalogCount()+'종/등급 · 영구 피해 +'+Math.min(20,catalogCount()*.1).toFixed(1)+'%</b><button id="autoSalvage" class="btn-blue">낮은 중복 분해 '+(state.autoSalvage?"ON":"OFF")+'</button></div>');
    const viewTabs='<div class="strategy-row">'+[["bag","가방"],["catalog","획득처·도감"],...(!stars?[["shop","상점"]]:[]),["market","자유시장"]].map(([id,label])=>'<button class="btn-blue" data-loot-view="'+id+'" aria-pressed="'+(view===id)+'">'+label+'</button>').join("")+'</div>';
    // Bag is the primary interaction: show the slots immediately after the
    // tabs. Automation, presets and crafting remain available further down.
    container.innerHTML='<div class="stack">'+(view==="bag"?viewTabs+content+inventoryHeader+buildPanel()+targetRow+craft:inventoryHeader+viewTabs+(view==="market"?"":targetRow+craft)+content)+'</div>';
    const redraw=()=>renderLootTab(container,stars);
    const bind=(sel,fn)=>container.querySelectorAll(sel).forEach(b=>b.onclick=e=>fn(b,e));
    if(view==="market"){
      if(previousMarket)$("freeMarket").replaceWith(previousMarket);
      const marketRoot=$("freeMarket");
      Market.render(marketRoot,state,{buy:id=>{
        const result=Market.buy(state,id,{bagLimit:BAG_LIMIT,nextUid});
        if(result.ok){syncOwned();saveGame(true);updateHud();showToast(itemLabel(result.item)+" 구매 · "+fmt(result.price)+" 메소");}
        else showToast(result.reason||"구매할 수 없습니다.");
        redraw();
      },sell:uid=>{
        const i=entry(uid);if(!i)return;
        const result=Market.sell(state,uid,{protectedLoot});
        if(result.ok){if(state.newestLoot===uid)state.newestLoot=null;syncOwned();saveGame(true);updateHud();showToast(itemLabel(result.item)+" 판매 · "+fmt(result.price)+" 메소");}
        else showToast(result.reason||"판매할 수 없습니다.");
        redraw();
      },bagLimit:BAG_LIMIT,protectedLoot,itemPic,fmt});
    }
    if($("gearBuilds"))$("gearBuilds").ontoggle=()=>{buildOpen=$("gearBuilds")?.open||false;};
    bind("[data-build-mode]",b=>{buildMode=b.dataset.buildMode;buildOpen=true;redraw();});
    if($("applyBuild"))$("applyBuild").onclick=()=>applyBuild(buildMode);
    if($("saveBuild"))$("saveBuild").onclick=()=>{storeBuild(buildMode);redraw();};
    if($("loadBuild"))$("loadBuild").onclick=()=>applyBuild(buildMode,true);
    if($("clearBuild"))$("clearBuild").onclick=()=>{state.gearPresets[buildMode]={};saveGame(true);redraw();};
    if($("bulkSalvage"))$("bulkSalvage").onclick=()=>bulkSalvage(stars);
    if($("compactLoot"))$("compactLoot").onclick=()=>{lootCompact[k]=!lootCompact[k];redraw();};
    bind("[data-lock-loot]",b=>{const uid=b.dataset.lockLoot;if(entry(uid)){if(state.lockedLoot[uid])delete state.lockedLoot[uid];else state.lockedLoot[uid]=true;saveGame(true);redraw();}});
    bind("[data-loot-view]",b=>{lootView[k]=b.dataset.lootView;lootPage[k]=0;redraw();});
    bind("[data-loot-layout]",b=>{if(state.bagLayout===b.dataset.lootLayout)return;state.bagLayout=b.dataset.lootLayout;lootPage[k]=0;saveGame(true);redraw();container.querySelector('[data-loot-layout="'+state.bagLayout+'"]')?.focus({preventScroll:true});});
    bind("[data-loot-page]",b=>{lootPage[k]+=Number(b.dataset.lootPage);redraw();});
    bind("[data-pick-loot]",(b,e)=>{
      lootSelected[k]=b.dataset.pickLoot;lootCompact[k]=false;redraw();
      container.querySelector('[data-pick-loot="'+lootSelected[k]+'"]')?.focus({preventScroll:true});
      // On touch/click expose the selected item summary within the scrolling
      // inventory window; keep keyboard focus on its selected slot.
      const detail=$("lootDetail"),bounds=container.getBoundingClientRect(),head=detail?.querySelector(".loot-head")?.getBoundingClientRect();
      if(e.detail!==0&&head&&head.bottom>bounds.bottom)container.scrollTop+=head.top-bounds.top-6;
    });
    bind("[data-loot-equip]",b=>equipLoot(b.dataset.lootEquip));
    bind("[data-upgrade-loot]",b=>upgradeLoot(entry(b.dataset.upgradeLoot),b.dataset.scrollType));
    bind("[data-inherit]",b=>{state.inheritUid=state.inheritUid===b.dataset.inherit?null:b.dataset.inherit;saveGame(true);redraw();});
    bind("[data-salvage]",b=>{const i=entry(b.dataset.salvage);if(i&&((i.rarity<3&&i.attempts.length===0)||window.confirm(itemLabel(i)+"을 분해할까요?")))salvage(i);});
    bind("[data-share]",b=>{const i=entry(b.dataset.share);if(i){Chat.shareLoot?.(state.nickname,itemLabel(i),bagRankText(i)+(i.attempts.length?" · 강화 "+tailText(L.rank(i).tail):"")+" · "+detailAffix(i));showToast("월드 채팅에 장비를 자랑했습니다.");}});
    bind("[data-craft]",b=>{const type=b.dataset.craft,cost=craftCosts[type];if(state.powder>=cost){state.powder-=cost;state.scrollStock[type]++;saveGame(true);redraw();}});
    bind("[data-target]",b=>{state.wishlist=state.wishlist===b.dataset.target?null:b.dataset.target;saveGame(true);redraw();});
    bind("[data-farm]",b=>{const idx=Number(b.dataset.farm);if(activeBoss?.isTrial||idx>state.maxStageUnlocked||state.level<DATA.STAGES[idx].reqLv){showToast("입장 조건을 먼저 달성하세요.");return;}activeBoss=null;spawnFieldBoss(idx);updateHud();});
    bind("[data-buy-loot]",b=>{const item=itemById[b.dataset.buyLoot],cost=Math.floor(item.cost*getComputedStats().equipDiscount);if(eligibleItem(item)&&state.meso>=cost&&inventory().length<BAG_LIMIT){state.meso-=cost;const i=L.starter(item,nextUid());i.source="shop";state.lootBag[i.uid]=i;syncOwned();lootSelected[k]=i.uid;lootView[k]="bag";if(!equippedEntry(slotOf(item))||lootMetric(i)>lootMetric(equippedEntry(slotOf(item))))equipLoot(i.uid,false);saveGame(true);redraw();}});
    bind("[data-star-strategy]",b=>{state.starStrategy=b.dataset.starStrategy;state.pinStar=false;wearStrongest();saveGame(true);redraw();});
    if($("starPin"))$("starPin").onclick=()=>{state.pinStar=!state.pinStar;wearStrongest();saveGame(true);redraw();};
    if($("autoSalvage"))$("autoSalvage").onclick=()=>{state.autoSalvage=!state.autoSalvage;saveGame(true);redraw();};
    if($("targetClear"))$("targetClear").onclick=()=>{state.wishlist=null;saveGame(true);redraw();};
    if($("targetRedeem"))$("targetRedeem").onclick=()=>{if(targetStage!==null&&markCount(targetStage)>=15){state.huntMarks[markKey(targetStage)]-=15;receiveLoot(target,true,false,player.x+70,targetStage);saveGame(true);redraw();}};
  }
  function renderStarsTab(container){state.newStarAlert=false;renderLootTab(container,true);}
  function renderEquipTab(container){renderLootTab(container,false);}

  function mapSummary() {
    const b = R.mapBonuses(state.records);
    return `<div class="map-tally"><b>최초 클리어　${Object.keys(state.records).length} / ${R.milestones.length}</b>
      <span>영구 효과</span></div>
      <div class="map-stats"><span>공격력 +${b.att}</span><span>LUK +${b.luk}</span><span>크리 +${b.crit}%</span>
      <span>경험치 +${b.exp}%</span><span>메소 +${b.meso}%</span><span>최종 피해 +${b.dmg}%</span></div>`;
  }

  function openStageModal(tier = state.difficulty) {
    if (activeBoss?.isTrial) { showToast("도전을 마친 뒤 이동할 수 있어요."); return; }
    const mode = R.difficulties[tier];
    const allowed = R.available(tier, state.rebirthCount);
    const dropMult = getComputedStats().starDropMult * mode.drop / difficulty().drop;
    const tabs = $("mapTabs");
    tabs.innerHTML = R.difficulties.map((d,i) => {
      const count = DATA.STAGES.filter((_,idx) => state.records[d.id+idx]).length;
      return `<button data-tier="${i}" aria-pressed="${tier===i}">
        ${d.name}<small>${R.available(i,state.rebirthCount) ? count+" / "+DATA.STAGES.length : d.unlock+"회 환생"}</small></button>`;
    }).join("");
    tabs.querySelectorAll("button").forEach(btn => btn.onclick = () => openStageModal(+btn.dataset.tier));
    $("mapInfo").innerHTML = `${mapSummary()}
      <div class="map-rates">HP ×${mode.hp} · 보스 HP ×${mode.boss} · EXP ×${mode.exp} · 메소 ×${state.rebirthCount?mode.meso:1}<br>
      ${mode.purpose} · 표창 ×${mode.drop} · 결정 +${mode.crystals}%${tier ? " · "+R.grades[tier+4]+" 장비" : ""}</div>
      <div class="map-help">${allowed ? "이동할 사냥터를 선택하세요. 추정치는 단일 공격 기준이며 패턴·이동·광역 공격 제외." : mode.unlock+"회 환생 후 입장할 수 있어요. 지금은 미리보기입니다."}</div>`;
    const body = $("stageListBody");
    body.innerHTML = DATA.STAGES.map((s,idx) => {
      const estimate=estimateStage(s,tier);
      const reward = R.milestones.find(m => m.key === mode.id+idx);
      const done = state.records[reward.key];
      const here = idx === state.stageIndex && state.difficulty === tier;
      const locked = !allowed ? mode.unlock+"회 환생" : idx > state.maxStageUnlocked ? "이전 보스" : state.level < s.reqLv ? "Lv."+s.reqLv+" 필요" : "";
      const stars = DATA.THROWING_STARS.filter(item => item.sourceStage === idx).map(item =>
        item.name.replace(" 표창","")+" "+Math.round(Math.min(.95,item.dropRate*dropMult)*100)+"%").join(" · ");
      const icons = R.difficulties.map(d => `<i class="${state.records[d.id+idx] ? 'won' : ''}" aria-label="${d.name} ${state.records[d.id+idx]?'완료':'미완료'}">${d.name[0]}</i>`).join("");
      return `<button data-stage="${idx}" class="item-card map-row ${here?'current':''} ${locked?'locked':''}" ${locked?'disabled':''}>
        <span class="card-text">
          <strong>${idx+1}. ${s.name}</strong>
          <span class="card-sub">Lv.${s.reqLv}+ · ${s.boss.name}　HP ${fmt(Math.floor(s.baseHp*14*mode.boss))}</span>
          <span class="map-estimate">예상 분당 EXP ${fmt(estimate.exp)} / 메소 ${fmt(estimate.meso)} · 보스 ${estimate.bossSeconds>30?"30초 초과":estimate.bossSeconds.toFixed(1)+"초"}</span>
          ${stars ? `<span class="map-stars">★ ${stars}</span>` : ""}
          <span class="map-stars">전용 장비 · ${DATA.FIELD_GEAR[idx].name}</span>
          <span class="map-reward ${done?'claimed':''}">${done?'✓ 획득':'☆ 최초'} · ${reward.label}</span>
        </span>
        <span class="map-state"><span>${icons}</span><b>${locked || (here?"현재 맵":"이동 ▶")}</b></span>
      </button>`;
    }).join("");
    body.scrollTop = 0;
    body.querySelectorAll("[data-stage]").forEach(btn => btn.onclick = () => {
      const idx = +btn.dataset.stage;
      if (activeBoss?.isTrial || !R.available(tier,state.rebirthCount) ||
          idx > state.maxStageUnlocked || state.level < DATA.STAGES[idx].reqLv) return;
      closeModal("stageModal");
      if (idx === state.stageIndex && tier === state.difficulty) return;
      state.difficulty = tier;
      state.stageIndex = idx;
      state.stageKills = 0;
       populateField(); updateHud(); renderBottomTab(); saveGame(true);
      showToast(mode.name+" · "+getStage().name);
    });
    openModal("stageModal");
  }

  function openBossModal() {
    const cs = getComputedStats();
    const curSt = getStage();
    const directBtn = $("btnDirectBossNow");
    if (directBtn) {
      directBtn.textContent = `${difficulty().name} · 보스 도전 (Lv.${curSt.boss.lv} ${curSt.boss.name})`;
      directBtn.disabled = !!activeBoss?.isTrial;
    }
    const autoBtn = $("btnToggleAutoBoss");
    if (autoBtn) {
      autoBtn.textContent = `자동 보스: ${state.autoBoss ? "ON" : "OFF"}`;
      autoBtn.classList.toggle("on", !!state.autoBoss);
    }
    $("repeatBoss").textContent = state.autoRepeat ? "반복 ON" : "반복 OFF";
    $("lockStage").textContent = state.lockMap ? "고정 ON" : "고정 OFF";
    $("repeatBoss").classList.toggle("on", state.autoRepeat);
    $("lockStage").classList.toggle("on", state.lockMap);
    const body = $("bossListBody");
    if (!body) return;
    body.innerHTML = DATA.STAGES.map((s, idx) => {
      const unlocked = idx <= state.maxStageUnlocked && state.level >= s.reqLv;
      const isCurrent = idx === state.stageIndex;
      const lockText = idx > state.maxStageUnlocked ? "이전 보스 처치 필요" : `Lv.${s.reqLv}+`;
      const estHp = Math.floor(s.baseHp * difficulty().boss * 14);
      const mobStand = RAW_ASSETS.mobs?.[s.boss.id]?.stand;
      const mScale = mobStand ? Math.min(30 / (mobStand.fw || 30), 30 / (mobStand.fh || 30), 1) : 1;
      const mobIconHtml = mobStand?.src
        ? `<div style="width:${mobStand.fw}px;height:${mobStand.fh}px;background:url('${mobStand.src}') 0 0 no-repeat;image-rendering:pixelated;transform:scale(${mScale.toFixed(3)});transform-origin:center;flex-shrink:0;"></div>`
        : "👑";
      const drops = DATA.THROWING_STARS.filter(st => st.sourceStage === idx);
      const dropTags = drops.map(st => {
        const eff = Math.round(clamp(st.dropRate * cs.starDropMult, 0, 0.95) * 100);
        const cnt = state.ownedStars?.[st.id] || 0;
        return `<span class="badge badge-sky">★ ${st.name} ${eff}%${cnt > 0 ? ` (발견됨)` : ""}</span>`;
      }).join("");
      return `<div data-boss-card="${idx}" class="item-card stage-item-card ${isCurrent ? "current" : ""} ${unlocked ? "" : "locked"}">
        <div class="card-left">
          <div class="icon-box" style="background:#e2f3ff;border-color:rgba(251,191,36,0.45);overflow:hidden;">${mobIconHtml}</div>
          <div class="card-text">
            <div class="card-title-row">
              <span class="card-title truncate" style="font-size:12px;">Lv.${s.boss.lv} ${s.boss.name}</span>
              ${isCurrent ? `<span class="badge badge-amber">현재</span>` : ""}
              ${dropTags}
            </div>
            <div class="card-sub">${s.name} · HP ${fmt(estHp)}<br>${R.patterns[idx]}</div>
          </div>
        </div>
        ${unlocked
          ? `<button data-boss-enter="${idx}" class="btn-amber" style="padding:6px 10px;font-size:11px;">입장</button>`
          : `<span class="badge" style="background:#e0e8ee;color:#42586b;white-space:nowrap;">${lockText}</span>`}
      </div>`;
    }).join("");
    const enterBoss = (idx) => {
      unlockAudio();
      const st = DATA.STAGES[idx];
      if (!st || activeBoss?.isTrial) return;
      if (idx > state.maxStageUnlocked) { showToast("이전 사냥터 보스를 먼저 처치하세요!"); return; }
      if (state.level < st.reqLv) { showToast(`Lv.${st.reqLv} 달성 후 입장할 수 있습니다!`); return; }
      activeBoss = null; spawnFieldBoss(idx); updateHud(); closeModal("bossModal");
    };
    body.querySelectorAll("[data-boss-card]").forEach(card => card.addEventListener("click", () => enterBoss(Number(card.getAttribute("data-boss-card")))));
    body.querySelectorAll("[data-boss-enter]").forEach(btn => btn.addEventListener("click", (e) => { e.stopPropagation(); enterBoss(Number(btn.getAttribute("data-boss-enter"))); }));
    openModal("bossModal");
  }

  // ---------- Quest journal ----------
  let questPage = "story", lastQuestView = "", lastNote = "";
  function refreshQuestTracker() {
    const q = state.quests, c = Q.story(state), job = Q.jobs[q.active];
    const finished = job && q.progress >= job.target;
    const ready = Number(!!c?.ready) + Number(!!finished)+Number(Q.firstRebirth(state).ready && q.chapter!==10);
    const title = ready ? "보상 받기" + (ready > 1 ? " ×"+ready : "")
      : job ? `${job.title}  ${q.progress}/${job.target}`
      : c ? `${c.title}  ${c.progress}/${c.target}` : "반복 의뢰";
    const button = $("questButton");
    if ($("questHint").textContent !== title) $("questHint").textContent = title;
    button.classList.toggle("payday", ready > 0);
    const note = c ? `${c.goal} · ${c.progress}/${c.target}` : "모든 이야기 완료";
    const task = job ? `${job.title} · ${q.progress}/${job.target}` : "반복 의뢰 고르기";
    if (lastNote !== note + task) {
      $("diaryStory").textContent = note;
      $("diaryJob").textContent = task;
      lastNote = note + task;
    }
    if ($("questModal").classList.contains("hidden")) return;
    const key = [questPage, q.chapter, c?.progress, q.active, q.progress, q.completed, state.jobTier, state.rebirthCount,q.firstRebirthClaimed].join("|");
    if (key !== lastQuestView) {
      lastQuestView = key;
      renderQuests(c, job);
    }
  }

  function openQuests(page) {
    questPage = page;
    lastQuestView = "";
    openModal("questModal");
    refreshQuestTracker();
    $("questBody").scrollTop = 0;
  }

  function rewardText(c) {
    return [c.meso && c.meso.toLocaleString("ko-KR") + " 메소", c.sp && "SP +" + c.sp,
      c.crystals && "환생의 결정 +" + c.crystals].filter(Boolean).join("  ·  ");
  }
  function objective(goal, progress, target) {
    return `<div class="objective">
      <div><strong>${goal}</strong><b>${progress} / ${target}</b></div>
      <progress value="${progress}" max="${target}" aria-label="${goal}"></progress></div>`;
  }
  function renderQuests(c, current) {
    const q = state.quests;
    const body = $("questBody");
    const ready = current && q.progress >= current.target;
    $("questStory").textContent = "모험 " + q.chapter + "/" + Q.chapters.length + (c?.ready ? " !" : "");
    $("questRepeat").textContent = "반복 의뢰" + (ready ? " !" : "");
    $("questHistory").textContent = "완료 기록";
    for (const b of document.querySelectorAll("[data-page]")) {
      b.setAttribute("aria-pressed",String(b.dataset.page === questPage));
    }
    if (questPage === "history") {
      body.innerHTML = `<h3>모험 퀘스트 ${q.chapter}개 · 반복 의뢰 ${q.completed}회 완료</h3>
        ${q.firstRebirthClaimed&&q.chapter<=10?'<div class="history-row"><b>✓ 새로운 발걸음 (첫 환생)</b>환생의 결정 +5</div>':""}
        ${Q.chapters.slice(0, q.chapter).reverse().map(ch => `<div class="history-row"><b>✓ ${ch.title}</b>${rewardText(ch)}</div>`).join("")
          || "<p>모험 보상을 받으면 여기에 기록됩니다.</p>"}`;
    } else if (questPage === "story") {
      const first=Q.firstRebirth(state);
      const special='<div class="first-rebirth"><b>별도 의뢰 · 첫 환생</b><span>Lv.30부터 환생 가능 · 결정 +5</span><button class="btn-amber" data-first-rebirth '+(!first.ready?'disabled':'')+'>'+(first.claimed?'완료':first.ready?'보상 받기':'환생 후 수령')+'</button></div>';
      if (!c) {
        body.innerHTML = special+`<h3>모든 모험을 마쳤어요!</h3><p>반복 의뢰는 계속 받을 수 있습니다.</p>`;
        return;
      }
      const npc = DATA.JOBS[c.mentor];
      const next = Q.chapters[q.chapter + 1];
      body.innerHTML = special+`<div class="chapter-heading"><span>제${q.chapter + 1}장</span><h3>${c.title}</h3>
        <b class="seal ${c.ready ? "done" : ""}">${c.ready ? "완료!" : "진행 중"}</b></div>
        <div class="conversation">
          <figure class="mentor"><img class="pixelated" alt="" src="${getNpcSrc(npc.npcId)}"><figcaption>${npc.npcName}</figcaption></figure>
          <div class="speech">${c.text}</div>
        </div>
        ${objective(c.goal, c.progress, c.target)}
        <div class="prize"><span>보상</span><strong>${rewardText(c)}</strong>
          <button class="btn-amber" data-claim-story="${q.chapter}" ${c.ready ? "" : "disabled"}>${c.ready ? "보상 받기" : "진행 중"}</button></div>
        ${next ? `<small>다음 이야기　${next.title}</small>` : ""}`;
    } else if (current) {
      body.innerHTML = `<div class="chapter-heading"><span>반복 의뢰</span><h3>${current.title}</h3></div>
        <p>${q.active === "relay" ? "첫 표창으로 적을 쓰러뜨리면 다음 표창은 근처의 다른 적을 노립니다. 약한 몬스터가 있는 사냥터에서 럭키 세븐을 사용해 보세요. 이 의뢰는 화면을 열고 플레이할 때만 진행됩니다."
          : "사냥터를 옮겨도 진행됩니다. 오프라인 사냥도 포함하며, 전직 시험과 무릉도장은 제외합니다."}</p>
        ${objective(current.goal, q.progress, current.target)}
        <div class="prize"><span>보상</span><strong>경험치 +${current.exp}%</strong>
          ${ready ? `<button class="btn-amber" data-claim-job="${q.active}">보상 받기</button>`
            : `<button class="btn-muted" data-give-up="${q.active}">의뢰 포기</button>`}</div>
        <small>보상을 받을 때 다음 레벨에 필요한 경험치를 기준으로 계산합니다.</small>`;
    } else {
      body.innerHTML = `<h3>오늘은 어떤 일을 맡으시겠어요?</h3>
        <small>한 번에 하나씩 수락할 수 있어요. 완료하면 같은 의뢰도 다시 받을 수 있습니다.</small>
        ${Object.entries(Q.jobs).map(([id, job]) => {
          const locked = id === "relay" && !state.jobTier;
          return `<div class="contract"><img src="${getItemSrc(job.icon)}" class="pixelated" alt="">
            <div><strong>${job.title}</strong> <b>EXP +${job.exp}%</b><div>${job.goal}</div></div>
            <button class="btn-amber" data-accept="${id}" ${locked ? "disabled" : ""}>${locked ? "로그부터" : "수락"}</button></div>`;
        }).join("")}`;
    }
  }
  function questAction(event) {
    const button = event.target.closest("button");
    if (!button) return;
    const d = button.dataset, q = state.quests;
    let message;
    if (d.firstRebirth != null) {
      const reward=Q.claimFirstRebirth(state); if(!reward)return;
      message="첫 환생 보상 · 결정 +5";renderBottomTab();
    } else if (d.claimStory != null) {
      const reward = Q.claimStory(state, Number(d.claimStory));
      if (!reward) return;
      message = reward.title + " 완료 · " + rewardText(reward);
      renderBottomTab();
    } else if (d.accept) {
      if (!Q.accept(state, d.accept)) return;
      message = Q.jobs[q.active].title + " 의뢰를 받았습니다.";
    } else if (d.giveUp && d.giveUp === q.active) {
      if (!window.confirm("이 의뢰를 포기하면 진행 횟수가 사라집니다. 포기할까요?")) return;
      q.active = null;
      q.progress = 0;
      message = "의뢰를 포기했습니다.";
    } else if (d.claimJob) {
      const reward = Q.claimJob(q, d.claimJob);
      if (!reward) return;
      const xp = Math.max(1, Math.floor(expForLevel(state.level) * reward.exp / 100));
      gainExp(xp);
      message = reward.title + " 완료 · 경험치 +" + fmt(xp);
    } else return;
    if (d.claimStory != null || d.claimJob) SFX.scrollOk();
    showToast(message);
    updateHud();
    saveGame(true);
  }
  function bindQuests() {
    $("questButton").onclick = () => {
      const story = Q.story(state), q = state.quests;
      openQuests(Q.firstRebirth(state).ready || (story && (story.ready || !q.active)) ? "story" : "repeat");
    };
    $("diaryStory").onclick = () => openQuests("story");
    $("diaryJob").onclick = () => openQuests("repeat");
    $("closeQuests").onclick = () => closeModal("questModal");
    document.querySelectorAll("[data-page]").forEach(button => {
      button.onclick = () => openQuests(button.dataset.page);
    });
    $("questBody").onclick = questAction;
  }

  const jobSkills = [null, ["4001344"], ["4100001"], ["4111002", "4111005"], ["4121007", "4121003"]];
  const jobNotes = ["", "처음 받은 표창은 잊지 말게. 럭키 세븐을 익히면 두 마리도 단숨에 쓰러뜨릴 수 있지.",
    "이제 자네는 어쌔신일세. 크리티컬 스로우로 날카로운 한 방을 노려 보게.",
    "당신의 그림자도 이제 든든한 동료예요. 쉐도우 파트너와 함께 설원을 누벼 보세요.",
    "그림자의 주인이 된 걸 축하하네. 세 발의 표창으로 자네의 길을 개척하게!"];

  function openJobModal(tier, complete = false) {
    const job = DATA.JOBS[tier];
    if (!job) return;
    pendingJobTier = complete ? null : tier;
    $("jobModal").classList.toggle("success", complete);
    $("jobModalTitle").textContent = complete ? "전직 완료" : "전직 의뢰";
    $("jobRank").textContent = tier + "차";
    $("jobName").textContent = job.name;
    $("jobModalNpcName").textContent = job.npcName;
    $("jobModalLocation").textContent = job.location;
    $("jobModalNpcImg").src = getNpcSrc(job.npcId);
    $("jobModalDesc").textContent = complete ? jobNotes[tier] : job.dialogue;
    const trial = job.trialName && trialInfo(job);
    $("jobModalReqBox").innerHTML = complete
      ? `<b>전직 성공!</b> 이제 ${job.name}의 스킬을 배울 수 있습니다.`
      : trial
        ? `<b>전직 시험</b> ${job.trialName}<br>HP ${trial.hp.toLocaleString("ko-KR")} · ${trial.seconds}초 이내 처치<br>${R.patterns[trial.pattern]}`
        : `<b>전직 조건</b> Lv.${job.reqLv} 이상 · 시험 없이 바로 전직`;
    const gain = job.bonusATT - DATA.JOBS[tier - 1].bonusATT;
    const skills = jobSkills[tier].map(id => {
      const skill = DATA.SKILLS.find(s => s.id === id);
      return `<span><img alt="" class="pixelated" src="${getSkillIcon(id)}">${skill.name}</span>`;
    });
    if (tier === 1) {
      skills.push(`<span><img class="pixelated" alt="" src="${getItemSrc("1472000")}">가니어</span>`);
      skills.push(`<span><img class="pixelated" alt="" src="${getItemSrc("2070000")}">수비 표창</span>`);
    }
    $("jobGift").innerHTML = `<header><strong>${complete ? "받은 보상" : "전직 보상"}</strong>공격력 +${gain}　SP +${job.spReward}</header>
      <div>${skills.join("")}</div>`;
    $("btnJobCancel").textContent = complete ? "확인" : "나중에";
    $("btnJobAction").textContent = complete ? "스킬 보기" : job.trialName ? "시험에 도전" : "전직하기";
    $("btnJobAction").disabled = !complete && (state.level < job.reqLv || tier !== state.jobTier + 1);
    openModal("jobModal");
    $("jobModalDesc").closest(".modal-body").scrollTop = 0;
  }

  function renderJobTab(container) {
    const cards = DATA.JOBS.slice(1).map(j => {
      const done = state.jobTier >= j.tier;
      const next = state.jobTier === j.tier - 1;
      const ready = next && state.level >= j.reqLv;
      const skill = DATA.SKILLS.find(s => s.id === jobSkills[j.tier][0]);
      return `<div class="item-card career ${done ? "finished" : ready ? "ready" : ""}">
        <div class="npc-box"><img src="${getNpcSrc(j.npcId)}" class="pixelated" alt="${j.npcName}"/></div>
        <div class="card-text">
          <div class="career-name"><b>${j.tier}차</b> ${j.name} <small>Lv.${j.reqLv}</small></div>
          <div class="card-sub">${j.npcName} · ${j.trialName ? "전직 시험" : "즉시 전직"}</div>
          <div class="career-skill"><img src="${getSkillIcon(skill.id)}" class="pixelated" alt="">${skill.name}</div>
        </div>
        <button data-job="${j.tier}" ${!ready ? "disabled" : ""} class="${ready ? "btn-amber" : "btn-muted"}">
          ${done ? "✓ 완료" : ready ? "전직하기" : next ? "Lv." + j.reqLv : (j.tier - 1) + "차 이후"}
        </button>
      </div>`;
    }).join("");
    container.innerHTML = `<div class="stack">
      <div class="career-banner"><strong>도적의 길</strong><span>${DATA.JOBS[state.jobTier].name} · Lv.${state.level}</span></div>
      <div class="first-rebirth"><b>심화 육성 · 전직 기록 보상</b><span>2·3·4차 최초 달성마다 결정 +3 / +8 / +15 (환생 후에도 수령)</span>
      <button id="careerClaim" class="btn-amber" ${state.quests.job<=Math.max(1,state.careerRewards)?"disabled":""}>보상 받기</button></div>
      <div class="card-grid">${cards}</div></div>`;
    $("careerClaim").onclick=()=>{
      const rewards=[0,0,3,8,15];let amount=0;
      for(let i=Math.max(2,state.careerRewards+1);i<=state.quests.job;i++)amount+=rewards[i];
      if(!amount)return;
      state.careerRewards=state.quests.job;state.rebirthCrystals+=amount;showToast("전직 기록 보상 · 결정 +"+amount);saveGame(true);renderJobTab(container);
    };
    container.querySelectorAll("[data-job]").forEach(b => b.addEventListener("click", () => {
      unlockAudio(); openJobModal(Number(b.dataset.job));
    }));
  }


  function renderRebirthTab(container) {
    const pv = calcRebirthPreview();
    const rb = state.rebirthBonus || { dmgPct: 0, attPct: 0, expPct: 0, mesoPct: 0 };
    const target = R.requiredLevel(state.runStart);
    const progress = clamp((state.level / target) * 100, 0, 100);

    const blessingsHtml = DATA.REBIRTH_BLESSINGS.map(b => {
      const lv = state.blessings[b.key] || 0;
      const cost = blessingCost(b, lv);
      const isMax = lv >= b.maxLv;
      const canBuy = !isMax && state.rebirthCrystals >= cost;
      const icon = getSkillIcon(b.icon) || getItemSrc(b.icon);
      return `<div class="item-card">
        <div class="card-left">
          <div class="icon-box purple">${icon ? `<img src="${icon}" class="pixelated" alt="${b.name}"/>` : ""}</div>
          <div class="card-text">
            <div class="card-title-row">
              <span class="card-title truncate" style="font-size:12px;">${b.name}</span>
              <span class="rb-accent tabular">Lv.${lv}/${b.maxLv}</span>
            </div>
            <div class="card-sub">${b.desc}</div>
          </div>
        </div>
        <button data-rbup="${b.key}" ${!canBuy ? "disabled" : ""} class="btn-purple tabular" style="min-width:68px;">${isMax ? "MAX" : `✦ ${cost}`}</button>
      </div>`;
    }).join("");

    container.innerHTML = `<div class="stack">
      <div class="rb-hero">
        <div class="row-between" style="font-size:12px;font-weight:800;">
          <span style="color:#603689;">✦ 누적 환생: ${state.rebirthCount}회</span>
          <span class="tabular" style="color:#88430b;">보유 결정: ${fmt(state.rebirthCrystals)}</span>
        </div>
        <div style="font-size:11px;color:#483460;">환생 조건 <strong>Lv.${target}+</strong> · 이번 생 10레벨 이상 성장 · 표창과 도감 유지</div>
        <div class="ms-gauge-bg">
          <div class="ms-rb-fill" style="width:${progress}%"></div>
          <div class="gauge-label tabular">Lv.${state.level} / ${target} (성장점수 ${pv.growthScore} · ${pv.grade})</div>
        </div>
        <div class="badge badge-amber">이번 생 최고 보스 난이도 · ${pv.best.name}　결정 +${pv.best.crystals}%</div>
        <div class="rb-preview-box tabular">
          <div class="row-between" style="font-weight:800;">
            <span style="color:#673199;">누적 영구 효과</span>
            <span style="color:#086344;">최종뎀 +${rb.dmgPct}% · 공격력 +${rb.attPct}%</span>
          </div>
          <div style="font-size:10px;color:#42586b;">EXP +${rb.expPct}% · 메소 +${rb.mesoPct}%</div>
          <div style="border-top:1px solid rgba(192,132,252,0.3);padding-top:4px;margin-top:2px;">
            <div style="font-weight:800;color:#914209;margin-bottom:2px;">
              ${pv.unlocked ? `지금 환생 시 획득 예정 (${pv.grade} · 결정 +${pv.crystals} ✦)` : `Lv.${target}부터 환생할 수 있어요`}
            </div>
            ${pv.unlocked ? `<div class="rb-preview-grid" style="font-size:10px;color:#433457;">
              <span>• 최종 데미지 <strong style="color:#914209;">+${pv.gainDmgPct}%</strong></span>
              <span>• 공격력 <strong style="color:#135980;">+${pv.gainAttPct}%</strong></span>
              <span>• 경험치 <strong style="color:#186334;">+${pv.gainExpPct}%</strong></span>
              <span>• 메소 <strong style="color:#88430b;">+${pv.gainMesoPct}%</strong></span>
            </div>` : `<div style="font-size:10px;color:#42586b;">레벨·전직·표창 도감·사냥터·스탯 강화·장비 작을 높일수록 보상과 영구 효과가 크게 증가합니다.</div>`}
          </div>
        </div>
        <button id="btnOpenRebirth" ${!pv.unlocked ? "disabled" : ""} class="btn-purple full-btn tabular">
          ${pv.unlocked ? `✦ 환생 정산하기 (결정 +${pv.crystals} · ${pv.grade})` : `Lv.${target} 달성 시 환생 가능 (현재 Lv.${state.level})`}
        </button>
      </div>
      <div class="first-rebirth"><b>빠른 환생 / 심화 육성</b><span>Lv.${target}에서 바로 환생하거나 높은 전직·사냥터까지 성장해 더 큰 보상을 받으세요. 전직 기록 보상은 전직 탭에서 확인.</span><span>계승 장비: ${entry(state.inheritUid)?itemLabel(entry(state.inheritUid)):"미지정 (장비 탭에서 1개 선택)"} · 나머지는 가루로 정산. HARD 보스 별빛 조각 ${state.hardShards}/10 (결정 1개)</span></div>
      <div class="automation-card"><b>환생 편의 기능</b>
      <div class="strategy-row">${[["growth","성장"],["hunt","사냥"],["boss","보스"]].map(([k,v])=>'<button data-auto-strategy="'+k+'" class="btn-blue" aria-pressed="'+(state.automation.strategy===k)+'">'+v+'</button>').join("")}</div>
      ${[["stats",2,"자동 스탯"],["skills",3,"자동 스킬 투자"],["job",5,"자동 전직"]].map(([k,min,label])=>'<label><input type="checkbox" data-auto="'+k+'" '+(state.automation[k]?'checked':'')+' '+(state.rebirthCount<min?'disabled':'')+'>'+label+' · '+min+'회 환생</label>').join("")}
      <small>선택 사항 · 5초마다 투자, 전직 시험은 예상 승리 가능할 때만 도전. 실패하면 45초 후 재평가.</small></div>
      <div class="sec-title purple">영구 환생 축복 (환생의 제단)</div>
      <div class="card-grid">${blessingsHtml}</div>
    </div>`;

    container.querySelectorAll("[data-auto]").forEach(b=>b.onchange=()=>{state.automation[b.dataset.auto]=b.checked;saveGame(true);});
    container.querySelectorAll("[data-auto-strategy]").forEach(b=>b.onclick=()=>{state.automation.strategy=b.dataset.autoStrategy;state.preset=b.dataset.autoStrategy==="growth"?"farm":b.dataset.autoStrategy;state.starStrategy=b.dataset.autoStrategy;state.pinStar=false;wearStrongest();saveGame(true);renderRebirthTab(container);});
    $("btnOpenRebirth")?.addEventListener("click", () => {
      const curPv = calcRebirthPreview();
      if (!curPv.unlocked) return;
      $("rbModalGain").textContent = `+${curPv.crystals} ✦`;
      $("rbModalInfo").textContent = `${state.rebirthCount + 1}회차 환생 · ${curPv.best.name} +${curPv.best.crystals}% · 성장 등급 ${curPv.grade} (${curPv.growthScore}점)`;
      const effEl = $("rbModalEffects");
      if (effEl) effEl.textContent = `추가 영구 효과: 최종뎀 +${curPv.gainDmgPct}% · 공격력 +${curPv.gainAttPct}% · EXP +${curPv.gainExpPct}% · 메소 +${curPv.gainMesoPct}%`;
      $("startLevel").textContent = "Lv." + (1 + 2 * state.blessings.prodigy) + " 초보자";
      openModal("rebirthModal");
    });
    container.querySelectorAll("[data-rbup]").forEach(b => b.addEventListener("click", () => {
      unlockAudio();
      const key = b.getAttribute("data-rbup");
      const bl = DATA.REBIRTH_BLESSINGS.find(x => x.key === key);
      const lv = state.blessings[key] || 0;
      const cost = blessingCost(bl, lv);
      if (lv < bl.maxLv && state.rebirthCrystals >= cost) {
        state.rebirthCrystals -= cost;
        state.blessings[key] = lv + 1;
        SFX.scrollOk();
        showToast(`✦ ${bl.name} Lv.${lv + 1} 강화 완료!`);
        saveGame(true);
        renderRebirthTab(container);
      }
    }));
  }

  // ===================== SAVE / LOAD / JSON FILE BACKUP =====================
  let expectedSave=null, saveBlocked=false, lastBackup=0, saveAlert="";
  function setSaveWarning(message) {
    const warning=$("saveWarning"), status=$("saveStatus");
    if(warning){warning.hidden=!message;warning.textContent=message;}
    if(status&&message)status.textContent=message;
    if(message && message!==saveAlert)showToast(message);
    saveAlert=message;
  }
  function canWriteSave() {
    if(saveBlocked || localStorage.getItem(SAVE_KEY)!==expectedSave) {
      saveBlocked=true;
      setSaveWarning("다른 탭에서 저장됨 · 이 탭은 저장 중지. JSON 백업 후 새로고침하세요.");
      return false;
    }
    return true;
  }
  function saveGame(silent = false) {
    try {
      if(!canWriteSave())return false;
      state.savedAt = pausedAt ?? Date.now();
      const next=JSON.stringify(state);
      if(expectedSave && Date.now()-lastBackup>=60000){
        try{localStorage.setItem(SAVE_KEY+"_auto_backup",expectedSave);lastBackup=Date.now();if(saveAlert.includes("자동 백업"))setSaveWarning("");}
        catch{setSaveWarning("자동 백업 공간이 부족합니다. JSON으로 백업하세요.");}
      }
      localStorage.setItem(SAVE_KEY,next);expectedSave=next;
      if(saveAlert&&!saveAlert.includes("자동 백업"))setSaveWarning("");
      lastSavedAt = performance.now();
      const s = $("saveStatus");
      if (s&&!saveAlert) s.textContent = `브라우저 자동 저장됨 (${new Date().toLocaleTimeString("ko-KR")})`;
      if (!silent) showToast("💾 브라우저 캐시 저장 완료!");
      return true;
    } catch {
      setSaveWarning("저장 실패 · 브라우저 저장 공간을 확인하고 JSON을 백업하세요.");
      return false;
    }
  }

  function normalizeLoadedState() {
    state.bagLayout=state.bagLayout==="list"?"list":"grid";
    state.dmgFormat=["brief","minimal","full"].includes(state.dmgFormat)?state.dmgFormat:"brief";
    state.dmgQuality=state.dmgQuality==="hd"?"hd":"retro";
    state.dmgScale=[.75,.9,1,1.15].includes(state.dmgScale)?state.dmgScale:.9;
    state.dmgSkin=state.dmgSkin==="violet"?"violet":"classic";
    state.autoBoss = !!state.autoBoss;
    state.runBossKills = Number(state.runBossKills) || 0;
    const rb = state.rebirthBonus && typeof state.rebirthBonus === "object" ? state.rebirthBonus : {};
    state.rebirthBonus = {
      dmgPct: Number(rb.dmgPct) || 0,
      attPct: Number(rb.attPct) || 0,
      expPct: Number(rb.expPct) || 0,
      mesoPct: Number(rb.mesoPct) || 0,
    };
    state.ownedWeapons = Array.isArray(state.ownedWeapons) ? [...state.ownedWeapons] : [];
    state.ownedArmors = Array.isArray(state.ownedArmors) ? [...state.ownedArmors] : [];
    state.ownedStars = state.ownedStars && typeof state.ownedStars === "object" ? { ...state.ownedStars } : {};
    state.skills = state.skills && typeof state.skills === "object" ? state.skills : {};
    if (state.jobTier === 0) {
      if (!state.ownedWeapons.includes("1302000")) state.ownedWeapons.unshift("1302000");
      if (!state.ownedWeapons.includes("1312004")) state.ownedWeapons.push("1312004");
      if (state.equippedWeapon !== "1302000" && state.equippedWeapon !== "1312004") state.equippedWeapon = "1302000";
    } else {
      if (!state.ownedWeapons.includes("1472000")) state.ownedWeapons.push("1472000");
      if (!state.equippedWeapon || state.equippedWeapon === "1302000" || state.equippedWeapon === "1312004") state.equippedWeapon = "1472000";
      if (!state.ownedStars["2070000"]) state.ownedStars["2070000"] = 1;
      if (!state.equippedStar || !state.ownedStars[state.equippedStar]) state.equippedStar = "2070000";
      if (!state.skills["4001344"]) state.skills["4001344"] = 1;
    }
    state.maxStageUnlocked = clamp(state.maxStageUnlocked || 0, 0, DATA.STAGES.length - 1);
    let safeIdx = 0;
    const cap = Math.min(clamp(state.stageIndex || 0, 0, DATA.STAGES.length - 1), state.maxStageUnlocked);
    for (let i = 0; i <= cap; i++) if (state.level >= DATA.STAGES[i].reqLv) safeIdx = i;
    state.stageIndex = safeIdx;
    normalizeExtras();
  }

  function applyParsedSave(parsed) {
    if(!canWriteSave())throw new Error("save conflict");
    if(expectedSave){localStorage.setItem(SAVE_KEY+"_auto_backup",expectedSave);lastBackup=Date.now();}
    restoreState(parsed);
    Chat.setNickname(state.nickname);
    resetBattle();
    $("btnSound").setAttribute("aria-pressed", String(state.sound));
    updateBgmPill();
    resetScrollConfirmId = null;
    prewarmCurrentStage(); populateField(); renderQuickslots(); renderBottomTab(); updateHud(); saveGame(true);
  }

  function hasCharacter(parsed) {
    return Number.isInteger(parsed?.level) && parsed.level >= 1 &&
      Number.isInteger(parsed.jobTier ?? 0) && !!DATA.JOBS[parsed.jobTier ?? 0];
  }

  function restoreState(parsed) {
    if (!hasCharacter(parsed)) throw new Error("bad save");
    const base = freshRunState();
    state = { ...base, ...parsed };
    if (parsed.difficulty === undefined && parsed.chaosMode) state.difficulty = 1;
    delete state.chaosMode;
    state.upgrades = { ...base.upgrades, ...(parsed.upgrades || {}) };
    state.blessings = { ...base.blessings, ...(parsed.blessings || {}) };
    state.skills = parsed.skills || {};
    state.scrolls = parsed.scrolls || {};
    // A manually equipped legacy star should not be replaced on the first v0.2 load.
    if (parsed.pinStar === undefined && parsed.equippedStar && state.ownedStars?.[parsed.equippedStar]) {
      state.pinStar = true;
    }
    normalizeLoadedState();
  }

  function readSave() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (hasCharacter(parsed)) return parsed;
    } catch {}
    return null;
  }

  function downloadSaveFile() {
    try {
      saveGame(true);
      const blob = new Blob([JSON.stringify({ app: "MapleClassicIdle", version: "0.7.6", savedAt: new Date().toISOString(), data: state }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `maple-classic-idle-lv${state.level}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("📥 세이브 파일(.json) 다운로드 완료!");
    } catch { showToast("파일 저장에 실패했습니다."); }
  }

  function uploadSaveFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result || ""));
        const payload = raw?.data && typeof raw.data.level === "number" ? raw.data : raw;
        if(payload.schema!==6){showToast("v0.6~v0.7 세이브만 불러올 수 있습니다.");return;}
        applyParsedSave(payload);
        showToast("✅ 세이브 파일 불러오기 완료!");
        closeModal("saveModal");
      } catch { showToast("올바르지 않은 .json 세이브 파일입니다."); }
    };
    reader.readAsText(file);
  }

  function exportSaveCode() {
    try {
      const code = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
      const box = $("saveCodeBox");
      box.value = code;
      box.select();
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).catch(() => {});
      showToast("📋 세이브 코드가 생성/복사되었습니다!");
    } catch { showToast("코드 생성에 실패했습니다."); }
  }

  function importSaveCode() {
    const code = ($("saveCodeBox").value || "").trim();
    if (!code) { showToast("세이브 코드를 입력하세요."); return; }
    try {
      const parsed = JSON.parse(decodeURIComponent(escape(atob(code))));
      if(parsed.schema!==6){showToast("v0.6~v0.7 세이브 코드만 불러올 수 있습니다.");return;}
      applyParsedSave(parsed);
      showToast("✅ 세이브 코드 불러오기 완료!"); closeModal("saveModal");
    } catch { showToast("올바르지 않은 세이브 코드입니다."); }
  }

  // ===================== BOOTSTRAP =====================
  function previewHits() {
    if (!state.sound) { showToast("효과음을 켜고 들어보세요."); return; }
    tickSound(0);
    setTimeout(() => tickSound(1), 82);
  }
  function openSettings() {
    $("musicOption").checked = state.bgm;
    $("sfxOption").checked = state.sound;
    try { $("restoreOld").hidden = !localStorage.getItem(SAVE_KEY+"_before_reset"); } catch { $("restoreOld").hidden = true; }
    try{$("restoreBackup").hidden=!localStorage.getItem(SAVE_KEY+"_auto_backup");}catch{$("restoreBackup").hidden=true;}
    openModal("saveModal");
  }
  function bindEvents() {
    document.addEventListener("pointerdown", () => unlockAudio(), { passive: true });
    document.addEventListener("click", () => unlockAudio(), { passive: true });
    document.addEventListener("click",e=>{
      if(!e.isTrusted||!(e.target instanceof Element))return;
      const el=e.target.closest('button,summary,input[type="checkbox"],input[type="radio"],[role="button"],[data-boss-card]:not(.locked)');
      if(!el||el.closest('[inert]')||el.matches(':disabled,[aria-disabled="true"]'))return;
      // Sound toggles handle their final mute state themselves. Other actions
      // play once in capture, before any renderer removes the clicked node.
      if(el.id==="btnSound"||el.id==="sfxOption")return;
      unlockAudio();SFX.click();
    },{capture:true,passive:true});
    document.addEventListener("visibilitychange", () => document.hidden ? suspend() : resume());
    window.addEventListener("storage",e=>{if(e.key===SAVE_KEY || e.key===null){try{canWriteSave();}catch{setSaveWarning("저장 확인 실패 · JSON을 백업하세요.");}}});
    window.addEventListener("pagehide", suspend);
    window.addEventListener("pageshow", resume);
    window.addEventListener("beforeunload", () => saveGame(true));

    window.addEventListener("resize", () => { syncShellHeight(); resizeCanvas(); });
    if (window.ResizeObserver && canvasWrap) new ResizeObserver(() => resizeCanvas()).observe(canvasWrap);

    $("gameCanvas").addEventListener("pointerdown", (e) => {
      unlockAudio();
      const rect = canvas.getBoundingClientRect();
      castBoost(e.clientX - rect.left);
    });

    $("btnPrevStage").addEventListener("click", () => {
      if (state.stageIndex > 0 && !activeBoss?.isTrial) {
        state.stageIndex -= 1; state.stageKills = 0; activeBoss = null; bossReadyToasted = false; populateField(); updateHud(); saveGame(true);
      }
    });
    $("btnNextStage").addEventListener("click", () => {
      if (activeBoss?.isTrial || state.stageIndex >= DATA.STAGES.length - 1) return;
      const nextIdx = state.stageIndex + 1;
      const nextSt = DATA.STAGES[nextIdx];
      if (nextIdx > state.maxStageUnlocked) { showToast("이전 사냥터 보스를 먼저 처치하세요!"); return; }
      if (state.level < nextSt.reqLv) { showToast(`Lv.${nextSt.reqLv} 달성 후 입장할 수 있습니다!`); return; }
      state.stageIndex = nextIdx; state.stageKills = 0; activeBoss = null; bossReadyToasted = false; populateField(); updateHud(); saveGame(true);
    });
    $("stageSelectBtn")?.addEventListener("click", () => { unlockAudio();  openStageModal(); });
    $("btnCloseStageModal")?.addEventListener("click", () => closeModal("stageModal"));

    $("btnChallengeBoss").addEventListener("click", () => { unlockAudio(); if (activeBoss) return; spawnFieldBoss(state.stageIndex); updateHud(); });
    $("btnBossMenu")?.addEventListener("click", () => { unlockAudio();  openBossModal(); });
    $("btnDirectBossNow")?.addEventListener("click", () => { unlockAudio(); if (activeBoss?.isTrial) return; activeBoss = null; spawnFieldBoss(state.stageIndex); updateHud(); closeModal("bossModal"); });
    $("btnCloseBossModal")?.addEventListener("click", () => closeModal("bossModal"));
    $("btnToggleAutoBoss")?.addEventListener("click", () => { unlockAudio(); state.autoBoss = !state.autoBoss; if (!state.autoBoss) { state.autoRepeat = false; repeatDelay = 0; }  saveGame(true); updateBossHud(); openBossModal(); });
    $("repeatBoss").onclick = () => {
      state.autoRepeat = !state.autoRepeat;
      if (state.autoRepeat) state.autoBoss = true;
      repeatDelay = canRepeat() ? .8 : 0;
      saveGame(true); openBossModal();
    };
    $("lockStage").onclick = () => { state.lockMap = !state.lockMap; saveGame(true); openBossModal(); };
    $("awayClose").onclick = $("awayOK").onclick = () => closeModal("awayModal");
    document.addEventListener("keydown", e => {
      if(e.key==="Escape"&&!e.repeat){
        const visible=[...document.querySelectorAll(".modal-backdrop,#damageWindow")].filter(el=>!el.classList.contains("hidden"));
        visible.forEach(el=>el.classList.add("hidden"));if(visible.length){unlockAudio();SFX.click();}
      }
    });
    $("btnRetreatBoss")?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!activeBoss) return;
      state.autoRepeat = state.autoBoss = false; state.stageKills = 0;
      activeBoss = null; autoTrial=false; autoTrialRetry=45; populateField(); updateHud(); saveGame(true);
      showToast("🏃 보스전을 중단하고 일반 사냥으로 복귀했습니다.");
    });
    $("btnDifficulty").onclick = () => openStageModal();

    $("nextGoal").onclick = () => {
      const next = getNextJob();
      if (next && state.level >= next.reqLv && !activeBoss) openJobModal(next.tier);
      else document.querySelector(next ? '[data-tab="job"]' : '[data-tab="stars"]').click();
    };
    $("planLabel").onclick = () => document.querySelector('[data-tab="skills"]').click();
    $("btnToggleDmgWin").addEventListener("click", () => {
      $("damageWindow").classList.toggle("hidden");
      if (!$("damageWindow").classList.contains("hidden")) updateDamageWindow();
    });
    $("btnCloseDmgWin").addEventListener("click", () => $("damageWindow").classList.add("hidden"));
    $("btnDmgSkinToggle").addEventListener("click", () => { state.dmgSkin = state.dmgSkin === "classic" ? "violet" : "classic"; saveGame(true); updateDamageWindow(); });
    $("btnDmgQuality").onclick=()=>{state.dmgQuality=state.dmgQuality==="hd"?"retro":"hd";prewarmCurrentStage();resizeCanvas();saveGame(true);updateDamageWindow();};
    $("btnDmgFormat").onclick=()=>{const modes=["brief","minimal","full"];state.dmgFormat=modes[(modes.indexOf(state.dmgFormat)+1)%modes.length];saveGame(true);updateDamageWindow();};
    $("btnDmgScale").onclick=()=>{const sizes=[.75,.9,1,1.15];state.dmgScale=sizes[(sizes.indexOf(state.dmgScale)+1)%sizes.length];saveGame(true);updateDamageWindow();};
    $("btnClearLog").addEventListener("click", () => { hitHistory = []; updateDamageWindow(); });

    $("btnBgm").addEventListener("click", (e) => { e.stopPropagation(); userInteracted = true; state.bgm = !state.bgm; syncBgm(state.bgm); saveGame(true); });
    $("bgmHintPill").addEventListener("click", (e) => { e.stopPropagation(); userInteracted = true; if (!state.bgm) state.bgm = true; syncBgm(true); });
    $("btnSound").addEventListener("click", (e) => {
      e.stopPropagation(); userInteracted = true; state.sound = !state.sound;
      $("btnSound").setAttribute("aria-pressed",String(state.sound)); saveGame(true);
      if(state.sound){unlockAudio();if(e.isTrusted)SFX.click();}else stopUiClick();
    });

    // Dedicated pixel icons keep the journal and crystal distinct from potion items.
    const pixelIcon = paths => "data:image/svg+xml," + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" shape-rendering="crispEdges">' +
      paths.map(([fill,d]) => `<path fill="#${fill}" d="${d}"/>`).join("") + '</svg>');
    const tabIcons = {
      stats: getSkillIcon("4000000"), skills: getSkillIcon("4001344"),
      stars: getItemSrc("2070006"), equip: getItemSrc("1472007"), job: getSkillIcon("4101004"),
      rebirth: pixelIcon([
        ["402457","M1 8L6 2H16L21 8V10L11 21L1 10Z"],
        ["ba74ff","M2 9L7 3H15L20 9L11 19Z"],["793ed1","M2 9H20L11 19Z"],
        ["edbeff","M7 9L11 3L15 9L11 18Z"],["ffffff","M7 9L11 3L15 9ZM3 2H4V7H3ZM1 4H6V5H1Z"]
      ]),
      book: pixelIcon([
        ["523126","M2 4H4V2H18V4H20V20H2Z"],["b15424","M3 4H18V19H3Z"],
        ["ffac42","M4 3H17V16H4Z"],["fff4c4","M4 16H19V19H4ZM7 5H15V10H7Z"],
        ["8b492b","M5 3H6V16H5ZM8 7H14V8H8Z"],["e3262d","M13 14H16V21L14 19L13 21Z"]
      ])
    };
    document.querySelectorAll(".tab-btn").forEach(b => {
      const img = new Image(); img.alt = ""; img.className = "pixelated";
      img.src = tabIcons[b.dataset.tab] || getItemSrc("1302000");
      b.prepend(img);
    });
    bindQuests();
    $("btnSaveModal").addEventListener("click", () => { openSettings(); });
    $("btnCloseSaveModal").addEventListener("click", () => closeModal("saveModal"));
    $("btnDownloadSave")?.addEventListener("click", downloadSaveFile);
    $("btnUploadSave")?.addEventListener("click", () => $("saveFileInput")?.click());
    $("saveFileInput")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) uploadSaveFile(file);
      e.target.value = "";
    });
    $("btnManualSave").addEventListener("click", () => saveGame(false));
    $("btnExportSave").addEventListener("click", exportSaveCode);
    $("btnImportSave").addEventListener("click", importSaveCode);
    $("musicOption").onchange = () => { state.bgm = $("musicOption").checked; syncBgm(true); saveGame(true); };
    $("sfxOption").onchange = e => {
      state.sound = $("sfxOption").checked;
      $("btnSound").setAttribute("aria-pressed", String(state.sound));
      if(state.sound){unlockAudio();if(e.isTrusted)SFX.click();previewHits();}else stopUiClick();
      saveGame(true);
    };
    $("tickTest").onclick = previewHits;
    $("btnResetGame").onclick = () => { $("resetGate").checked = false; $("resetOK").disabled = true; openModal("resetModal"); };
    $("resetGate").onchange = () => { $("resetOK").disabled = !$("resetGate").checked; };
    $("resetCancel").onclick = $("resetClose").onclick = openSettings;
    $("resetOK").onclick = () => {
      if (!$("resetGate").checked) return;
      try{if(!canWriteSave())return;}catch{setSaveWarning("저장 확인 실패");return;}
      const old = state;
      state = freshRunState({}, 0, 0, { bgm: old.bgm, sound: old.sound, nickname:old.nickname,dmgSkin:old.dmgSkin,dmgQuality:old.dmgQuality,dmgScale:old.dmgScale,dmgFormat:old.dmgFormat,bagLayout:old.bagLayout });
      normalizeInventory();
      try {
        localStorage.setItem(SAVE_KEY + "_before_reset", JSON.stringify(old));
        localStorage.setItem(SAVE_KEY, JSON.stringify(state)); expectedSave=localStorage.getItem(SAVE_KEY);
      } catch {
        state = old; showToast("저장 공간이 부족해 초기화를 취소했습니다."); return;
      }
      resetBattle(); resetScrollConfirmId = null; pendingJobTier = null;
      $("saveCodeBox").value = "";
      closeModal("resetModal"); closeModal("damageWindow");
      prewarmCurrentStage(); populateField(); renderQuickslots(); renderBottomTab(); updateHud(); saveGame(true);
      showToast("새 모험을 시작합니다. 설정에서 직전 기록을 복구할 수 있어요.");
    };
    $("restoreBackup").onclick = () => {
      try{
        const saved=JSON.parse(localStorage.getItem(SAVE_KEY+"_auto_backup"));
        if(!saved||!window.confirm("최근 자동 백업으로 현재 진행을 교체할까요?"))return;
        applyParsedSave(saved); closeModal("saveModal");showToast("자동 백업을 복구했습니다.");
      }catch{showToast("자동 백업 복구 실패");}
    };
    $("restoreOld").onclick = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(SAVE_KEY+"_before_reset"));
        if (!saved) return;
        if (!window.confirm("현재 진행 상황을 초기화 직전 기록으로 바꿀까요?")) return;
        applyParsedSave(saved); closeModal("saveModal"); showToast("이전 모험을 복구했습니다.");
      } catch { showToast("복구할 기록이 없습니다."); }
    };

    $("jobReadyBanner").addEventListener("click", () => { const n = getNextJob(); if (n) openJobModal(n.tier); });
    $("btnCloseJobModal").addEventListener("click", () => closeModal("jobModal"));
    $("btnJobCancel").addEventListener("click", () => closeModal("jobModal"));
    $("btnJobAction").addEventListener("click", () => {
      if ($("jobModal").classList.contains("success")) {
        closeModal("jobModal");
        document.querySelector('[data-tab="skills"]').click();
        return;
      }
      if (!pendingJobTier) return;
      if (activeBoss) { showToast("진행 중인 보스전을 먼저 마쳐 주세요."); return; }
      const job = DATA.JOBS[pendingJobTier];
      if (!job || state.level < job.reqLv || job.tier !== state.jobTier + 1) return;
      closeModal("jobModal");
      if (!job.trialName) completeJobAdvancement(job.tier);
      else spawnTrialBoss(job);
    });

    $("btnCloseRebirthModal").addEventListener("click", () => closeModal("rebirthModal"));
    $("btnRbCancel").addEventListener("click", () => closeModal("rebirthModal"));
    $("btnRbConfirm").addEventListener("click", doRebirth);

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => { unlockAudio();  resetScrollConfirmId = null; state.activeTab = btn.getAttribute("data-tab"); renderBottomTab(); });
    });
  }

  function showTitle() {
    window.showMapleTitle({
      readSave, data: DATA,
      enterGame(nickname) { init(nickname); unlockAudio(); SFX.click(); }
    });
  }

  function init(nickname) {
    // Re-read on entry. Time spent looking at a blank book is never offline play.
    try{expectedSave=localStorage.getItem(SAVE_KEY);}catch{setSaveWarning("브라우저 저장 공간을 사용할 수 없습니다.");}
    const saved = readSave();
    if(expectedSave&&!saved){saveBlocked=true;setSaveWarning("저장 기록을 읽을 수 없습니다. 기존 기록을 보호하기 위해 자동 저장을 중지했습니다.");}
    state.savedAt = Date.now();
    if(saved)restoreState(saved);else normalizeInventory();
    state.nickname=Chat.normalizeNickname(nickname)||state.nickname||"새모험가";state.schema=6;
    Chat.init({nickname:state.nickname,mount:$("worldChatMount")});
    prepareMentor();
    resetBattle();
    settleAway(state.savedAt);
    resetBattle();
    canvas = $("gameCanvas");
    ctx = canvas.getContext("2d");
    damageCanvas=$("damageCanvas");damageCtx=damageCanvas?.getContext("2d")||null;
    canvasWrap = $("canvasWrap");

    syncShellHeight();
    resizeCanvas();
    prewarmCurrentStage();

    const mesoSheet = RAW_ASSETS.effects?.meso_1;
    if (mesoSheet?.src) {
      const mImg = new Image();
      mImg.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = mesoSheet.fw || 24; c.height = mesoSheet.fh || 24;
          const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
          g.drawImage(mImg, 0, 0, c.width, c.height, 0, 0, c.width, c.height);
          $("hudMesoIcon").src = c.toDataURL("image/png");
        } catch { $("hudMesoIcon").src = mesoSheet.src; }
      };
      mImg.src = mesoSheet.src;
    }

    $("btnSound").setAttribute("aria-pressed",String(state.sound));
    updateBgmPill();
    populateField();
    bindEvents();
    renderQuickslots();
    renderBottomTab();
    updateHud();

    setTimeout(() => { syncShellHeight(); resizeCanvas(); }, 150);
    setTimeout(() => { syncShellHeight(); resizeCanvas(); }, 500);

    saveGame(true);
    logLine("사냥을 시작합니다. 표창은 보스에게서 획득해요.");
    showReport();
    lastTs = performance.now();
    requestAnimationFrame(step);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showTitle);
  else showTitle();
})();
