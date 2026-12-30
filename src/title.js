/* Existing fan-game intro cues and a title player for the already bundled music. */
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
  const savedPreferences=readSave();
  let sound = savedPreferences?.sound !== false;
  let musicEnabled=savedPreferences?.bgm!==false;
  let timer,audio,output,musicBuffer,musicDecode,musicSource,musicGain;
  let sceneEpoch=0,musicEpoch=0,musicStatus=musicEnabled?"ready":"off";

  function audioContext(){
    try{const AC=window.AudioContext||window.webkitAudioContext;if(AC)audio??=new AC();}catch{}
    return audio;
  }
  // Always call resume directly from the initiating tap/keypress. Waiting
  // for it before starting the logo clock prevents silent/out-of-sync cues.
  async function unlockTitleAudio(){
    const c=audioContext();if(!c)return false;
    if(c.state==="running")return true;
    try{
      const resumed=c.resume();
      await Promise.race([resumed,new Promise(resolve=>setTimeout(resolve,850))]);
      return c.state==="running";
    }catch{return false;}
  }
  function updateMusic(){
    const b=$("titleBgm");
    b.dataset.status=musicStatus;
    b.textContent=musicStatus==="playing"?"타이틀 음악 켬":musicStatus==="loading"?"음악 준비 중":musicStatus==="off"?"타이틀 음악 끔":"타이틀 음악 재생";
    b.setAttribute("aria-pressed",String(musicStatus==="playing"));
    $("titleMusicStatus").textContent=musicStatus==="blocked"?"브라우저가 자동 재생을 막았어요. 음악 버튼을 눌러 주세요.":"기존 헤네시스 BGM · 타이틀 원곡 아님";
  }
  function stopMusic(){
    musicEpoch++;
    if(musicSource){try{musicSource.stop();musicSource.disconnect();musicGain?.disconnect();}catch{}}
    musicSource=null;musicGain=null;
    musicStatus=musicEnabled?"ready":"off";updateMusic();
  }
  function decodeTitleMusic(){
    if(musicBuffer)return Promise.resolve(musicBuffer);
    if(musicDecode)return musicDecode;
    const track=window.__MAPLE_ASSETS__?.bgm?.henesys_hg?.b64;
    if(!track||!audio)return Promise.resolve(null);
    try{
      const bytes=Uint8Array.from(atob(track),ch=>ch.charCodeAt(0));
      musicDecode=audio.decodeAudioData(bytes.buffer).then(buf=>{musicBuffer=buf;return buf;}).catch(()=>null).finally(()=>{musicDecode=null;});
      return musicDecode;
    }catch{return Promise.resolve(null);}
  }
  async function startMusic(gesture=false){
    if(!musicEnabled||screen.dataset.scene!=="book"||musicSource)return;
    if(musicStatus==="loading"&&!gesture)return;
    const request=++musicEpoch;
    if(gesture){
      if(!await unlockTitleAudio()){if(request===musicEpoch){musicStatus="blocked";updateMusic();}return;}
    }else if(audio?.state!=="running"){musicStatus="ready";updateMusic();return;}
    if(request!==musicEpoch||screen.dataset.scene!=="book")return;
    musicStatus="loading";updateMusic();
    const buf=await decodeTitleMusic();
    if(request!==musicEpoch||!musicEnabled||screen.dataset.scene!=="book")return;
    if(!buf||audio?.state!=="running"){musicStatus="blocked";updateMusic();return;}
    try{
      musicSource=audio.createBufferSource();musicSource.buffer=buf;musicSource.loop=true;
      musicGain=audio.createGain();musicGain.gain.value=.34;musicSource.connect(musicGain).connect(audio.destination);musicSource.start(0);
      musicStatus="playing";
    }catch{musicSource=null;musicStatus="blocked";}
    updateMusic();
  }

  function silence() {
    if (!output) return;
    const previous = output;
    previous.gain.setTargetAtTime(0, audio.currentTime, .008);
    setTimeout(() => previous.disconnect(), 60);
    output = null;
  }

  function connectSound(){
    if(!sound||audio?.state!=="running")return;
    try{output=audio.createGain();output.gain.value=.55;output.connect(audio.destination);}catch{output=null;}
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

  function showBook(){
    ++sceneEpoch;
    clearTimeout(timer);silence();
    screen.dataset.scene="book";
    $("prologue").hidden=true;$("titleWorld").hidden=false;
    preview();start.focus({preventScroll:true});
    window.addEventListener("storage",preview);
    startMusic();
  }

  function skipIntro(event){
    // Explicit button or keyboard activation (not an accidental background tap).
    if(event?.isTrusted&&(sound||musicEnabled)){
      const ready=unlockTitleAudio();
      showBook();ready.then(ok=>{if(ok)startMusic();else if(screen.dataset.scene==="book"&&musicEnabled){musicStatus="blocked";updateMusic();}});
    }else showBook();
  }

  async function play(event){
    if(!["book","ready"].includes(screen.dataset.scene))return;
    const epoch=++sceneEpoch;
    window.removeEventListener("storage",preview);stopMusic();silence();
    $("titleWorld").hidden=true;$("prologue").hidden=false;screen.dataset.scene="starting";
    if(event?.isTrusted&&(sound||musicEnabled))await unlockTitleAudio();
    if(epoch!==sceneEpoch)return;
    screen.dataset.scene="wz";connectSound();guitar();
    timer=setTimeout(()=>{
      if(epoch!==sceneEpoch)return;
      screen.dataset.scene="nexon";chime();
      timer=setTimeout(()=>{if(epoch===sceneEpoch)showBook();},nxTime);
    },wzTime);
  }

  function enter(event) {
    event.stopPropagation();
    if (screen.dataset.scene !== "book") return;
    const nickname = validNickname(readSave()?.nickname) || validNickname(nick.value);
    if(!nickname){nicknameNotice(true);nick.focus({preventScroll:true});return;}
    ++sceneEpoch;clearTimeout(timer);stopMusic();silence();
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
      skipIntro(event);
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
    if (scene === "ready") play(event);
    else if (scene === "book") enter(event);
    else skipIntro(event);
  }

  function updateSound() {
    $("introSound").textContent = sound ? "인트로 소리 켬" : "인트로 소리 끔";
    $("introSound").setAttribute("aria-pressed", String(sound));
  }
  updateSound();updateMusic();
  document.addEventListener("keydown",shortcuts);
  $("playIntro").addEventListener("click",play);
  $("skipIntro").addEventListener("click",skipIntro);
  $("replayIntro").addEventListener("click",play);
  $("introSound").addEventListener("click",()=>{sound=!sound;updateSound();});
  $("titleBgm").addEventListener("click",()=>{
    if(musicStatus==="playing"||musicStatus==="loading"){musicEnabled=false;stopMusic();}
    else{musicEnabled=true;startMusic(true);}
  });
  // Reduced motion retains the logo cards as static images when explicitly
  // replayed. A silent saved session can show the cards without unlocking audio.
  nick.addEventListener("input",()=>nicknameNotice());
  start.addEventListener("click",enter);
  if(reduced.matches)showBook();
  else if(!sound&&!musicEnabled)play();

};
