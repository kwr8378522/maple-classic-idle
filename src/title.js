/* Original 2007 MapleStory (GMS v62) Wizet/Nexon intro and title BGM player. */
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
  const assets = window.__MAPLE_ASSETS__ || {};
  const wzAsset = assets.ui?.wizetLogo;
  const nxAsset = assets.ui?.nexonLogo;
  const sfx = assets.sfx || {};
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const wzDelay = wzAsset?.delay || 80;
  const wzFrames = wzAsset?.frames || 62;
  const wzTime = wzFrames * wzDelay;
  const nxTime = 2400;
  screen.style.setProperty("--wz-time", wzTime + "ms");
  screen.style.setProperty("--nx-time", nxTime + "ms");

  const wzImg = new Image();
  if (wzAsset?.src) wzImg.src = wzAsset.src;
  const wzReady = wzAsset?.src
    ? (wzImg.decode ? wzImg.decode().catch(() => {}) : Promise.resolve())
    : Promise.resolve();
  const nexonEl = $("nexonLogoImg");
  if (nxAsset?.src && nexonEl) nexonEl.src = nxAsset.src;

  const savedPreferences=readSave();
  let sound = savedPreferences?.sound !== false;
  let musicEnabled=savedPreferences?.bgm!==false;
  let timer,audio,output,introSource,musicSource,musicGain;
  let wzRaf=0,wzStart=0,wzLastFrame=-1;
  let sceneEpoch=0,musicEpoch=0,musicStatus=musicEnabled?"ready":"off";
  const decoded={},decoding={};

  function drawWzFrame(frameIdx){
    const canvas=$("wzCanvas"),prologue=$("prologue");
    if(!canvas||!prologue||!wzAsset)return;
    const ctx=canvas.getContext("2d");
    if(!ctx)return;
    const vw=prologue.clientWidth||window.innerWidth;
    const vh=prologue.clientHeight||window.innerHeight;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const w=Math.max(1,Math.round(vw*dpr)),h=Math.max(1,Math.round(vh*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle="#ffffff";
    ctx.fillRect(0,0,vw,vh);
    if(!wzImg.complete||!wzImg.naturalWidth)return;
    const scale=Math.min((vw*0.66)/wzAsset.logoW,(vh*0.46)/wzAsset.logoH,1.25);
    const col=frameIdx%wzAsset.cols;
    const row=Math.floor(frameIdx/wzAsset.cols);
    const dw=wzAsset.fw*scale,dh=wzAsset.fh*scale;
    const dx=vw/2-wzAsset.logoCx*scale;
    const dy=vh/2-wzAsset.logoCy*scale;
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality="high";
    ctx.drawImage(wzImg,col*wzAsset.fw,row*wzAsset.fh,wzAsset.fw,wzAsset.fh,dx,dy,dw,dh);
  }
  function stopWzAnim(){
    if(wzRaf){cancelAnimationFrame(wzRaf);wzRaf=0;}
  }
  function startWzAnim(){
    stopWzAnim();
    if(reduced.matches){
      wzLastFrame=wzAsset?.staticFrame??30;
      drawWzFrame(wzLastFrame);
      return;
    }
    wzStart=performance.now();
    wzLastFrame=0;
    drawWzFrame(0);
    const tick=()=>{
      if(screen.dataset.scene!=="wz"){wzRaf=0;return;}
      const idx=Math.min(wzFrames-1,Math.floor((performance.now()-wzStart)/wzDelay));
      if(idx!==wzLastFrame){wzLastFrame=idx;drawWzFrame(idx);}
      if(idx<wzFrames-1)wzRaf=requestAnimationFrame(tick);
      else wzRaf=0;
    };
    wzRaf=requestAnimationFrame(tick);
  }
  function onResize(){
    if(screen.dataset.scene==="wz"){
      drawWzFrame(wzLastFrame>=0?wzLastFrame:(reduced.matches?(wzAsset?.staticFrame??30):0));
    }
  }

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
  function decodeAudio(key,b64){
    if(decoded[key])return Promise.resolve(decoded[key]);
    if(decoding[key])return decoding[key];
    if(!b64||!audio)return Promise.resolve(null);
    try{
      const bytes=Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0));
      decoding[key]=audio.decodeAudioData(bytes.buffer)
        .then(buf=>{decoded[key]=buf;return buf;})
        .catch(()=>null)
        .finally(()=>{delete decoding[key];});
      return decoding[key];
    }catch{return Promise.resolve(null);}
  }
  function updateMusic(){
    const b=$("titleBgm");
    b.dataset.status=musicStatus;
    b.textContent=musicStatus==="playing"?"타이틀 음악 켬":musicStatus==="loading"?"음악 준비 중":musicStatus==="off"?"타이틀 음악 끔":"타이틀 음악 재생";
    b.setAttribute("aria-pressed",String(musicStatus==="playing"));
    $("titleMusicStatus").textContent=musicStatus==="blocked"?"브라우저가 자동 재생을 막았어요. 음악 버튼을 눌러 주세요.":"메이플스토리 오리지널 타이틀 BGM";
  }
  function stopMusic(){
    musicEpoch++;
    if(musicSource){try{musicSource.stop();musicSource.disconnect();musicGain?.disconnect();}catch{}}
    musicSource=null;musicGain=null;
    musicStatus=musicEnabled?"ready":"off";updateMusic();
  }
  function decodeTitleMusic(){
    return decodeAudio("title",assets.bgm?.title?.b64||assets.bgm?.henesys_hg?.b64);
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
    const prevSrc = introSource;
    const prevOut = output;
    introSource = null;
    output = null;
    if (prevOut && audio && audio.state !== "closed") {
      try { prevOut.gain.setTargetAtTime(0, audio.currentTime, .004); } catch {}
      setTimeout(() => {
        try { prevSrc?.stop(); } catch {}
        try { prevSrc?.disconnect(); } catch {}
        try { prevOut.disconnect(); } catch {}
      }, 50);
    } else if (prevSrc) {
      try { prevSrc.stop(); } catch {}
      try { prevSrc.disconnect(); } catch {}
    }
  }

  function connectSound(){
    if(!sound||audio?.state!=="running")return;
    try{output=audio.createGain();output.gain.value=.72;output.connect(audio.destination);}catch{output=null;}
  }

  function playCue(buf){
    if(!sound||!output||!buf||audio?.state!=="running")return;
    try{
      const src=audio.createBufferSource();
      src.buffer=buf;
      src.loop=false;
      src.connect(output);
      introSource=src;
      src.onended=()=>{if(introSource===src)introSource=null;};
      src.start(0);
    }catch{}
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
    clearTimeout(timer);stopWzAnim();silence();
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
    window.removeEventListener("storage",preview);stopMusic();stopWzAnim();silence();
    $("titleWorld").hidden=true;$("prologue").hidden=false;screen.dataset.scene="starting";
    if(event?.isTrusted&&(sound||musicEnabled))await unlockTitleAudio();
    if(epoch!==sceneEpoch)return;
    if(audio){
      if(sound&&sfx.nxLogo)decodeAudio("nxLogo",sfx.nxLogo);
      if(musicEnabled)decodeTitleMusic();
    }
    const [,wzBuf]=await Promise.all([
      wzReady,
      sound&&audio?.state==="running"&&sfx.wzLogo?decodeAudio("wzLogo",sfx.wzLogo):null,
    ]);
    if(epoch!==sceneEpoch)return;
    screen.dataset.scene="wz";startWzAnim();connectSound();playCue(wzBuf);
    timer=setTimeout(()=>{
      if(epoch!==sceneEpoch)return;
      stopWzAnim();silence();
      screen.dataset.scene="nexon";connectSound();
      if(sound&&audio?.state==="running"&&sfx.nxLogo){
        if(decoded.nxLogo)playCue(decoded.nxLogo);
        else decodeAudio("nxLogo",sfx.nxLogo).then(buf=>{
          if(epoch===sceneEpoch&&screen.dataset.scene==="nexon")playCue(buf);
        });
      }
      timer=setTimeout(()=>{if(epoch===sceneEpoch)showBook();},nxTime);
    },wzTime);
  }

  function enter(event) {
    event.stopPropagation();
    if (screen.dataset.scene !== "book") return;
    const nickname = validNickname(readSave()?.nickname) || validNickname(nick.value);
    if(!nickname){nicknameNotice(true);nick.focus({preventScroll:true});return;}
    ++sceneEpoch;clearTimeout(timer);stopMusic();stopWzAnim();silence();
    screen.dataset.scene = "opening";
    window.removeEventListener("storage", preview);
    window.removeEventListener("resize", onResize);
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
  window.addEventListener("resize",onResize);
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
