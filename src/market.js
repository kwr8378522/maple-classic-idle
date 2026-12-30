/* Local-only, simulated NPC Free Market. All transactions use play-earned mesos.
 * Market purchases are not field drops and never register a drop-ledger collection.
 * Pure listing/quote helpers are deterministic; only buy/sell mutate game state.
 */
window.MAPLE_MARKET = (() => {
  "use strict";
  const DATA=window.MAPLE_DATA,L=window.MAPLE_LOOT;
  const PERIOD=5*60*1000,LIMIT=10,HISTORY_LIMIT=40;
  const RARITY_PRICE=[1.25,2.2,4.4,10,32,100];
  const NPCS=Object.freeze(["달빛상점 루리","구름장사꾼 마루","헤네시스 보부상","커닝시티 도매상","엘나스 교역상","페리온 장터지기","리스항구 상인"]);
  const ITEMS=Object.fromEntries([...DATA.WEAPONS,...DATA.ARMORS,...DATA.THROWING_STARS].map(x=>[x.id,x]));
  const stars=new Set(DATA.THROWING_STARS.map(x=>x.id)), starterIds=new Set(["1302000","1312004","1472000","2070000"]);
  const own=(o,k)=>!!o&&Object.hasOwn(o,k);
  const obj=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
  const bounded=(x,min,max,other=min)=>Number.isSafeInteger(x)?Math.max(min,Math.min(max,x)):other;
  const time=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0?Math.min(Number.MAX_SAFE_INTEGER-PERIOD,Math.floor(x)):Date.now();
  const validMoney=x=>Number.isSafeInteger(x)&&x>=0;
  const validUid=x=>typeof x==="string"&&/^i[0-9]{1,12}$/.test(x);
  const validEpoch=x=>Number.isSafeInteger(x)&&x>=0&&x<=Math.floor(Number.MAX_SAFE_INTEGER/PERIOD);
  const label=item=>L.rarities[item.rarity].name+" "+ITEMS[item.id].name;
  const fail=reason=>({ok:false,reason});
  const isUnlocked=state=>Number.isSafeInteger(state?.rebirthCount)&&state.rebirthCount>=1;

  function normalize(raw) {
    raw=obj(raw)?raw:{};
    const epoch=validEpoch(raw.epoch)?raw.epoch:null;
    const sold=epoch===null?[]:[...new Set((Array.isArray(raw.sold)?raw.sold:[]).slice(0,1000)
      .filter(id=>typeof id==="string"&&id.startsWith("m"+epoch+":")&&own(ITEMS,id.slice(id.indexOf(":")+1))))];
    const history=(Array.isArray(raw.history)?raw.history:[]).slice(0,HISTORY_LIMIT)
      .filter(r=>obj(r)&&["buy","sell"].includes(r.kind)&&own(ITEMS,r.id)&&validMoney(r.price)&&r.price>0)
      .map(r=>({kind:r.kind,id:r.id,rarity:bounded(r.rarity,0,5),power:bounded(r.power,0,L.maxAttempts*15),
        price:r.price,npc:NPCS.includes(r.npc)?r.npc:NPCS[0],at:validMoney(r.at)?r.at:0}));
    const acquired={};
    if(obj(raw.acquired))for(const k of Object.keys(raw.acquired).slice(0,2000)){
      if(validUid(k)&&validMoney(raw.acquired[k])&&raw.acquired[k]>0)acquired[k]=raw.acquired[k];
    }
    return {epoch,sold,history,acquired};
  }
  function rotation(raw,now=Date.now()) {
    const market=normalize(raw),epoch=Math.max(market.epoch??0,Math.floor(time(now)/PERIOD));
    if(market.epoch!==epoch){market.epoch=epoch;market.sold=[];}
    return market;
  }
  // Stable item ordering and rolls are derived only from the rotation and item id:
  // difficulty changes, page reloads and inventory order do not re-roll stock.
  function hash(str){let h=2166136261;for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);return h>>>0;}
  function random(seed){let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
  function stageFor(item) {
    if(item.id==="1002357")return 8; // Zakum helmet is special.
    if(Number.isInteger(item.sourceStage))return item.sourceStage;
    return Math.max(0,...DATA.STAGES.filter(s=>s.reqLv<=(item.reqLv||1)).map(s=>s.id));
  }
  function eligible(state,item) {
    if(!item||starterIds.has(item.id)||!isUnlocked(state))return false;
    const isStar=stars.has(item.id);
    if(!Number.isSafeInteger(state.jobTier)||state.jobTier<0||state.jobTier>4)return false;
    if(isStar&&state.jobTier<1)return false;
    if(!isStar&&(state.level<item.reqLv||state.jobTier<(item.reqJob||0)||(item.maxJob===0&&state.jobTier>=1)))return false;
    const level=Number.isFinite(state.level)?state.level:0;
    if(level<(DATA.STAGES[stageFor(item)]?.reqLv||1)||stageFor(item)>bounded(state.maxStageUnlocked,0,DATA.STAGES.length-1))return false;
    // The persistent drop ledger, not mere ownership, gates market discoveries.
    return [...Array(6)].some((_,r)=>own(state.collection,item.id+":"+r)&&state.collection[item.id+":"+r]===true);
  }
  function basePrice(item) {
    if(stars.has(item.id))return Math.max(650,Math.round(800*3**stageFor(item)));
    return Math.max(100,item.cost||100)*(item.dropOnly?1.6:1);
  }
  function quote(instance,state) {
    const item=own(ITEMS,instance?.id)?ITEMS[instance.id]:null;
    if(!item||starterIds.has(item.id))return {buy:0,sell:0};
    const i=L.normalize(instance,item);
    if(!i)return {buy:0,sell:0};
    const grade=L.rarities[i.rarity],score=L.dropScore(i);
    const cap=3*grade.att+grade.luk+grade.affixes*grade.maxAffix;
    // Option and scroll-success quality affect price, independently of rarity.
    // A failed scroll consumes a slot but does not increase market value.
    const optionFactor=1+1.10*score/Math.max(1,cap);
    const powerFactor=1+.28*i.power;
    const slotFactor=1-.10*i.attempts.filter(x=>x.gain===0).length/L.maxAttempts;
    const buy=Math.max(1,Math.min(Number.MAX_SAFE_INTEGER-1,Math.ceil(basePrice(item)*RARITY_PRICE[i.rarity]*optionFactor*powerFactor*slotFactor)));
    let sell=Math.max(1,Math.floor(buy*.28));
    if(i.source==="market"){
      // Acquired basis persists even if history rotates out: upgraded market stock
      // can never sell for more than its original purchase, eliminating arbitrage.
      const market=normalize(state?.market),basis=market.acquired[i.uid];
      sell=basis>0?Math.min(sell,Math.floor(basis*.65)):0;
    } else if(!/^[0-8]:[0-2]:[01]$/.test(String(i.source))) sell=0;
    return {buy,sell};
  }
  function listings(state,now=Date.now()) {
    if(!isUnlocked(state))return [];
    const market=rotation(state.market,now),epoch=market.epoch;
    const pool=Object.values(ITEMS).filter(item=>eligible(state,item))
      .map(item=>({item,order:hash("stock:"+epoch+":"+item.id)}))
      .sort((a,b)=>a.order-b.order||a.item.id.localeCompare(b.item.id)).slice(0,LIMIT);
    return pool.map(({item})=>{
      const id="m"+epoch+":"+item.id;
      const rng=random(hash("roll:"+id)),tier=Math.min(2,Math.floor(stageFor(item)/3));
      const inst=L.rollItem(item,id,tier,false,rng,"market");
      // Occasional pre-enhanced merchandise, stock/price remain fixed all rotation.
      if(rng()<.25){
        const count=1+Math.floor(rng()*2);
        for(let n=0;n<count;n++) L.upgrade(inst,rng()<.65?"100":"60",rng);
      }
      return {id,item:inst,price:quote(inst,state).buy,seller:NPCS[hash("npc:"+id)%NPCS.length],epoch,sold:market.sold.includes(id)};
    });
  }
  function bag(state){return obj(state?.lootBag)?state.lootBag:null;}
  function basicProtected(state,i) {
    return !!state.equipUids&&Object.values(state.equipUids).includes(i.uid)||state.inheritUid===i.uid||
      starterIds.has(i.id);
  }
  function pruneAcquired(market,items) {
    for(const k of Object.keys(market.acquired))if(!own(items,k)||items[k]?.source!=="market")delete market.acquired[k];
  }
  function addHistory(market,kind,instance,price,npc,now) {
    market.history.unshift({kind,id:instance.id,rarity:instance.rarity,power:instance.power,price,npc,at:time(now)});
    market.history=market.history.slice(0,HISTORY_LIMIT);
  }
  function newUid(state,nextUid) {
    if(typeof nextUid==="function")return nextUid();
    let seq=bounded(state.lootSeq,0,999999999998);
    for(let k=0;k<1001;k++){
      const uid="i"+(++seq);
      if(validUid(uid)&&!own(state.lootBag,uid))return uid;
    }
    return null;
  }
  function buy(state,listingId,{now=Date.now(),bagLimit=180,nextUid}={}) {
    if(!isUnlocked(state))return fail("첫 환생 이후 자유시장을 열 수 있어요.");
    if(typeof listingId!=="string")return fail("판매 정보를 찾을 수 없어요.");
    if(!validMoney(state.meso))return fail("메소 보유량을 확인해 주세요.");
    const items=bag(state),limit=bounded(bagLimit,1,1000,180);
    if(!items||Object.keys(items).length>=limit)return fail("가방이 가득 찼어요.");
    const listing=listings(state,now).find(l=>l.id===listingId);
    if(!listing)return fail("매물이 바뀌었어요. 목록을 다시 확인해 주세요.");
    if(listing.sold)return fail("이미 거래된 매물이에요.");
    if(!validMoney(listing.price)||listing.price<=0||state.meso<listing.price)return fail("메소가 부족해요.");
    const market=rotation(state.market,now);
    if(market.sold.includes(listingId))return fail("이미 거래된 매물이에요.");
    const uid=newUid(state,nextUid);
    if(!validUid(uid)||own(items,uid))return fail("가방 번호를 다시 확인해 주세요.");
    const i=L.normalize({...listing.item,uid},ITEMS[listing.item.id]);
    if(!i)return fail("장비 정보를 확인해 주세요.");
    i.source="market";
    pruneAcquired(market,items);
    market.acquired[uid]=listing.price;
    market.sold.push(listingId);
    addHistory(market,"buy",i,listing.price,listing.seller,now);
    // Validate every condition first; never charge for a stale/invalid listing.
    items[uid]=i;
    state.meso-=listing.price;
    state.lootSeq=Math.max(bounded(state.lootSeq,0,999999999999),+uid.slice(1));
    state.market=market;
    return {ok:true,item:i,price:listing.price,npc:listing.seller};
  }
  function sell(state,uid,{now=Date.now(),protectedLoot}={}) {
    if(!isUnlocked(state))return fail("첫 환생 이후 자유시장을 열 수 있어요.");
    if(!validMoney(state.meso))return fail("메소 보유량을 확인해 주세요.");
    const items=bag(state),raw=items&&validUid(uid)&&own(items,uid)?items[uid]:null;
    if(!raw||raw.uid!==uid||!own(ITEMS,raw.id))return fail("장비를 찾을 수 없어요.");
    if(basicProtected(state,raw)||typeof protectedLoot==="function"&&protectedLoot(raw))return fail("장착·계승·보호 중인 장비는 판매할 수 없어요.");
    const i=L.normalize(raw,ITEMS[raw.id]);
    if(!i)return fail("장비 정보를 확인해 주세요.");
    const price=quote(i,state).sell;
    if(!validMoney(price)||price<=0)return fail("실제로 획득했거나 자유시장에서 산 장비만 판매할 수 있어요.");
    if(!validMoney(state.meso+price))return fail("메소 한도에 도달했어요.");
    const market=rotation(state.market,now),npc=NPCS[hash("buyback:"+uid+":"+market.epoch)%NPCS.length];
    pruneAcquired(market,items);
    delete market.acquired[uid];
    addHistory(market,"sell",i,price,npc,now);
    delete items[uid];state.meso+=price;state.market=market;
    if(state.newestLoot===uid)state.newestLoot=null;
    return {ok:true,item:i,price,npc};
  }

  // Responsive local UI; callers own all mutations and subsequent save/refresh.
  // Avoid HTML interpolation with names/options, using textContent throughout.
  const uiState=new WeakMap();
  function money(x,fmt){return typeof fmt==="function"?fmt(x):Number(x).toLocaleString("ko-KR");}
  function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=String(text);return node;}
  function button(text,fn,{disabled=false,active=false,cls="btn-blue"}={}){
    const b=el("button",cls,text);b.type="button";b.disabled=disabled;if(active)b.setAttribute("aria-pressed","true");b.onclick=fn;return b;
  }
  function summary(instance,options) {
    const i=instance,item=ITEMS[i.id],row=el("div","market-item"),icon=el("div","market-icon","◆");
    const pic=options.itemPic?.(i.id);
    if(pic){icon.textContent="";const img=el("img","pixelated");img.alt="";img.src=pic;icon.append(img);}
    const desc=el("div","market-item-desc"),title=el("b","",label(i)+(i.power?" (+"+i.power+")":""));
    title.style.color=L.rarities[i.rarity].color;
    const stats=["공격력 "+((item.att||0)+i.att+i.power),"LUK +"+((item.luk||0)+i.luk)];
    const names={crit:"크리 확률",haste:"공속",exp:"EXP",boss:"보스 피해",meso:"메소"};
    for(const key of L.affixKeys)if(i[key])stats.push(names[key]+" +"+i[key]+"%");
    const rank=L.dropRank(i),quality=rank.label||"옵션 상위 "+Math.min(100,Math.ceil(rank.tail*100))+"%";
    desc.append(title,el("small","",stats.join(" · ")),el("small","market-quality","동일 등급 옵션 · "+quality+(rank.perfect?" · PERFECT":"")+(i.attempts.length?" · 작 "+i.attempts.length+"/7":"")));
    row.append(icon,desc);return row;
  }
  function reasonPanel(text){return el("div","market-hint",text);}
  function render(container,state,options={}) {
    if(!container||typeof container.replaceChildren!=="function")return;
    let view=uiState.get(container);
    if(!view){view={tab:"buy",page:0};uiState.set(container,view);}
    const redraw=()=>render(container,state,options),fmt=options.fmt,now=typeof options.now==="function"?options.now():options.now??Date.now();
    const shell=el("section","market-panel"),header=el("div","market-header");
    header.append(el("b","","⚖ 자유시장"),el("span","market-badge","가상 NPC · 로컬 거래"));
    shell.append(header,reasonPanel("실제 유저 거래가 아니며 메소만 사용합니다. 사냥 도감에 발견한 아이템 중 현재 사냥터·레벨에 맞는 장비가 5분마다 갱신됩니다."));
    if(!isUnlocked(state)){
      shell.append(reasonPanel("첫 환생부터 자유시장이 열립니다."));container.replaceChildren(shell);return;
    }
    const meta=el("div","market-info");
    const rotate=rotation(state.market,now),remaining=Math.max(0,(rotate.epoch+1)*PERIOD-time(now));
    meta.append(el("b","","보유 "+money(validMoney(state.meso)?state.meso:0,fmt)+" 메소"),
      el("span","","갱신까지 "+Math.min(5*60,Math.ceil(remaining/1000))+"초"),button("목록 확인",redraw,{cls:"btn-muted"}));
    shell.append(meta);
    const tabs=el("div","market-tabs");
    for(const [id,name] of [["buy","매물 구매"],["sell","내 장비 판매"],["history","거래 기록"]]){
      const b=button(name,()=>{view.tab=id;view.page=0;redraw();},{active:view.tab===id});b.dataset.marketTab=id;tabs.append(b);
    }
    shell.append(tabs);
    const list=el("div","market-list");
    if(view.tab==="buy"){
      const offers=listings(state,now);
      if(!offers.length)list.append(reasonPanel("구매 가능한 매물이 없어요. 현재 사냥터에서 장비/표창을 직접 획득해 도감을 채워 보세요."));
      for(const offer of offers){
        const card=el("article","market-card"),itemRow=summary(offer.item,options),action=el("div","market-action");
        const full=Object.keys(bag(state)||{}).length>=bounded(options.bagLimit,1,1000,180);
        const poor=!validMoney(state.meso)||state.meso<offer.price;
        const text=offer.sold?"거래 완료":full?"가방 가득":poor?"메소 부족":"구매";
        const b=button(text,()=>options.buy?.(offer.id),{disabled:offer.sold||full||poor||typeof options.buy!=="function",cls:"btn-amber"});
        b.dataset.marketBuy=offer.id;
        action.append(el("span","market-npc",offer.seller+" (가상 NPC)"),el("b","market-price",money(offer.price,fmt)+" 메소"),b);
        if(offer.sold)card.classList.add("sold");
        card.append(itemRow,action);list.append(card);
      }
      list.append(reasonPanel("시장 매물은 직접 드롭 기록에 추가되지 않습니다. 구매한 매물은 5분 갱신까지 다시 살 수 없어요."));
    } else if(view.tab==="sell"){
      const entries=Object.values(bag(state)||{}).filter(raw=>obj(raw)&&own(ITEMS,raw.id)&&!starterIds.has(raw.id))
        .map(raw=>({raw,i:L.normalize(raw,ITEMS[raw.id]),q:quote(raw,state)}))
        .filter(x=>x.i&&x.q.sell>0).sort((a,b)=>b.q.sell-a.q.sell||String(a.i.uid).localeCompare(String(b.i.uid)));
      const pageCount=Math.max(1,Math.ceil(entries.length/8));view.page=Math.min(pageCount-1,view.page);
      if(!entries.length)list.append(reasonPanel("판매할 직접 획득 장비나 시장 구매품이 없어요. 기본·일반 상점 장비는 판매 대상이 아닙니다."));
      for(const {raw,i,q} of entries.slice(view.page*8,view.page*8+8)){
        const card=el("article","market-card"),action=el("div","market-action");
        const locked=basicProtected(state,raw)||(typeof options.protectedLoot==="function"&&options.protectedLoot(raw));
        const b=button(locked?"보호 중":"즉시 판매",()=>{
          if((i.rarity>=3||i.attempts.length)&&typeof window.confirm==="function"&&!window.confirm(label(i)+"을 "+money(q.sell,fmt)+" 메소에 판매할까요?"))return;
          options.sell?.(i.uid);
        },{disabled:locked||typeof options.sell!=="function",cls:"btn-amber"});
        b.dataset.marketSell=i.uid;
        action.append(el("span","market-npc",locked?"장착·계승 장비":"가상 NPC 즉시 매입"),el("b","market-price",money(q.sell,fmt)+" 메소"),b);
        card.append(summary(i,options),action);list.append(card);
      }
      if(pageCount>1){
        const nav=el("div","market-tabs");
        nav.append(button("이전",()=>{view.page--;redraw();},{disabled:view.page===0}),el("span","",view.page+1+" / "+pageCount),button("다음",()=>{view.page++;redraw();},{disabled:view.page===pageCount-1}));list.append(nav);
      }
      list.append(reasonPanel("매입 가격은 매물 가격보다 낮습니다. 시장 구매품의 재판매가는 원래 결제액보다 항상 낮게 제한됩니다."));
    } else {
      const history=rotate.history;
      if(!history.length)list.append(reasonPanel("아직 자유시장 거래 기록이 없습니다."));
      for(const h of history){
        const row=el("div","market-history");
        const title=el("b","",L.rarities[h.rarity].name+" "+ITEMS[h.id].name+(h.power?" +"+h.power:""));
        title.style.color=L.rarities[h.rarity].color;
        row.append(el("span",h.kind==="buy"?"market-h-buy":"market-h-sell",h.kind==="buy"?"구매":"판매"),title,
          el("strong","",(h.kind==="buy"?"−":"+")+money(h.price,fmt)),el("small","",h.npc+" · "+new Date(h.at).toLocaleString("ko-KR")));
        list.append(row);
      }
      list.append(reasonPanel("최근 40건의 거래를 현재 저장 기록에 보관합니다."));
    }
    shell.append(list);container.replaceChildren(shell);
  }
  return Object.freeze({normalize,rotation,eligible,listings,quote,buy,sell,render,isUnlocked,period:PERIOD});
})();
