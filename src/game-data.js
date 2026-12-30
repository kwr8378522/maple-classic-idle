/* 2007년 빅뱅 이전 메이플스토리 — 나이트로드 (표도) 1~4차 & 표창 파밍 게임 데이터 */
window.MAPLE_DATA = (() => {
  const JOBS = [
    {
      tier: 0,
      key: "job0",
      name: "초보자",
      shortName: "초보자",
      reqLv: 1,
      npcId: "1052001",
      npcName: "다크로드",
      location: "커닝시티 · 도적의 아지트",
      dialogue: "어둠 속에서 살아남을 재능이 보이는군.\n레벨 10을 달성하면 내가 도적(로그)의 길로 인도해 주지.",
      trialName: null,
      trialMobId: null,
      trialHpMult: 0,
      spReward: 0,
      bonusATT: 0,
      color: "#cbd5e1",
    },
    {
      tier: 1,
      key: "job1",
      name: "로그",
      shortName: "로그(1차)",
      reqLv: 10,
      npcId: "1052001",
      npcName: "다크로드",
      location: "커닝시티 · 도적의 아지트",
      dialogue: "좋아, 도적이 될 준비가 됐군!\n검은 내려놓고 가니어와 수비 표창으로 럭키 세븐을 날려보게!\n보스를 잡다 보면 더 강한 표창도 손에 넣을 수 있을 걸세.",
      trialName: null,
      trialMobId: null,
      trialHpMult: 0,
      spReward: 4,
      bonusATT: 8,
      color: "#60a5fa",
    },
    {
      tier: 2,
      key: "job2",
      name: "어쌔신",
      shortName: "어쌔신(2차)",
      reqLv: 30,
      npcId: "1052001",
      npcName: "다크로드",
      location: "커닝시티 · 도적의 아지트",
      dialogue: "이제 실력을 증명할 차례군.\n진정한 표도의 길, 어쌔신이 되려면\n검은 구슬을 품은 시험의 수호자를 쓰러뜨리고 돌아오게!",
      trialName: "검은 구슬 수호자 (Lv.35 스텀피)",
      trialMobId: "3220000",
      trialHpMult: 2.0,
      spReward: 6,
      bonusATT: 16,
      color: "#38bdf8",
    },
    {
      tier: 3,
      key: "job3",
      name: "허밋",
      shortName: "허밋(3차)",
      reqLv: 70,
      npcId: "2020011",
      npcName: "아레크",
      location: "엘나스 · 장로의 관저",
      dialogue: "설원의 혹한을 이겨내고 찾아오셨군요.\n쉐도우 파트너와 어벤져를 다루는 허밋이 되려면\n다른 차원에서 나타난 다크로드의 분신을 꺾어야 합니다!",
      trialName: "다른 차원의 다크로드 분신 (Lv.78)",
      trialMobId: "7130102",
      trialHpMult: 2.8,
      spReward: 10,
      bonusATT: 32,
      color: "#22d3ee",
    },
    {
      tier: 4,
      key: "job4",
      name: "나이트로드",
      shortName: "나이트로드(4차)",
      reqLv: 120,
      npcId: "2081400",
      npcName: "헬린",
      location: "미나르숲 · 사제의 숲",
      dialogue: "기다리고 있었네, 그림자의 주인이여.\n마뇽의 시험을 통과해 영웅의 자격을 증명하고,\n궁극의 트리플 스로우와 쇼다운을 손에 넣게!",
      trialName: "영웅의 시험 · 마뇽 (Lv.105)",
      trialMobId: "8180000",
      trialHpMult: 3.4,
      spReward: 15,
      bonusATT: 58,
      color: "#c084fc",
    },
  ];

  // Authentic 2007 pre-Big-Bang Beginner + Rogue/Assassin/Hermit/Night Lord skills
  const SKILLS = [
    // 초보자 (000)
    {
      id: "0000000", jobTier: 0, name: "기본 공격", type: "active", elem: "melee",
      maxLv: 1, basePow: 1.0, perLvPow: 0, hits: 1, targets: 1, cd: 0, snare: 0, mpCost: 0, priority: 5,
      desc: "초보자용 검 또는 손도끼로 몬스터에게 다가가 직접 베어 공격합니다.",
    },
    {
      id: "0001000", jobTier: 0, name: "달팽이 세마리", type: "active", elem: "snail",
      maxLv: 3, basePow: 1.45, perLvPow: 0.25, hits: 1, targets: 1, cd: 3.0, snare: 0, mpCost: 6, priority: 8,
      desc: "3초마다 껍질을 던져 170% 피해를 줍니다. 레벨마다 +25%p.",
    },
    // 1차: 로그 (400)
    {
      id: "4001344", jobTier: 1, name: "럭키 세븐", type: "active", elem: "star",
      maxLv: 20, basePow: 0.72, perLvPow: 0.042, hits: 2, targets: 1, cd: 0, snare: 0, mpCost: 10, priority: 20,
      desc: "첫 표창으로 적을 쓰러뜨리면 두 번째 표창은 가까운 다른 적을 노립니다.",
    },
    {
      id: "4000000", jobTier: 1, name: "님블 바디", type: "passive", elem: "none",
      maxLv: 20, desc: "민첩함과 회피율을 단련해 크리티컬 확률(+0.5%/Lv)과 DEX가 상승합니다.",
    },
    {
      id: "4000001", jobTier: 1, name: "킨 아이즈", type: "passive", elem: "none",
      maxLv: 8, desc: "시야가 넓어져 표창 사거리와 최소 데미지(숙련도 +2%/Lv) 및 공격력(+1/Lv)이 오릅니다.",
    },
    {
      id: "4001003", jobTier: 1, name: "다크 사이트", type: "buff", elem: "none",
      maxLv: 20, cd: 24, dur: 14, mpCost: 14,
      desc: "그림자에 몸을 숨겨 피해를 회피하고 공격력이 상승합니다 (+10%+1%/Lv).",
    },
    // 2차: 어쌔신 (410)
    {
      id: "4100000", jobTier: 2, name: "자벨린 마스터리", type: "passive", elem: "none",
      maxLv: 20, desc: "아대 숙련도와 공격력을 높입니다 (+1.5% 숙련도, +1 ATT/Lv).",
    },
    {
      id: "4100001", jobTier: 2, name: "크리티컬 스로우", type: "passive", elem: "none",
      maxLv: 30, desc: "2007 표도의 꽃! 치명타 확률(+1.2%/Lv)과 크리티컬 데미지(+2.5%/Lv)가 폭증합니다.",
    },
    {
      id: "4101003", jobTier: 2, name: "자벨린 부스터", type: "buff", elem: "none",
      maxLv: 20, cd: 28, dur: 24, mpCost: 20,
      desc: "표창 투척 속도를 대폭 상승시킵니다 (+24% + 1.5%/Lv).",
    },
    {
      id: "4101004", jobTier: 2, name: "헤이스트", type: "buff", elem: "none",
      maxLv: 20, cd: 30, dur: 26, mpCost: 18,
      desc: "이동·공격 속도와 회피를 높이고 공격력이 소폭 증가합니다 (+10% 공속, +1 ATT/Lv).",
    },
    {
      id: "4101005", jobTier: 2, name: "드레인", type: "active", elem: "drain",
      maxLv: 30, basePow: 1.55, perLvPow: 0.065, hits: 1, targets: 1, cd: 4.5, snare: 0, mpCost: 18, priority: 32,
      desc: "표창으로 적의 생명력을 흡수해 HP를 회복합니다.",
    },
    // 3차: 허밋 (411)
    {
      id: "4111005", jobTier: 3, name: "어벤져", type: "active", elem: "avenger",
      maxLv: 30, basePow: 1.45, perLvPow: 0.078, hits: 1, targets: 6, cd: 2.2, snare: 0, mpCost: 26, priority: 55,
      desc: "거대한 표창을 던져 일직선 최대 6마리를 관통합니다!",
    },
    {
      id: "4111002", jobTier: 3, name: "쉐도우 파트너", type: "buff", elem: "none",
      maxLv: 30, cd: 34, dur: 26, mpCost: 34,
      desc: "3차 표도의 핵심! 그림자 분신이 나타나 모든 표창 스킬을 2배 타수로 함께 던집니다!",
    },
    {
      id: "4111001", jobTier: 3, name: "메소 업", type: "buff", elem: "none",
      maxLv: 20, cd: 36, dur: 28, mpCost: 24,
      desc: "일정 시간 몬스터에게서 얻는 메소가 크게 증가합니다 (+20% + 2.5%/Lv).",
    },
    {
      id: "4111003", jobTier: 3, name: "쉐도우 웹", type: "active", elem: "web",
      maxLv: 20, basePow: 0.95, perLvPow: 0.055, hits: 1, targets: 6, cd: 6.5, snare: 3.2, mpCost: 24, priority: 44,
      desc: "그림자 거미줄을 펼쳐 최대 6마리를 3.2초간 속박합니다.",
    },
    {
      id: "4111006", jobTier: 3, name: "플래시 점프", type: "passive", elem: "none",
      maxLv: 20, desc: "기동력과 공격 속도를 높여줍니다 (+1.2%/Lv 공속, +0.5% 크리).",
    },
    {
      id: "4110000", jobTier: 3, name: "알케미스트", type: "passive", elem: "none",
      maxLv: 20, desc: "비약과 보스 전리품 효율을 높입니다 (+2%/Lv 메소 & 보스 데미지).",
    },
    // 4차: 나이트로드 (412)
    {
      id: "4121007", jobTier: 4, name: "트리플 스로우", type: "active", elem: "star",
      maxLv: 30, basePow: 1.05, perLvPow: 0.052, hits: 3, targets: 1, cd: 0, snare: 0, mpCost: 24, priority: 90,
      desc: "나이트로드의 궁극기! 표창 3연타 (쉐도우 파트너 시 6연타 폭발!).",
    },
    {
      id: "4121003", jobTier: 4, name: "쇼다운", type: "active", elem: "star",
      maxLv: 30, basePow: 1.85, perLvPow: 0.11, hits: 1, targets: 6, cd: 4.0, snare: 0, mpCost: 34, priority: 82,
      desc: "적 6마리를 도발해 광역 타격하고 보스 표창 드롭률·경험치를 높입니다 (+1%/Lv).",
    },
    {
      id: "4121004", jobTier: 4, name: "닌자 앰부쉬", type: "active", elem: "ambush",
      maxLv: 30, basePow: 1.75, perLvPow: 0.105, hits: 2, targets: 8, cd: 7.5, snare: 2.0, mpCost: 48, priority: 86,
      desc: "어둠의 동료들을 소환해 전 화면 최대 8마리를 2연타 기습합니다!",
    },
    {
      id: "4120005", jobTier: 4, name: "베놈", type: "passive", elem: "none",
      maxLv: 30, desc: "표창에 맹독을 발라 최종 데미지를 영구 증폭합니다 (+1.8%/Lv).",
    },
    {
      id: "4120002", jobTier: 4, name: "페이크", type: "passive", elem: "none",
      maxLv: 30, desc: "통나무 분신 회피와 반격 능력을 극대화합니다 (+1.5%/Lv 보스 데미지 & +0.8 ATT/Lv).",
    },
    {
      id: "4121000", jobTier: 4, name: "메이플 용사", type: "buff", elem: "none",
      maxLv: 30, cd: 45, dur: 35, mpCost: 55,
      desc: "모든 스탯(LUK/DEX/공격력)이 일정 비율 상승합니다 (+1%/Lv).",
    },
  ];

  // Authentic 2007 Throwing Stars (Boss-drop farming progression!)
  const THROWING_STARS = [
    { id: "2070000", name: "수비 표창", att: 15, tier: "기본", sourceStage: null, dropRate: 0, desc: "1차 로그 전직 시 기본 지급되는 입문용 표창." },
    { id: "2070001", name: "월비 표창", att: 17, tier: "일반", sourceStage: 0, dropRate: 0.40, desc: "초록버섯 보스 처치 시 40% 확률 드롭." },
    { id: "2070002", name: "목비 표창", att: 19, tier: "일반", sourceStage: 1, dropRate: 0.36, desc: "우두머리 좀비버섯 처치 시 36% 확률 드롭." },
    { id: "2070010", name: "고드름", att: 21, tier: "레어", sourceStage: 2, dropRate: 0.34, desc: "스텀피 보스 처치 시 34% 확률 드롭." },
    { id: "2070003", name: "금비 표창", att: 22, tier: "레어", sourceStage: 3, dropRate: 0.30, desc: "대장 마스터 크로노스 처치 시 30% 확률 드롭." },
    { id: "2070004", name: "토비 표창", att: 23, tier: "레어", sourceStage: 4, dropRate: 0.28, desc: "좀비머쉬맘 보스 처치 시 28% 확률 드롭." },
    { id: "2070005", name: "뇌전 수리검", att: 25, tier: "영웅", sourceStage: 5, dropRate: 0.24, desc: "2007 국민 종결! 예티와 페페 처치 시 24% 드롭." },
    { id: "2070006", name: "일비 표창", att: 27, tier: "영웅", sourceStage: 6, dropRate: 0.20, desc: "크림슨 발록 처치 시 20% 확률 드롭." },
    { id: "2070007", name: "화비 표창", att: 28, tier: "전설", sourceStage: 7, dropRate: 0.18, desc: "그리프 보스 처치 시 18% 확률 드롭." },
    { id: "2070016", name: "크리스탈 일비", att: 29, tier: "전설", sourceStage: 8, dropRate: 0.18, desc: "자쿰 처치 시 18% 확률 드롭." },
    { id: "2070018", name: "밸런스드 퓨리", att: 31, tier: "신화", sourceStage: 8, dropRate: 0.10, desc: "2007 최강 표창! 자쿰 처치 시 10% 드롭." },
  ];

  // Classic 2007 hunting grounds with real GMS v62 maps, mobs, EXACT levels, matching BGMs, and boss star drops
  const STAGES = [
    {
      id: 0, mapId: "104040000", bgmKey: "henesys_hg", name: "헤네시스 사냥터 I", recLv: "Lv.1~15", reqLv: 1,
      mobs: [
        { id: "100100", name: "달팽이", lv: 1, weak: null, spawnLv: 1, hp: 12, exp: 10, meso: 9 },
        { id: "100101", name: "파란 달팽이", lv: 2, weak: null, spawnLv: 2, hp: 18, exp: 15, meso: 13 },
        { id: "130101", name: "빨간 달팽이", lv: 4, weak: null, spawnLv: 3, hp: 24, exp: 24, meso: 20 },
        { id: "210100", name: "슬라임", lv: 6, weak: null, spawnLv: 5, hp: 28, exp: 26, meso: 24 },
        { id: "1210102", name: "주황버섯", lv: 8, weak: null, spawnLv: 7, hp: 30, exp: 29, meso: 26 },
      ],
      boss: { id: "1110100", name: "초록버섯", lv: 15, weak: null },
      baseHp: 26, baseExp: 24, baseMeso: 22,
      starBadge: "월비 표창 40%",
    },
    {
      id: 1, mapId: "105050000", bgmKey: "ant_tunnel", name: "개미굴 I", recLv: "Lv.18~28", reqLv: 15,
      mobs: [
        { id: "2110200", name: "뿔버섯", lv: 22, weak: null },
        { id: "2230101", name: "좀비버섯", lv: 24, weak: null },
      ],
      boss: { id: "2230101", name: "우두머리 좀비버섯", lv: 25, weak: null },
      baseHp: 240, baseExp: 135, baseMeso: 95,
      starBadge: "목비 표창 36%",
    },
    {
      id: 2, mapId: "101040001", bgmKey: "wild_boar", name: "와일드보어의 땅", recLv: "Lv.25~35", reqLv: 22,
      mobs: [
        { id: "2230102", name: "와일드보어", lv: 25, weak: null },
        { id: "3210100", name: "파이어보어", lv: 32, weak: null },
      ],
      boss: { id: "3220000", name: "스텀피", lv: 35, weak: null },
      baseHp: 950, baseExp: 340, baseMeso: 260,
      starBadge: "고드름 34%",
    },
    {
      id: 3, mapId: "220050200", bgmKey: "lost_time", name: "루디브리엄 잃어버린 시간 <2>", recLv: "Lv.38~50", reqLv: 35,
      mobs: [
        { id: "4230113", name: "틱톡", lv: 40, weak: null },
        { id: "4230114", name: "플래툰 크로노스", lv: 41, weak: null },
        { id: "4230115", name: "마스터 크로노스", lv: 46, weak: null },
      ],
      boss: { id: "4230115", name: "대장 마스터 크로노스", lv: 48, weak: null },
      baseHp: 3400, baseExp: 920, baseMeso: 680,
      starBadge: "금비 표창 30%",
    },
    {
      id: 4, mapId: "211041100", bgmKey: "dead_trees", name: "죽은 나무의 숲 I", recLv: "Lv.55~65", reqLv: 50,
      mobs: [
        { id: "5130107", name: "쿨리 좀비", lv: 57, weak: null },
      ],
      boss: { id: "6300005", name: "좀비머쉬맘", lv: 65, weak: null },
      baseHp: 11500, baseExp: 2350, baseMeso: 1650,
      starBadge: "토비 표창 28%",
    },
    {
      id: 5, mapId: "211040100", bgmKey: "ice_valley", name: "엘나스 얼음골짜기 I", recLv: "Lv.60~78", reqLv: 58,
      mobs: [
        { id: "5100000", name: "주니어 예티", lv: 50, weak: null },
        { id: "5130104", name: "헥터", lv: 55, weak: null },
        { id: "6130103", name: "페페", lv: 60, weak: null },
        { id: "6230200", name: "다크 페페", lv: 64, weak: null },
        { id: "6300000", name: "예티", lv: 65, weak: null },
      ],
      boss: { id: "7130102", name: "예티와 페페", lv: 78, weak: null },
      baseHp: 36000, baseExp: 5800, baseMeso: 4100,
      starBadge: "뇌전 수리검 24%",
    },
    {
      id: 6, mapId: "220060301", bgmKey: "twisted_time", name: "루디브리엄 뒤틀린 시간", recLv: "Lv.85~100", reqLv: 78,
      mobs: [
        { id: "7130010", name: "데스테니", lv: 85, weak: null },
        { id: "7160000", name: "듀얼 파이렛", lv: 87, weak: null },
        { id: "8141000", name: "바이킹", lv: 93, weak: null },
        { id: "8141100", name: "기간틱 바이킹", lv: 98, weak: null },
      ],
      boss: { id: "8150000", name: "크림슨 발록", lv: 100, weak: null },
      baseHp: 145000, baseExp: 17500, baseMeso: 12000,
      starBadge: "일비 표창 20%",
    },
    {
      id: 7, mapId: "240030100", bgmKey: "dragon_forest", name: "리프레 용의 숲 I", recLv: "Lv.97~110", reqLv: 92,
      mobs: [
        { id: "8150300", name: "레드 와이번", lv: 97, weak: null },
        { id: "8150301", name: "블루 와이번", lv: 101, weak: null },
      ],
      boss: { id: "8180001", name: "그리프", lv: 105, weak: null },
      baseHp: 620000, baseExp: 54000, baseMeso: 36000,
      starBadge: "화비 표창 18%",
    },
    {
      id: 8, mapId: "240040510", bgmKey: "dragon_nest", name: "남겨진 용의 둥지", recLv: "Lv.110~140", reqLv: 105,
      mobs: [
        { id: "8190003", name: "스켈레곤", lv: 110, weak: null },
        { id: "8190004", name: "스켈로스", lv: 113, weak: null },
      ],
      boss: { id: "8800000", name: "자쿰", lv: 140, weak: null },
      baseHp: 2800000, baseExp: 195000, baseMeso: 140000,
      starBadge: "크일비 18% · 퓨리 10%",
    },
  ];

  // Meso Stat Upgrades (LUK-based Thief!)
  const STAT_UPGRADES = [
    { key: "luk", name: "LUK 집중", icon: "4000000", baseCost: 35, growth: 1.24, maxLv: 500, perLvLabel: "+4 LUK" },
    { key: "att", name: "공격력 연마", icon: "4100000", baseCost: 55, growth: 1.27, maxLv: 500, perLvLabel: "+3 ATT" },
    { key: "dex", name: "DEX 숙련", icon: "4000001", baseCost: 45, growth: 1.25, maxLv: 300, perLvLabel: "+2 DEX · 최소뎀↑" },
    { key: "haste", name: "투척 가속", icon: "4101004", baseCost: 110, growth: 1.38, maxLv: 40, perLvLabel: "+3% 공격속도" },
    { key: "crit", name: "급소 포착", icon: "4100001", baseCost: 140, growth: 1.40, maxLv: 45, perLvLabel: "+1.2% 크리확률" },
    { key: "meso", name: "메소 업 강화", icon: "4111001", baseCost: 90, growth: 1.32, maxLv: 100, perLvLabel: "+8% 메소" },
    { key: "exp", name: "경험치 부스트", icon: "2000006", baseCost: 95, growth: 1.32, maxLv: 100, perLvLabel: "+8% 경험치" },
  ];

  // Classic 2007 Weapons (Beginner Sword/Axe + Thief Claws)
  const WEAPONS = [
    { id: "1302000", name: "초보자용 검", reqLv: 1, reqJob: 0, maxJob: 0, weaponType: "sword", att: 8, luk: 0, cost: 0 },
    { id: "1312004", name: "손도끼", reqLv: 1, reqJob: 0, maxJob: 0, weaponType: "axe", att: 9, luk: 0, cost: 0 },
    { id: "1472000", name: "가니어", reqLv: 10, reqJob: 1, weaponType: "claw", att: 10, luk: 0, cost: 0 },
    { id: "1472007", name: "메바", reqLv: 25, reqJob: 1, weaponType: "claw", att: 16, luk: 1, cost: 650 },
    { id: "1472030", name: "메이플 클로", reqLv: 35, reqJob: 1, weaponType: "claw", att: 21, luk: 3, cost: 3400 },
    { id: "1472032", name: "메이플 칸데오", reqLv: 43, reqJob: 1, weaponType: "claw", att: 25, luk: 4, cost: 10500 },
    { id: "1472021", name: "다크 슬레인", reqLv: 50, reqJob: 1, weaponType: "claw", att: 28, luk: 5, cost: 28000 },
    { id: "1472055", name: "메이플 스칸다", reqLv: 64, reqJob: 1, weaponType: "claw", att: 35, luk: 7, cost: 88000 },
    { id: "1472029", name: "블랙 스카라브", reqLv: 70, reqJob: 1, weaponType: "claw", att: 38, luk: 8, cost: 165000 },
    { id: "1472031", name: "블랙 맘바", reqLv: 80, reqJob: 1, weaponType: "claw", att: 43, luk: 9, cost: 340000 },
    { id: "1472033", name: "캐스터스", reqLv: 90, reqJob: 1, weaponType: "claw", att: 48, luk: 11, cost: 760000 },
    { id: "1472053", name: "레드 크라벤", reqLv: 100, reqJob: 1, weaponType: "claw", att: 54, luk: 12, cost: 2100000 },
    { id: "1472052", name: "드래곤 퍼플 슬리브", reqLv: 110, reqJob: 1, weaponType: "claw", att: 64, luk: 15, cost: 6200000 },
  ];

  // Classic 2007 Thief Armors (hat / robe / cape / glove)
  const ARMORS = [
    { slot: "hat", id: "1002109", name: "초록 도적 두건", reqLv: 15, att: 0, luk: 3, cost: 240 },
    { slot: "hat", id: "1002026", name: "갈색 삿갓", reqLv: 25, att: 1, luk: 5, cost: 2200 },
    { slot: "hat", id: "1002357", name: "자쿰의 투구", reqLv: 50, att: 4, luk: 18, cost: 180000 },
    { slot: "robe", id: "1050100", name: "파란 가운 (공/LUK)", reqLv: 20, att: 0, luk: 6, cost: 450 },
    { slot: "robe", id: "1050018", name: "파란 사우나 가운", reqLv: 30, att: 1, luk: 10, cost: 6800 },
    { slot: "robe", id: "1050064", name: "다크 리넥스", reqLv: 70, att: 3, luk: 18, cost: 160000 },
    { slot: "robe", id: "1050092", name: "초록 오리엔탈 퓨리 코트", reqLv: 88, att: 6, luk: 26, cost: 1400000 },
    { slot: "glove", id: "1082149", name: "갈색 작업 장갑 (공노목)", reqLv: 10, att: 8, luk: 2, cost: 9500 },
    { slot: "cape", id: "1102041", name: "분홍 모험가 망토 (분망)", reqLv: 50, att: 4, luk: 4, cost: 52000 },
    { slot: "cape", id: "1102084", name: "핑크 가이아 망토", reqLv: 65, att: 8, luk: 6, cost: 420000 },
  ];

  const FIELD_GEAR = [
    {id:"field_0",name:"숲의 냄비뚜껑",slot:"hat",reqLv:5,att:1,luk:2,cost:300,icon:"1002109"},
    {id:"field_1",name:"광부의 작업 장갑",slot:"glove",reqLv:15,att:5,luk:3,cost:900,icon:"1082149"},
    {id:"field_2",name:"스텀피의 나뭇잎 망토",slot:"cape",reqLv:22,att:3,luk:5,cost:2200,icon:"1102041"},
    {id:"field_3",name:"시간의 장갑",slot:"glove",reqLv:35,att:9,luk:7,cost:9500,icon:"1082149"},
    {id:"field_4",name:"머쉬맘의 독구름 가운",slot:"robe",reqLv:50,att:5,luk:13,cost:28000,icon:"1050018"},
    {id:"field_5",name:"설원의 가죽 망토",slot:"cape",reqLv:58,att:8,luk:10,cost:88000,icon:"1102084"},
    {id:"field_6",name:"발록의 검은 아대",reqJob:1,weaponType:"claw",reqLv:78,att:44,luk:10,cost:400000,icon:"1472031"},
    {id:"field_7",name:"그리프의 날개 망토",slot:"cape",reqLv:92,att:12,luk:15,cost:900000,icon:"1102084"},
    {id:"field_8",name:"자쿰의 영혼 투구",slot:"hat",reqLv:105,att:10,luk:27,cost:2400000,icon:"1002357"}
  ].map((x,i)=>({...x,dropOnly:true,sourceStage:i}));
  for(const item of FIELD_GEAR) (item.slot?ARMORS:WEAPONS).push(item);

  // Permanent Rebirth Blessings (환생의 제단)
  const REBIRTH_BLESSINGS = [
    { key: "shadowBook", name: "그림자 비급", icon: "4121007", baseCost: 1, growth: 1.55, maxLv: 50, desc: "최종 데미지 +35% / Lv" },
    { key: "chrono", name: "시간의 모래시계", icon: "2000006", baseCost: 1, growth: 1.6, maxLv: 40, desc: "획득 경험치 +45% / Lv" },
    { key: "mapleLeaf", name: "황금 단풍잎", icon: "2000005", baseCost: 1, growth: 1.55, maxLv: 40, desc: "메소 획득량 +45% / Lv" },
    { key: "prodigy", name: "천재 암살자", icon: "4121000", baseCost: 2, growth: 1.8, maxLv: 25, desc: "환생 시작 Lv+2, 보너스 SP+2, 크리+2% / Lv" },
    { key: "starSeeker", name: "표창 사냥꾼", icon: "2070018", baseCost: 2, growth: 1.75, maxLv: 20, desc: "보스 표창 드롭률 +12% / Lv & 공격력 +10%" },
    { key: "memory", name: "나이트로드의 기억", icon: "4111002", baseCost: 2, growth: 1.75, maxLv: 25, desc: "장비 가격 -4% & 시작 메소↑ / Lv" },
  ];

  return { JOBS, SKILLS, THROWING_STARS, STAGES, STAT_UPGRADES, WEAPONS, ARMORS, FIELD_GEAR, REBIRTH_BLESSINGS };
})();
