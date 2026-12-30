/* Local benchmark league: fictional NPC records + the player's own measured result. */
window.MAPLE_LEADERBOARD = (() => {
  "use strict";
  const nicknames = [
    "눈꽃표도","커닝고수","검은장갑","달빛길잡이","뇌전만캐요","득템기원","한결도적","작업반장",
    "하프사냥꾼","초코주먹밥","사과구름","메소줍는달","오후단풍","용둥지상인","앵벌장인","별빛가이드",
    "구름산책","박하물약","모모냥","루디시계","오늘도꽝","버섯노동자","귀환주문서","스텀피원수",
    "단풍새싹","주황버섯콩","별사탕초보","달팽이초보","하늘솜","파랑핀","텅빈가방","별다방",
    "작망한도적","다정한모험가","물약값아까워","운빨없음"
  ];
  const tabs = [
    {id:"dojo", label:"무릉도장", description:"최고 돌파층 · 같은 층에서는 짧은 클리어 시간이 우선"},
    {id:"rush", label:"보스 러시", description:"도전 완료 기록 중 가장 빠른 시간"},
    {id:"damage", label:"최대 피해", description:"지금까지 기록한 최고 단일 타격 피해"},
    {id:"collection", label:"파밍 자랑", description:"실제 장비·도감 평가 점수 · 동점이면 수집 수 우선"}
  ];
  // Fixed benchmarks. No timestamp, remote data, random calls or fake online activity.
  const perm=(i,p)=>(i*p)%nicknames.length;
  const benchmarks = Object.freeze(nicknames.map((nickname,i)=>Object.freeze({
    nickname,
    bestFloor:Math.max(1,29-Math.floor(i*.73)),
    dojoTime:Number((5.5+((i*13)%23)*.77).toFixed(2)),
    bossRushTime:Number((12.3+perm(i,17)*1.92).toFixed(2)),
    maxDamage:Math.round(45000000*Math.pow(.855,perm(i,11))),
    collectionCount:Math.max(4,40-perm(i,13)),
    showcaseScore:Math.max(120,Math.round(21000*Math.pow(.91,perm(i,7)))),
    avatar:i%7,player:false
  })));
  const numeric=v=>typeof v==="number"&&Number.isFinite(v)&&v>0?v:0;
  const time=v=>numeric(v)||Infinity;
  const number=v=>Math.round(numeric(v)).toLocaleString("ko-KR");
  const secs=v=>Number.isFinite(time(v))?numeric(v).toFixed(2)+"초":"시간 미기록";
  function own(props={}) {
    const name=typeof props.nickname==="string"?props.nickname.trim().slice(0,12):"";
    return {
      nickname:name||"모험가",bestFloor:Math.floor(numeric(props.bestFloor)),dojoTime:numeric(props.dojoTime),
      bossRushTime:numeric(props.bossRushTime),maxDamage:Math.floor(numeric(props.maxDamage)),
      collectionCount:Math.floor(numeric(props.collectionCount)),showcaseScore:Math.floor(numeric(props.showcaseScore)),
      avatar:7,player:true
    };
  }
  function recorded(p,id) {
    if(id==="dojo") return p.bestFloor>0;
    if(id==="rush") return p.bossRushTime>0;
    if(id==="damage") return p.maxDamage>0;
    return p.showcaseScore>0 || p.collectionCount>0;
  }
  function compare(a,b,id) {
    if(id==="dojo")return b.bestFloor-a.bestFloor || (time(a.dojoTime)<time(b.dojoTime)?-1:time(a.dojoTime)>time(b.dojoTime)?1:0);
    if(id==="rush")return numeric(a.bossRushTime)-numeric(b.bossRushTime);
    if(id==="damage")return b.maxDamage-a.maxDamage;
    return b.showcaseScore-a.showcaseScore || b.collectionCount-a.collectionCount;
  }
  function compute(props={},id="dojo") {
    if(!tabs.some(t=>t.id===id))id="dojo";
    const player=own(props), entered=recorded(player,id);
    // Never display the very same nickname twice even if the player picked an NPC name.
    const rows=benchmarks.map(x=>x.nickname===player.nickname?{...x,nickname:x.nickname+"·NPC"}:{...x});
    if(entered)rows.push(player);
    rows.sort((a,b)=>compare(a,b,id) || (a.player?-1:b.player?1:a.nickname.localeCompare(b.nickname,"ko")));
    let rank=0;
    for(let i=0;i<rows.length;i++){
      if(i===0 || compare(rows[i-1],rows[i],id)!==0)rank=i+1;
      rows[i].rank=rank;
    }
    return {rows,own:entered?rows.find(x=>x.player):{...player,rank:null}};
  }
  function score(row,id){
    if(!recorded(row,id))return {main:"미기록",sub:"도전 후 순위에 반영"};
    if(id==="dojo")return {main:number(row.bestFloor)+"층",sub:secs(row.dojoTime)};
    if(id==="rush")return {main:secs(row.bossRushTime),sub:"최고 기록"};
    if(id==="damage")return {main:number(row.maxDamage),sub:"최고 타격"};
    return {main:number(row.showcaseScore)+"점",sub:"수집 "+number(row.collectionCount)+"종"};
  }
  const selected=new WeakMap();
  const el=(tag,cls,t)=>{
    const n=document.createElement(tag); if(cls)n.className=cls; if(t!==undefined)n.textContent=t; return n;
  };
  function makeRow(row,id) {
    const wrap=el("div","lb-row"+(row.player?" lb-me":"")+(row.rank&&row.rank<=3?" lb-medal":""));
    const rank=el("strong","lb-rank",row.rank?String(row.rank):"—");
    if(row.rank&&row.rank<=3)rank.dataset.medal=String(row.rank);
    const identity=el("div","lb-identity"),avatar=el("span","lb-avatar",row.nickname.charAt(0));
    avatar.dataset.color=String(row.avatar);avatar.setAttribute("aria-hidden","true");
    const names=el("div","lb-names"),name=el("b","lb-name",row.nickname),badge=el("small","lb-badge",row.player?"내 기록":"가상 NPC");
    names.append(name,badge);identity.append(avatar,names);
    const value=el("div","lb-value"),record=score(row,id);
    value.append(el("strong","lb-main",record.main),el("small","lb-sub",record.sub));
    wrap.append(rank,identity,value);return wrap;
  }
  function render(container,props={}) {
    if(!container)return;
    let id=selected.get(container)||"dojo";
    if(!tabs.some(t=>t.id===id))id="dojo";
    const active=tabs.find(t=>t.id===id), data=compute(props,id), top=data.rows.slice(0,10);
    const root=el("section","lb-root"), title=el("div","lb-heading");
    title.append(el("strong","lb-title","가상 랭킹"),el("small","lb-disclosure","내 실제 기록 + 가상 유저"));
    const tabbar=el("div","lb-tabs");tabbar.setAttribute("role","tablist");tabbar.setAttribute("aria-label","랭킹 항목");
    for(const tab of tabs){
      const b=el("button","lb-tab",tab.label);b.type="button";b.setAttribute("role","tab");b.setAttribute("aria-selected",String(tab.id===id));
      b.addEventListener("click",()=>{selected.set(container,tab.id);render(container,props);});
      tabbar.append(b);
    }
    const panel=el("div","lb-panel");panel.setAttribute("role","tabpanel");panel.setAttribute("aria-label",active.label);
    panel.append(el("p","lb-explain",active.description));
    const me=el("div","lb-own");me.append(el("span","lb-own-title","나의 기록"),makeRow(data.own,id));panel.append(me);
    panel.append(el("div","lb-list-title","TOP 10 · 고정 가상 벤치마크"));
    const list=el("div","lb-list");list.setAttribute("role","list");list.setAttribute("aria-label","상위 10명 벤치마크");
    for(const row of top){const item=makeRow(row,id);item.setAttribute("role","listitem");list.append(item);}
    panel.append(list);
    root.append(title,tabbar,panel,el("p","lb-note","다른 실제 이용자와 기록을 공유하지 않습니다. 가상 기록은 비교용 고정 기준입니다."));
    container.replaceChildren(root);
  }
  return Object.freeze({render,compute,benchmarks,tabs});
})();
