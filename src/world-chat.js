/* The world chat is a local role-play simulation, not a network or online player list. */
window.MAPLE_CHAT = (() => {
  "use strict";
  const maps = [
    "헤네시스 사냥터 I","개미굴 I","와일드보어의 땅","루디브리엄 잃어버린 시간 <2>","죽은 나무의 숲 I",
    "엘나스 얼음골짜기 I","루디브리엄 뒤틀린 시간","리프레 용의 숲 I","남겨진 용의 둥지"
  ];
  const items = [
    "월비 표창","목비 표창","고드름","금비 표창","토비 표창","뇌전 수리검","일비 표창","화비 표창",
    "크리스탈 일비","밸런스드 퓨리","냄비뚜껑","공노목","자쿰의 투구","분홍 모험가 망토","메바",
    "메이플 클로","다크 슬레인","메이플 스칸다","레드 크라벤","드래곤 퍼플 슬리브","블랙 맘바","파란 가운"
  ];
  const activities = [
    "첫 환생","보스 러시","무릉도장","전직 시험","자동 전직","월드맵 탐색","표창 도감","주문서 강화",
    "장비 분해","장비 계승","레어 장비 파밍","사냥터 목표"
  ];
  const cast = [
    {kind:"newbie",names:["단풍새싹","주황버섯콩","달팽이초보","하늘솜","별사탕초보","파랑핀"]},
    {kind:"farmer",names:["득템기원","뇌전만캐요","버섯노동자","용둥지상인","메소줍는달","앵벌장인"]},
    {kind:"grump",names:["오늘도꽝","작망한도적","운빨없음","스텀피원수","텅빈가방","물약값아까워"]},
    {kind:"helper",names:["달빛길잡이","메이플선배","박하물약","별빛가이드","다정한모험가","하프사냥꾼"]},
    {kind:"social",names:["별다방","초코주먹밥","구름산책","오후단풍","모모냥","루디시계"]},
    {kind:"veteran",names:["눈꽃표도","검은장갑","작업반장","커닝고수","한결도적","귀환주문서"]}
  ];
  const lines = {
    map: [
      ["newbie", "{x} 어디서 들어가는 거예요?"],
      ["newbie", "{x}에서 사냥하고 싶은데 스펙 얼마나 필요해요?"],
      ["newbie", "{x} 보스는 언제부터 도전할 만함?"],
      ["newbie", "{x}에서 다음 맵 가려면 보스부터 잡는 거 맞아요?"],
      ["newbie", "{x} NORMAL이랑 EASY 중 어느 게 나아요?"],
      ["newbie", "{x} HARD는 언제부터 할 만해요?"],
      ["newbie", "{x} 처음 와 봤는데 생각보다 어렵다"],
      ["newbie", "{x} 추천 표창 있어요?"],
      ["newbie", "{x} 보스 자동으로 계속 돌아도 괜찮나요?"],
      ["newbie", "{x}에서 메소 모으고 장비 맞춰도 되죠?"],
      ["farmer", "{x} 오늘 여기 정착한다"],
      ["farmer", "{x} 보스 한 바퀴 더 돌고 갑니다"],
      ["farmer", "{x} 장비 하나 건지기 전엔 못 나감"],
      ["farmer", "{x} 세팅 바꾸니까 처치 속도 좀 오르네"],
      ["farmer", "{x} 드롭 목표 설정해 놓으니까 편하네"],
      ["farmer", "{x}에서 저렙 장비도 다시 노려 보는 중"],
      ["farmer", "{x} 보상 보고 난이도 다시 맞춰야지"],
      ["farmer", "{x} 오늘은 메소보다 희귀템 목표임"],
      ["farmer", "{x} 일반몹도 방심 못 하겠네"],
      ["farmer", "{x} 보스 계속 돌리면 언젠간 뜨겠지"],
      ["grump", "{x} 장비 한 개만 더 주세요 제발"],
      ["grump", "{x} 보스 딱 한 번 더 잡고 끈다…"],
      ["grump", "{x} 운빨 이게 맞냐고요 ㅠㅠ"],
      ["grump", "{x}에서 메소만 열심히 보는 중"],
      ["grump", "{x} 좋은 옵션은 대체 어디 있는 거지"],
      ["grump", "{x} 보스 오늘따라 너무 질척거림"],
      ["grump", "{x} 나도 보라색 좀 보고 싶다"],
      ["grump", "{x} 가방 정리만 세 번째임"],
      ["helper", "{x}는 먼저 EASY에서 처치 속도 확인해 보세요"],
      ["helper", "{x} 장비 노릴 거면 난이도별 보상 비교해 봐요"],
      ["helper", "{x} 보스 막히면 스탯 조금 더 올려 보세요"],
      ["helper", "{x}에서는 보스를 빨리 잡는 세팅이 편하더라고요"],
      ["helper", "{x} 분당 효율 확인하고 무리하지 마세요"],
      ["helper", "{x} 자동 보스 켜기 전에 실제로 한 번 잡아 보세요"],
      ["helper", "{x} 쪽 희귀템 목표 원하면 도감부터 확인해요"],
      ["social", "{x} 배경 보니까 예전 생각난다 ㅎㅎ"],
      ["social", "{x} 사냥하면서 채팅 구경하니 시간 잘 가네요"],
      ["social", "{x} 계신 분들 득템하시길!"],
      ["social", "{x} 자리 잡고 잠깐 간식 먹고 옴"],
      ["social", "{x}에서 오늘도 편하게 파밍 갑니다~"],
      ["veteran", "{x} 공격 횟수 줄어드는 순간이 제일 재밌지"],
      ["veteran", "{x} 한 방 차이 나면 난이도 바꿔 볼 만함"],
      ["veteran", "{x} 이제 장비 옵션이 제법 중요해짐"],
      ["veteran", "{x} 고옵 하나 뜨면 환생하기 전에 비교 꼭 해라"],
      ["veteran", "{x} 오래 돌아도 속도가 생명임"]
    ],
    item: [
      ["newbie", "{x} 어떻게 구하는지 아시는 분?"],
      ["newbie", "{x} 드롭되는 곳 도감에 나와요?"],
      ["newbie", "{x} 괜찮은 옵션 먹으면 바로 장착해도 되나요"],
      ["newbie", "{x} 일반 옵션도 쓸 만한가요?"],
      ["newbie", "{x} 강화하면 얼마나 올라요?"],
      ["newbie", "{x} 처음 먹었는데 비교해 보니 고민된다"],
      ["newbie", "{x} 지금 쓰는 거보다 좋을까요?"],
      ["newbie", "{x} 최고 등급이 뭐예요?"],
      ["newbie", "{x} 환생할 때도 남길 수 있어요?"],
      ["farmer", "오늘의 목표는 {x} 입니다"],
      ["farmer", "{x} 옵션 좋은 거 하나 고른다"],
      ["farmer", "{x} 뜰 때까지 사냥터 못 바꾸겠네"],
      ["farmer", "{x} 파밍용으로 따로 남겨야겠다"],
      ["farmer", "{x} 목표 찍어 놓고 사냥 돌리는 중"],
      ["farmer", "{x} 옵션 진짜 잘 붙으면 오래 쓸 듯"],
      ["farmer", "{x} 먹고 나면 다음 사냥터 가야지"],
      ["farmer", "{x} 강화 재료 모아 놓는 중입니다"],
      ["farmer", "{x} 레전더리 뜨는 날은 화면 캡처해 놔야겠다"],
      ["grump", "{x} 나만 안 뜨는 거 같은데"],
      ["grump", "{x} 한 개만 먹자 진짜"],
      ["grump", "{x} 옵션 확인할 때마다 심장 아픔"],
      ["grump", "{x} 좋은 등급 떠도 원하는 옵션이 안 붙네 ㅠ"],
      ["grump", "{x} 오늘까지만 존버한다"],
      ["grump", "{x} 고옵 먹는 분들 부럽다"],
      ["grump", "{x} 아직 목표 목록에 있는 거 실화냐"],
      ["grump", "{x} 강화 왜 이렇게 떨리냐"],
      ["helper", "{x}는 등급만 보고 고르기보다 효과도 비교하세요"],
      ["helper", "{x} 강화 성공 수치도 랜덤이니 무리하지 마세요"],
      ["helper", "{x} 좋은 옵션이면 일단 보관해 두세요"],
      ["helper", "{x} 새로 먹었으면 현재 장비와 비교해 봐요"],
      ["helper", "{x} 여러 용도로 쓸 수 있으니 선택은 취향이에요"],
      ["helper", "{x} 파밍은 목표로 등록하면 알아보기 편해요"],
      ["social", "{x} 먹으려는 분들 오늘 다 득하시길!"],
      ["social", "{x} 아이콘 보니까 또 욕심나네ㅋㅋ"],
      ["social", "{x} 나오는 순간 기분 좋겠다"],
      ["social", "{x} 이름 자체가 추억이네"],
      ["veteran", "{x} 같은 종류라도 옵션 차이는 무시 못 함"],
      ["veteran", "{x} 보관할 땐 지금 캐릭터 세팅도 같이 봐"],
      ["veteran", "{x} 꼭 최고 등급 아니어도 상황에 따라 괜찮음"],
      ["veteran", "{x} 괜찮게 뜨면 일단 강화는 천천히"]
    ],
    activity: [
      ["newbie","{x} 처음 해 보는 중인데 긴장되네요"],
      ["newbie","{x} 하기 전에 준비해야 할 거 있나요?"],
      ["newbie","{x} 해금 조건 다 확인해 봐야겠어요"],
      ["newbie","{x} 관련 메뉴 이제야 발견함"],
      ["farmer","오늘은 {x} 조금 더 해 보고 마무리합니다"],
      ["farmer","{x}부터 챙긴 다음 보스 돌려야지"],
      ["farmer","{x} 목표 하나 세워 놓으니까 재밌네요"],
      ["grump","{x} 쉽지 않네 진짜…"],
      ["grump","{x} 하다 보니 준비가 아직 덜 됐나 봄"],
      ["grump","{x} 때문에 욕심만 늘었다 ㅠㅠ"],
      ["helper","{x} 하실 때 기존 장비 비교도 잊지 마세요"],
      ["helper","{x}는 본인 페이스에 맞춰 하시면 됩니다"],
      ["social","{x} 하는 분들 응원합니다 ㅎㅎ"],
      ["social","{x} 오늘 목표 달성하면 기분 좋겠죠"],
      ["veteran","{x} 무작정 서두를 필요는 없음"],
      ["veteran","{x} 하고 세팅 맞춰 보면 차이가 꽤 남"]
    ]
  };
  const standalone = [
    ["social","다들 오늘 운 좋으세요~"],["social","아 메이플 감성 좋다"],["social","안녕하세요 방금 들어왔어요"],
    ["social","사냥 돌리고 잠깐 커피 마시는 중"],["social","좋은 거 뜨면 서로 축하해 줍시다"],
    ["farmer","오늘도 보스 돌고 메소 모아서 강화해야지"],["farmer","가방 꽉 차면 정리부터"],
    ["farmer","옵션 하나 차이가 이렇게 체감되네"],["grump","오늘은 주문서가 절 싫어하는 듯"],
    ["grump","내가 왜 무리해서 강화했지"],["grump","강화 실패한 거 보고 한숨 나왔다"],
    ["helper","좋은 드롭 노리면서도 성장 속도는 꼭 비교하세요"],["helper","강화 확률은 시도하기 전에 확인!"],
    ["helper","자동 파밍 켜고 나면 가방 한 번씩 점검해 주세요"],
    ["veteran","표창 한 장씩 세팅하는 재미가 좋음"],["veteran","공격 한 번 덜 때리는게 은근 큰 차이임"],
    ["newbie","채팅 켜고 하니까 덜 심심해요"],["newbie","스탯 뭘 올려야 효율 좋을지 고민중"],
    ["farmer","드디어 원하는 옵션 나왔다! 역시 포기 안 하길 잘했네"],
    ["farmer","가방 비교하다 보니 숨은 좋은 장비 있었음"],
    ["farmer","희귀템 먹고 사냥 속도 확 빨라짐"],["farmer","이번 바퀴 메소 수익 꽤 달달하다"],
    ["grump","강화 연속으로 실패하고 잠깐 멈춤 ㅠ"],["grump","왜 나는 주워도 옵션이 이럴까ㅋㅋ"],
    ["grump","한 번 더 누를까 말까 고민하는데 손이 떨림"],["grump","오늘 운은 어제 다 쓴 듯"],
    ["helper","오 잘 뜬 옵션이면 꼭 비교해 보시길!"],["helper","천천히 해도 좋은 거 계속 모이면 세집니다"],
    ["social","오 누군가 득템하면 나까지 기분 좋아짐"],["social","다들 뭐 노리고 계세요? 저는 도감 채우는 중 ㅎㅎ"],
    ["social","득템 알림 눈에 들어올 때 기분 묘하다"],["social","오늘 채팅 분위기 좋네"],
    ["veteran","강화 욕심낸 거 치고 이번엔 잘 붙었다"],["veteran","이제 이전에 쩔쩔매던 보스도 가볍네"],
    ["veteran","환생 전에 좋은 옵션 보관하고 정리 끝"],["newbie","어 방금 보스 잡았다! 신기해요"],
    ["newbie","오 처음으로 희귀 아이콘 봤어요"],["newbie","득템해서 현재 장비랑 비교해 보는 중입니다"]
  ];
  // Materialize every topic/template pair into a unique preset at module load.
  const presets = [];
  for (const [group, subjects] of [["map",maps],["item",items],["activity",activities]]) {
    for (const subject of subjects) for (const [kind, message] of lines[group]) {
      presets.push(Object.freeze({kind,topic:group,subject,text:message.replace("{x}",subject)}));
    }
  }
  for (const [kind, text] of standalone) presets.push(Object.freeze({kind,topic:"social",subject:"",text}));
  const unique = Object.freeze([...new Map(presets.map(p=>[p.text,p])).values()]);
  const reactions = [
    ["social","와 축하해요!!"],["social","오늘 주인공이네 ㅎㅎ"],["social","득템 축하축하~"],
    ["farmer","와 그거 노리고 있었는데 축하드려요"],["farmer","옵션도 좋았으면 좋겠네요"],
    ["grump","와 부럽다… 내 거는 언제 뜨냐 ㅠ"],["grump","나도 한 개만 주세요 제발ㅋㅋ"],
    ["helper","축하해요! 지금 장비랑 옵션 비교해 보세요"],["helper","좋은 아이템이면 보관도 꼭!"],
    ["veteran","이야 제대로 득템했네 ㅊㅋ"],["newbie","헐 저런 것도 뜨는구나 축하해요"]
  ];
  const fails = [
    ["social","아이고 ㅠㅠ 다음엔 붙을 거예요"],["farmer","강화는 멈출 타이밍도 중요하죠"],
    ["grump","저도 오늘 실패해서 공감합니다"],["helper","남은 강화 횟수랑 재료 먼저 확인해요"],
    ["veteran","아까우면 다음 확정 강화 노려 보는 것도 방법"]
  ];
  const rareNames = {legendary:"레전더리",legend:"레전더리",mythic:"미스틱",myth:"미스틱",unique:"유니크",epic:"에픽",
    hero:"유니크",rare:"레어",normal:"일반",common:"일반",basic:"기본"};
  function normalizeNickname(value) {
    const name = typeof value === "string" ? value.normalize("NFC").trim() : "";
    return /^[가-힣A-Za-z0-9_]{2,12}$/.test(name) ? name : "";
  }
  function safeText(value,max=80) {
    return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,max);
  }
  function rarityName(rarity) {
    const r = safeText(rarity,12);
    return rareNames[r.toLowerCase()] || r;
  }
  let seed = 1,nickname="",root=null,log=null,preview=null,form=null,input=null,expanded=false,paused=false,elapsed=0,next=7;
  let recent=[],recentNames=[],queue=[],context={},previewHold=0,lastPreview=null,ruleClock=0;
  function random() {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  function choose(a) { return a[Math.floor(random()*a.length)]; }
  function bot(kind) {
    const persona=cast.find(p=>p.kind===kind) || choose(cast);
    const options=persona.names.filter(n=>n!==nickname && !recentNames.includes(n));
    const name=choose(options.length?options:persona.names.filter(n=>n!==nickname));
    recentNames.push(name); if(recentNames.length>4)recentNames.shift();
    return name;
  }
  function make(tag,cls,text) {
    const e=document.createElement(tag); if(cls)e.className=cls; if(text!==undefined)e.textContent=text; return e;
  }
  function add(name,text,kind="npc") {
    if(!log)return;
    const stick=log.scrollHeight-log.scrollTop-log.clientHeight<36;
    const line=make("div","wc-line wc-"+kind), who=make("strong","wc-who",name),body=make("span","wc-message",text);
    line.append(who,body);log.append(line);while(log.children.length>100)log.firstChild.remove();
    lastPreview={text:name+": "+text,kind};
    if(kind==="rare"){
      previewHold=6;
      showPreview(lastPreview);
    } else if(!previewHold)showPreview(lastPreview);
    if(stick)log.scrollTop=log.scrollHeight;
  }
  function showPreview(line) {
    preview.textContent=line.text;preview.dataset.kind=line.kind;
  }
  function say(kind,text) { add(bot(kind),text); }
  function objectParticle(text) {
    const cp=text.charCodeAt(text.length-1);
    return cp>=0xac00&&cp<=0xd7a3 ? ((cp-0xac00)%28 ? "을" : "를") : "을(를)";
  }
  function presetFor(current={}) {
    const map=String(current.map||"");
    const avoid=new Set(recent);
    let pool=(map && random()<.42) ? unique.filter(p=>p.topic==="map" && (p.subject===map || map.includes(p.subject)) && !avoid.has(p.text)) : [];
    if(!pool.length)pool=unique.filter(p=>!avoid.has(p.text));
    const p=choose(pool);
    recent.push(p.text);if(recent.length>60)recent.shift();
    return p;
  }
  function ambient(current=context) {
    const p=presetFor(current);
    say(p.kind,p.text);
    if(p.kind==="newbie" && random()<.43){
      queue.push({delay:1.8+random()*2,kind:"helper",text:choose([
        "월드맵 우측 정보랑 도감부터 확인해 보세요~","장비 비교 먼저 해 보고 천천히 진행해도 괜찮아요",
        "저도 처음엔 헷갈렸는데 사냥 효율 보고 맞추니까 편하더라고요","필요 조건 확인하고 무리하지 않는게 좋아요"
      ])});
    }
  }
  function enqueueReply(line,delay=1.4+random()*2.3) {
    if(queue.length>=10)return; queue.push({delay,kind:line[0],text:line[1]});
  }
  function replyTo(text) {
    const t=text.toLowerCase();
    if(/안녕|하이|ㅎㅇ|hi|hello/.test(t))return ["social",nickname+"님 어서와요! 즐사하세요~"];
    if(/축하|ㅊㅋ|득템|먹었|떴/.test(t))return choose(reactions);
    if(/강화|주문서|실패|망함|망했/.test(t))return choose(fails);
    if(/추천|어떻게|어디|질문|뭐가|\?/.test(t))return ["helper",choose(["월드맵에서 효율 비교해 보세요!","좋은 옵션이랑 DPS를 같이 확인하면 편해요.","장비·표창 도감에서 드롭 위치 볼 수 있습니다."])];
    if(/메소|사냥|파밍|보스/.test(t))return ["farmer",choose(["저도 파밍 돌리는 중이에요","같이 힘내요!","이번 바퀴엔 좋은 거 뜨면 좋겠다"])];
    if(/불평|답답|안뜨|꽝|ㅠ/.test(t))return ["grump","공감합니다 ㅠㅠ 그래도 한 바퀴씩 해 봅시다"];
    return ["social",choose(["ㅎㅎ 다들 즐겁게 해요","좋은 하루 보내세요~","오늘도 득템 기원합니다!","맞아요, 천천히 즐겨봐요."])];
  }
  function setExpanded(open) {
    expanded=!!open;
    if(!root)return;
    root.classList.toggle("wc-expanded",expanded);
    const toggle=root.querySelector(".wc-toggle");toggle.setAttribute("aria-expanded",String(expanded));
    toggle.textContent=expanded?"접기 ▾":"채팅 ▴";
    form.hidden=!expanded;
    log.hidden=!expanded;
    preview.hidden=expanded;
    if(expanded)log.scrollTop=log.scrollHeight;
  }
  function setNickname(value) { nickname=normalizeNickname(value) || "모험가"; }
  function init({nickname:name,mount}={}) {
    setNickname(name);
    root=mount || document.getElementById("worldChatMount");
    if(!root)return;
    seed=Date.now()>>>0;for(const ch of nickname)seed=(seed*31+ch.charCodeAt(0))>>>0;
    recent=[];recentNames=[];queue=[];elapsed=0;next=4;context={};paused=false;previewHold=0;lastPreview=null;ruleClock=0;
    root.classList.add("wc-root"); root.replaceChildren();
    const bar=make("div","wc-bar"),title=make("span","wc-title","가상 월드 채팅"),tag=make("span","wc-tag","NPC");
    title.title="실제 이용자가 아닌 로컬 가상 캐릭터 대화";
    preview=make("div","wc-preview","게임에 오신 것을 환영합니다.");
    const pause=make("button","wc-pause","정지");pause.type="button";pause.setAttribute("aria-label","가상 채팅 자동 메시지 정지");pause.setAttribute("aria-pressed","false");
    const toggle=make("button","wc-toggle","채팅 ▴");toggle.type="button";toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-controls","worldChatDrawer");
    bar.append(title,tag,preview,pause,toggle);
    const drawer=make("div","wc-drawer");drawer.id="worldChatDrawer";
    const hint=make("small","wc-hint","실제 이용자와 연결하지 않는 로컬 NPC 대화입니다.");
    log=make("div","wc-log");log.setAttribute("role","log");log.setAttribute("aria-label","가상 월드 채팅 로그");log.setAttribute("aria-live","off");log.tabIndex=0;
    form=make("form","wc-form");
    input=make("input","wc-input");input.type="text";input.maxLength=100;input.placeholder="가상 채팅 입력…";input.autocomplete="off";input.setAttribute("aria-label","가상 채팅 메시지");
    const send=make("button","wc-send","전송");send.type="submit";
    form.append(input,send);drawer.append(hint,log,form);root.append(drawer,bar);
    form.addEventListener("keydown",e=>e.stopPropagation());
    form.addEventListener("submit",e=>{
      e.preventDefault();e.stopPropagation();
      const value=safeText(input.value,100);if(!value)return;
      add(nickname,value,"me");input.value="";
      if(!paused)enqueueReply(replyTo(value),1.4);
    });
    toggle.addEventListener("click",()=>setExpanded(!expanded));
    pause.addEventListener("click",()=>{
      paused=!paused;pause.textContent=paused?"재개":"정지";pause.setAttribute("aria-pressed",String(paused));
      if(paused)queue=[];
    });
    setExpanded(false);
    add("안내",nickname+"님, 모험을 시작합니다. 가상 NPC들과 이야기해 보세요.","notice");
    ambient();ambient();ambient();
  }
  function tick(dt,current={}) {
    if(!root || !log || paused || !Number.isFinite(dt) || dt<=0)return;
    // Use an independent RNG so ambient conversations never alter combat/drop odds.
    context=current;
    const step=Math.min(dt,2);
    if(queue.length){
      for(const q of queue)q.delay-=step;
      const ready=queue.filter(q=>q.delay<=0);
      queue=queue.filter(q=>q.delay>0);
      for(const q of ready.slice(0,3))say(q.kind,q.text);
    }
    elapsed+=step;
    if(previewHold>0){previewHold=Math.max(0,previewHold-step);if(!previewHold&&lastPreview)showPreview(lastPreview);}
    if(elapsed>=next){
      elapsed=0;next=7+random()*8;ruleClock+=1;
      if(ruleClock>=12 && random()<.18){
        ruleClock=0;
        const who=bot("farmer"),item=choose(items),r=choose(["유니크","레전더리","미스틱"]);
        add("가상 NPC 획득",who+"님이 "+r+" "+item+objectParticle(item)+" 획득했습니다!","npc-event");
        enqueueReply(choose(reactions),1.3+random());
      }else ambient(current);
    }
  }
  function shouldCelebrateLoot(rarity,top1=false) {
    return top1===true||/레전더리|미스틱|유니크|전설|신화|영웅|극상급|최상급|legend|myth/i.test(rarityName(rarity));
  }
  function systemLoot(player,itemName,rarity,top1=false) {
    if(!root || !log)return;
    const who=normalizeNickname(player)||nickname||"모험가",item=safeText(itemName,55),r=rarityName(rarity);
    if(!item)return;
    const epic=shouldCelebrateLoot(r,top1);
    const name=r&&!item.startsWith(r)?r+" "+item:item;
    add("획득 알림",who+"님이 "+name+objectParticle(name)+" 획득했습니다!"+(top1===true?" · 이론적 드롭 상위 1%":""),epic?"rare":"notice");
    if(epic&&!paused){
      enqueueReply(top1===true?choose([["farmer","와 상위 1% 옵션이라니 완전 득템!"],["veteran","상위 1%는 귀하네 진짜 축하"],["social","우와 상위 1%! 축하해요~"]]):choose(reactions),.9+random());
      enqueueReply(choose(reactions),2.1+random());
    }
  }
  function systemUpgrade(player,itemName,success,points) {
    if(!root||!log)return;
    const who=normalizeNickname(player)||nickname||"모험가",item=safeText(itemName,55);
    if(!item)return;
    const plus=Math.max(0,Math.floor(Number(points)||0));
    add("강화 알림",who+"님 "+item+" 강화 "+(success?"성공"+(plus?" (+"+plus+")":"")+"!":"실패"),success?"upgrade":"notice");
    if(!paused && (!success || plus>=7))enqueueReply(choose(success?reactions:fails),1.0+random()*1.4);
  }
  function shareLoot(player,itemName,details="") {
    if(!root||!log)return;
    const who=normalizeNickname(player)||nickname||"모험가",item=safeText(itemName,55);
    if(!item)return;
    let description="";
    if(typeof details==="string")description=safeText(details,95);
    else if(details && typeof details==="object"){
      const parts=[];
      for(const key of ["rarity","grade","rank","upgrade","attack","score","detail","description","options"]){
        const value=details[key];if(value===undefined||value===null||value==="")continue;
        if(Array.isArray(value))parts.push(value.map(v=>safeText(typeof v==="object"?v.label||v.name||"옵션":v,24)).filter(Boolean).join(" · "));
        else if(typeof value==="string"||typeof value==="number"){
          const prefix={upgrade:"강화 +",attack:"공격력 ",score:"평가 "}[key]||"";parts.push(prefix+safeText(value,32));
        }
      }
      description=safeText(parts.join(" · "),95);
    }
    add(who,"[파밍 자랑] "+item+(description?" | "+description:""),"me");
    if(!paused){
      enqueueReply(choose(reactions),.8+random());
      enqueueReply(choose([["veteran","오 옵션 괜찮으면 랭킹에서도 빛나겠네요"],["farmer","와 강화까지 멋지게 됐네요!"],["social","멋져요 ㅎㅎ 다음 득템도 파이팅!"],["grump","저도 그런 거 먹고 자랑해 보고 싶다 ㅠ"]]),2+random());
    }
  }
  return Object.freeze({init,tick,systemLoot,systemUpgrade,shouldCelebrateLoot,shareLoot,setNickname,normalizeNickname,presets:unique,presetCount:unique.length,cast});
})();
