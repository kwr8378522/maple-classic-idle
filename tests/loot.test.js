const { test } = require("node:test");
const assert = require("node:assert/strict");
global.window = {};
require("../src/loot.js");
const L = window.MAPLE_LOOT;
const item = {id:"2070000",name:"수비 표창",att:15};
const sequence = (...n) => {
  let i=0;
  return ()=> {
    assert.ok(i<n.length,"unexpected RNG draw");
    return n[i++];
  };
};
const close = (actual,expected,tol=1e-11) =>
  assert.ok(Math.abs(actual-expected)<=tol, `${actual} != ${expected}`);

test("난이도별 등급 확률 합계와 보스의 상위 등급 확률",()=>{
  for (let t=0;t<3;t++) for (const boss of [false,true]) {
    const odds=L.rarityOdds(t,boss);
    assert.equal(odds.length,6);
    close(odds.reduce((a,b)=>a+b,0),1);
    assert.ok(odds.every(v=>v>0));
    const first=odds[0];
    assert.equal(L.rollRarity(t,boss,()=>0),0);
    assert.equal(L.rollRarity(t,boss,()=>first+1e-8),1);
    assert.equal(L.rollRarity(t,boss,()=>.999999),5);
  }
  assert.ok(L.rarityOdds(2,true)[5]>L.rarityOdds(1,true)[5]);
  assert.ok(L.rarityOdds(1,true)[5]>L.rarityOdds(0,true)[5]);
  assert.ok(L.rarityOdds(0,true)[5]>L.rarityOdds(0,false)[5]);
});

test("기본 지급 장비는 이전 능력치를 유지하고 개별 드롭 옵션은 독립적으로 추첨",()=>{
  const starter=L.starter(item,"s1");
  assert.equal(starter.id,item.id);
  assert.equal(starter.att+starter.luk+starter.power+starter.exp+starter.boss,0);
  const a=L.rollItem(item,"a",0,false,sequence(0,0,0),0);
  const b=L.rollItem(item,"b",0,false,sequence(0,.999,.999),"stage0");
  assert.equal(a.rarity,0);
  assert.equal(a.source,0);
  assert.equal(a.att,0);
  assert.equal(b.att,L.rarities[0].att);
  assert.equal(b.luk,L.rarities[0].luk);
  assert.notEqual(a.uid,b.uid);
  assert.deepEqual(b.attempts,[]);
  assert.equal(b.power,0);
});

test("최고 등급은 종류가 겹치지 않는 부가 옵션을 정확히 정해진 수만큼 추첨",()=>{
  const drop=L.rollItem(item,"star1",2,true,()=>.99999,2);
  const grade=L.rarities[5];
  assert.equal(drop.rarity,5);
  assert.equal(drop.att,grade.att);
  assert.equal(drop.luk,grade.luk);
  assert.equal(L.affixKeys.filter(k=>drop[k]>0).length,grade.affixes);
  assert.ok(L.affixKeys.every(k=>drop[k]===0||drop[k]===grade.maxAffix));
  assert.equal(L.collectionKey(drop),"2070000:5");
});

test("100/60/10 주문서마다 성공 여부와 상승치가 정확하며 실패도 슬롯을 소모",()=>{
  const d=L.starter(item,"s1");
  assert.deepEqual(L.upgrade(d,"100",sequence(.99,0)),{ok:true,gain:1});
  assert.deepEqual(L.upgrade(d,"100",sequence(.99,.999)),{ok:true,gain:2});
  assert.deepEqual(L.upgrade(d,"60",sequence(.60)),{ok:false,gain:0});
  assert.deepEqual(L.upgrade(d,60,sequence(.59,.999)),{ok:true,gain:5});
  assert.deepEqual(L.upgrade(d,"10",sequence(.10)),{ok:false,gain:0});
  assert.deepEqual(L.upgrade(d,"10",sequence(.09,.999)),{ok:true,gain:15});
  assert.deepEqual(L.upgrade(d,"10",sequence(0,0)),{ok:true,gain:7});
  assert.equal(d.attempts.length,7);
  assert.equal(d.power,30);
  assert.equal(L.upgrade(d,"100",()=>0),null);
  assert.equal(d.attempts.length,7);
  assert.equal(d.power,30);
  const e=L.starter(item,"s2");
  assert.equal(L.upgrade(e,"__proto__",()=>0),null);
  assert.deepEqual(e.attempts,[]);
});

test("강화 순위는 같은 주문서 시도 조합의 정확한 확률질량 상위 꼬리",()=>{
  const s=L.starter(item,"s");
  assert.deepEqual(L.rank(s),{label:"",tail:1,perfect:false});
  L.upgrade(s,"60",sequence(.59,.999)); // +5: 15% of a 60%, +2~5 scroll.
  close(L.rank(s).tail,.15);
  assert.equal(L.rank(s).label,"상위 30%");
  L.upgrade(s,"60",sequence(.59,.999));
  close(L.rank(s).tail,.15**2);
  assert.equal(L.rank(s).label,"상위 5%");
  L.upgrade(s,"60",sequence(.59,.999));
  close(L.rank(s).tail,.15**3);
  assert.equal(L.rank(s).label,"상위 1%");
  assert.equal(L.rank(s).perfect,false);
  // Mixed order: probability of >=6 = 0.5*(P(60>=5)+P(60>=4)) = .225.
  const mixed={attempts:[{type:"100",gain:2},{type:"60",gain:4}],power:999};
  close(L.rank(mixed).tail,.225);
  close(L.rank({attempts:mixed.attempts.slice().reverse()}).tail,.225);
  // Two guaranteed rolls, each +1 or +2, observed sum=3: 3 of 4 pairs tie or exceed.
  close(L.rank({attempts:[{type:"100",gain:1},{type:"100",gain:2}]}).tail,.75);
  const failed={attempts:[{type:"60",gain:0},{type:"10",gain:0}]};
  close(L.rank(failed).tail,1);
});

test("7회 최대 성공만 완벽 강화, 극소 확률까지 정확하게 계산",()=>{
  const d=L.starter(item,"s");
  for(let i=0;i<7;i++)L.upgrade(d,"10",sequence(0,.99999));
  assert.equal(d.power,105);
  const rank=L.rank(d);
  assert.equal(rank.perfect,true);
  assert.equal(rank.label,"상위 1%");
  close(rank.tail,(.1/9)**7,1e-20);
});

test("드롭 기본 옵션 상위 꼬리는 같은 등급 점수 분포를 전수 열거한 것과 일치",()=>{
  const normal=L.rollItem(item,"a",0,false,sequence(0,.999,.999));
  const normalRank=L.dropRank(normal);
  // Only ATT and LUK, each uniform 0..2. Perfect score 8 occurs once in 9 rolls.
  close(normalRank.tail,1/9);
  assert.equal(normalRank.label,"상위 30%");
  assert.equal(normalRank.perfect,true);
  const upper=L.rollItem(item,"b",2,true,()=>.999999);
  const grade=L.rarities[5];
  const p=1/((grade.att+1)*(grade.luk+1)*grade.maxAffix**grade.affixes);
  close(L.dropRank(upper).tail,p);
  assert.equal(L.dropRank(upper).label,"상위 1%");
  const a={rarity:1,att:1,luk:2,crit:2};
  const score=L.dropScore(a);
  let good=0,total=0;
  const g=L.rarities[1];
  for(let att=0;att<=g.att;att++)for(let luk=0;luk<=g.luk;luk++)for(let affix=1;affix<=g.maxAffix;affix++){
    total++;good+=Number(3*att+luk+affix>=score);
  }
  close(L.dropRank(a).tail,good/total);
  close(L.dropRank({...normal,attempts:Array(7).fill({type:"10",gain:15})}).tail,normalRank.tail);
});

test("불완전한 불러오기 값 정규화 및 분해 수치, 프로토타입 보호",()=>{
  const raw=JSON.parse('{"uid":"a1","id":"2070000","rarity":5,"att":99999,"luk":-4,"crit":999,"haste":999,"exp":999,"boss":999,"meso":999,"power":9999,"source":"field","__proto__":{"bad":true},"attempts":[{"type":"10","gain":15},{"type":"10","gain":1000},{"type":"60","gain":0},{"type":"100","gain":0},{"type":"__proto__","gain":2}]}');
  const cleaned=L.normalize(raw,item);
  assert.equal(cleaned.att,L.rarities[5].att);
  assert.equal(cleaned.luk,0);
  assert.equal(cleaned.power,15);
  assert.deepEqual(cleaned.attempts,[{type:"10",gain:15},{type:"60",gain:0}]);
  assert.equal(L.affixKeys.filter(k=>cleaned[k]>0).length,L.rarities[5].affixes);
  assert.equal(cleaned.bad,undefined);
  assert.equal(Object.getPrototypeOf(cleaned),Object.prototype);
  assert.equal(L.salvageValue(cleaned),33);
  assert.equal(L.collectionKey(cleaned),"2070000:5");
  assert.equal(L.normalize({...cleaned,id:"no"},item),null);
  assert.equal(L.normalize({...cleaned,uid:"<script>"},item),null);
});

test("메이플식 등급 명칭을 사용하되 저장용 숫자 순서는 유지한다",()=>{
  assert.deepEqual(L.rarities.map(g=>g.name),["일반","레어","에픽","유니크","레전더리","미스틱"]);
});
