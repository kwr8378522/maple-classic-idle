/* Persistent story milestones and one optional field contract at a time. */
window.MAPLE_QUESTS = (() => {
  "use strict";

  const chapters = [
    ["첫 번째 심부름", "몬스터 10마리 처치", "kills", 10, 120, 0, 1,
      "마을 밖이 요즘 소란스럽다더군. 먼저 사냥터의 몬스터를 좀 줄여 주겠나?"],
    ["도적의 길", "Lv.10 달성", "level", 10, 250, 1, 1,
      "몸놀림이 제법 날렵하군. 레벨 10이 되면 커닝시티에서 나를 찾아오게."],
    ["첫 표창", "로그로 전직", "job", 1, 400, 2, 1,
      "검을 내려놓고 아대를 껴 보게. 이제부터 자네의 무기는 표창이야."],
    ["사냥터의 주인", "보스 1마리 처치", "bosses", 1, 600, 1, 1,
      "바로 보스에게 도전해도 좋아. 럭키 세븐으로 약점을 노려 보게."],
    ["가방 속의 비밀", "표창 3종 수집", "stars", 3, 1500, 2, 1,
      "표창마다 힘이 다르지. 여러 사냥터의 보스를 찾아가 보게."],
    ["검은 구슬의 시험", "어쌔신으로 전직", "job", 2, 3500, 3, 2,
      "검은 구슬을 지키는 수호자를 넘어서야 어쌔신의 길이 열린다네."],
    ["믿음직한 해결사", "보스 누적 30마리 처치", "bosses", 30, 10000, 3, 2,
      "다시 나타나는 보스가 골칫거리라더군. 반복 도전으로 마을을 지켜 주게."],
    ["설원의 그림자", "허밋으로 전직", "job", 3, 50000, 5, 3,
      "설원에서 당신의 분신을 마주할 준비가 됐나요? 허밋의 시험이 기다립니다."],
    ["여덟 빛깔의 표창", "표창 8종 수집", "stars", 8, 120000, 5, 3,
      "희귀한 표창을 모아 보세요. 표창 도감에서 아직 만나지 못한 보스를 찾을 수 있어요."],
    ["그림자의 주인", "나이트로드로 전직", "job", 4, 350000, 8, 4,
      "이제 남은 건 마뇽의 시험뿐이네. 세 발의 표창을 다룰 준비가 되었는가?"],
    ["새로운 발걸음", "첫 환생 달성", "rebirths", 1, 0, 0, 4,
      "초심으로 돌아가도 자네가 모은 표창과 모험의 흔적은 사라지지 않아.", 5],
    ["마지막 한 통", "표창 11종 모두 수집", "stars", 11, 0, 0, 4,
      "마지막 빈칸을 채워 보게. 자쿰의 손에 아주 드문 표창이 두 종류나 있다더군.", 15],
  ].map(([title, goal, key, target, meso, sp, mentor, text, crystals = 0]) =>
    ({ title, goal, key, target, meso, sp, mentor, text, crystals }));

  const jobs = {
    hunt: { title: "길목 청소", goal: "일반 몬스터 60마리 처치", target: 60, exp: 8, icon: "1302000" },
    boss: { title: "현상 수배", goal: "필드 보스 5마리 처치", target: 5, exp: 15, icon: "1002357" },
    relay: { title: "일타쌍피", goal: "다른 적에게 향한 후속 표창으로 8마리 처치", target: 8, exp: 18, icon: "2070003" },
  };
  const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;

  function journal(raw) {
    const active = Object.hasOwn(jobs, raw?.active) ? raw.active : null;
    return {
      chapter: Math.min(chapters.length, count(raw?.chapter)),
      firstRebirthClaimed: !!raw?.firstRebirthClaimed || count(raw?.chapter)>10,
      level: count(raw?.level), job: Math.min(4, count(raw?.job)),
      completed: count(raw?.completed), active,
      progress: active ? Math.min(jobs[active].target, count(raw.progress)) : 0,
    };
  }
  function observe(s) {
    s.quests.level = Math.max(s.quests.level, s.level);
    s.quests.job = Math.max(s.quests.job, s.jobTier);
    if (s.quests.chapter === 10 && s.quests.firstRebirthClaimed) s.quests.chapter++;
  }
  function firstRebirth(s) {
    return { ...chapters[10], ready: s.rebirthCount >= 1 && !s.quests.firstRebirthClaimed, claimed:s.quests.firstRebirthClaimed };
  }
  function claimFirstRebirth(s) {
    if (!firstRebirth(s).ready) return null;
    s.quests.firstRebirthClaimed = true;
    s.rebirthCrystals += chapters[10].crystals;
    observe(s);
    return chapters[10];
  }
  function story(s) {
    const q = s.quests;
    const chapter = chapters[q.chapter];
    if (!chapter) return null;
    const value = { level: q.level, job: q.job, kills: s.totalKills, bosses: s.bossKills,
      stars: Object.keys(s.ownedStars).length, rebirths: s.rebirthCount }[chapter.key];
    return { ...chapter, progress: Math.min(value, chapter.target), ready: value >= chapter.target };
  }
  function accept(s, id) {
    if (s.quests.active || !Object.hasOwn(jobs, id) || (id === "relay" && !s.jobTier)) return false;
    s.quests.active = id;
    s.quests.progress = 0;
    return true;
  }
  function credit(q, event, amount = 1) {
    if (q.active === event) q.progress = Math.min(jobs[event].target, q.progress + count(amount));
  }
  function claimStory(s, chapter) {
    const current = story(s);
    if (!current?.ready || s.quests.chapter !== chapter) return null;
    if (chapter === 10) return claimFirstRebirth(s);
    s.quests.chapter++;
    observe(s);
    s.meso += current.meso;
    s.sp += current.sp;
    s.rebirthCrystals += current.crystals;
    return current;
  }
  function claimJob(q, id) {
    if (!q.active || q.active !== id || q.progress < jobs[id].target) return null;
    q.active = null;
    q.progress = 0;
    q.completed++;
    return jobs[id];
  }
  return { chapters, jobs, journal, observe, firstRebirth, claimFirstRebirth, story, accept, credit, claimStory, claimJob };
})();
