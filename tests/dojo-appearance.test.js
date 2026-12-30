const {test}=require("node:test");
const assert=require("node:assert/strict");
global.window={};require("../src/dojo-appearance.js");
const A=window.MAPLE_APPEARANCE;

test("dojo hall evolves every fifth new floor and remains bounded",()=>{
  assert.equal(A.dojoTheme(0),A.dojoTheme(1));
  for(const floor of [1,6,11,16,21]){
    assert.equal(A.dojoTheme(floor),A.dojoTheme(floor+4));
    if(floor>1)assert.notEqual(A.dojoTheme(floor-1),A.dojoTheme(floor));
  }
  assert.equal(A.dojoTheme(100000),A.dojoTheme(21));
  assert.equal(A.dojoTheme(NaN),A.dojoTheme(1));
});

test("cosmetic titles progress from real permanent records and normalize invalid selections",()=>{
  assert.equal(A.normalizeTitle({titleId:"mystic"}),null);
  assert.equal(A.normalizeTitle({titleId:"<img src=bad>"}),null);
  assert.equal(A.normalizeTitle({titleId:"adventurer"}),"adventurer");
  const player={titleId:"dojo15",bestFloor:14,rebirthCount:10,bossKills:51,
    collection:{"field_0:5":true,"2070000:4":true,"fake:5":false,"foo:500":true}};
  const before=JSON.stringify(player);
  const list=A.titles(player);
  assert.equal(list.find(t=>t.id==="dojo15").progress,14);
  assert.equal(list.find(t=>t.id==="dojo15").unlocked,false);
  assert.equal(list.find(t=>t.id==="dojo5").unlocked,true);
  assert.equal(list.find(t=>t.id==="legend").unlocked,true);
  assert.equal(list.find(t=>t.id==="mystic").unlocked,true);
  assert.equal(list.find(t=>t.id==="collector").progress,2);
  assert.equal(list.find(t=>t.id==="rebirth10").unlocked,true);
  assert.equal(list.find(t=>t.id==="hunter").unlocked,false);
  assert.equal(A.normalizeTitle(player),null);
  assert.equal(JSON.stringify(player),before);
  player.bestFloor=15;
  assert.equal(A.normalizeTitle(player),"dojo15");
  assert.equal(A.selectedTitle(player).name,"무릉의 달인");
});

test("appearance keys differentiate same-slot item IDs/rarity but ignore independent stats",()=>{
  assert.equal(A.equipmentKey({weapon:{id:"1302000",rarity:0}}),A.equipmentKey({}));
  assert.notEqual(A.equipmentKey({cape:{id:"field_2",rarity:0}}),A.equipmentKey({cape:{id:"field_5",rarity:0}}));
  assert.notEqual(A.equipmentKey({hat:{id:"field_0",rarity:1}}),A.equipmentKey({hat:{id:"field_0",rarity:2}}));
  assert.equal(A.equipmentKey({hat:{id:"field_0",rarity:2,att:1}}),A.equipmentKey({hat:{id:"field_0",rarity:2,att:5}}));
  assert.equal(A.highestRarity({star:{rarity:5},weapon:{rarity:1}}),5);
  assert.equal(A.highestRarity({weapon:{rarity:100}}),5);
  assert.equal(A.highestRarity({}),0);
});

function context(){
  const calls=[];const api={calls,stack:0,measureText:s=>({width:s.length*6})};
  for(const n of ["fillRect","beginPath","moveTo","lineTo","closePath","fill","ellipse","stroke","fillText","drawImage","scale","translate"])api[n]=(...args)=>{calls.push([n,...args]);};
  api.save=()=>api.stack++;api.restore=()=>api.stack--;
  return api;
}
test("canvas draws unique floor plaque and fits narrow viewport without changing state",()=>{
  for(const w of [320,430,1360]){
    const ctx=context();
    assert.equal(A.drawDojo(ctx,w,225,185,6),true);
    assert.equal(ctx.stack,0);
    assert.ok(ctx.calls.some(c=>c[0]==="fillText"&&c[1]==="武陵 · 6층"));
    assert.ok(ctx.calls.every(c=>c.slice(1).filter(x=>typeof x==="number").every(Number.isFinite)));
  }
});

test("equipment layers draw rarity, cape, glove and upright title; preserve context stack",()=>{
  const ctx=context();
  const options={sheet:{fw:64,fh:69,frames:2,ax:34,ay:69},frame:0,facing:1,x:80,y:185,scale:1,jobTier:2,
    equipment:{hat:{id:"field_0",rarity:5},cape:{id:"field_5",rarity:4},glove:{id:"field_3",rarity:3}},
    title:A.selectedTitle({bestFloor:30,titleId:"dojo30"})};
  const before=JSON.stringify(options);
  A.drawEquipment(ctx,options,"behind");A.drawEquipment(ctx,options,"front");
  assert.ok(ctx.calls.some(c=>c[0]==="ellipse"));
  assert.ok(ctx.calls.some(c=>c[0]==="fillText"&&c[1]==="무릉의 정점"));
  assert.equal(ctx.stack,0);
  assert.equal(JSON.stringify(options),before);
});
