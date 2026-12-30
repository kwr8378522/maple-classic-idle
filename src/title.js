/* Original intro cues. The arrow lands one third of the way through the first card. */
window.showMapleTitle = function ({ readSave, data, enterGame }) {
  const $ = id => document.getElementById(id);
  const screen = $("titleScreen");
  const start = $("startGame");
  const nick = $("nicknameInput"), nickHint = $("nicknameHint");
  const validNickname = value => window.MAPLE_CHAT?.normalizeNickname(value) || "";
  const defaultHint = "한글·영문·숫자·_ 2~12자";
  function nicknameNotice(error=false) {
    nick.setAttribute("aria-invalid",String(error));
    nickHint.textContent = error ? "닉네임을 2~12자로 입력하세요." : nick.readOnly ? "저장된 닉네임" : defaultHint;
    nickHint.classList.toggle("nickname-error",error);
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const wzTime = 2400, nxTime = 1950;
  screen.style.setProperty("--wz-time", wzTime + "ms");
  screen.style.setProperty("--nx-time", nxTime + "ms");
  let sound = readSave()?.sound !== false;
  let timer, audio, output;

  function silence() {
    if (!output) return;
    const previous = output;
    previous.gain.setTargetAtTime(0, audio.currentTime, .008);
    setTimeout(() => previous.disconnect(), 60);
    output = null;
  }

  function connectSound() {
    if (!sound) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio ??= new AC();
      if (audio.state === "suspended") audio.resume().catch(() => {});
      output = audio.createGain();
      output.gain.value = .55;
      output.connect(audio.destination);
    } catch { output = null; }
  }

  // Pluck a damped string using a filtered delay loop with fractional tuning.
  function pluck(hz, time, duration, volume) {
    const rate = audio.sampleRate;
    const buffer = audio.createBuffer(1, Math.ceil(rate * duration), rate);
    const samples = buffer.getChannelData(0);
    const period = rate / hz - .5;
    const delay = Math.floor(period);
    const frac = period - delay;
    let mean = 0;
    for (let i = 0; i < delay; ++i) {
      samples[i] = Math.random() * 2 - 1;
      mean += samples[i] / delay;
    }
    for (let i = 0; i < delay; ++i) samples[i] -= mean;
    for (let i = delay; i < samples.length; ++i) {
      const j = i - delay;
      const a = samples[j], b = samples[j - 1] || 0, c = samples[j - 2] || 0;
      samples[i] = .498 * ((1 - frac) * a + b + frac * c);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const env = audio.createGain();
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(volume, time + .003);
    env.gain.exponentialRampToValueAtTime(.0001, time + duration);
    source.connect(env).connect(output);
    source.start(time);
  }

  function guitar() {
    if (!output) return;
    const now = audio.currentTime;
    pluck(146.83, now + .18, .52, .42);
    pluck(220, now + .39, .48, .32);
    const landing = now + wzTime * .33 / 1000;
    [146.83, 220, 293.66, 369.99, 440, 659.25].forEach((pitch, i) => {
      pluck(pitch, landing + i * .018, 1.48, .29);
    });
  }

  function chime() {
    if (!output) return;
    const now = audio.currentTime;
    for (const [pitch, offset] of [[493.88, .06], [739.99, .21], [987.77, .39]]) {
      for (const ratio of [1, 2.01, 3.97]) {
        const note = audio.createOscillator();
        const gain = audio.createGain();
        const at = now + offset;
        note.frequency.value = pitch * ratio;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(.135 / (ratio * ratio), at + .017);
        gain.gain.exponentialRampToValueAtTime(.0001, at + 1.34 / ratio);
        note.connect(gain).connect(output);
        note.start(at);
        note.stop(at + 1.36);
      }
    }
  }

  function preview() {
    const saved = readSave();
    $("savePreview").textContent = saved
      ? `Lv.${saved.level} · ${data.JOBS[saved.jobTier ?? 0].name}`
      : "Lv.1 · 초보자";
    $("mapPreview").textContent = (data.STAGES[saved?.stageIndex] || data.STAGES[0]).name;
    start.textContent = saved ? "이어하기" : "게임 시작";
    const savedName = validNickname(saved?.nickname);
    if(savedName)nick.value=savedName;
    nick.readOnly=!!savedName;
    nicknameNotice();
  }

  function showBook() {
    clearTimeout(timer);
    silence();
    screen.dataset.scene = "book";
    $("prologue").hidden = true;
    $("titleWorld").hidden = false;
    preview();
    start.focus({preventScroll:true});
    window.addEventListener("storage", preview);
  }

  function play() {
    if (!["book", "ready"].includes(screen.dataset.scene)) return;
    window.removeEventListener("storage", preview);
    $("titleWorld").hidden = true;
    $("prologue").hidden = false;
    screen.dataset.scene = "wz";
    connectSound();
    guitar();
    timer = setTimeout(() => {
      screen.dataset.scene = "nexon";
      chime();
      timer = setTimeout(showBook, nxTime);
    }, wzTime);
  }

  function enter(event) {
    event.stopPropagation();
    if (screen.dataset.scene !== "book") return;
    const nickname = validNickname(readSave()?.nickname) || validNickname(nick.value);
    if(!nickname){nicknameNotice(true);nick.focus({preventScroll:true});return;}
    screen.dataset.scene = "opening";
    window.removeEventListener("storage", preview);
    document.removeEventListener("keydown", shortcuts);
    if (audio && audio.state !== "closed") audio.close().catch(() => {});
    enterGame(nickname);
    const finish = () => {
      screen.remove();
      $("appShell").inert = false;
      if (!$("awayModal").classList.contains("hidden")) $("awayOK").focus({preventScroll:true});
    };
    if (reduced.matches) finish();
    else setTimeout(finish, 560);
  }

  function shortcuts(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const scene = screen.dataset.scene;
    if (event.key === "Escape" && scene !== "book") {
      event.preventDefault();
      showBook();
      return;
    }
    if (event.target instanceof HTMLInputElement) {
      if (event.key === "Enter" && scene === "book") { event.preventDefault(); enter(event); }
      return;
    }
    if (!["Enter", " "].includes(event.key)) return;
    if (event.repeat) { event.preventDefault(); return; }
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (scene === "ready") play();
    else if (scene === "book") enter(event);
    else showBook();
  }

  function updateSound() {
    $("introSound").textContent = sound ? "인트로 소리 켬" : "인트로 소리 끔";
    $("introSound").setAttribute("aria-pressed", String(sound));
  }
  updateSound();
  document.addEventListener("keydown", shortcuts);
  $("prologue").addEventListener("click", event => {
    if (event.target.closest("#skipIntro") || screen.dataset.scene !== "ready") showBook();
    else play();
  });
  $("replayIntro").addEventListener("click", play);
  $("introSound").addEventListener("click", () => { sound = !sound; updateSound(); });
  nick.addEventListener("input",()=>nicknameNotice());
  start.addEventListener("click", enter);
  if (reduced.matches) showBook();
  else if (!sound) play();
};
