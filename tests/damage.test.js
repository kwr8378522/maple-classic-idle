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

test('measured ink is centered and scaled to a shared bottom, including sparse Korean groups',()=>{
 require('../src/damage-spacing.js');
 for(const quality of Object.values(window.MAPLE_DAMAGE_SPACING))for(const atlas of Object.values(quality)){
  for(const text of ['1','만','억','3만1125','1억5678만9887','1억1만1','1111만1111','8888만8888']){
   const run=window.MAPLE_DAMAGE.measure(text,atlas);
   const actual=run.glyphs.map(({ch,x,y})=>{const g=atlas.glyphs[ch];return [x+g.left,x+g.right,y-g.y+g.top,y-g.y+g.bottom]});
   for(const [idx,val,fn] of [[0,-run.width/2,Math.min],[1,run.width/2,Math.max],[2,-run.height,Math.min],[3,0,Math.max]]){
    assert(Math.abs(fn(...actual.map(r=>r[idx]))-val)<1e-6);
   }
   assert(run.glyphs.every(g=>Number.isFinite(g.x)&&Number.isFinite(g.y)));
  }
 }
});
test('different height hits are packed on adjacent baselines without a vacant line',()=>{
 const boxes=window.MAPLE_DAMAGE.place([{key:'a',x:110,y:130,width:104,height:20},{key:'b',x:110,y:124,width:93,height:25},{key:'c',x:250,y:130,width:45,height:15}],320,30,160);
 assert.strictEqual(boxes.get('c').bottom,130);
 const gap=boxes.get('a').top-boxes.get('b').bottom;assert(gap>=1&&gap<=2);
});

test('Korean unit color bodies retain at least 85% of the digit height in each skin',()=>{
 require('../src/damage-spacing.js');
 for(const quality of Object.values(window.MAPLE_DAMAGE_SPACING))for(const atlas of Object.values(quality)){
  const heights=Array.from('0123456789',ch=>atlas.glyphs[ch].fillHeight).sort((a,b)=>a-b);
  const baseline=(heights[4]+heights[5])/2;
  for(const ch of '만억조경해자양구간정재극'){
   const ratio=atlas.glyphs[ch].fillHeight/baseline;
   assert(ratio>=.85&&ratio<=1.06,ch+': '+ratio);
  }
 }
});

test('Hangul unit bodies keep the native glyph proportions rather than horizontal squeeze',()=>{
 require('../src/damage-spacing.js');
 // Noto Sans CJK Bold's stroked mask has width/height of about .91 for
 // 만 and .84 for 억. Allow only raster quantization at the output size.
 for(const quality of Object.values(window.MAPLE_DAMAGE_SPACING))for(const atlas of Object.values(quality)){
  for(const [ch,min,max] of [['만',.875,.955],['억',.795,.885]]){
   const g=atlas.glyphs[ch],r=g.fillWidth/g.fillHeight;
   assert(r>=min&&r<=max,ch+': '+r);
  }
 }
});

test('only floating combat text may truncate lower units while recorded values remain exact',()=>{
 const {popup,format}=window.MAPLE_DAMAGE;
 for(const [n,brief,min,full] of [
  [9999,'9999','9999','9999'],
  [31125,'3만1125','3만1125','3만1125'],
  [99999999,'9999만9999','9999만9999','9999만9999'],
  [156789887,'1억5678만','1억','1억5678만9887'],
  [100000001,'1억','1억','1억1'],
  [12345678901234,'12조3456억','12조','12조3456억7890만1234'],
  [1000000010000,'1조','1조','1조1만'],
  [1e16,'1경','1경','1경']]){
  assert.equal(popup(n),brief);
  assert.equal(popup(n,"minimal"),min);
  assert.equal(popup(n,"full"),full);
  assert.equal(format(n),full);
 }
});
