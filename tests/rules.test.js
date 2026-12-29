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
