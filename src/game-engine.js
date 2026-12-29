/* MapleClassicIdle (v0.1) — 2007년 빅뱅 이전 메이플스토리 표도(나이트로드) 스탠드얼론 엔진 */
(() => {
  "use strict";

  const DATA = window.MAPLE_DATA;
  const RAW_ASSETS = window.__MAPLE_ASSETS__ || {};
  const SAVE_KEY = "maple_classic_idle_nl_v1";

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

  function getDamageSprite(setName, key) {
    const raw = RAW_ASSETS.damage?.[setName]?.[key];
    if (!raw) return null;
    const ck = `${setName}:${key}`;
    if (!_cache.damage[ck]) _cache.damage[ck] = { ...raw, img: makeImg(raw.src) };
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
  function getNpcSrc(id) { return RAW_ASSETS.npcs?.[id] || ""; }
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
    if (btn) btn.textContent = state.bgm ? "🎵" : "🔇";
    if (!pill) return;
    if (!RAW_ASSETS.bgm || Object.keys(RAW_ASSETS.bgm).length === 0) {
      pill.classList.add("hidden");
      return;
    }
    pill.classList.remove("hidden");
    if (!state.bgm) pill.textContent = "🔇 BGM 꺼짐";
    else if (!userInteracted || !bgmPlaying) pill.textContent = "🎵 탭하여 메이플 BGM 켜기";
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
    meso: () => playRealSfx("meso", { vol: 0.44, minGapMs: 220, jitter: true, fallback: () => playTone(1320, 1760, 0.08, "sine", 0.022) }),
    scrollOk: () => playRealSfx("scrollOk", { vol: 0.85, minGapMs: 100, fallback: () => { playTone(523, 784, 0.16, "triangle", 0.048); setTimeout(() => playTone(1046, 1318, 0.22, "triangle", 0.048), 90); } }),
    scrollFail: () => playRealSfx("scrollFail", { vol: 0.85, minGapMs: 100, fallback: () => playTone(260, 120, 0.22, "sawtooth", 0.032) }),
    levelUp: () => playRealSfx("levelUp", { vol: 0.95, minGapMs: 400, fallback: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, f * 1.02, 0.18, "triangle", 0.05), i * 85)) }),
    jobUp: () => playRealSfx("jobUp", { vol: 0.95, minGapMs: 500, fallback: () => [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, f, 0.26, "triangle", 0.055), i * 95)) }),
    rebirth: () => {
      playRealSfx("jobUp", { vol: 0.95, minGapMs: 0 });
      setTimeout(() => playRealSfx("levelUp", { vol: 0.75, minGapMs: 0 }), 220);
    },
    click: () => playRealSfx("click", { vol: 0.52, minGapMs: 50, fallback: () => playTone(620, 420, 0.05, "triangle", 0.02) }),
    melee: (kind = "sword") => playRealSfx(kind === "axe" ? "axeSwing" : "swordSwing", {
      vol: 0.78, minGapMs: 80, jitter: true, fallback: () => playTone(320, 140, 0.09, "triangle", 0.03),
    }),
  };

  // ===================== DEFAULT STATE =====================
  function freshRunState(blessings = {}, prevRebirth = 0, prevCrystals = 0, statsKeep = {}, prevRebirthBonus = {}, prevStars = {}) {
    const prodigy = blessings.prodigy || 0;
    const memory = blessings.memory || 0;
    const startLv = 1 + prodigy * 2;
    const startSp = 2 + prodigy * 2;
    const startMeso = memory > 0 ? Math.floor(250 * Math.pow(2.2, memory)) : 0;
    const keptStars = prevStars && typeof prevStars === "object" ? { ...prevStars } : {};
    return {
      level: startLv,
      exp: 0,
      jobTier: 0,
      meso: startMeso,
      sp: startSp,
      stageIndex: 0,
      stageKills: 0,
      maxStageUnlocked: 0,
      autoBoss: false,
      chaosMode: false,
      runBossKills: 0,
      upgrades: { luk: 0, att: 0, dex: 0, haste: 0, crit: 0, meso: 0, exp: 0 },
      skills: { "0001000": 1 },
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
      buyQty: 1,
      activeTab: "stats",
    };
  }

  let state = freshRunState();
  let lastSavedAt = 0;

  // ===================== RUNTIME COMBAT STATE =====================
  let canvas, ctx, canvasWrap;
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
  let resetConfirmArmed = false;
  let resetScrollConfirmId = null;

  // ===================== FORMULAS (2007 LUK/DEX/ATT CLAW & STAR) =====================
  function skillLv(id) { return state.skills[id] || 0; }

  function getStarData(starId) {
    return DATA.THROWING_STARS.find(s => s.id === starId) || DATA.THROWING_STARS[0];
  }

  function getStarEffectiveAtt(starId) {
    const s = getStarData(starId);
    const cnt = state.ownedStars?.[s.id] || 0;
    const stackBonus = cnt > 1 ? Math.min(19, cnt - 1) : 0;
    return { base: s.att, stackBonus, count: cnt, total: s.att + stackBonus, star: s };
  }

  function getUniqueStarCount() {
    return Object.values(state.ownedStars || {}).filter(v => v > 0).length;
  }

  function getComputedStats() {
    const job = DATA.JOBS[state.jobTier];
    const eqW = DATA.WEAPONS.find(w => w.id === state.equippedWeapon) || DATA.WEAPONS[0];
    const eqH = DATA.ARMORS.find(a => a.id === state.equippedHat);
    const eqR = DATA.ARMORS.find(a => a.id === state.equippedRobe);
    const eqG = DATA.ARMORS.find(a => a.id === state.equippedGlove);
    const eqC = DATA.ARMORS.find(a => a.id === state.equippedCape);
    const scr = (id) => (state.scrolls[id]?.ok || 0);

    const mwMult = buffs["4121000"] > 0 ? 1 + skillLv("4121000") * 0.01 : 1;
    const rawLuk = 14 + state.level * 4 + state.upgrades.luk * 4 + (eqW.luk || 0) + (eqH?.luk || 0) + (eqR?.luk || 0) + (eqG?.luk || 0) + (eqC?.luk || 0);
    const rawDex = 10 + state.level * 1 + state.upgrades.dex * 2 + Math.floor(skillLv("4000000") * 1.2);
    const totalLuk = Math.floor(rawLuk * mwMult);
    const totalDex = Math.floor(rawDex * mwMult);

    const scrollATT = scr(eqW.id) * Math.max(2, Math.round(eqW.att * 0.08))
      + (eqH ? scr(eqH.id) * 2 : 0)
      + (eqR ? scr(eqR.id) * 2 : 0)
      + (eqG ? scr(eqG.id) * 2 : 0)
      + (eqC ? scr(eqC.id) * 2 : 0);

    const starInfo = state.jobTier >= 1 && state.equippedStar
      ? getStarEffectiveAtt(state.equippedStar)
      : { total: 0, base: 0, stackBonus: 0, count: 0, star: null };

    const keenLv = skillLv("4000001");
    const mastLv = skillLv("4100000");
    const hasteLv = skillLv("4101004");
    const dsLv = skillLv("4001003");
    const fakeLv = skillLv("4120002");
    const starSeekLv = state.blessings.starSeeker || 0;
    const rb = state.rebirthBonus || { dmgPct: 0, attPct: 0, expPct: 0, mesoPct: 0 };

    let baseATT = (eqW.att || 0) + starInfo.total + (eqH?.att || 0) + (eqR?.att || 0) + (eqG?.att || 0) + (eqC?.att || 0)
      + scrollATT + state.upgrades.att * 3 + (job.bonusATT || 0) + keenLv + mastLv + Math.floor(fakeLv * 0.8);
    if (buffs["4101004"] > 0 && hasteLv > 0) baseATT += hasteLv;
    baseATT *= 1 + starSeekLv * 0.10;
    baseATT *= 1 + (rb.attPct || 0) / 100;
    if (buffs["4001003"] > 0 && dsLv > 0) baseATT *= 1 + (0.10 + dsLv * 0.01);
    const totalATT = Math.max(8, Math.floor(baseATT));

    const mastery = clamp(0.60 + Math.min(0.18, totalDex * 0.0012) + Math.min(0.16, keenLv * 0.02 + mastLv * 0.015), 0.60, 0.95);

    const shadowBookMult = 1 + (state.blessings.shadowBook || 0) * 0.35;
    const venomMult = 1 + skillLv("4120005") * 0.018;
    const starCollCount = getUniqueStarCount();
    const starCollMult = 1 + starCollCount * 0.03;
    const rebirthDmgMult = 1 + (rb.dmgPct || 0) / 100;
    const finalMult = shadowBookMult * venomMult * starCollMult * rebirthDmgMult;

    // Classic 2007 Claw formula vibe: (LUK * 3.6 + DEX) * ATT / 100
    const rawMax = ((totalLuk * 3.6 + totalDex) * totalATT / 100) * 1.15 * finalMult;
    const statAttackMax = Math.max(14, Math.floor(rawMax));
    const statAttackMin = Math.max(8, Math.floor(statAttackMax * mastery));

    const critRate = clamp(
      8 + state.upgrades.crit * 1.2 + skillLv("4000000") * 0.5 + skillLv("4100001") * 1.2 + skillLv("4111006") * 0.5 + (state.blessings.prodigy || 0) * 2,
      8, 95
    );
    const critMult = 1.60 + skillLv("4100001") * 0.025;
    const bossBonus = 1 + skillLv("4110000") * 0.02 + fakeLv * 0.015;

    let atkSpeed = 1 + state.upgrades.haste * 0.03 + skillLv("4111006") * 0.012;
    if (buffs["4101003"] > 0 && skillLv("4101003") > 0) atkSpeed += 0.24 + skillLv("4101003") * 0.015;
    if (buffs["4101004"] > 0 && hasteLv > 0) atkSpeed += 0.10 + hasteLv * 0.008;
    const castInterval = clamp(1.08 / atkSpeed, 0.26, 1.10);

    const cdMult = Math.max(0.30, 1 - starSeekLv * 0.02);
    const mesoUpBuff = buffs["4111001"] > 0 ? 1 + 0.20 + skillLv("4111001") * 0.025 : 1;
    const mesoMult = (1 + state.upgrades.meso * 0.08) * (1 + skillLv("4110000") * 0.02) * mesoUpBuff * (1 + (state.blessings.mapleLeaf || 0) * 0.45) * (1 + (rb.mesoPct || 0) / 100) * (state.chaosMode ? 2.5 : 1);
    const expMult = (1 + state.upgrades.exp * 0.08) * (1 + skillLv("4121003") * 0.01) * (1 + (state.blessings.chrono || 0) * 0.45) * (1 + (rb.expPct || 0) / 100) * (state.chaosMode ? 2.5 : 1);
    const equipDiscount = Math.max(0.25, 1 - (state.blessings.memory || 0) * 0.04);
    const starDropMult = (state.chaosMode ? 1.5 : 1.0) * (1 + starSeekLv * 0.12 + skillLv("4121003") * 0.01);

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
    const scrollTotal = Object.values(state.scrolls || {}).reduce((a, s) => a + (s?.ok || 0), 0);
    const starPts = getUniqueStarCount() * 14;
    const lvPts = Math.pow(Math.max(0, state.level - 20), 1.38) * 0.45;
    const jobPts = [0, 12, 35, 85, 180][state.jobTier] || 0;
    const stagePts = state.maxStageUnlocked * 22;
    const upPts = Math.min(240, Math.floor(upgradeTotal * 0.85));
    const scrollPts = Math.min(120, scrollTotal * 4);
    const growthScore = Math.floor(lvPts + jobPts + stagePts + upPts + scrollPts + starPts);
    const unlocked = state.level >= 30;
    const crystals = unlocked ? Math.max(2, Math.floor(2 + Math.pow(growthScore / 14, 1.18))) : 0;
    const gainDmgPct = unlocked ? Math.max(4, Math.round(state.level * 0.35 + ([0, 4, 12, 26, 52][state.jobTier] || 0) + state.maxStageUnlocked * 4)) : 0;
    const gainAttPct = unlocked ? Math.max(2, Math.round(upgradeTotal * 0.14 + scrollTotal * 0.8 + getUniqueStarCount() * 1.5 + state.jobTier * 3)) : 0;
    const gainExpPct = unlocked ? Math.max(3, Math.round(state.maxStageUnlocked * 4.5 + state.level * 0.18)) : 0;
    const gainMesoPct = unlocked ? Math.max(3, Math.round(state.maxStageUnlocked * 4 + Math.min(40, (state.runBossKills || 0) * 3) + upgradeTotal * 0.08)) : 0;
    const grade = growthScore >= 700 ? "SS (전설)" : growthScore >= 380 ? "S (영웅)" : growthScore >= 190 ? "A (고수)" : growthScore >= 85 ? "B (숙련)" : "C (초기)";
    return { unlocked, growthScore, grade, crystals, gainDmgPct, gainAttPct, gainExpPct, gainMesoPct, upgradeTotal, scrollTotal };
  }

  function stageMultiplier() { return state.chaosMode ? 4.2 : 1.0; }
  function getNextJob() { return state.jobTier >= 4 ? null : DATA.JOBS[state.jobTier + 1]; }
  function getStage() { return DATA.STAGES[state.stageIndex] || DATA.STAGES[0]; }

  // ===================== SPAWNING & MONSTERS =====================
  function createMobEntity(template, isBoss, opts = {}) {
    const st = getStage();
    const sm = stageMultiplier();
    const maxHp = opts.customHp || Math.max(10, Math.floor(st.baseHp * sm * (isBoss ? 14 : rand(0.88, 1.18))));
    const baseExp = Math.max(5, Math.floor(st.baseExp * (isBoss ? 10 : rand(0.9, 1.15))));
    const baseMeso = Math.max(5, Math.floor(st.baseMeso * (isBoss ? 12 : rand(0.85, 1.2))));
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
    mobs = []; activeBoss = null; bossReadyToasted = false;
    const st = getStage();
    getMapImg(st.mapId);
    for (let i = 0; i < 4; i++) {
      const m = createMobEntity(pick(st.mobs), false, { x: clamp(viewW * (0.44 + i * 0.14) + rand(-12, 12), viewW * 0.38, viewW - 36) });
      mobs.push(m);
    }
    updateBossHud();
    syncBgm();
  }

  function spawnFieldBoss(stageIdx = state.stageIndex) {
    if (activeBoss) return;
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
    updateBossHud();
    syncBgm();
    showToast(`⚠️ 보스 출현: Lv.${boss.lv} ${boss.name}!`);
  }

  function spawnTrialBoss(job) {
    mobs = [];
    const st = DATA.STAGES[clamp(job.tier === 2 ? 2 : job.tier === 3 ? 5 : 7, 0, DATA.STAGES.length - 1)];
    const hp = Math.floor(st.baseHp * 11 * job.trialHpMult);
    const trialLv = job.tier === 2 ? 35 : job.tier === 3 ? 78 : 105;
    const boss = createMobEntity(
      { id: job.trialMobId, name: job.trialName, lv: trialLv },
      true,
      { isTrial: true, trialJobTier: job.tier, customHp: hp, customName: job.trialName, customLv: trialLv }
    );
    mobs.push(boss);
    activeBoss = { uid: boss.uid, name: boss.name, lv: boss.lv, hp: boss.hp, maxHp: boss.maxHp, timer: 45, maxTimer: 45, isTrial: true, trialJobTier: job.tier };
    updateBossHud();
    syncBgm();
    showToast(`⚔ 전직 시험 시작: ${job.trialName}!`);
  }

  function ensureMobs() {
    if (activeBoss) return;
    const alive = mobs.filter(m => !m.dying).length;
    const st = getStage();
    for (let i = alive; i < 4; i++) mobs.push(createMobEntity(pick(st.mobs), false));
  }

  // ===================== COMBAT & NIGHT LORD SKILLS =====================
  function chooseReadySkill(forcedSkillId = null) {
    if (state.jobTier === 0) {
      if (forcedSkillId === "0000000") return DATA.SKILLS.find(s => s.id === "0000000");
      if (forcedSkillId === "0001000") return DATA.SKILLS.find(s => s.id === "0001000");
      if ((skillCds["0001000"] || 0) <= 0 && skillLv("0001000") > 0) return DATA.SKILLS.find(s => s.id === "0001000");
      return DATA.SKILLS.find(s => s.id === "0000000");
    }
    if (forcedSkillId) {
      const s = DATA.SKILLS.find(x => x.id === forcedSkillId);
      if (s && s.jobTier >= 1 && s.type === "active" && skillLv(s.id) > 0) return s;
    }
    const candidates = DATA.SKILLS
      .filter(s => s.type === "active" && s.jobTier >= 1 && s.jobTier <= state.jobTier && skillLv(s.id) > 0)
      .filter(s => (skillCds[s.id] || 0) <= 0)
      .sort((a, b) => b.priority - a.priority);
    if (candidates.length > 0) return candidates[0];
    if (skillLv("4121007") > 0) return DATA.SKILLS.find(s => s.id === "4121007");
    return DATA.SKILLS.find(s => s.id === "4001344");
  }

  function autoMaintainBuffs() {
    const st = getComputedStats();
    for (const s of DATA.SKILLS) {
      if (s.jobTier > state.jobTier || skillLv(s.id) <= 0) continue;
      if (s.type === "buff" && (buffs[s.id] || 0) <= 0 && (skillCds[s.id] || 0) <= 0) {
        triggerBuff(s, st, true);
      }
    }
  }

  function triggerBuff(skill, st, silent = false) {
    if (skillLv(skill.id) <= 0 || (skillCds[skill.id] || 0) > 0) return false;
    st = st || getComputedStats();
    skillCds[skill.id] = skill.cd * st.cdMult;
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
      x: x + rand(-8, 8),
      y: y - stackIndex * 21,
      amount: Math.floor(amount),
      crit: !!crit,
      isViolet: !!isViolet,
      age: -stackIndex * 0.055,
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

    player.mp = Math.max(12, player.mp - Math.min(player.maxMp * 0.08, skill.mpCost || 8));
    if (skill.cd > 0 && (!forcedSkillId || (skillCds[skill.id] || 0) <= 0)) {
      skillCds[skill.id] = skill.cd * st.cdMult;
    }

    const sorted = [...alive].sort((a, b) =>
      tapX !== null ? Math.abs(a.x - tapX) - Math.abs(b.x - tapX) : Math.abs(a.x - player.x) - Math.abs(b.x - player.x)
    );
    const targets = sorted.slice(0, skill.targets || 1);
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
    player.swingLock = 0.30;

    const hasShadow = buffs["4111002"] > 0 && skillLv("4111002") > 0;
    const isStarSkill = skill.elem === "star" || skill.elem === "drain";
    const baseHits = skill.hits || 1;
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
      SFX.skill(skill.id, skill.id === "4121007" ? 0.90 : 0.82);
      setTimeout(() => SFX.skillHit(skill.id), 95);
      if (skill.id === "4121007" || skill.id === "4001344" || skill.id === "4121003") {
        addVfx(skill.id, "effect", player.x + player.facing * 4, groundY - 8, 0.78);
      }
      const starId = state.equippedStar || "2070000";
      for (const mob of targets) {
        const starCount = skill.id === "4121007" ? 3 : (skill.id === "4001344" ? 2 : 1);
        for (let i = 0; i < starCount; i++) {
          starShots.push({
            starId,
            x1: player.x + player.facing * 14, y1: groundY - 28 + (i - (starCount - 1) / 2) * 3,
            x2: mob.x, y2: groundY - 24,
            age: -i * 0.055, life: 0.21,
            isDrain: skill.elem === "drain",
            isShadow: false,
          });
          if (hasShadow) {
            starShots.push({
              starId,
              x1: player.x - player.facing * 16, y1: groundY - 30 + (i - (starCount - 1) / 2) * 3,
              x2: mob.x, y2: groundY - 22,
              age: -i * 0.055 - 0.05, life: 0.22,
              isDrain: false,
              isShadow: true,
            });
          }
        }
      }
    }

    for (const mob of targets) {
      if (mob.dying) continue;
      if (skill.elem === "star" || skill.elem === "drain") {
        addVfx(skill.id, "hit", mob.x, groundY - 18, mob.isBoss ? 1.12 : 0.9);
      }
      if (skill.snare > 0) mob.snared = Math.max(mob.snared, skill.snare);
      mob.hitFlash = 0.14;
      const bossMult = mob.isBoss ? st.bossBonus : 1.0;

      let totalHitIdx = 0;
      const runHit = (mult, isShadow) => {
        const roll = rand(st.statAttackMin, st.statAttackMax);
        const crit = Math.random() * 100 < clamp(st.critRate + skillCritBonus, 0, 100);
        const dmg = Math.max(1, Math.floor(roll * basePow * mult * bossMult * (crit ? st.critMult : 1.0)));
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

      for (let h = 0; h < baseHits; h++) runHit(1.0, false);
      if (hasShadow && (isStarSkill || skill.elem === "avenger")) {
        const shadowMult = 0.50 + skillLv("4111002") * 0.01;
        for (let h = 0; h < baseHits; h++) runHit(shadowMult, true);
      }

      if (mob.hp <= 0 && !mob.dying) killMob(mob, st);
      if (activeBoss && mob.uid === activeBoss.uid) activeBoss.hp = Math.max(0, mob.hp);
    }
    updateBossHud();
  }

  function rollBossStarDrops(stageIdx, mobX, st) {
    const candidates = DATA.THROWING_STARS.filter(s => s.sourceStage === stageIdx);
    if (candidates.length === 0) return;
    let droppedAny = false;
    for (const star of candidates) {
      const effRate = clamp(star.dropRate * st.starDropMult, 0, 0.95);
      if (Math.random() < effRate) {
        droppedAny = true;
        starDrops.push({ starId: star.id, x: mobX + rand(-18, 18), y: groundY - 22, vx: rand(-65, 65), vy: rand(-185, -135), age: 0, collected: false });
        const cur = state.ownedStars[star.id] || 0;
        if (cur === 0) {
          state.ownedStars[star.id] = 1;
          state.newStarAlert = true;
          if (state.jobTier >= 1) {
            const curAtt = state.equippedStar ? getStarEffectiveAtt(state.equippedStar).total : 0;
            if (star.att > curAtt) {
              state.equippedStar = star.id;
              getStarBullet(star.id);
              renderQuickslots();
            }
          }
          SFX.scrollOk();
          showToast(`🌟 [신규 표창 획득!] ${star.name} (공+${star.att}) 드랍!`);
        } else if (cur < 20) {
          state.ownedStars[star.id] = cur + 1;
          SFX.scrollOk();
          showToast(`★ ${star.name} 중복 드랍! (${cur + 1}/20통 · 추가 공+${cur})`);
        } else {
          const jackpot = Math.floor(getStage().baseMeso * 25 * st.mesoMult);
          state.meso += jackpot;
          SFX.scrollOk();
          showToast(`💰 ${star.name} 풀스택! 잭팟 +${fmt(jackpot)} 메소!`);
        }
      }
    }
    if (!droppedAny) {
      const best = candidates[0];
      const effPct = Math.round(clamp(best.dropRate * st.starDropMult, 0, 0.95) * 100);
      showToast(`🏆 보스 처치! (${best.name} 미드랍 · 드랍률 ${effPct}%)`);
    }
  }

  function killMob(mob, st) {
    mob.dying = true;
    mob.dieTime = 0;
    mob.hp = 0;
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
      activeBoss = null;
      updateBossHud();
      if (wasTrial && trialTier) {
        completeJobAdvancement(trialTier);
      } else {
        rollBossStarDrops(killedStageIdx, mob.x, st);
        if (state.stageIndex < DATA.STAGES.length - 1) {
          const nextIdx = state.stageIndex + 1;
          const nextSt = DATA.STAGES[nextIdx];
          state.maxStageUnlocked = Math.max(state.maxStageUnlocked, nextIdx);
          if (state.level >= nextSt.reqLv && state.stageIndex === killedStageIdx) {
            state.stageIndex = nextIdx;
            getMapImg(nextSt.mapId);
          }
        }
        state.stageKills = 0;
      }
      bossReadyToasted = false;
      syncBgm();
      saveGame(true);
      updateNotifDots();
      renderBottomTab();
    } else if (!activeBoss) {
      state.stageKills = Math.min(10, state.stageKills + 1);
      if (state.stageKills >= 10) {
        if (state.autoBoss) spawnFieldBoss(state.stageIndex);
        else if (!bossReadyToasted) {
          bossReadyToasted = true;
          showToast("⚔ 보스 입장 준비 완료! 좌상단 [보스 바로 도전]을 누르세요!");
        }
      }
    }
  }

  function gainExp(amount) {
    const prevLv = state.level;
    state.exp += amount;
    let leveled = false, guard = 0;
    while (guard++ < 30) {
      const need = expForLevel(state.level);
      if (state.exp < need) break;
      state.exp -= need;
      state.level += 1;
      state.sp += state.jobTier === 0 ? 1 : (state.jobTier === 1 ? 2 : 3);
      leveled = true;
    }
    if (leveled) {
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

  function completeJobAdvancement(tier) {
    const job = DATA.JOBS[tier];
    if (!job || state.jobTier >= tier) return;
    state.jobTier = tier;
    state.sp += job.spReward;
    if (tier === 1) {
      if (!state.ownedWeapons.includes("1472000")) state.ownedWeapons.push("1472000");
      state.equippedWeapon = "1472000";
      if (!state.ownedStars["2070000"]) state.ownedStars["2070000"] = 1;
      if (!state.equippedStar) state.equippedStar = "2070000";
      state.skills["4001344"] = Math.max(1, state.skills["4001344"] || 0);
      player.x = clamp(76, 48, Math.max(90, viewW * 0.25));
      player.anim = "stand1";
      getStarBullet(state.equippedStar);
    }
    const sig = { 1: "4001344", 2: "4100001", 3: "4111002", 4: "4121007" }[tier];
    if (sig && !state.skills[sig]) state.skills[sig] = 1;
    if (tier === 3 && !state.skills["4111005"]) state.skills["4111005"] = 1;
    if (tier === 4 && !state.skills["4121003"]) state.skills["4121003"] = 1;
    getCharSheet(job.key, "stand1");
    getCharSheet(job.key, "swingO1");
    prewarmSfx();
    jobUpEff = { t: 0, dur: 1.3 };
    screenFlash = 0.4;
    SFX.jobUp();
    showToast(tier === 1 ? "🎊 로그 전직 성공! 가니어·수비 표창·럭키 세븐 해금!" : `🎊 ${job.name} 전직 성공! 외형 & 스킬 해금!`);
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
      dmgSkin: state.dmgSkin,
      equippedStar: state.equippedStar,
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
    state = freshRunState({ ...state.blessings }, nextRebirth, nextCrystals, prevKeep, nextRebirthBonus, state.ownedStars);
    state.activeTab = "rebirth";
    slashArcs = []; snailShots = []; starShots = []; avengerShots = []; starDrops = [];
    resetScrollConfirmId = null; bossReadyToasted = false;
    Object.keys(skillCds).forEach(k => delete skillCds[k]);
    Object.keys(buffs).forEach(k => buffs[k] = 0);
    activeBoss = null;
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
    const ih = window.innerHeight || 0;
    if (ih >= 540 && ih <= 1800) {
      shell.style.height = `${ih}px`;
      topPane.style.height = `${Math.max(290, Math.min(445, Math.round(ih * 0.49)))}px`;
    } else {
      shell.style.height = "710px";
      topPane.style.height = "345px";
    }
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
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    viewW = w; viewH = h;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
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

  function drawMapleDamage(d) {
    if (d.age < 0) return;
    const ratio = clamp(d.age / d.life, 0, 1);
    const alpha = ratio > 0.68 ? 1 - (ratio - 0.68) / 0.32 : 1;
    const popScale = d.age < 0.05
      ? (0.88 + (d.age / 0.05) * 0.17)
      : d.age < 0.11
        ? (1.05 - ((d.age - 0.05) / 0.06) * 0.05)
        : 1.0;
    const easeUp = 1 - Math.pow(1 - ratio, 2);
    const cx = d.x;
    const cy = d.y - easeUp * 38;
    const str = String(d.amount);
    const setName = d.crit ? "NoCri0" : (d.isViolet ? "NoViolet0" : "NoRed0");

    const firstCheck = getDamageSprite(setName, str[0]);
    if (!firstCheck || !firstCheck.img || !firstCheck.img.complete || firstCheck.img.naturalWidth === 0) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `bold ${d.crit ? 22 : 18}px sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#000";
      ctx.fillStyle = d.crit ? "#facc15" : (d.isViolet ? "#c084fc" : "#fb923c");
      ctx.strokeText(str, cx, cy);
      ctx.fillText(str, cx, cy);
      ctx.restore();
      return;
    }

    const sprites = [];
    let totalW = 0, refH = 0;
    for (let i = 0; i < str.length; i++) {
      const sp = getDamageSprite(setName, str[i]);
      if (sp && sp.img && sp.img.complete && sp.img.naturalWidth > 0) {
        const adv = Math.max(14, Math.round(sp.w * 0.78));
        sprites.push({ sp, adv, i });
        refH = Math.max(refH, sp.h);
        totalW += i === str.length - 1 ? sp.w : adv;
      }
    }
    if (!refH) refH = 33;
    const dmgScale = clamp((d.worldScale || 0.9) * 0.95, 0.62, 0.95);
    const drawScale = (d.crit ? 0.90 : 0.86) * popScale * dmgScale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.scale(drawScale, drawScale);

    let cursorX = -totalW / 2;
    if (d.crit) {
      const eff = getDamageSprite("NoCri1", "effect");
      if (eff && eff.img && eff.img.complete && eff.img.naturalWidth > 0) {
        const ew = eff.w * 0.82, eh = eff.h * 0.82;
        ctx.drawImage(eff.img, cursorX - ew * 0.42, -refH * 0.5 - eh * 0.56, ew, eh);
      }
    }
    for (const item of sprites) {
      const waveY = Math.round(Math.sin(item.i * 1.9) * 1.2);
      const baseTop = -refH + Math.round((refH - item.sp.h) * 0.5);
      ctx.drawImage(item.sp.img, cursorX, baseTop + waveY);
      cursorX += item.adv;
    }
    ctx.restore();
  }

  function renderFrame() {
    if (!ctx) return;
    if (canvasWrap && canvasWrap.clientWidth > 40 && Math.abs(canvasWrap.clientWidth - viewW) > 4) resizeCanvas();

    ctx.save();
    if (screenShake > 0) ctx.translate(rand(-screenShake * 10, screenShake * 10), rand(-screenShake * 6, screenShake * 6));

    const vp = computeMapViewport();
    const { mapEntry, worldScale, dw, dh, dx, dy } = vp;
    groundY = vp.gy;
    player.y = groundY;

    const bgImg = mapEntry?.img;
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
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
        ? Math.min(charSheet.frames - 1, Math.floor((1 - clamp(player.swingLock / 0.30, 0, 1)) * charSheet.frames))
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
      drawSheet(charSheet, player.x, groundY + 1, charFrame, player.facing > 0, charScale, pAlpha);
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

      if (sheet) drawSheet(sheet, m.x, drawY, m.animTime * 5, m.facing > 0, mobScale, alpha, tilt);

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
      ctx.fillStyle = "rgba(250,204,21,0.35)";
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
      const sx = sh.x1 + (sh.x2 - sh.x1) * p;
      const sy = sh.y1 + (sh.y2 - sh.y1) * p;
      const bSheet = getStarBullet(sh.starId);
      ctx.save();
      if (sh.isShadow) ctx.filter = "brightness(0.35) sepia(1) hue-rotate(240deg) saturate(4)";
      else if (sh.isDrain) ctx.filter = "hue-rotate(110deg) saturate(1.8)";
      ctx.globalAlpha = sh.isShadow ? 0.72 : 1.0;
      if (bSheet && bSheet.img && bSheet.img.complete && bSheet.img.naturalWidth > 0) {
        drawSheet(bSheet, sx, sy, sh.age * 28, sh.x2 < sh.x1, (bSheet.natScale || 1) * worldScale * 0.9, sh.isShadow ? 0.7 : 1);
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

    for (const d of dmgPopups) {
      d.worldScale = worldScale;
      drawMapleDamage(d);
    }

    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(224,242,254,${screenFlash * 0.55})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    ctx.restore();
  }

  // ===================== MAIN LOOP =====================
  let lastTs = performance.now();
  let hudTick = 0;

  function step(now) {
    try {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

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
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.08 * dt);
      player.mp = Math.min(player.maxMp, player.mp + player.maxMp * 0.11 * dt);

      if (state.jobTier === 0 && player.swingLock <= 0) {
        const living = mobs.filter(m => !m.dying);
        if (living.length > 0) {
          living.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x));
          const dist = living[0].x - player.x;
          if (Math.abs(dist) > 46) {
            player.x = clamp(player.x + Math.sign(dist) * 105 * dt, 28, Math.max(60, viewW - 28));
            player.facing = dist >= 0 ? 1 : -1;
            player.anim = "walk1";
            const snailReady = skillLv("0001000") > 0 && (skillCds["0001000"] || 0) <= 0;
            if (Math.abs(dist) > 54 && !snailReady) player.attackTimer = Math.max(player.attackTimer, 0.08);
          } else if (player.anim === "walk1") player.anim = "stand1";
        }
      } else if (state.jobTier >= 1 && player.swingLock <= 0 && player.x > Math.max(95, viewW * 0.34)) {
        const homeX = Math.min(82, viewW * 0.22);
        player.x += (homeX - player.x) * Math.min(1, dt * 4);
      }

      autoMaintainBuffs();
      player.attackTimer -= dt;
      if (player.attackTimer <= 0) {
        performCast();
        player.attackTimer = st.castInterval;
      }

      if (activeBoss) {
        activeBoss.timer -= dt;
        if (activeBoss.timer <= 0) {
          const wasTrial = activeBoss.isTrial;
          activeBoss = null;
          state.stageKills = 0;
          populateField();
          showToast(wasTrial ? "⏰ 전직 시험 시간 초과! 강화 후 다시 도전하세요." : "⏰ 보스 도전 실패! 일반 사냥으로 복귀합니다.");
        }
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

      for (const sh of starShots) sh.age += dt;
      starShots = starShots.filter(sh => sh.age < sh.life);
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

      renderFrame();

      hudTick += dt;
      if (hudTick > 0.12) {
        hudTick = 0;
        updateHud();
        if (!$("damageWindow").classList.contains("hidden")) updateDamageWindow();
      }
      if (now - lastSavedAt > 10000) saveGame(true);
    } catch (err) {
      console.error("loop err:", err);
    }
    requestAnimationFrame(step);
  }

  // ===================== UI UPDATES =====================
  function openModal(id) { $(id)?.classList.remove("hidden"); }
  function closeModal(id) { $(id)?.classList.add("hidden"); }

  function updateBossHud() {
    const wrap = $("bossBarWrap");
    const ctrlWrap = $("bossCtrlWrap");
    const btn = $("btnChallengeBoss");
    const menuBtn = $("btnBossMenu");
    if (activeBoss) {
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
        btn.textContent = ready ? "⚔ 보스 바로 도전!" : "⚔ 보스 바로 도전";
        btn.classList.toggle("ready", ready);
      }
      if (menuBtn) {
        menuBtn.textContent = state.autoBoss ? "목록·자동ON" : "목록·자동";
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
    $("dotSkills").classList.toggle("hidden", state.sp <= 0 || state.jobTier === 0);
    $("dotStars")?.classList.toggle("hidden", !state.newStarAlert);
    $("dotJob").classList.toggle("hidden", !jobReady);
    $("jobReadyBanner").classList.toggle("hidden", !jobReady || !!activeBoss);
    if (jobReady) $("jobReadyBanner").textContent = `⚡ ${nextJob.name} 전직 가능!`;
    $("dotRebirth").classList.toggle("hidden", !(state.level >= 30));
    const st = getComputedStats();
    const affordableEquip = DATA.WEAPONS.some(w =>
      !state.ownedWeapons.includes(w.id) &&
      state.jobTier >= (w.reqJob || 0) &&
      state.level >= w.reqLv &&
      state.meso >= Math.floor(w.cost * st.equipDiscount)
    );
    $("dotEquip").classList.toggle("hidden", !affordableEquip);
  }

  function updateHud() {
    const st = getStage();
    $("stageName").textContent = st.name;
    const recEl = $("stageRecLv");
    if (recEl) recEl.textContent = st.recLv || "";
    $("stageProgress").textContent = activeBoss ? (activeBoss.isTrial ? "전직 시험 중" : "보스전!") : `${state.stageKills}/10`;
    const wkEl = $("stageWeakness");
    if (wkEl) {
      if (st.starBadge) { wkEl.textContent = `★${st.starBadge}`; wkEl.classList.remove("hidden"); }
      else wkEl.classList.add("hidden");
    }
    const nextIdx = state.stageIndex + 1;
    const canNext = nextIdx < DATA.STAGES.length && nextIdx <= state.maxStageUnlocked && state.level >= DATA.STAGES[nextIdx].reqLv && !activeBoss?.isTrial;
    $("btnPrevStage").disabled = state.stageIndex <= 0 || !!activeBoss?.isTrial;
    $("btnNextStage").disabled = !canNext;

    const chaosBtn = $("btnChaosToggle");
    if (state.rebirthCount > 0 || state.level >= 70) {
      chaosBtn.classList.remove("hidden");
      chaosBtn.textContent = state.chaosMode ? "🔥 카오스 (드랍1.5x)" : "일반 모드";
      chaosBtn.classList.toggle("on", state.chaosMode);
    } else chaosBtn.classList.add("hidden");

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
        DATA.SKILLS.find(s => s.id === "0001000"),
      ].filter(Boolean);
    }
    const preferred = ["4121007", "4121004", "4121003", "4111005", "4111003", "4101005", "4001344", "4111002", "4101004"];
    const unlocked = preferred.map(id => DATA.SKILLS.find(s => s.id === id)).filter(s => s && s.jobTier >= 1 && s.jobTier <= state.jobTier && skillLv(s.id) > 0).slice(0, 6);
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
        if (s.type === "active") performCast(s.id);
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
    $("dwStatRange").textContent = `${fmt(st.statAttackMin)} ~ ${fmt(st.statAttackMax)}`;
    $("dwDps").textContent = fmt(dps);
    $("dwMaxDmg").textContent = fmt(state.maxDamage);
    $("dwATT").textContent = fmt(st.totalATT);
    $("dwLukDex").textContent = `${fmt(st.totalLuk)}/${fmt(st.totalDex)}`;
    $("dwCrit").textContent = `${st.critRate.toFixed(1)}%`;
    $("dwKills").textContent = fmt(state.totalKills);
    $("dwStar").textContent = st.starInfo?.star ? `${st.starInfo.star.name} (공+${st.starInfo.total})` : "미장착 (초보자)";
    $("dwLastSkill").textContent = lastSkillName;
    $("btnDmgSkinToggle").textContent = state.dmgSkin === "violet" ? "보라" : "기본";

    $("dwHitLog").innerHTML = hitHistory.slice(0, 18).map(h => {
      const icon = h.skillId === "0000000" ? getItemSrc(state.equippedWeapon) : getSkillIcon(h.skillId);
      return `<div class="dw-row">
        <div style="display:flex;align-items:center;gap:5px;min-width:0;">
          ${icon ? `<img src="${icon}" width="16" height="16" class="pixelated" alt=""/>` : ""}
          <span class="truncate" style="color:#e2e8f0;max-width:118px;">${h.skillName} → ${h.mobName}</span>
        </div>
        <span style="font-weight:800;flex-shrink:0;color:${h.crit ? "#fde047" : "#fb923c"};">${h.crit ? "★" : ""}${fmt(h.dmg)}</span>
      </div>`;
    }).join("") || `<div style="text-align:center;color:#94a3b8;padding:12px;">공격 기록 대기중...</div>`;
  }

  // ===================== BOTTOM TABS =====================
  function renderBottomTab() {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.getAttribute("data-tab") === state.activeTab));
    const body = $("tabBody");
    if (state.activeTab === "stats") renderStatsTab(body);
    else if (state.activeTab === "skills") renderSkillsTab(body);
    else if (state.activeTab === "stars") { state.newStarAlert = false; updateNotifDots(); renderStarsTab(body); }
    else if (state.activeTab === "equip") renderEquipTab(body);
    else if (state.activeTab === "job") renderJobTab(body);
    else if (state.activeTab === "rebirth") renderRebirthTab(body);
  }

  function renderStatsTab(container) {
    const cs = getComputedStats();
    const qtyBtns = [{ v: 1, label: "x1" }, { v: 10, label: "x10" }, { v: "max", label: "MAX" }]
      .map(q => `<button data-qty="${q.v}" class="qty-btn ${String(state.buyQty) === String(q.v) ? "active" : ""}">${q.label}</button>`).join("");

    const rows = DATA.STAT_UPGRADES.map(u => {
      const lv = state.upgrades[u.key] || 0;
      const bulk = calcBulkUpgrade(u, state.buyQty);
      const isMax = lv >= u.maxLv;
      const canBuy = !isMax && bulk.count > 0 && state.meso >= bulk.total;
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
        <button data-up="${u.key}" ${!canBuy ? "disabled" : ""} class="btn-amber tabular" style="min-width:86px;text-align:center;">
          ${isMax ? "MASTER" : `+${bulk.count} (${fmt(bulk.total)})`}
        </button>
      </div>`;
    }).join("");

    container.innerHTML = `<div class="stack">
      <div class="row-between" style="padding:0 2px;">
        <div class="tabular" style="font-size:12px;color:#334155;">스탯 공격력 <strong style="color:#0f294a;">${fmt(cs.statAttackMin)}~${fmt(cs.statAttackMax)}</strong> · 공격력 <strong style="color:#0369a1;">${fmt(cs.totalATT)}</strong></div>
        <div class="qty-group">${qtyBtns}</div>
      </div>
      <div class="card-grid">${rows}</div>
    </div>`;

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
        SFX.click();
        updateHud();
        renderStatsTab(container);
        saveGame(true);
      }
    }));
  }

  function renderSkillsTab(container) {
    const tierColors = { 1: "#1d4ed8", 2: "#0369a1", 3: "#0e7490", 4: "#7e22ce" };
    const tiers = [1, 2, 3, 4].map(t => {
      const job = DATA.JOBS[t];
      const unlocked = state.jobTier >= t;
      const cards = DATA.SKILLS.filter(s => s.jobTier === t).map(s => {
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
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            ${canUp && state.sp >= 5 ? `<button data-sk5="${s.id}" class="btn-blue">+5</button>` : ""}
            <button data-sk="${s.id}" ${!canUp ? "disabled" : ""} class="btn-amber" style="padding:7px 9px;min-width:40px;">${lv >= s.maxLv ? "M" : "+1"}</button>
          </div>
        </div>`;
      }).join("");
      return `<div class="stack-sm">
        <div class="row-between" style="padding:0 2px;">
          <span style="font-size:12px;font-weight:800;color:${tierColors[t] || "#1d4ed8"};">${t}차 · ${job.name} (Lv.${job.reqLv}+)</span>
          <span style="font-size:11px;font-weight:800;color:${unlocked ? "#059669" : "#64748b"};">${unlocked ? "해금됨" : "미전직"}</span>
        </div>
        <div class="card-grid">${cards}</div>
      </div>`;
    }).join("");

    container.innerHTML = `<div class="stack">
      <div class="info-bar"><span>남은 스킬 포인트 (SP)</span><strong class="lv-accent tabular" style="font-size:14px;">${state.sp} SP</strong></div>
      ${state.jobTier === 0 ? `<div class="hint-box">현재 Lv.${state.level} <strong>초보자 (검/손도끼)</strong> — Lv.10 달성 후 <strong>전직</strong> 탭에서 다크로드에게 1차 로그 전직 시 가니어·수비 표창·럭키 세븐이 해금됩니다!</div>` : ""}
      ${tiers}
    </div>`;

    const addSp = (sid, count) => {
      unlockAudio();
      const s = DATA.SKILLS.find(x => x.id === sid);
      if (!s || state.jobTier < s.jobTier) return;
      const give = Math.min(s.maxLv - skillLv(sid), count, state.sp);
      if (give <= 0) return;
      state.skills[sid] = skillLv(sid) + give;
      state.sp -= give;
      SFX.click();
      prewarmSfx();
      renderQuickslots();
      updateNotifDots();
      renderSkillsTab(container);
      saveGame(true);
    };
    container.querySelectorAll("[data-sk]").forEach(b => b.addEventListener("click", () => addSp(b.getAttribute("data-sk"), 1)));
    container.querySelectorAll("[data-sk5]").forEach(b => b.addEventListener("click", () => addSp(b.getAttribute("data-sk5"), 5)));
  }

  function renderStarsTab(container) {
    const cs = getComputedStats();
    const curStar = cs.starInfo?.star;
    const tierBadge = (tier) => {
      if (tier === "신화") return "badge-rose";
      if (tier === "전설") return "badge-gold";
      if (tier === "영웅") return "badge-violet";
      if (tier === "레어") return "badge-sky";
      if (tier === "일반") return "badge-green";
      return "";
    };

    const cards = DATA.THROWING_STARS.map(s => {
      const cnt = state.ownedStars?.[s.id] || 0;
      const owned = cnt > 0;
      const eq = state.equippedStar === s.id;
      const stackBonus = cnt > 1 ? Math.min(19, cnt - 1) : 0;
      const icon = getItemSrc(s.id);
      const st = s.sourceStage !== null ? DATA.STAGES[s.sourceStage] : null;
      const effPct = st ? Math.round(clamp(s.dropRate * cs.starDropMult, 0, 0.95) * 100) : 0;
      const canFarm = st && s.sourceStage <= state.maxStageUnlocked && state.level >= st.reqLv && !activeBoss?.isTrial;
      const srcLine = st ? `${st.boss.name}(Lv.${st.boss.lv}) · 드랍 ${effPct}%` : "1차 로그 전직 기본 지급";
      return `<div class="item-card ${eq ? "equipped" : ""} ${owned ? "" : "locked"}">
        <div class="card-left">
          <div class="icon-box">${icon ? `<img src="${icon}" class="pixelated" alt="${s.name}"/>` : "★"}</div>
          <div class="card-text">
            <div class="card-title-row">
              <span class="card-title truncate" style="font-size:12px;">${s.name}</span>
              <span class="badge ${tierBadge(s.tier)}">${s.tier}</span>
              ${eq ? `<span class="badge badge-amber">장착중</span>` : ""}
            </div>
            <div class="card-sub tabular">공+${s.att}${stackBonus > 0 ? ` (+${stackBonus} 중복)` : ""} · ${owned ? `보유 ${cnt}/20통` : "미보유"}</div>
            <div class="card-sub" style="color:${owned ? "#0369a1" : "#64748b"};">${srcLine}</div>
          </div>
        </div>
        <div class="card-actions-col">
          ${owned && !eq && state.jobTier >= 1 ? `<button data-eq-star="${s.id}" class="btn-amber" style="padding:6px 9px;font-size:11px;">장착</button>` : ""}
          ${owned && state.jobTier === 0 ? `<span class="badge badge-sky">로그 전직+</span>` : ""}
          ${st && canFarm ? `<button data-farm-star="${s.sourceStage}" class="btn-blue" style="padding:5px 8px;font-size:10px;">⚔ 파밍 도전</button>` : ""}
          ${st && !canFarm ? `<span class="badge" style="background:#e2e8f0;color:#475569;font-size:9px;">${s.sourceStage > state.maxStageUnlocked ? "이전 보스" : `Lv.${st.reqLv}+`}</span>` : ""}
        </div>
      </div>`;
    }).join("");

    const curIcon = curStar ? getItemSrc(curStar.id) : "";
    container.innerHTML = `<div class="stack">
      <div class="star-hero">
        <div class="row-between">
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="icon-box" style="background:#0f172a;border-color:#38bdf8;">${curIcon ? `<img src="${curIcon}" class="pixelated" alt=""/>` : "★"}</div>
            <div>
              <div style="font-size:13px;font-weight:900;color:#fde68a;">${curStar ? `${curStar.name} (공+${cs.starInfo.total})` : "표창 미장착 (초보자)"}</div>
              <div style="font-size:10px;color:#bae6fd;">${curStar ? `보유 ${cs.starInfo.count}/20통 (기본+${curStar.att} · 중복+${cs.starInfo.stackBonus})` : "Lv.10 로그 전직 시 수비 표창 지급 · 보스 드랍으로 파밍 가능!"}</div>
            </div>
          </div>
        </div>
        <div class="row-between tabular" style="font-size:11px;border-top:1px solid rgba(56,189,248,0.3);padding-top:5px;">
          <span>도감 수집: <strong style="color:#6ee7b7;">${cs.starCollCount}/${DATA.THROWING_STARS.length}종</strong> (최종뎀 +${cs.starCollCount * 3}%)</span>
          <span>드랍률 배수: <strong style="color:#fcd34d;">×${cs.starDropMult.toFixed(2)}</strong></span>
        </div>
      </div>
      <div style="font-size:11px;color:#334155;padding:0 2px;">보스를 처치하면 일정 확률로 표창이 드랍됩니다! <strong>중복 획득 시 공격력 +1</strong>(최대 20통), 도감 수집 시 <strong>1종당 최종 데미지 +3%</strong> 영구 상승! (환생해도 표창 유지)</div>
      <div class="card-grid">${cards}</div>
    </div>`;

    container.querySelectorAll("[data-eq-star]").forEach(b => b.addEventListener("click", () => {
      unlockAudio();
      const sid = b.getAttribute("data-eq-star");
      if (!state.ownedStars?.[sid] || state.jobTier < 1) return;
      state.equippedStar = sid;
      getStarBullet(sid);
      SFX.click();
      showToast(`★ ${getStarData(sid).name} 장착!`);
      saveGame(true);
      renderStarsTab(container);
    }));
    container.querySelectorAll("[data-farm-star]").forEach(b => b.addEventListener("click", () => {
      unlockAudio();
      const idx = Number(b.getAttribute("data-farm-star"));
      const st = DATA.STAGES[idx];
      if (!st || activeBoss?.isTrial || idx > state.maxStageUnlocked || state.level < st.reqLv) return;
      activeBoss = null;
      spawnFieldBoss(idx);
      updateHud();
    }));
  }

  function renderEquipTab(container) {
    const cs = getComputedStats();
    const scrollInfo = (itemId) => {
      const s = state.scrolls[itemId] || { ok: 0, used: 0 };
      const baseCost = DATA.WEAPONS.find(w => w.id === itemId)?.cost || DATA.ARMORS.find(a => a.id === itemId)?.cost || 300;
      const cost = Math.max(120, Math.floor(baseCost * 0.18 * (1 + s.used * 0.35)));
      const resetCost = Math.max(200, Math.floor(baseCost * 0.35));
      return { ...s, rem: 7 - s.used, cost, resetCost };
    };

    const renderWeapon = (w) => {
      const owned = state.ownedWeapons.includes(w.id);
      const eq = state.equippedWeapon === w.id;
      const buyCost = Math.floor(w.cost * cs.equipDiscount);
      const sc = scrollInfo(w.id);
      const icon = getItemSrc(w.id);
      const isBeginnerOnly = w.maxJob === 0;
      const jobLockedBuy = state.jobTier < (w.reqJob || 0);
      const jobLockedEquip = (isBeginnerOnly && state.jobTier >= 1) || jobLockedBuy;
      const canBuy = !owned && !jobLockedBuy && state.level >= w.reqLv && state.meso >= buyCost;
      const canScroll = owned && !isBeginnerOnly && sc.rem > 0 && state.meso >= sc.cost;
      const armed = resetScrollConfirmId === w.id;
      return `<div class="item-card ${eq ? "equipped" : ""} ${jobLockedEquip && !eq ? "locked" : ""}">
        <div class="card-left">
          <div class="icon-box">${icon ? `<img src="${icon}" class="pixelated" alt="${w.name}"/>` : ""}</div>
          <div class="card-text">
            <div class="card-title-row">
              <span class="card-title truncate" style="font-size:12px;">${w.name} ${sc.ok > 0 ? `<span style="color:#b45309;">(+${sc.ok})</span>` : ""}</span>
              ${eq ? `<span class="badge badge-amber">장착중</span>` : (isBeginnerOnly ? `<span class="badge badge-violet">초보자 전용</span>` : "")}
            </div>
            <div class="card-sub tabular">Lv.${w.reqLv} · ATT+${w.att} · LUK+${w.luk}${owned && !isBeginnerOnly ? ` · 작 ${sc.ok}/7 (사용 ${sc.used})` : (isBeginnerOnly ? " · 근접 공격" : "")}</div>
          </div>
        </div>
        <div class="card-actions-col">
          <div class="card-actions-row">
            ${owned ? `
              ${!isBeginnerOnly ? (sc.rem > 0 ? `<button data-scroll="${w.id}" ${!canScroll ? "disabled" : ""} class="btn-blue tabular">60% (${fmt(sc.cost)})</button>` : `<span style="font-size:11px;color:#047857;font-weight:800;">작 완료</span>`) : ""}
              ${!eq ? `<button data-eqw="${w.id}" ${jobLockedEquip ? "disabled" : ""} class="btn-muted">${isBeginnerOnly && state.jobTier >= 1 ? "전직완료" : "장착"}</button>` : ""}
            ` : `<button data-buyw="${w.id}" ${!canBuy ? "disabled" : ""} class="btn-amber tabular">${jobLockedBuy ? "1차 로그+" : (state.level < w.reqLv ? `Lv.${w.reqLv}` : fmt(buyCost))}</button>`}
          </div>
          ${owned && !isBeginnerOnly && sc.used > 0 ? `<button data-reset-scroll="${w.id}" ${state.meso < sc.resetCost ? "disabled" : ""} class="btn-reset-scroll ${armed ? "armed" : ""} tabular">${armed ? `정말 초기화? (${fmt(sc.resetCost)})` : `🔄 작 초기화 (${fmt(sc.resetCost)})`}</button>` : ""}
        </div>
      </div>`;
    };

    const renderArmor = (a) => {
      const owned = state.ownedArmors.includes(a.id);
      const eq = state.equippedHat === a.id || state.equippedRobe === a.id || state.equippedGlove === a.id || state.equippedCape === a.id;
      const buyCost = Math.floor(a.cost * cs.equipDiscount);
      const sc = scrollInfo(a.id);
      const icon = getItemSrc(a.id);
      const canBuy = !owned && state.level >= a.reqLv && state.meso >= buyCost;
      const canScroll = owned && sc.rem > 0 && state.meso >= sc.cost;
      const slotKr = a.slot === "hat" ? "모자" : a.slot === "robe" ? "전신옷" : a.slot === "glove" ? "장갑" : "망토";
      const armed = resetScrollConfirmId === a.id;
      return `<div class="item-card ${eq ? "equipped-armor" : ""}">
        <div class="card-left">
          <div class="icon-box">${icon ? `<img src="${icon}" class="pixelated" alt="${a.name}"/>` : ""}</div>
          <div class="card-text">
            <div class="card-title truncate" style="font-size:12px;">[${slotKr}] ${a.name} ${sc.ok > 0 ? `<span style="color:#b45309;">(+${sc.ok})</span>` : ""}</div>
            <div class="card-sub tabular">Lv.${a.reqLv} · ATT+${a.att} · LUK+${a.luk}${owned ? ` · 작 ${sc.ok}/7 (사용 ${sc.used})` : ""}</div>
          </div>
        </div>
        <div class="card-actions-col">
          <div class="card-actions-row">
            ${owned ? `
              ${sc.rem > 0 ? `<button data-scroll="${a.id}" ${!canScroll ? "disabled" : ""} class="btn-blue tabular">60% (${fmt(sc.cost)})</button>` : `<span style="font-size:11px;color:#047857;font-weight:800;">작 완료</span>`}
              ${!eq ? `<button data-eqa="${a.id}" class="btn-muted">장착</button>` : ""}
            ` : `<button data-buya="${a.id}" ${!canBuy ? "disabled" : ""} class="btn-amber tabular">${state.level < a.reqLv ? `Lv.${a.reqLv}` : fmt(buyCost)}</button>`}
          </div>
          ${owned && sc.used > 0 ? `<button data-reset-scroll="${a.id}" ${state.meso < sc.resetCost ? "disabled" : ""} class="btn-reset-scroll ${armed ? "armed" : ""} tabular">${armed ? `정말 초기화? (${fmt(sc.resetCost)})` : `🔄 작 초기화 (${fmt(sc.resetCost)})`}</button>` : ""}
        </div>
      </div>`;
    };

    container.innerHTML = `<div class="stack">
      <div style="font-size:11px;color:#334155;padding:0 2px;">초보자는 <strong>검/손도끼</strong> 근접 사냥! 1차 로그 전직 후 <strong>아대(클로)</strong>, <strong>60% 공격력 주문서</strong>(최대 7회), <strong>작 초기화</strong>(이노센트)가 해금됩니다.</div>
      <div class="stack-sm"><div class="sec-title">무기 (초보자 검/도끼 · 도적 아대)</div><div class="card-grid">${DATA.WEAPONS.map(renderWeapon).join("")}</div></div>
      <div class="stack-sm"><div class="sec-title sky">방어구 (모자 · 전신옷 · 공노목 · 분망)</div><div class="card-grid">${DATA.ARMORS.map(renderArmor).join("")}</div></div>
    </div>`;

    container.querySelectorAll("[data-buyw]").forEach(b => b.addEventListener("click", () => {
      unlockAudio();
      const w = DATA.WEAPONS.find(x => x.id === b.getAttribute("data-buyw"));
      if (!w || state.jobTier < (w.reqJob || 0)) return;
      const cost = Math.floor(w.cost * cs.equipDiscount);
      if (state.level >= w.reqLv && state.meso >= cost) {
        resetScrollConfirmId = null;
        state.meso -= cost; state.ownedWeapons.push(w.id); state.equippedWeapon = w.id;
        prewarmCurrentStage(); renderQuickslots();
        SFX.scrollOk(); showToast(`⚔ ${w.name} 구매 및 장착 완료!`); saveGame(true); renderEquipTab(container);
      }
    }));
    container.querySelectorAll("[data-eqw]").forEach(b => b.addEventListener("click", () => {
      unlockAudio();
      const w = DATA.WEAPONS.find(x => x.id === b.getAttribute("data-eqw"));
      if (!w || state.jobTier < (w.reqJob || 0) || (w.maxJob === 0 && state.jobTier >= 1)) return;
      resetScrollConfirmId = null;
      state.equippedWeapon = w.id;
      prewarmCurrentStage(); renderQuickslots();
      SFX.click(); showToast(`⚔ ${w.name} 장착!`); saveGame(true); renderEquipTab(container);
    }));
    container.querySelectorAll("[data-buya]").forEach(b => b.addEventListener("click", () => {
      unlockAudio();
      const a = DATA.ARMORS.find(x => x.id === b.getAttribute("data-buya"));
      const cost = Math.floor(a.cost * cs.equipDiscount);
      if (state.level >= a.reqLv && state.meso >= cost) {
        resetScrollConfirmId = null;
        state.meso -= cost; state.ownedArmors.push(a.id);
        if (a.slot === "hat") state.equippedHat = a.id;
        else if (a.slot === "robe") state.equippedRobe = a.id;
        else if (a.slot === "glove") state.equippedGlove = a.id;
        else state.equippedCape = a.id;
        SFX.scrollOk(); showToast(`🛡 ${a.name} 구매 및 장착 완료!`); saveGame(true); renderEquipTab(container);
      }
    }));
    container.querySelectorAll("[data-eqa]").forEach(b => b.addEventListener("click", () => {
      const a = DATA.ARMORS.find(x => x.id === b.getAttribute("data-eqa"));
      if (!a) return;
      resetScrollConfirmId = null;
      if (a.slot === "hat") state.equippedHat = a.id;
      else if (a.slot === "robe") state.equippedRobe = a.id;
      else if (a.slot === "glove") state.equippedGlove = a.id;
      else state.equippedCape = a.id;
      SFX.click(); saveGame(true); renderEquipTab(container);
    }));
    container.querySelectorAll("[data-scroll]").forEach(b => b.addEventListener("click", () => {
      unlockAudio();
      const id = b.getAttribute("data-scroll");
      if (DATA.WEAPONS.find(x => x.id === id)?.maxJob === 0) return;
      const sc = scrollInfo(id);
      if (sc.rem <= 0 || state.meso < sc.cost) return;
      resetScrollConfirmId = null;
      state.meso -= sc.cost;
      const cur = state.scrolls[id] || { ok: 0, used: 0 };
      cur.used += 1;
      if (Math.random() < 0.6) { cur.ok += 1; SFX.scrollOk(); showToast(`✨ 60% 주문서 성공! (+${cur.ok})`); }
      else { SFX.scrollFail(); showToast(`💨 주문서 실패... (남은 횟수 ${7 - cur.used})`); }
      state.scrolls[id] = cur;
      updateHud(); saveGame(true); renderEquipTab(container);
    }));
    container.querySelectorAll("[data-reset-scroll]").forEach(b => b.addEventListener("click", () => {
      unlockAudio();
      const id = b.getAttribute("data-reset-scroll");
      const item = DATA.WEAPONS.find(x => x.id === id) || DATA.ARMORS.find(x => x.id === id);
      if (!item || item.maxJob === 0) return;
      const sc = scrollInfo(id);
      if (sc.used <= 0 || state.meso < sc.resetCost) return;
      if (sc.ok > 0 && resetScrollConfirmId !== id) {
        resetScrollConfirmId = id; renderEquipTab(container);
        showToast(`⚠️ 성공한 강화(+${sc.ok})가 있습니다. 한 번 더 눌러 작 초기화를 확정하세요.`);
        return;
      }
      state.meso -= sc.resetCost; delete state.scrolls[id]; resetScrollConfirmId = null;
      SFX.scrollOk(); showToast(`🔄 ${item.name} 작 초기화 완료! (주문서 7회 복구)`);
      updateHud(); renderEquipTab(container); saveGame(true);
    }));
  }

  function openStageModal() {
    const body = $("stageListBody");
    if (!body) return;
    body.innerHTML = DATA.STAGES.map((s, idx) => {
      const unlocked = idx <= state.maxStageUnlocked && state.level >= s.reqLv;
      const isCurrent = idx === state.stageIndex;
      const mobSummary = s.mobs.map(m => `${m.name}(Lv.${m.lv})`).join(", ");
      const lockText = idx > state.maxStageUnlocked ? "이전 보스 처치" : `Lv.${s.reqLv}+ 필요`;
      return `<div data-stage="${idx}" class="item-card stage-item-card ${isCurrent ? "current" : ""} ${unlocked ? "" : "locked"}">
        <div class="card-text">
          <div class="card-title-row">
            <span class="card-title truncate" style="font-size:12px;">${idx + 1}. ${s.name}</span>
            <span class="badge badge-amber tabular">${s.recLv}</span>
            ${s.starBadge ? `<span class="badge badge-sky">★ ${s.starBadge}</span>` : ""}
          </div>
          <div class="card-sub">${mobSummary}</div>
          <div class="card-sub" style="color:${unlocked ? "#fcd34d" : "#94a3b8"};">보스: ${s.boss.name} (Lv.${s.boss.lv})</div>
        </div>
        <span class="badge ${isCurrent ? "badge-amber" : unlocked ? "badge-sky" : ""}" style="white-space:nowrap;${!unlocked ? "background:#334155;color:#cbd5e1;" : ""}">
          ${isCurrent ? "현재 맵" : unlocked ? "이동" : lockText}
        </span>
      </div>`;
    }).join("");
    body.querySelectorAll("[data-stage]").forEach(el => {
      el.addEventListener("click", () => {
        const idx = Number(el.getAttribute("data-stage"));
        const st = DATA.STAGES[idx];
        if (!st || activeBoss?.isTrial) return;
        if (idx > state.maxStageUnlocked) { showToast("이전 사냥터 보스를 먼저 처치하세요!"); return; }
        if (state.level < st.reqLv) { showToast(`Lv.${st.reqLv} 달성 후 입장할 수 있습니다!`); return; }
        state.stageIndex = idx; state.stageKills = 0; activeBoss = null; bossReadyToasted = false;
        SFX.click(); populateField(); updateHud(); saveGame(true); closeModal("stageModal");
      });
    });
    openModal("stageModal");
  }

  function openBossModal() {
    const cs = getComputedStats();
    const curSt = getStage();
    const directBtn = $("btnDirectBossNow");
    if (directBtn) {
      directBtn.textContent = `⚔ 현재 맵 보스 바로 도전 (Lv.${curSt.boss.lv} ${curSt.boss.name})`;
      directBtn.disabled = !!activeBoss?.isTrial;
    }
    const autoBtn = $("btnToggleAutoBoss");
    if (autoBtn) {
      autoBtn.textContent = `자동 보스: ${state.autoBoss ? "ON" : "OFF"}`;
      autoBtn.classList.toggle("on", !!state.autoBoss);
    }
    const body = $("bossListBody");
    if (!body) return;
    body.innerHTML = DATA.STAGES.map((s, idx) => {
      const unlocked = idx <= state.maxStageUnlocked && state.level >= s.reqLv;
      const isCurrent = idx === state.stageIndex;
      const lockText = idx > state.maxStageUnlocked ? "이전 보스" : `Lv.${s.reqLv}+`;
      const estHp = Math.floor(s.baseHp * stageMultiplier() * 14);
      const mobStand = RAW_ASSETS.mobs?.[s.boss.id]?.stand;
      const mScale = mobStand ? Math.min(30 / (mobStand.fw || 30), 30 / (mobStand.fh || 30), 1) : 1;
      const mobIconHtml = mobStand?.src
        ? `<div style="width:${mobStand.fw}px;height:${mobStand.fh}px;background:url('${mobStand.src}') 0 0 no-repeat;image-rendering:pixelated;transform:scale(${mScale.toFixed(3)});transform-origin:center;flex-shrink:0;"></div>`
        : "👑";
      const drops = DATA.THROWING_STARS.filter(st => st.sourceStage === idx);
      const dropTags = drops.map(st => {
        const eff = Math.round(clamp(st.dropRate * cs.starDropMult, 0, 0.95) * 100);
        const cnt = state.ownedStars?.[st.id] || 0;
        return `<span class="badge badge-sky">★ ${st.name} ${eff}%${cnt > 0 ? ` (${cnt}통)` : ""}</span>`;
      }).join("");
      return `<div data-boss-card="${idx}" class="item-card stage-item-card ${isCurrent ? "current" : ""} ${unlocked ? "" : "locked"}">
        <div class="card-left">
          <div class="icon-box" style="background:#0f172a;border-color:rgba(251,191,36,0.45);overflow:hidden;">${mobIconHtml}</div>
          <div class="card-text">
            <div class="card-title-row">
              <span class="card-title truncate" style="font-size:12px;">Lv.${s.boss.lv} ${s.boss.name}</span>
              ${isCurrent ? `<span class="badge badge-amber">현재</span>` : ""}
              ${dropTags}
            </div>
            <div class="card-sub">${s.name} · ${s.recLv} · HP ~${fmt(estHp)}</div>
          </div>
        </div>
        ${unlocked
          ? `<button data-boss-enter="${idx}" class="btn-amber" style="padding:6px 10px;font-size:11px;">⚔ 입장</button>`
          : `<span class="badge" style="background:#334155;color:#cbd5e1;white-space:nowrap;">${lockText}</span>`}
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

  function openJobModal(tier) {
    const job = DATA.JOBS[tier];
    if (!job) return;
    pendingJobTier = tier;
    $("jobModalTitle").textContent = `${tier}차 전직 — ${job.name}`;
    $("jobModalNpcName").textContent = job.npcName;
    $("jobModalLocation").textContent = job.location;
    $("jobModalNpcImg").src = getNpcSrc(job.npcId);
    $("jobModalDesc").textContent = job.dialogue;
    $("jobModalReqBox").innerHTML = job.trialName
      ? `요구 레벨: <strong>Lv.${job.reqLv}</strong> (현재 Lv.${state.level})<br>시험 보스: <strong style="color:#fcd34d;">${job.trialName}</strong><br>보상: 공격력 +${job.bonusATT}, SP +${job.spReward}, ${tier}차 스킬 해금!`
      : `요구 레벨: <strong>Lv.${job.reqLv}</strong> (현재 Lv.${state.level})<br>보상: 공격력 +${job.bonusATT}, SP +${job.spReward}, 가니어·수비 표창·럭키 세븐 해금!`;
    $("btnJobAction").textContent = job.trialName ? "전직 시험 도전!" : "즉시 전직하기!";
    $("btnJobAction").disabled = state.level < job.reqLv || state.jobTier >= tier;
    openModal("jobModal");
  }

  function renderJobTab(container) {
    const jobColors = { 1: "#1d4ed8", 2: "#0369a1", 3: "#0e7490", 4: "#7e22ce" };
    const cards = DATA.JOBS.slice(1).map(j => {
      const done = state.jobTier >= j.tier;
      const ready = state.jobTier === j.tier - 1 && state.level >= j.reqLv;
      const npcImg = getNpcSrc(j.npcId);
      return `<div class="item-card ${ready ? "ready" : ""}">
        <div class="card-left">
          <div class="npc-box">${npcImg ? `<img src="${npcImg}" class="pixelated" alt="${j.npcName}"/>` : ""}</div>
          <div class="card-text">
            <div style="font-weight:800;font-size:13px;color:${jobColors[j.tier] || "#1d4ed8"};">${j.tier}차 · ${j.name}</div>
            <div class="card-sub">${j.npcName} · Lv.${j.reqLv}+ 필요</div>
            <div class="card-sub">${j.trialName || "다크로드 입문 시험 (즉시 전직)"}</div>
          </div>
        </div>
        <button data-job="${j.tier}" ${!ready ? "disabled" : ""} class="${ready ? "btn-amber" : "btn-muted"}" style="${done ? "background:#047857;color:#d1fae5;" : ""}">
          ${done ? "완료" : ready ? "전직하기" : `Lv.${j.reqLv}`}
        </button>
      </div>`;
    }).join("");
    container.innerHTML = `<div class="stack-sm">${cards}</div>`;
    container.querySelectorAll("[data-job]").forEach(b => b.addEventListener("click", () => { unlockAudio(); openJobModal(Number(b.getAttribute("data-job"))); }));
  }

  function renderRebirthTab(container) {
    const pv = calcRebirthPreview();
    const rb = state.rebirthBonus || { dmgPct: 0, attPct: 0, expPct: 0, mesoPct: 0 };
    const progress = clamp((state.level / 30) * 100, 0, 100);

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
          <span style="color:#e9d5ff;">✦ 누적 환생: ${state.rebirthCount}회</span>
          <span class="tabular" style="color:#fcd34d;">보유 결정: ${fmt(state.rebirthCrystals)}</span>
        </div>
        <div style="font-size:11px;color:#f3e8ff;">환생 조건: <strong>Lv.30+</strong> (고정 효과 없음 · 성장도 비례 차등 지급 · 표창 도감 영구 유지!)</div>
        <div class="ms-gauge-bg">
          <div class="ms-rb-fill" style="width:${progress}%"></div>
          <div class="gauge-label tabular">Lv.${state.level} / 30 (성장점수 ${pv.growthScore} · ${pv.grade})</div>
        </div>
        <div class="rb-preview-box tabular">
          <div class="row-between" style="font-weight:800;">
            <span style="color:#d8b4fe;">누적 영구 효과</span>
            <span style="color:#6ee7b7;">최종뎀 +${rb.dmgPct}% · 공격력 +${rb.attPct}%</span>
          </div>
          <div style="font-size:10px;color:#cbd5e1;">EXP +${rb.expPct}% · 메소 +${rb.mesoPct}%</div>
          <div style="border-top:1px solid rgba(192,132,252,0.3);padding-top:4px;margin-top:2px;">
            <div style="font-weight:800;color:#fde68a;margin-bottom:2px;">
              ${pv.unlocked ? `지금 환생 시 획득 예정 (${pv.grade} · 결정 +${pv.crystals} ✦)` : "Lv.30 달성 시 환생 정산 활성화"}
            </div>
            ${pv.unlocked ? `<div class="rb-preview-grid" style="font-size:10px;color:#f8fafc;">
              <span>• 최종 데미지 <strong style="color:#fde68a;">+${pv.gainDmgPct}%</strong></span>
              <span>• 공격력 <strong style="color:#7dd3fc;">+${pv.gainAttPct}%</strong></span>
              <span>• 경험치 <strong style="color:#86efac;">+${pv.gainExpPct}%</strong></span>
              <span>• 메소 <strong style="color:#fcd34d;">+${pv.gainMesoPct}%</strong></span>
            </div>` : `<div style="font-size:10px;color:#cbd5e1;">레벨·전직·표창 도감·사냥터·스탯 강화·장비 작을 높일수록 보상과 영구 효과가 크게 증가합니다.</div>`}
          </div>
        </div>
        <button id="btnOpenRebirth" ${!pv.unlocked ? "disabled" : ""} class="btn-purple full-btn tabular">
          ${pv.unlocked ? `✦ 환생 정산하기 (결정 +${pv.crystals} · ${pv.grade})` : `Lv.30 달성 시 환생 가능 (현재 Lv.${state.level})`}
        </button>
      </div>
      <div class="sec-title purple">영구 환생 축복 (환생의 제단)</div>
      <div class="card-grid">${blessingsHtml}</div>
    </div>`;

    $("btnOpenRebirth")?.addEventListener("click", () => {
      const curPv = calcRebirthPreview();
      if (!curPv.unlocked) return;
      $("rbModalGain").textContent = `+${curPv.crystals} ✦`;
      $("rbModalInfo").textContent = `${state.rebirthCount + 1}회차 환생 · 성장 등급 ${curPv.grade} (${curPv.growthScore}점)`;
      const effEl = $("rbModalEffects");
      if (effEl) effEl.textContent = `추가 영구 효과: 최종뎀 +${curPv.gainDmgPct}% · 공격력 +${curPv.gainAttPct}% · EXP +${curPv.gainExpPct}% · 메소 +${curPv.gainMesoPct}%`;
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
  function saveGame(silent = false) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      lastSavedAt = performance.now();
      const s = $("saveStatus");
      if (s) s.textContent = `브라우저 자동 저장됨 (${new Date().toLocaleTimeString("ko-KR")})`;
      if (!silent) showToast("💾 브라우저 캐시 저장 완료!");
    } catch {
      if (!silent) showToast("브라우저 저장 공간이 제한되어 있습니다.");
    }
  }

  function normalizeLoadedState() {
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
      state.skills["0001000"] = Math.max(1, state.skills["0001000"] || 0);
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
  }

  function applyParsedSave(parsed) {
    if (!parsed || typeof parsed.level !== "number") throw new Error("bad save");
    const base = freshRunState();
    state = { ...base, ...parsed };
    state.upgrades = { ...base.upgrades, ...(parsed.upgrades || {}) };
    state.blessings = { ...base.blessings, ...(parsed.blessings || {}) };
    state.skills = parsed.skills || {};
    state.scrolls = parsed.scrolls || {};
    normalizeLoadedState();
    activeBoss = null; slashArcs = []; snailShots = []; starShots = []; avengerShots = []; starDrops = [];
    resetScrollConfirmId = null; bossReadyToasted = false;
    prewarmCurrentStage(); populateField(); renderQuickslots(); renderBottomTab(); updateHud(); saveGame(true);
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.level === "number") {
        const base = freshRunState();
        state = { ...base, ...parsed };
        state.upgrades = { ...base.upgrades, ...(parsed.upgrades || {}) };
        state.blessings = { ...base.blessings, ...(parsed.blessings || {}) };
        state.skills = parsed.skills || {};
        state.scrolls = parsed.scrolls || {};
        normalizeLoadedState();
      }
    } catch {}
  }

  function downloadSaveFile() {
    try {
      saveGame(true);
      const blob = new Blob([JSON.stringify({ app: "MapleClassicIdle", version: "0.1", savedAt: new Date().toISOString(), data: state }, null, 2)], { type: "application/json" });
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
      applyParsedSave(parsed);
      showToast("✅ 세이브 코드 불러오기 완료!"); closeModal("saveModal");
    } catch { showToast("올바르지 않은 세이브 코드입니다."); }
  }

  // ===================== BOOTSTRAP =====================
  function bindEvents() {
    document.addEventListener("pointerdown", () => unlockAudio(), { passive: true });
    document.addEventListener("click", () => unlockAudio(), { passive: true });
    document.addEventListener("visibilitychange", () => { if (document.hidden) saveGame(true); });
    window.addEventListener("pagehide", () => saveGame(true));
    window.addEventListener("beforeunload", () => saveGame(true));

    window.addEventListener("resize", () => { syncShellHeight(); resizeCanvas(); });
    if (window.ResizeObserver && canvasWrap) new ResizeObserver(() => resizeCanvas()).observe(canvasWrap);

    $("canvasWrap").addEventListener("pointerdown", (e) => {
      unlockAudio();
      const rect = canvas.getBoundingClientRect();
      performCast(null, e.clientX - rect.left);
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
    $("stageSelectBtn")?.addEventListener("click", () => { unlockAudio(); SFX.click(); openStageModal(); });
    $("btnCloseStageModal")?.addEventListener("click", () => closeModal("stageModal"));

    $("btnChallengeBoss").addEventListener("click", () => { unlockAudio(); if (activeBoss) return; spawnFieldBoss(state.stageIndex); updateHud(); });
    $("btnBossMenu")?.addEventListener("click", () => { unlockAudio(); SFX.click(); openBossModal(); });
    $("btnDirectBossNow")?.addEventListener("click", () => { unlockAudio(); if (activeBoss?.isTrial) return; activeBoss = null; spawnFieldBoss(state.stageIndex); updateHud(); closeModal("bossModal"); });
    $("btnCloseBossModal")?.addEventListener("click", () => closeModal("bossModal"));
    $("btnToggleAutoBoss")?.addEventListener("click", () => { unlockAudio(); state.autoBoss = !state.autoBoss; SFX.click(); saveGame(true); updateBossHud(); openBossModal(); });
    $("btnRetreatBoss")?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!activeBoss) return;
      activeBoss = null; populateField(); updateHud();
      showToast("🏃 보스전을 중단하고 일반 사냥으로 복귀했습니다.");
    });
    $("btnChaosToggle").addEventListener("click", () => {
      state.chaosMode = !state.chaosMode; activeBoss = null; populateField(); updateHud(); saveGame(true);
      showToast(state.chaosMode ? "🔥 카오스 모드 ON! (HP 4.2x / 보상 2.5x / 표창 드랍 1.5x)" : "일반 모드로 복귀했습니다.");
    });

    $("btnToggleDmgWin").addEventListener("click", () => {
      $("damageWindow").classList.toggle("hidden");
      if (!$("damageWindow").classList.contains("hidden")) updateDamageWindow();
    });
    $("btnCloseDmgWin").addEventListener("click", () => $("damageWindow").classList.add("hidden"));
    $("btnDmgSkinToggle").addEventListener("click", () => { state.dmgSkin = state.dmgSkin === "classic" ? "violet" : "classic"; saveGame(true); updateDamageWindow(); });
    $("btnClearLog").addEventListener("click", () => { hitHistory = []; updateDamageWindow(); });

    $("btnBgm").addEventListener("click", (e) => { e.stopPropagation(); userInteracted = true; state.bgm = !state.bgm; syncBgm(state.bgm); saveGame(true); });
    $("bgmHintPill").addEventListener("click", (e) => { e.stopPropagation(); userInteracted = true; if (!state.bgm) state.bgm = true; syncBgm(true); });
    $("btnSound").addEventListener("click", (e) => {
      e.stopPropagation(); userInteracted = true; state.sound = !state.sound;
      $("btnSound").textContent = state.sound ? "🔊" : "🔇"; saveGame(true);
      if (state.sound) { unlockAudio(); SFX.click(); }
    });

    $("btnSaveModal").addEventListener("click", () => { resetConfirmArmed = false; $("btnResetGame").textContent = "처음부터 초기화"; openModal("saveModal"); });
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
    $("btnResetGame").addEventListener("click", () => {
      if (!resetConfirmArmed) { resetConfirmArmed = true; $("btnResetGame").textContent = "정말 초기화? (재클릭)"; return; }
      resetConfirmArmed = false; resetScrollConfirmId = null; localStorage.removeItem(SAVE_KEY);
      state = freshRunState(); activeBoss = null; hitHistory = []; dpsWindow = [];
      slashArcs = []; snailShots = []; starShots = []; avengerShots = []; starDrops = []; bossReadyToasted = false;
      prewarmCurrentStage(); populateField(); renderQuickslots(); renderBottomTab(); updateHud();
      closeModal("saveModal"); showToast("초기화 완료! 새로운 모험을 시작합니다.");
    });

    $("jobReadyBanner").addEventListener("click", () => { const n = getNextJob(); if (n) openJobModal(n.tier); });
    $("btnCloseJobModal").addEventListener("click", () => closeModal("jobModal"));
    $("btnJobCancel").addEventListener("click", () => closeModal("jobModal"));
    $("btnJobAction").addEventListener("click", () => {
      if (!pendingJobTier) return;
      const job = DATA.JOBS[pendingJobTier];
      if (!job || state.level < job.reqLv) return;
      closeModal("jobModal");
      if (!job.trialName) completeJobAdvancement(job.tier);
      else spawnTrialBoss(job);
    });

    $("btnCloseRebirthModal").addEventListener("click", () => closeModal("rebirthModal"));
    $("btnRbCancel").addEventListener("click", () => closeModal("rebirthModal"));
    $("btnRbConfirm").addEventListener("click", doRebirth);

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => { unlockAudio(); SFX.click(); resetScrollConfirmId = null; state.activeTab = btn.getAttribute("data-tab"); renderBottomTab(); });
    });
  }

  function init() {
    loadGame();
    canvas = $("gameCanvas");
    ctx = canvas.getContext("2d");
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

    $("btnSound").textContent = state.sound ? "🔊" : "🔇";
    updateBgmPill();
    populateField();
    bindEvents();
    renderQuickslots();
    renderBottomTab();
    updateHud();

    setTimeout(() => { syncShellHeight(); resizeCanvas(); }, 150);
    setTimeout(() => { syncShellHeight(); resizeCanvas(); }, 500);

    lastTs = performance.now();
    requestAnimationFrame(step);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
