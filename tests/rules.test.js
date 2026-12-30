const { test } = require("node:test");
const assert = require("node:assert/strict");
global.window = {};
require("../src/game-data.js");
require("../src/game-rules.js");
const R = window.MAPLE_RULES;
const data = window.MAPLE_DATA;

test("표창은 첫 통을 제외한 3통마다 공격력 +1, 최대 20통", () => {
  const star = n => R.star("2070001", n);
  assert.deepEqual([0,1,3,4,7,19,20,21].map(n => star(n).bonus), [0,0,0,1,2,6,6,6]);
  assert.equal(star(21).count, 20);
  assert.equal(star(-1).count, 0);
});
test("모든 표창의 특성이 5, 10, 20통에서 강화된다", () => {
  for (const {id} of data.THROWING_STARS) {
    const values = [4,5,10,20].map(n => R.star(id,n).value);
    assert.ok(values[0] > 0 && values.slice(1).every((v,i) => v > values[i]));
  }
});
const known = Object.fromEntries(data.SKILLS.map(s => [s.id, 1]));
test("사냥, 보스, 파밍 프리셋에 따라 우선순위가 달라진다", () => {
  const first = mode => R.choose(mode, known, {}, 3, 1, [], 100);
  assert.deepEqual(["hunt","boss","farm"].map(first), ["4121004","4121007","4121003"]);
  assert.equal(R.choose("hunt", known, {}, 1, 1, [], 100), "4121007");
});
test("드레인 긴급 회복, 마나 부족, 재사용 대기, 수동 설정", () => {
  assert.equal(R.choose("boss", known, {}, 1, .54, [], 100), "4101005");
  assert.equal(R.choose("boss", known, {}, 1, .54, ["4101005"], 100), "4121007");
  assert.equal(R.choose("boss", known, {"4121007":1}, 1, .55, [], 100), "4001344");
  assert.equal(R.choose("hunt", known, {}, 1, 1, [], 0), "0000000");
});
test("모든 사냥터에 보스 패턴이 있고 드롭 출처가 유효하다", () => {
  for (const {id} of data.STAGES) {
    assert.ok(R.patterns[id]);
    assert.ok(data.THROWING_STARS.some(s => s.sourceStage === id));
  }
});
test("장비 등급과 드롭 표본의 경계값", () => {
  assert.deepEqual([0, .1999, .2, .7, .95, .995].map(R.rollGrade), [0,0,1,2,3,4]);
  assert.equal(R.trials(10,0),0);
  assert.equal(R.trials(10,1),10);
  assert.equal(R.trials(10,.5,() => .5),5);
});
test("환생 직후 재환생 방지", () => {
  assert.equal(R.requiredLevel(1),30);
  assert.equal(R.requiredLevel(31),41);
});
const idle = changes => R.away({elapsed: 600, mobSeconds: 2, bossSeconds: 10, auto:true,
  cleared:true, repeat:true, rebirths:0, ...changes});
test("오프라인 최소 1분, 최대 12시간, 첫 환생 이후 효율 상승", () => {
  assert.equal(idle({elapsed:59}),null);
  assert.equal(idle({elapsed:-1}),null);
  assert.equal(idle({elapsed:60}).rate,.70);
  assert.deepEqual(idle({elapsed:99999,rebirths:1}),{time:43200,mobs:0,bosses:4320,rate:.75,gearRate:.50});
});
test("기록이 없거나 제한 시간을 초과하면 일반 몬스터만 사냥", () => {
  for (const changes of [{cleared:false},{bossSeconds:31},{auto:false}]) {
    assert.equal(idle(changes).bosses,0);
    assert.equal(idle(changes).mobs,300);
  }
  assert.equal(idle({repeat:false}).bosses,20);
  assert.equal(idle({repeat:false}).mobs,200);
});

require("../src/quests.js");
const Q = window.MAPLE_QUESTS;
const adventurer = () => ({ quests: Q.journal(), level: 55, jobTier: 2, totalKills: 10,
  bossKills: 2, ownedStars: {}, meso: 0, sp: 0, rebirthCount: 0, rebirthCrystals: 0 });

test("적이 살아 있으면 집중 공격하고 처치하면 가까운 생존자만 고른다", () => {
  const first = {x: 100, hp: 1}, near = {x: 81, hp: 1}, far = {x: 240, hp: 200};
  const group = [first, far, near, {x: 105, hp: 0, dying: true}];
  assert.equal(R.followupTarget(first, group, [first]), first);
  first.dying = true;
  assert.equal(R.followupTarget(first, group, [first]), near);
  assert.equal(R.followupTarget(first, group, [first, near]), far);
  assert.equal(R.followupTarget(first, group, [first, near, far]), null);
});
test("이전 세이브의 성장 기록을 인정하고 한 장의 보상은 한 번만 지급한다", () => {
  const s = adventurer();
  Q.observe(s);
  assert.equal(Q.claimStory(s, 2), null);
  assert.equal(Q.claimStory(s, 0).meso, 120);
  assert.equal(Q.claimStory(s, 0), null);
  assert.equal(s.meso, 120);
  s.level = 1; s.jobTier = 0;
  Q.observe(s);
  assert.ok(Q.claimStory(s, 1));
  assert.ok(Q.claimStory(s, 2));
  assert.ok(Q.claimStory(s, 3));
  assert.equal(Q.claimStory(s, 4), null);
  assert.equal(s.quests.chapter, 4);
});
test("반복 의뢰는 수락한 목표만 진행하고 완료 후 다시 받을 수 있다", () => {
  const s = adventurer();
  const q = s.quests;
  assert.ok(Q.accept(s,"hunt"));
  assert.equal(Q.accept(s,"boss"),false);
  Q.credit(q,"boss",80);
  assert.equal(q.progress,0);
  Q.credit(q,"hunt",59);
  assert.equal(Q.claimJob(q,"hunt"),null);
  Q.credit(q,"hunt",1000);
  assert.equal(q.progress,60);
  assert.equal(Q.claimJob(q,"hunt").exp,8);
  assert.equal(Q.claimJob(q,"hunt"),null);
  assert.ok(Q.accept(s,"hunt"));
  assert.equal(q.completed,1);
  assert.equal(q.progress,0);
});
test("일타쌍피는 전직 후 수락, 일반 처치와 별도 집계", () => {
  const s = adventurer();
  s.jobTier = 0;
  assert.equal(Q.accept(s,"relay"),false);
  s.jobTier = 1;
  assert.ok(Q.accept(s,"relay"));
  Q.credit(s.quests,"hunt",99);
  Q.credit(s.quests,"relay",3);
  assert.equal(Q.journal(s.quests).progress,3);
  assert.deepEqual(Q.journal({active:"unknown",progress:55,chapter:-1}), Q.journal());
});
test("마지막 모험까지 순서대로 정산하고 환생 보상은 중복 지급하지 않는다", () => {
  const s = adventurer();
  Object.assign(s, {level:120,jobTier:4,bossKills:100,rebirthCount:1,
    ownedStars:Object.fromEntries(data.THROWING_STARS.map(({id})=>[id,1]))});
  Q.observe(s);
  for (let i=0; i<Q.chapters.length; i++) assert.ok(Q.claimStory(s,i));
  assert.equal(Q.story(s),null);
  assert.equal(Q.claimStory(s,Q.chapters.length),null);
  assert.equal(s.rebirthCrystals,20);
});

test("9개 맵 × 3단계의 최초 보상은 클리어 키별 한 번만 합산", () => {
  assert.equal(new Set(R.milestones.map(m=>m.key)).size,27);
  for (const [tier,d] of R.difficulties.entries()) {
    assert.equal(R.available(tier,d.unlock),true);
    assert.equal(R.available(tier,d.unlock-1),false);
    for (const stage of data.STAGES) {
      const key = d.id + stage.id;
      const m = R.milestones.find(m=>m.key===key);
      assert.equal(R.mapBonuses({[key]:true})[m.stat],m.amount);
    }
  }
  assert.deepEqual(R.mapBonuses({n0:true,c0:true,h0:true,n1:true,c1:true,h1:true}),
    {att:4,luk:13,dmg:2,crit:2,exp:0,meso:0});
  assert.equal(R.bestCleared({n0:true,c0:true,h0:false}).crystals,30);
  assert.equal(R.bestCleared({h3:true}).crystals,100);
  assert.equal(R.bestCleared({}).crystals,0);
});
test("난이도별 보스 장비와 해금 조건", () => {
  assert.equal(R.gearGrade(.01,0,true),0);
  assert.equal(R.gearGrade(.01,1,true),5);
  assert.equal(R.gearGrade(.01,2,true),6);
  assert.equal(R.gearGrade(.01,2,false),0);
  for (const tier of [-1,1.5,3,"2"]) assert.equal(R.available(tier,10),false);
});

test("v0.5 첫 환생 보상은 이야기 순서와 독립적으로 한 번만 지급",()=>{
  const s=adventurer();s.rebirthCount=1;
  assert.equal(s.quests.chapter,0);
  assert.equal(Q.claimFirstRebirth(s).crystals,5);
  assert.equal(Q.claimFirstRebirth(s),null);
  assert.equal(s.rebirthCrystals,5);
  s.quests.chapter=10;Q.observe(s);
  assert.equal(s.quests.chapter,11);
  assert.equal(Q.firstRebirth({...s,quests:Q.journal({chapter:11})}).claimed,true);
});
test("난이도별 역할, HARD 조각 정산, 예상 처치 시간",()=>{
  assert.ok(R.difficulties[0].meso>1);
  assert.ok(R.difficulties[1].drop>R.difficulties[2].drop);
  assert.ok(R.difficulties[2].gear>R.difficulties[1].gear);
  assert.deepEqual(R.hardReward(9,21),{crystals:3,shards:0});
  const e=R.estimateFarm({hp:12,bossHp:48,damage:6,bossDamage:6,interval:1,exp:10,meso:9,expMult:1,mesoMult:1});
  assert.ok(e.bossSeconds===8.2 && e.exp>e.meso && e.kills<30);
});
