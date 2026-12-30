const test=require('node:test'), assert=require('node:assert/strict');
global.window={};require('../src/damage-format.js');
const f=window.MAPLE_DAMAGE.format;
test('damage uses exact Korean myriads, not decimal abbreviations',()=>{
 for(const [n,s] of [[0,'0'],[9999,'9999'],[10000,'1만'],[31125,'3만1125'],[156789887,'1억5678만9887'],[100010001,'1억1만1'],[100000000,'1억'],[12345678901234,'12조3456억7890만1234'],[1e16,'1경'],[NaN,'0'],[-1,'0']])assert.equal(f(n),s);
});

test('large damage placement never overlaps across nearby enemies',()=>{
 const p=window.MAPLE_DAMAGE.place(Array.from({length:18},(_,i)=>({key:i,x:200+i%2*8,y:120,width:104,height:23})),320,35,170);
 assert(p.has(0));assert(p.size<18);const boxes=[...p.values()];
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top);}
});

test('all three original damage palettes have matching embedded Korean units',()=>{
 require('../src/damage-units.js');
 const palettes=window.MAPLE_DAMAGE_UNITS;
 for(const set of ['NoRed0','NoCri0','NoViolet0']){
   const p=palettes[set];
   for(const symbol of '만억조경해자양구간정재극'){
     assert(p[symbol].src.startsWith('data:image/png;base64,'));
     assert(p[symbol].w>=25 && p[symbol].h>=28);
   }
 }
});

test('HD glyphs have 4x native pixels for digits and Hangul in every palette',()=>{
 require('../src/damage-hd.js');
 for(const set of ['NoRed0','NoCri0','NoViolet0']){
   for(const symbol of '0123456789만억조경해자양구간정재극'){
     const g=window.MAPLE_DAMAGE_HD[set][symbol],png=Buffer.from(g.src.split(',')[1],'base64');
     assert(g.hd);assert.equal(png.readUInt32BE(16),g.w*4);assert.equal(png.readUInt32BE(20),g.h*4);
   }
 }
});

test('classic Hangul glyphs are 2x rather than HD density',()=>{
 require('../src/damage-classic-units.js');
 for(const set of ['NoRed0','NoCri0','NoViolet0'])for(const ch of '만억조경해자양구간정재극'){
  const g=window.MAPLE_DAMAGE_CLASSIC_UNITS[set][ch],png=Buffer.from(g.src.split(',')[1],'base64');
  assert.equal(png.readUInt32BE(16),g.w*2);assert.equal(png.readUInt32BE(20),g.h*2);
 }
});
