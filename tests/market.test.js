const {test}=require("node:test");
const assert=require("node:assert/strict");
global.window={};
require("../src/game-data.js");
require("../src/loot.js");
require("../src/market.js");
const D=window.MAPLE_DATA,L=window.MAPLE_LOOT,M=window.MAPLE_MARKET;
const itemById=Object.fromEntries([...D.ARMORS,...D.WEAPONS,...D.THROWING_STARS].map(i=>[i.id,i]));
const NOW=1710000000000;
const state=(overrides={})=>({rebirthCount:1,jobTier:1,level:32,maxStageUnlocked:2,meso:10000000,
  lootBag:{},lootSeq:0,equipUids:{},inheritUid:null,market:M.normalize(null),
  collection:{"field_0:0":true,"field_1:1":true,"field_2:2":true,"2070001:0":true,"2070002:3":true,"field_6:5":true,"1472052:5":true,"1002357:5":true},
  ...overrides});
const save=s=>JSON.parse(JSON.stringify(s));
const first=s=>M.listings(s,NOW).find(l=>!l.sold);
const dropped=(id="field_0",uid="i1",rarity=0)=>({...L.starter(itemById[id],uid),rarity,source:"0:0:1"});
const upgrade=(i,type="100",gain=2)=>{i.attempts.push({type,gain});i.power+=gain;return i;};

test("첫 환생 및 발견·현재 사냥터·레벨/전직 조건",()=>{
  const s=state();
  assert.equal(M.listings(state({rebirthCount:0}),NOW).length,0);
  assert.equal(M.listings(state({rebirthCount:1,collection:{}}),NOW).length,0);
  const ids=M.listings(s,NOW).map(l=>l.item.id);
  for(const id of ["field_0","field_1","field_2","2070001","2070002"])assert.ok(ids.includes(id));
  for(const id of ["field_6","1472052","1002357","2070000","1302000"])assert.ok(!ids.includes(id));
  assert.ok(!M.listings(state({jobTier:0}),NOW).some(l=>l.item.id.startsWith("207")));
  assert.ok(!M.listings(state({maxStageUnlocked:0}),NOW).some(l=>l.item.id==="field_1"));
  assert.ok(!M.listings(state({level:1}),NOW).some(l=>l.item.id.startsWith("field_")));
  const malformed=state({jobTier:undefined});
  assert.equal(M.listings(malformed,NOW).length,0);
});

test("같은 갱신 내 매물/옵션/가격은 저장 및 난이도 변경에도 동일",()=>{
  const s=state(),a=M.listings(s,NOW),b=M.listings(save(s),NOW+1000);
  assert.deepEqual(a,b);
  assert.deepEqual(a,M.listings({...s,difficulty:2},NOW));
  assert.ok(a.every(l=>l.price>0&&l.item.source==="market"&&l.seller));
  const next=M.listings(s,NOW+M.period);
  assert.notDeepEqual(a.map(l=>l.id),next.map(l=>l.id));
});

test("유한한 매물은 정확히 한 번 구매되고 중복 요청/재접속/시계 역행으로 복제되지 않음",()=>{
  const s=state(),offer=first(s),before=s.meso;
  const result=M.buy(s,offer.id,{now:NOW});
  assert.equal(result.ok,true);assert.equal(result.price,offer.price);
  assert.equal(s.meso,before-offer.price);
  assert.equal(Object.keys(s.lootBag).length,1);
  assert.equal(result.item.uid,"i1");
  assert.equal(result.item.source,"market");
  assert.equal(s.market.acquired.i1,offer.price);
  assert.equal(s.market.history[0].kind,"buy");
  assert.ok(M.listings(s,NOW).find(l=>l.id===offer.id).sold);
  assert.equal(M.buy(s,offer.id,{now:NOW}).ok,false);
  assert.equal(M.buy(save(s),offer.id,{now:NOW}).ok,false);
  assert.equal(M.buy(s,offer.id,{now:NOW-M.period}).ok,false);
  assert.equal(s.meso,before-offer.price);
  assert.deepEqual(s.collection,state().collection);
  const next=M.listings(s,NOW+M.period).find(l=>l.item.id===offer.item.id);
  assert.ok(next&&!next.sold&&next.id!==offer.id);
  assert.equal(M.buy(s,next.id,{now:NOW+M.period}).ok,true);
  assert.equal(M.buy(s,next.id,{now:NOW}).ok,false);
});

test("구매 실패는 메소/가방/거래 기록에 영향을 주지 않음",()=>{
  const offer=first(state());
  for(const s of [state({meso:0}),state({meso:Infinity}),state({meso:NaN}),state({meso:-1}),
    state({rebirthCount:0}),state({collection:{}}),state({lootBag:{i1:dropped()}})]){
    const before=save(s);
    const result=M.buy(s,offer.id,{now:NOW,bagLimit:1});
    assert.equal(result.ok,false);assert.deepEqual(save(s),before);
  }
  const s=state();
  const before=save(s);
  assert.equal(M.buy(s,offer.id,{now:NOW+M.period}).ok,false);
  assert.equal(M.buy(s,offer.id,{now:NOW,nextUid:()=>"__proto__"}).ok,false);
  assert.deepEqual(s,before);
  const collide=state({lootBag:{i1:dropped()}});
  assert.equal(M.buy(collide,offer.id,{now:NOW,nextUid:()=>"i1"}).ok,false);
  assert.equal(Object.keys(collide.lootBag).length,1);
});

test("같은 장비의 옵션·등급·성공한 주문서가 매물 가치에 반영",()=>{
  const plain=dropped(),better={...plain,att:2,luk:2};
  assert.ok(M.quote(better).buy>M.quote(plain).buy);
  const rare={...better,rarity:4,att:10,luk:8,boss:5,crit:5};
  assert.ok(M.quote(rare).buy>M.quote(better).buy);
  assert.ok(M.quote(upgrade(rare)).buy>M.quote(better).buy);
  assert.ok(M.quote(plain).sell<M.quote(plain).buy);
});

test("판매는 실제 드롭/구매품만, 장착·계승·보호 장비 및 재판매 후 재요청 차단",()=>{
  const item=dropped(),s=state({lootBag:{i1:item},newestLoot:"i1"}),before=s.meso,price=M.quote(item,s).sell;
  assert.ok(price>0);
  assert.equal(M.sell({...s,equipUids:{hat:"i1"}},"i1",{now:NOW}).ok,false);
  assert.equal(M.sell({...s,inheritUid:"i1"},"i1",{now:NOW}).ok,false);
  assert.equal(M.sell(s,"i1",{now:NOW,protectedLoot:()=>true}).ok,false);
  for(const source of ["shop","starter","unknown","market"]){
    assert.equal(M.sell(state({lootBag:{i1:{...item,source}}}),"i1",{now:NOW}).ok,false);
  }
  const result=M.sell(s,"i1",{now:NOW});
  assert.equal(result.ok,true);
  assert.equal(s.meso,before+price);
  assert.equal(s.lootBag.i1,undefined);
  assert.equal(s.newestLoot,null);
  assert.equal(s.market.history[0].kind,"sell");
  assert.equal(M.sell(s,"i1",{now:NOW}).ok,false);
});

test("구입 후 강화·기록 만료·재접속에도 원가보다 낮은 매입가",()=>{
  const s=state(),offer=first(s),start=s.meso;
  const r=M.buy(s,offer.id,{now:NOW}),i=r.item;
  assert.equal(r.ok,true);
  while(i.attempts.length<7)L.upgrade(i,"10",()=>0.999*0); // success, min roll
  const sell=M.quote(i,s).sell;
  assert.ok(sell>0&&sell<=Math.floor(r.price*.65));
  // Purchase basis is independent of and survives recent trade history truncation.
  s.market.history=[];const reloaded=save(s);
  assert.equal(M.quote(reloaded.lootBag[i.uid],reloaded).sell,sell);
  assert.equal(M.sell(reloaded,i.uid,{now:NOW+M.period}).ok,true);
  assert.ok(reloaded.meso<start);
  assert.equal(reloaded.market.acquired[i.uid],undefined);
});

test("메소 정밀도/한도를 넘는 판매 거절, 거래 기록 복구 시 위험 키 제거",()=>{
  const s=state({meso:Number.MAX_SAFE_INTEGER,lootBag:{i1:dropped()}});
  assert.equal(M.sell(s,"i1",{now:NOW}).ok,false);
  assert.ok(s.lootBag.i1);
  const x=M.normalize(JSON.parse('{"epoch":1,"sold":["m1:field_0","m1:field_0","m2:field_0","m1:__proto__"],"acquired":{"i1":120,"i2":-1,"__proto__":{"bad":true}},"history":[{"kind":"buy","id":"field_0","price":50,"rarity":8,"power":1000,"npc":"injected"}]}'));
  assert.deepEqual(x.sold,["m1:field_0"]);
  assert.deepEqual(x.acquired,{i1:120});
  assert.equal(x.history[0].rarity,5);
  assert.equal(x.history[0].power,105);
  assert.notEqual(x.history[0].npc,"injected");
  assert.equal(x.bad,undefined);
});
