/* Actual local drop records and visual-only celebration. No audio, rewards or RNG side effects. */
window.MAPLE_CELEBRATION = (() => {
  "use strict";
  const MAX_HISTORY=80;
  const rarityNames=Object.freeze(["일반","레어","에픽","유니크","레전더리","미스틱"]);
  const colors=Object.freeze(["#546678","#1669c2","#7638b4","#b47905","#137c43","#b51c6a"]);
  const labels=Object.freeze({all:"전체",legend:"레전더리+",top1:"상위 1%"});
  const timestampMax=Date.UTC(2101,0,1)-1;
  const cleanText=(v,max=100)=>typeof v==="string"?Array.from(v.replace(/[\u0000-\u001f\u007f]/g," ").trim()).slice(0,max).join(""):"";
  const cleanId=v=>{
    if(typeof v==="number"&&Number.isSafeInteger(v)&&v>=0)v=String(v);
    return typeof v==="string"&&/^[A-Za-z0-9:_-]{1,80}$/.test(v)?v:"";
  };
  function cleanRarity(v) {
    if(Number.isInteger(v)&&v>=0&&v<rarityNames.length)return v;
    const k=typeof v==="string"?rarityNames.indexOf(v.trim()):-1;
    return k>=0?k:null;
  }
  function cleanTail(v) {
    return typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=1?v:null;
  }
  function percentileLabel(tail) {
    const t=cleanTail(tail);
    if(t===null)return "순위 미기록";
    const p=t*100;
    if(p<.01)return "상위 0.01% 미만";
    if(p<1)return "상위 "+p.toFixed(2)+"%";
    return "상위 "+p.toFixed(1)+"%";
  }
  function rankBand(tail) {
    const t=cleanTail(tail);
    return t===null?"regular":t<=.01+1e-12?"top1":t<=.05+1e-12?"top5":t<=.30+1e-12?"top30":"regular";
  }
  function classify(rarity,tail) {
    const tier=cleanRarity(rarity)??0,band=rankBand(tail),top1=band==="top1";
    const priority=Math.max(tier+1,band==="top30"?3:band==="top5"?5:top1?7:1)+(tier===5&&top1?2:0);
    const title=tier===5&&top1?"미스틱 · 상위 1% 득템!":tier===5?"미스틱 득템!":top1?"상위 1% 득템!":
      tier===4?"레전더리 득템!":band==="top5"?"상위 5% 득템!":tier===3?"유니크 획득!":
      tier===2?"에픽 획득!":tier===1?"레어 획득":"아이템 획득";
    return {tier,band,top1,priority,title,rarity:rarityNames[tier],color:colors[tier]};
  }
  function sanitize(raw,{defaultAt=0}={}) {
    if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
    const uid=cleanId(raw.uid),itemId=cleanId(raw.itemId??raw.id),name=cleanText(raw.name??raw.itemName,55),rarity=cleanRarity(raw.rarity);
    if(!uid||!itemId||!name||rarity===null)return null;
    const time=raw.at??raw.timestamp??defaultAt;
    const at=Number.isSafeInteger(time)&&time>=0&&time<=timestampMax?time:0;
    const status=["stored","salvaged","dropped"].includes(raw.status)?raw.status:"";
    return Object.freeze({uid,itemId,name,rarity,summary:cleanText(raw.summary,150),source:cleanText(raw.source,100),
      tail:cleanTail(raw.tail),at,status});
  }
  // Strict load/import normalization, never trusts a saved ranking string or CSS/HTML.
  function normalizeHistory(raw) {
    if(!Array.isArray(raw))return [];
    const out=[],seen=new Set();
    // Bound processing cost even for a very large imported array.
    for(const x of raw.slice(0,MAX_HISTORY*4)){
      const clean=sanitize(x);
      if(!clean||seen.has(clean.uid))continue;
      out.push(clean);seen.add(clean.uid);
    }
    out.sort((a,b)=>b.at-a.at);
    return out.slice(0,MAX_HISTORY);
  }
  // Existing state is normalized on load; update in O(MAX_HISTORY), not the lifetime loot count.
  function addHistory(history,raw) {
    const current=Array.isArray(history)?history:[];
    const entry=sanitize(raw,{defaultAt:Date.now()});
    if(!entry)return current.slice(0,MAX_HISTORY);
    return [entry,...current.filter(x=>x&&x.uid!==entry.uid)].slice(0,MAX_HISTORY);
  }
  function patchHistory(history,uid,changes={}) {
    uid=cleanId(uid);
    if(!uid||!Array.isArray(history))return [];
    return history.slice(0,MAX_HISTORY).map(row=>row.uid===uid?sanitize({...row,...changes})||row:row);
  }
  function displayDate(at) {
    if(!Number.isSafeInteger(at)||at<=0||at>timestampMax)return "시간 미기록";
    const d=new Date(at);
    const two=v=>String(v).padStart(2,"0");
    return (d.getMonth()+1)+"/"+d.getDate()+" "+two(d.getHours())+":"+two(d.getMinutes());
  }
  const active=new WeakMap(),filters=new WeakMap(),limits=new WeakMap();
  function node(tag,cls,text) {
    const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
  }
  function clearCelebration(mount) {
    const prev=active.get(mount);
    if(prev){clearTimeout(prev.timer);prev.el.remove();active.delete(mount);}
  }
  function celebrate(mount,raw={}) {
    if(!mount||typeof mount.append!=="function")return null;
    const level=classify(raw.rarity,raw.tail),prev=active.get(mount);
    if(prev&&prev.priority>level.priority&&prev.el.isConnected)return prev.el;
    clearCelebration(mount);
    const effect=node("div","lc-celebration");
    effect.dataset.rarity=String(level.tier);
    effect.dataset.band=level.band;
    effect.setAttribute("aria-hidden","true"); // Actual loot banner/log communicates the event.
    effect.style.setProperty("--loot-color",level.color);
    const ring=node("div","lc-ring"),medal=node("div","lc-medal"),title=node("strong","lc-title",level.title);
    const mark=node("span","lc-mark",level.tier===5?"✧":level.top1?"★":"✦");
    medal.append(mark,title);
    const parts=[cleanText(raw.name??raw.itemName,40),level.top1?percentileLabel(raw.tail):""].filter(Boolean);
    if(parts.length)medal.append(node("small","lc-item",parts.join(" · ")));
    effect.append(ring,medal);
    const count=level.priority>=7?10:level.priority>=5?6:level.priority>=3?4:2;
    const sparks=node("div","lc-sparks");
    for(let i=0;i<count;i++){
      const spark=node("span","lc-spark",i%3===0?"✧":"✦");
      spark.style.setProperty("--n",String(i));spark.style.setProperty("--angle",(i/count*360)+"deg");sparks.append(spark);
    }
    effect.append(sparks);mount.append(effect);
    const duration=level.priority>=7?3200:level.priority>=5?2400:level.priority>=3?1700:1000;
    const timer=setTimeout(()=>{effect.remove();if(active.get(mount)?.el===effect)active.delete(mount);},duration);
    active.set(mount,{el:effect,timer,priority:level.priority});
    return effect;
  }
  function rowElement(row,options) {
    const band=rankBand(row.tail),wrap=node("div","lh-row");
    wrap.dataset.rarity=String(row.rarity);wrap.dataset.band=band;
    wrap.style.setProperty("--loot-color",colors[row.rarity]);
    const icon=node("div","lh-icon",row.rarity===5?"✧":band==="top1"?"★":"◆");
    const content=node("div","lh-content"),head=node("div","lh-head"),name=node("strong","lh-name",row.name);
    const grade=node("span","lh-rarity",rarityNames[row.rarity]);head.append(grade,name);content.append(head);
    const info=[row.source,displayDate(row.at),row.status==="salvaged"?"자동 분해":row.status==="stored"?"획득":""
    ].filter(Boolean).join(" · ");
    content.append(node("small","lh-source",info));
    if(row.summary)content.append(node("small","lh-summary",row.summary));
    const bottom=node("div","lh-actions"),rank=node("span","lh-rank",percentileLabel(row.tail));
    rank.title="동일 아이템의 이론적 드롭 확률 기준";bottom.append(rank);
    if(typeof options.onInspect==="function" && (typeof options.hasItem!=="function"||options.hasItem(row.uid))){
      const b=node("button","btn-blue","장비 보기");b.type="button";b.addEventListener("click",()=>options.onInspect(row));bottom.append(b);
    }
    if(typeof options.onShare==="function"){
      const b=node("button","btn-amber","자랑");b.type="button";b.addEventListener("click",()=>options.onShare(row));bottom.append(b);
    }
    content.append(bottom);wrap.append(icon,content);
    return wrap;
  }
  function renderHistory(container,history,options={}) {
    if(!container)return;
    const rows=normalizeHistory(history);
    const filter=filters.get(container)||"all";
    const baseLimit=Number.isInteger(options.limit)?Math.max(1,Math.min(MAX_HISTORY,options.limit)):20;
    const limit=Math.min(MAX_HISTORY,limits.get(container)||baseLimit);
    const shown=rows.filter(r=>filter==="all"||filter==="legend"&&r.rarity>=4||filter==="top1"&&rankBand(r.tail)==="top1");
    const root=node("section","lh-root"),head=node("div","lh-heading");
    head.append(node("strong","lh-title","최근 획득 기록"),node("small","lh-count",rows.length+"/"+MAX_HISTORY));
    const tabs=node("div","lh-tabs");tabs.setAttribute("role","group");tabs.setAttribute("aria-label","획득 기록 필터");
    for(const [id,label] of Object.entries(labels)){
      const b=node("button","lh-tab",label);b.type="button";b.setAttribute("aria-pressed",String(id===filter));
      b.addEventListener("click",()=>{filters.set(container,id);limits.set(container,baseLimit);renderHistory(container,history,options);});tabs.append(b);
    }
    const list=node("div","lh-list");list.setAttribute("aria-label","최근 아이템 획득 기록");list.setAttribute("role","list");
    if(shown.length===0)list.append(node("div","lh-empty",rows.length?"조건에 맞는 획득 기록이 없습니다.":"아직 획득 기록이 없습니다. 사냥으로 새로운 장비를 찾아보세요."));
    for(const row of shown.slice(0,limit)){
      const e=rowElement(row,options);e.setAttribute("role","listitem");list.append(e);
    }
    root.append(head,tabs,list);
    if(shown.length>limit){
      const b=node("button","lh-more","더 보기 ("+Math.min(baseLimit,shown.length-limit)+"개)");b.type="button";
      b.addEventListener("click",()=>{limits.set(container,Math.min(MAX_HISTORY,limit+baseLimit));renderHistory(container,history,options);});root.append(b);
    }
    root.append(node("small","lh-note","최신 "+MAX_HISTORY+"건 보존 · 이론적 드롭 순위(실제 이용자 순위 아님)"));
    container.replaceChildren(root);
  }
  return Object.freeze({MAX_HISTORY,rarityNames,colors,cleanRarity,sanitize,normalizeHistory,addHistory,patchHistory,
    rankBand,percentileLabel,classify,celebrate,clearCelebration,renderHistory});
})();
