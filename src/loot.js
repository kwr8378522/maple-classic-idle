/* Individual loot rolls, scroll probabilities, and theoretical quality ranks.
 * ATT, LUK and power are flat bonuses. Other affixes are integer percentage points.
 * No network, inventory, currency, or save side effects except upgrade(instance, ...).
 */
window.MAPLE_LOOT = (() => {
  "use strict";
  const rarities = Object.freeze([
    {name:"일반",color:"#475569",att:2,luk:2,affixes:0,maxAffix:0},
    {name:"레어",color:"#1565ba",att:3,luk:3,affixes:1,maxAffix:2},
    {name:"에픽",color:"#7c3aed",att:5,luk:4,affixes:1,maxAffix:4},
    {name:"유니크",color:"#a36600",att:7,luk:6,affixes:2,maxAffix:5},
    {name:"레전더리",color:"#137633",att:10,luk:8,affixes:2,maxAffix:7},
    {name:"미스틱",color:"#be185d",att:14,luk:10,affixes:3,maxAffix:9},
  ].map(Object.freeze));

  // Conditional on the item dropping; map-specific drop rates are applied by the engine.
  const odds = Object.freeze([
    [[.68,.24,.07,.009,.0009,.0001], [.48,.31,.16,.045,.0045,.0005]],
    [[.52,.29,.15,.035,.0045,.0005], [.33,.30,.24,.10,.027,.003]],
    [[.36,.35,.22,.06,.009,.001], [.23,.27,.26,.18,.052,.008]],
  ].map(row => Object.freeze(row.map(Object.freeze))));

  const scrolls = Object.freeze({
    "100":Object.freeze({name:"100% 주문서",chance:1,min:1,max:2}),
    "60":Object.freeze({name:"60% 주문서",chance:.60,min:2,max:5}),
    "10":Object.freeze({name:"10% 주문서",chance:.10,min:7,max:15}),
  });
  const AFFIXES = Object.freeze(["crit","haste","exp","boss","meso"]);
  const MAX_ATTEMPTS = 7;
  const safeInteger = (n, low, high, fallback=low) =>
    typeof n === "number" && Number.isFinite(n) ? Math.max(low,Math.min(high,Math.floor(n))) : fallback;

  function rarityOdds(tier=0,boss=false) {
    const idx=safeInteger(tier,0,2);
    return odds[idx][boss?1:0].slice();
  }
  function unit(rng) {
    const n=rng();
    return Number.isFinite(n) ? Math.max(0,Math.min(1-Number.EPSILON,n)) : 0;
  }
  function integer(lo,hi,rng) {
    if (lo===hi) return lo;
    return lo+Math.floor(unit(rng)*(hi-lo+1));
  }
  function rollRarity(tier=0,boss=false,rng=Math.random) {
    let x=unit(rng);
    const chances=rarityOdds(tier,boss);
    for (let i=0; i<chances.length-1; i++) {
      if (x<chances[i]) return i;
      x-=chances[i];
    }
    return chances.length-1;
  }
  function cleanSource(source) {
    if(typeof source==="number"&&Number.isSafeInteger(source))return source;
    return typeof source==="string"?source.slice(0,80):"";
  }
  function cleanUid(uid) {
    if(typeof uid==="number" && Number.isSafeInteger(uid) && uid>=0) return uid;
    if(typeof uid==="string" && uid.length>0 && uid.length<=80 && /^[\w:-]+$/u.test(uid))return uid;
    return null;
  }
  function starter(item,uid) {
    return {uid,id:String(item.id),rarity:0,att:0,luk:0,crit:0,haste:0,exp:0,boss:0,meso:0,attempts:[],power:0,source:"starter"};
  }
  function rollItem(item,uid,tier=0,boss=false,rng=Math.random,source="") {
    const rarity=rollRarity(tier,boss,rng), grade=rarities[rarity];
    const instance={...starter(item,uid),rarity,source:cleanSource(source)};
    instance.att=integer(0,grade.att,rng);
    instance.luk=integer(0,grade.luk,rng);
    const available=AFFIXES.slice();
    // Uniformly sample different secondary stats without replacement.
    // Their values are independent uniform integers and all have equal score weight.
    for(let i=0;i<grade.affixes;i++) {
      const index=integer(0,available.length-1,rng), affix=available.splice(index,1)[0];
      instance[affix]=integer(1,grade.maxAffix,rng);
    }
    return instance;
  }
  function scroll(type) {
    return typeof type==="string" || typeof type==="number"
      ? Object.hasOwn(scrolls,String(type)) ? scrolls[String(type)] : null
      : null;
  }
  function validAttempt(raw) {
    if(!raw || typeof raw!=="object" || Array.isArray(raw))return null;
    const s=scroll(raw.type), gain=raw.gain;
    if(!s || !Number.isSafeInteger(gain))return null;
    if((gain===0 && s.chance<1) || (gain>=s.min && gain<=s.max))
      return {type:String(raw.type),gain};
    return null;
  }
  function upgrade(instance,type,rng=Math.random) {
    const s=scroll(type);
    if(!s || !instance || typeof instance!=="object" || !Array.isArray(instance.attempts) ||
       instance.attempts.length>=MAX_ATTEMPTS ||
       !instance.attempts.every(a=>validAttempt(a)))return null;
    // Even guaranteed orders consume their own independent success and gain draws.
    const ok=unit(rng)<s.chance, gain=ok?integer(s.min,s.max,rng):0;
    instance.attempts.push({type:String(type),gain});
    instance.power=instance.attempts.reduce((sum,a)=>sum+a.gain,0);
    return {ok,gain};
  }

  // Integer-valued discrete convolution. Probability arrays index actual aggregate gain.
  function convolve(left,right) {
    const out=new Array(left.length+right.length-1).fill(0);
    for(let i=0;i<left.length;i++) if(left[i]>0)
      for(let j=0;j<right.length;j++) if(right[j]>0)out[i+j]+=left[i]*right[j];
    return out;
  }
  function uniform(lo,hi,weight=1) {
    const d=new Array(hi*weight+1).fill(0), p=1/(hi-lo+1);
    for(let n=lo;n<=hi;n++)d[n*weight]=p;
    return d;
  }
  function scrollDistribution(type) {
    const s=scroll(type);
    if(!s)return [1];
    const d=new Array(s.max+1).fill(0);
    d[0]=1-s.chance;
    for(let v=s.min;v<=s.max;v++)d[v]=s.chance/(s.max-s.min+1);
    return d;
  }
  const upgradeCache=new Map(), dropCache=new Map();
  const clampTail=n=>Math.min(1,Math.max(0,n));
  function upperTail(distribution,observed) {
    return clampTail(distribution.slice(Math.max(0,observed)).reduce((sum,p)=>sum+p,0));
  }
  function labelFor(tail) {
    return tail<=.01+1e-12 ? "상위 1%" : tail<=.05+1e-12 ? "상위 5%" : tail<=.30+1e-12 ? "상위 30%" : "";
  }
  function upgradeDistribution(types) {
    const key=types.slice().sort().join(",");
    let d=upgradeCache.get(key);
    if(d)return d;
    d=[1];
    for(const type of types)d=convolve(d,scrollDistribution(type));
    upgradeCache.set(key,d);
    return d;
  }
  function rank(instance) {
    const attempts=Array.isArray(instance?.attempts)?instance.attempts.slice(0,MAX_ATTEMPTS).map(validAttempt):[];
    if(!attempts.length || attempts.some(a=>!a))return {label:"",tail:1,perfect:false};
    const points=attempts.reduce((sum,a)=>sum+a.gain,0);
    const d=upgradeDistribution(attempts.map(a=>a.type));
    const tail=upperTail(d,points);
    return {label:labelFor(tail),tail,perfect:attempts.length===MAX_ATTEMPTS && attempts.every(a=>a.gain===scroll(a.type).max)};
  }

  // Quality score: 3*ATT + LUK + all secondary percentage-point affixes.
  // Secondary types are equally weighted. Drawing distinct stat names does not change
  // their sum distribution, so this is the exact unconditional roll-score distribution
  // for the same item/rarity, not comparison with real players or other rarities.
  function dropScore(instance) {
    const grade=rarities[safeInteger(instance?.rarity,0,rarities.length-1)];
    return 3*safeInteger(instance?.att,0,grade.att)+safeInteger(instance?.luk,0,grade.luk)+
      AFFIXES.reduce((sum,key)=>sum+safeInteger(instance?.[key],0,grade.maxAffix),0);
  }
  function dropDistribution(rarity) {
    rarity=safeInteger(rarity,0,rarities.length-1);
    let d=dropCache.get(rarity);
    if(d)return d;
    const grade=rarities[rarity];
    d=convolve(uniform(0,grade.att,3), uniform(0,grade.luk));
    for(let i=0;i<grade.affixes;i++)d=convolve(d,uniform(1,grade.maxAffix));
    dropCache.set(rarity,d);
    return d;
  }
  function dropRank(instance) {
    const d=dropDistribution(instance?.rarity), score=dropScore(instance);
    const tail=upperTail(d,score);
    return {label:labelFor(tail),tail,perfect:score===d.length-1,score};
  }
  function normalize(raw,validItem) {
    if(!raw || typeof raw!=="object" || Array.isArray(raw) || !validItem ||
       raw.id===undefined || String(raw.id)!==String(validItem.id)) return null;
    const uid=cleanUid(raw.uid);
    if(uid===null)return null;
    const rarity=safeInteger(raw.rarity,0,rarities.length-1), grade=rarities[rarity];
    const instance={...starter(validItem,uid),rarity,source:cleanSource(raw.source)};
    instance.att=safeInteger(raw.att,0,grade.att);
    instance.luk=safeInteger(raw.luk,0,grade.luk);
    let count=0;
    for(const key of AFFIXES) {
      const n=safeInteger(raw[key],0,grade.maxAffix);
      if(n>0 && count<grade.affixes){instance[key]=n;count++;}
    }
    instance.attempts=Array.isArray(raw.attempts)?raw.attempts.slice(0,MAX_ATTEMPTS).map(validAttempt).filter(Boolean):[];
    // Never trust imported aggregate; recompute it from verified attempts.
    instance.power=instance.attempts.reduce((sum,a)=>sum+a.gain,0);
    return instance;
  }
  function salvageValue(instance) {
    const rarity=safeInteger(instance?.rarity,0,rarities.length-1);
    const points=Array.isArray(instance?.attempts)?instance.attempts.slice(0,MAX_ATTEMPTS).map(validAttempt).filter(Boolean).reduce((sum,a)=>sum+a.gain,0):0;
    return 2**rarity + Math.floor(points/8);
  }
  function collectionKey(instance) {
    return String(instance.id)+":"+safeInteger(instance.rarity,0,rarities.length-1);
  }
  return Object.freeze({rarities,scrolls,maxAttempts:MAX_ATTEMPTS,affixKeys:AFFIXES,rarityOdds,rollRarity,rollItem,
    starter,upgrade,rank,dropRank,dropScore,normalize,salvageValue,collectionKey});
})();
