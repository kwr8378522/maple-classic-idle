const {test}=require("node:test");
const assert=require("node:assert/strict");
global.window={};require("../src/loot-celebration.js");
const C=window.MAPLE_CELEBRATION;
const row=(i,extra={})=>({uid:"i"+i,itemId:"2070006",name:"일비",rarity:4,tail:.003,at:1700000000000+i,source:"엘나스",summary:"공격력 +10",...extra});
test("rarity and percentile classification distinguish Mystic, top 1%, and regular drops",()=>{
  assert.equal(C.classify(5,.02).title,"미스틱 득템!");
  assert.equal(C.classify(0,.01).top1,true);
  assert.equal(C.classify(0,.011).top1,false);
  assert.equal(C.classify(5,.001).title,"미스틱 · 상위 1% 득템!");
  assert.ok(C.classify(5,.001).priority>C.classify(4,.001).priority);
  assert.ok(C.classify(4,.2).priority>C.classify(0,.8).priority);
  assert.equal(C.percentileLabel(.000001),"상위 0.01% 미만");
  assert.equal(C.percentileLabel(.023),"상위 2.3%");
  assert.equal(C.percentileLabel(NaN),"순위 미기록");
});
test("history keeps newest 80, normally dedupes repeated drop uid, and can mark salvage",()=>{
  let h=[];
  for(let i=0;i<120;i++)h=C.addHistory(h,row(i));
  assert.equal(h.length,C.MAX_HISTORY);
  assert.equal(h[0].uid,"i119");
  assert.equal(h.at(-1).uid,"i40");
  h=C.addHistory(h,row(119,{source:"개미굴"}));
  assert.equal(h.length,C.MAX_HISTORY);
  assert.equal(h[0].source,"개미굴");
  assert.equal(h.filter(x=>x.uid==="i119").length,1);
  const changed=C.patchHistory(h,"i119",{status:"salvaged"});
  assert.equal(changed[0].status,"salvaged");
  assert.equal(h[0].status,"");
});
test("normalization discards malformed identifiers and rarity; safe bounded strings and rank numbers",()=>{
  const raw=[null,row(1,{uid:"<x>"}),row(2,{rarity:-1}),row(3,{name:""}),row(4,{at:Infinity,tail:1.1,summary:"공격력\n"+("a".repeat(1000)),source:"x\u0000y"}),row(5)];
  const h=C.normalizeHistory(raw);
  assert.deepEqual(h.map(x=>x.uid),["i5","i4"]);
  assert.equal(h[1].at,0);assert.equal(h[1].tail,null);
  assert.equal(h[1].summary.length,150);assert.equal(h[1].source,"x y");
  assert.deepEqual(C.normalizeHistory(undefined),[]);
});
