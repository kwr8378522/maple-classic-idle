const { test } = require("node:test");
const assert = require("node:assert/strict");
global.window={};
require("../src/world-chat.js");
const C=window.MAPLE_CHAT;
test("1000+ unique materialized Korean NPC presets and several personas",()=>{
  assert.ok(C.presetCount>=1000);
  assert.equal(C.presetCount,new Set(C.presets.map(p=>p.text)).size);
  assert.ok(C.cast.length>=6);
  assert.ok(C.presets.some(p=>p.kind==="grump"));
  assert.ok(C.presets.some(p=>p.kind==="newbie"));
  assert.ok(C.presets.some(p=>p.kind==="helper"));
  assert.ok(C.presets.some(p=>p.topic==="item"));
  assert.ok(C.presets.some(p=>p.topic==="map"));
  assert.ok(C.presets.every(p=>!p.text.includes("{x}")&&p.text.length>6));
});
test("nickname permits Korean/ASCII/digits/underscore but never HTML",()=>{
  for(const name of ["우룡","Emong42","별빛_1","  모험가  "])assert.ok(C.normalizeNickname(name));
  for(const name of ["","a","1234567890123","<img src=x>","닉 네 임","hello\n<script>","🌲나무"])assert.equal(C.normalizeNickname(name),"");
  assert.equal(C.normalizeNickname("  모험가  "),"모험가");
});

test("top 1% drop rolls trigger congratulations even on ordinary rarity",()=>{
  assert.equal(C.shouldCelebrateLoot("일반",false),false);
  assert.equal(C.shouldCelebrateLoot("레어",true),true);
  assert.equal(C.shouldCelebrateLoot("일반",true),true);
  assert.equal(C.shouldCelebrateLoot("미스틱"),true);
  assert.equal(C.shouldCelebrateLoot("legendary"),true);
});
