const {test}=require("node:test");
const assert=require("node:assert/strict");
global.window={};require("../src/leaderboard.js");const L=window.MAPLE_LEADERBOARD;
test("benchmark ranks are stable; dojo ties use faster clear time",()=>{
  const baseline=L.compute({},"dojo").rows;
  assert.deepEqual(L.compute({},"dojo").rows,baseline);
  assert.equal(baseline.length,36);
  const best=baseline[0];
  const tied=L.compute({nickname:"테스트",bestFloor:best.bestFloor,dojoTime:best.dojoTime-.1},"dojo");
  assert.equal(tied.own.rank,1);
  assert.equal(tied.rows[0].player,true);
  const slow=L.compute({bestFloor:best.bestFloor,dojoTime:999},"dojo");
  assert.ok(slow.own.rank>1);
  assert.equal(L.compute({bestFloor:0},"dojo").own.rank,null);
});
test("boss rush faster wins; damage and showcase larger wins",()=>{
  assert.equal(L.compute({bossRushTime:1},"rush").own.rank,1);
  assert.equal(L.compute({bossRushTime:Infinity},"rush").own.rank,null);
  assert.equal(L.compute({maxDamage:1e15},"damage").own.rank,1);
  assert.equal(L.compute({showcaseScore:1e9,collectionCount:10},"collection").own.rank,1);
  assert.equal(L.compute({showcaseScore:0,collectionCount:0},"collection").own.rank,null);
});
test("fictional NPC and player identities stay separate",()=>{
  const p=L.compute({nickname:L.benchmarks[0].nickname,bestFloor:999,dojoTime:1});
  assert.equal(p.rows.filter(x=>x.player).length,1);
  assert.equal(new Set(p.rows.map(x=>x.nickname)).size,p.rows.length);
  assert.ok(p.rows.some(x=>x.nickname.endsWith("·NPC")));
});
