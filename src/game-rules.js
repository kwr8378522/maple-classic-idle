/* Balancing and save-independent rules. All time quantities use seconds except savedAt. */
window.MAPLE_RULES = (() => {
  "use strict";
  const data = window.MAPLE_DATA;
  // Keep n/c keys for pre-0.4 ordinary/chaos saves. Timed clears are run-local.
  const difficulties = [
    {id:"n", name:"EASY", unlock:0, hp:1, boss:1, loot:1, exp:1, meso:1.35, drop:1, gear:.15, crystals:0, purpose:"빠른 성장 · 메소"},
    {id:"c", name:"NORMAL", unlock:1, hp:2.5, boss:3, loot:2, exp:2.2, meso:2, drop:2.4, gear:.18, crystals:30, purpose:"표창 파밍"},
    {id:"h", name:"HARD", unlock:5, hp:8, boss:10, loot:5, exp:5.5, meso:5, drop:1.8, gear:.32, crystals:100, purpose:"희귀 장비 · 별빛 조각"}
  ];
  const rewardNames = {att:"공격력", luk:"LUK", dmg:"최종 피해", crit:"크리티컬", exp:"경험치", meso:"메소"};
  const rewards = [
    ["att",1,"att",3,"dmg",2], ["luk",3,"luk",10,"crit",2], ["exp",2,"exp",4,"exp",8],
    ["meso",3,"meso",6,"meso",12], ["att",2,"att",5,"att",10], ["luk",6,"luk",15,"luk",30],
    ["crit",1,"crit",2,"crit",3], ["dmg",1,"dmg",2,"dmg",4], ["att",5,"dmg",4,"dmg",8]
  ];
  const milestones = difficulties.flatMap((d,t) => rewards.map((row,i) => {
    const stat = row[2*t], amount = row[2*t+1];
    return {key:d.id+i, stat, amount, label:rewardNames[stat]+" +"+amount+(['att','luk'].includes(stat)?"":"%")};
  }));
  function mapBonuses(records) {
    const stats = {att:0,luk:0,dmg:0,crit:0,exp:0,meso:0};
    for (const m of milestones) if (records[m.key]) stats[m.stat] += m.amount;
    return stats;
  }
  function estimateFarm({hp, bossHp, damage, bossDamage, interval, exp, meso, expMult, mesoMult}) {
    const mobCasts = Math.max(1, Math.ceil(hp / Math.max(1,damage)));
    const bossCasts = Math.max(1, Math.ceil(bossHp / Math.max(1,bossDamage)));
    const seconds = mobCasts * interval + .15;
    const bossSeconds = bossCasts * interval + .2;
    return {kills:60/seconds, exp:60/seconds*exp*expMult, meso:60/seconds*meso*mesoMult, bossSeconds};
  }
  function hardReward(shards, bosses) {
    const total = Math.max(0, Math.floor(shards || 0)) + Math.max(0, Math.floor(bosses || 0));
    return {crystals:Math.floor(total/10), shards:total%10};
  }
  function available(tier, rebirths) {
    return Number.isInteger(tier) && !!difficulties[tier] && rebirths >= difficulties[tier].unlock;
  }
  function bestCleared(clears) {
    return difficulties.reduce((best,d) => data.STAGES.some((_,i) => clears[d.id+i]) ? d : best, difficulties[0]);
  }
  function gearGrade(r, tier, boss) {
    if (boss && tier === 2 && r < .1) return 6;
    if (boss && tier === 1 && r < .1) return 5;
    return rollGrade(r);
  }
  const powers = {
    2070000: ["숙련도", 4], 2070001: ["메소", 15], 2070002: ["경험치", 15],
    2070010: ["빙결 확률", 18], 2070003: ["크리 확률", 8], 2070004: ["공격속도", 15],
    2070005: ["연쇄 번개 확률", 30], 2070006: ["보스 피해", 30],
    2070007: ["화상 피해", 20], 2070016: ["크리 피해", 50], 2070018: ["추가 투척 확률", 30],
  };
  function star(id, count) {
    const n = Math.max(0, Math.min(20, Math.floor(count) || 0));
    const [name, base] = powers[id] || ["", 0];
    const rank = [5, 10, 20].filter(x => n >= x).length;
    const value = Math.round(base * (1 + rank * 0.25) * 10) / 10;
    return { count: n, bonus: Math.floor(Math.max(0, n - 1) / 3), rank, value, label: name + " +" + value + "%" };
  }
  const patterns = [
    "작은 버섯 소환", "독 포자 · 마나 흡수", "체력 절반에서 방어 강화", "시간 정지 · 공격 지연",
    "주기적 재생", "페페 분리 · 2단계", "스킬 봉인과 강타", "강풍 · 연속 공격", "팔 8개를 파괴한 뒤 본체 공격"
  ];
  const orders = {
    hunt: ["4121004","4111005","4121003","4111003","4121007","4001344","4101005"],
    boss: ["4121007","4001344","4121004","4111005","4101005","4121003","4111003"],
    farm: ["4121003","4121004","4111005","4111003","4121007","4001344","4101005"]
  };
  function choose(preset, learned, cds, enemies, hp, disabled, mana) {
    const list = orders[preset] || orders.hunt;
    const canUse = id => learned[id] > 0 && !(cds[id] > 0) && !disabled.includes(id)
      && data.SKILLS.find(s => s.id === id).mpCost <= mana;
    if (hp < 0.55 && canUse("4101005")) return "4101005";
    // Save area cooldowns for groups. Showdown stays available on a single farming target.
    const found = list.find(id => canUse(id) && (enemies > 1 || ["4121007","4001344","4101005"].includes(id)
      || (preset === "farm" && id === "4121003")));
    return found || list.find(canUse) || "0000000";
  }
  function requiredLevel(start) { return Math.max(30, start + 10); }
  const grades = ["하급", "중급", "상급", "최상급", "극상급", "레어", "유니크"];
  const modifiers = [-2, 0, 2, 4, 6, 9, 14];
  function rollGrade(r) { return r < .20 ? 0 : r < .70 ? 1 : r < .95 ? 2 : r < .995 ? 3 : 4; }
  function trials(n, p, rng = Math.random) {
    // Sample the distance to the next success. Cheap even for a twelve-hour absence.
    if (n <= 0 || p <= 0) return 0;
    if (p >= 1) return n;
    let hits = 0;
    const k = Math.log1p(-p);
    for (let i = 0; i < n;) {
      i += 1 + Math.floor(Math.log1p(-rng()) / k);
      if (i <= n) hits++;
    }
    return hits;
  }
  function away({ elapsed, mobSeconds, bossSeconds, auto, repeat, cleared, rebirths }) {
    const time = Math.max(0, Math.min(43200, Math.floor(elapsed)));
    if (!Number.isFinite(time) || time < 60) return null;
    const fight = auto && cleared && bossSeconds <= 30;
    const ordinary = fight ? (repeat ? 0 : 10) : 1;
    const cycle = ordinary * Math.max(.26, mobSeconds) + (fight ? Math.max(1, bossSeconds) : 0);
    const cycles = Math.floor(time / cycle);
    const mobs = cycles * ordinary;
    const bosses = fight ? cycles : 0;
    const rate = rebirths >= 1 ? .75 : .70;
    return { time, mobs, bosses, rate, gearRate: .50 };
  }
  // Only consider survivors from this cast. Never follow a replacement spawn or
  // stack multiple damage lanes from a chain/area attack onto a single target.
  function followupTarget(target, candidates, reserved) {
    if (!target.dying) return target;
    let nearest = null;
    for (const candidate of candidates) {
      if (candidate.dying || candidate.hp <= 0 || reserved.includes(candidate)) continue;
      if (!nearest || Math.abs(candidate.x - target.x) < Math.abs(nearest.x - target.x)) nearest = candidate;
    }
    return nearest;
  }
  return { estimateFarm, hardReward, difficulties, milestones, mapBonuses, available, bestCleared, gearGrade, followupTarget, star, patterns, orders, choose, requiredLevel, grades, modifiers, rollGrade, trials, away };
})();
