/* Offline original dojo art, equipment accent layers and cosmetic titles.
 * These helpers affect rendering only; title progress never grants combat stats. */
window.MAPLE_APPEARANCE = (() => {
  "use strict";
  const count = n => typeof n === "number" && Number.isFinite(n) ? Math.max(0,Math.floor(n)) : 0;
  const catalog = s => Object.entries(s?.collection || {}).filter(([key,value])=>value===true&&/^[\w]+:[0-5]$/.test(key));
  const definitions = Object.freeze([
    ["adventurer","초보 모험가","#d9e8f3","모험 시작",1,()=>1],
    ["reborn","다시 피는 단풍","#c9e7b0","환생 1회",1,s=>count(s.rebirthCount)],
    ["traveler","천 번의 발자국","#a9e6e6","몬스터 1,000마리 처치",1000,s=>count(s.totalKills)],
    ["hunter","보스 토벌대","#ffcc88","보스 100마리 처치",100,s=>count(s.bossKills)],
    ["collector","단풍 수집가","#ddd0ff","장비·표창 도감 30종/등급",30,s=>catalog(s).length],
    ["legend","전설의 수집가","#9be7af","레전더리 장비·표창 도감 등록",1,s=>catalog(s).filter(([key])=>key.endsWith(":4")).length],
    ["mystic","미스틱의 주인","#ffc2e8","미스틱 장비·표창 도감 등록",1,s=>catalog(s).filter(([key])=>key.endsWith(":5")).length],
    ["dojo5","무릉 입문 사범","#f8d99b","무릉도장 5층 돌파",5,s=>count(s.bestFloor)],
    ["dojo15","무릉의 달인","#b8d4ff","무릉도장 15층 돌파",15,s=>count(s.bestFloor)],
    ["dojo30","무릉의 정점","#ffeba4","무릉도장 30층 돌파",30,s=>count(s.bestFloor)],
    ["rebirth10","불멸의 단풍","#f9c0ad","환생 10회",10,s=>count(s.rebirthCount)]
  ].map(Object.freeze));
  function titles(state={}) {
    return definitions.map(([id,name,color,description,target,measure])=>{
      const progress=Math.min(target,measure(state||{}));
      return {id,name,color,description,target,progress,unlocked:progress>=target};
    });
  }
  function selectedTitle(state) {
    const d=definitions.find(x=>x[0]===state?.titleId);
    if(!d) return null;
    const [id,name,color,description,target,measure]=d;
    const progress=Math.min(target,measure(state));
    return progress>=target ? {id,name,color,description,target,progress,unlocked:true} : null;
  }
  function normalizeTitle(state) { return selectedTitle(state)?.id || null; }

  // Architectural palettes change every five floors, with a separate gold challenge hall.
  const halls = Object.freeze([
    {name:"수련의 전각", wall:"#b97a50",paper:"#e4cf98",beam:"#603b2c",edge:"#a66a43",board:"#a86b41",dark:"#593422",sky:"#d3bdb1",mountain:"#829b89",flag:"#ac4833",trim:"#f4bd67"},
    {name:"청운의 전각", wall:"#76999d",paper:"#d0e3db",beam:"#3a5157",edge:"#63858a",board:"#a17a50",dark:"#454035",sky:"#b3d5dd",mountain:"#639b9f",flag:"#385d85",trim:"#d7dfb3"},
    {name:"월영의 전각", wall:"#71658d",paper:"#b9abd6",beam:"#3e314f",edge:"#7e698b",board:"#8b705d",dark:"#3f303f",sky:"#7593bd",mountain:"#526587",flag:"#76468a",trim:"#d6c2ff"},
    {name:"염화의 전각", wall:"#9e5850",paper:"#e9b78a",beam:"#4d2b32",edge:"#8c4c49",board:"#a57044",dark:"#532e2a",sky:"#dc9c86",mountain:"#866177",flag:"#ad342c",trim:"#ffe7a3"},
    {name:"황금의 전각", wall:"#c19a55",paper:"#efdfb4",beam:"#685037",edge:"#aa7c3a",board:"#a58149",dark:"#553b26",sky:"#ebcca0",mountain:"#829486",flag:"#a17b24",trim:"#ffed92"}
  ].map(Object.freeze));
  function dojoTheme(floor) {
    const safe=Math.max(1,count(floor));
    return halls[Math.min(halls.length-1,Math.floor((safe-1)/5))];
  }
  function rectangle(ctx,color,x,y,w,h) {
    ctx.fillStyle=color;
    ctx.fillRect(Math.round(x),Math.round(y),Math.max(0,Math.round(w)),Math.max(0,Math.round(h)));
  }
  function shape(ctx,color,points) {
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(Math.round(points[0]),Math.round(points[1]));
    for(let i=2;i<points.length;i+=2) ctx.lineTo(Math.round(points[i]),Math.round(points[i+1]));
    ctx.closePath();ctx.fill();
  }
  function paintHall(ctx,w,h,g,floor) {
    const p=dojoTheme(floor), s=Math.max(.6,Math.min(1.4,h/190)), cy=Math.round(g*.42);
    const box=(c,x,y,a,b)=>rectangle(ctx,c,x,y,a,b);
    box(p.wall,0,0,w,h);
    box(p.beam,0,0,w,24*s);
    box(p.dark,0,3*s,w,3*s);
    box(p.edge,0,16*s,w,2*s);
    for(let x=7*s;x<w;x+=37*s){
      box(p.edge,x,8*s,18*s,1*s);
      box(p.dark,x-4*s,11*s,11*s,1*s);
    }
    box(p.edge,0,24*s,w,4*s);
    // Broad hanging window bays: pale lattice framing with a layered mountain landscape.
    const bays=Math.max(2,Math.ceil(w/(160*s))), width=w/bays;
    const windowTop=38*s,windowBottom=g-21*s;
    for(let i=0;i<bays;i++) {
      const left=width*i+8*s, bw=width-16*s, wy=windowTop, wh=Math.max(20,windowBottom-wy);
      box(p.dark,left-3*s,wy-3*s,bw+6*s,wh+6*s);
      box(p.edge,left,wy,bw,wh);
      box(p.sky,left+4*s,wy+4*s,bw-8*s,wh-8*s);
      ctx.save();ctx.globalAlpha=.27;
      box(p.paper,left+bw*.09,wy+wh*.19,bw*.20,2*s);
      box(p.paper,left+bw*.13,wy+wh*.16,bw*.19,2*s);
      box(p.paper,left+bw*.68,wy+wh*.27,bw*.17,2*s);
      ctx.restore();
      const X=x=>left+4*s+(bw-8*s)*x,Y=y=>wy+4*s+(wh-8*s)*y;
      shape(ctx,p.paper,[X(0),Y(.57),X(.22),Y(.29),X(.31),Y(.43),X(.48),Y(.15),X(.66),Y(.52),X(.80),Y(.31),X(1),Y(.55),X(1),Y(1),X(0),Y(1)]);
      shape(ctx,p.mountain,[X(0),Y(.76),X(.16),Y(.62),X(.26),Y(.69),X(.45),Y(.43),X(.58),Y(.67),X(.77),Y(.52),X(1),Y(.79),X(1),Y(1),X(0),Y(1)]);
      box(p.edge,left+bw*.5-1*s,wy,3*s,wh);
      box(p.edge,left,wy+wh*.63,bw,3*s);
      box(p.beam,left,wy+wh-4*s,bw,4*s);
      box(p.trim,left+5*s,wy+wh-5*s,bw-10*s,1*s);
      // Finely inset panel beneath each window sill.
      box(p.beam,left-1*s,windowBottom+4*s,bw+2*s,Math.max(2,g-windowBottom-7*s));
      box(p.edge,left+3*s,windowBottom+7*s,bw-6*s,Math.max(1,g-windowBottom-13*s));
      box(p.beam,left+9*s,windowBottom+9*s,bw-18*s,1*s);
      box(p.trim,left+9*s,windowBottom+12*s,bw-18*s,1*s);
    }
    for(let i=0;i<=bays;i++){
      const x=width*i;
      box(p.dark,x-5*s,24*s,11*s,g-24*s);
      box(p.edge,x-3*s,29*s,4*s,g-40*s);
      box(p.beam,x-9*s,g-17*s,18*s,17*s);
      box(p.trim,x-8*s,g-18*s,16*s,2*s);
      box(p.dark,x-9*s,24*s,18*s,8*s);
    }
    // Hanging scrolls at the outer windows; keep the combat area low contrast.
    for(const x of [w*.16,w*.84]){
      const top=32*s,fw=13*s,fh=Math.max(24,g*.32);
      box(p.dark,x-fw*.6,top,fw*1.2,4*s);
      box(p.flag,x-fw/2,top+3*s,fw,fh);
      box(p.trim,x-fw/2+2*s,top+6*s,1*s,fh-6*s);
      box(p.trim,x+fw/2-3*s,top+6*s,1*s,fh-6*s);
      shape(ctx,p.flag,[x-fw/2,top+fh,x+fw/2,top+fh,x,top+fh+7*s]);
      box(p.trim,x-2*s,top+fh*.46,4*s,6*s);
    }
    // Lanterns in each outer bay. Tiny hanging ornaments are kept above the combat sprites.
    for(const x of [w*.33,w*.79]){
      const ly=28*s;
      box(p.dark,x-1*s,ly-6*s,2*s,7*s);
      box(p.dark,x-8*s,ly,16*s,4*s);
      shape(ctx,p.flag,[x-6*s,ly+4*s,x+6*s,ly+4*s,x+9*s,ly+9*s,x+8*s,ly+15*s,x-8*s,ly+15*s,x-9*s,ly+9*s]);
      box(p.trim,x-3*s,ly+5*s,1*s,10*s);
      box(p.trim,x+3*s,ly+5*s,1*s,10*s);
      box(p.dark,x-7*s,ly+15*s,14*s,2*s);
      box(p.trim,x-1*s,ly+17*s,2*s,5*s);
    }
    // A carved name plaque above the fight, split framing and center characters.
    const plaqueW=Math.min(w*.48,155*s),plaqueH=36*s,px=w*.57-plaqueW/2,py=Math.max(25*s,cy-25*s);
    box(p.dark,px-3*s,py-3*s,plaqueW+6*s,plaqueH+6*s);
    box(p.trim,px,py,plaqueW,plaqueH);
    box(p.beam,px+3*s,py+3*s,plaqueW-6*s,plaqueH-6*s);
    box(p.edge,px+5*s,py+5*s,plaqueW-10*s,2*s);
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="bold "+Math.max(9,Math.round(9*s))+"px sans-serif";ctx.fillStyle=p.paper;
    ctx.fillText(p.name,px+plaqueW/2,py+plaqueH*.29,plaqueW-8*s);
    ctx.font="bold "+Math.max(11,Math.round(12*s))+"px sans-serif";ctx.fillStyle=p.trim;
    ctx.fillText("武陵 · "+Math.max(1,count(floor))+"층",px+plaqueW/2,py+plaqueH*.72,plaqueW-8*s);
    // Floorboards on a raised platform; its walk edge exactly matches groundY.
    box(p.dark,0,g-2*s,w,h-g+2*s);
    box(p.trim,0,g-4*s,w,3*s);
    box(p.board,0,g+1*s,w,Math.min(h-g,12*s));
    box(p.edge,0,g+12*s,w,h-g-12*s);
    box(p.dark,0,g+12*s,w,2*s);
    const plank=Math.max(26,50*s);
    for(let x=-plank;x<w+plank;x+=plank){
      box(p.beam,x,g+1*s,2*s,11*s);
      box(p.beam,x+plank/2,g+16*s,2*s,Math.max(0,h-g-18*s));
      box(p.trim,x+3*s,g+3*s,plank-7*s,1*s);
    }
    box(p.dark,0,h-3*s,w,3*s);
  }
  let hallCache=null;
  function drawDojo(ctx,w,h,g,floor) {
    if(!(w>0&&h>0&&g>0))return false;
    w=Math.round(w);h=Math.round(h);g=Math.round(g);floor=Math.max(1,count(floor));
    const key=[w,h,g,floor].join("/");
    if(typeof document!=="undefined"){
      if(!hallCache||hallCache.key!==key){
        const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
        const c=canvas.getContext("2d");paintHall(c,w,h,g,floor);hallCache={key,canvas};
      }
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(hallCache.canvas,0,0);ctx.restore();
    } else {ctx.save();paintHall(ctx,w,h,g,floor);ctx.restore();}
    return true;
  }

  // Actual game sprites are pre-composited. Dye selected regions of the existing sprite
  // without losing its hand-drawn outlines, shading, eyes or original animation frames.
  const gearColors = Object.freeze({
    "1002109":"#6ba34c","1002026":"#b68e50","1002357":"#c69155","1050100":"#648dc9","1050018":"#7bbad9",
    "1050064":"#53536d","1050092":"#39836d","1082149":"#b28a58","1102041":"#e688a6","1102084":"#dfa6d2",
    "field_0":"#b6d0d4","field_1":"#cfaa78","field_2":"#51b76f","field_3":"#898be7","field_4":"#a18bca",
    "field_5":"#aeeeff","field_6":"#65447c","field_7":"#e66f5b","field_8":"#e9b83e",
    "1472007":"#698ca7","1472030":"#d26949","1472032":"#dbb05b","1472021":"#535570","1472055":"#c7bb69",
    "1472029":"#736c98","1472031":"#679182","1472033":"#8da8bb","1472053":"#cd6855","1472052":"#b58be3"
  });
  const auraColors=["#aab7ca","#73baff","#c395ff","#ffe29b","#a8f5a7","#ffafe6"];
  const colorFor=i=>gearColors[i?.id]||auraColors[Math.min(5,count(i?.rarity))];
  const showItem=i=>i&&(!["1302000","1312004","1472000","2070000"].includes(i.id)||count(i.rarity)>0||count(i.power)>0);
  function highestRarity(equipment) {return Math.min(5,Math.max(0,...Object.values(equipment||{}).map(i=>count(i?.rarity))));}
  function equipmentKey(equipment={}) {
    return ["hat","robe","glove","cape","weapon"].map(slot=>{
      const i=equipment[slot];return showItem(i)?slot+":"+i.id+":"+count(i.rarity):"-";
    }).join("|");
  }
  function rgb(hex) {return [1,3,5].map(n=>parseInt(hex.slice(n,n+2),16));}
  const overlayCache=new WeakMap();
  // Frame anchors of the bundled classic sprite sheets, relative to their foot origin.
  function anchors(sheet,frame,jobTier){
    const f=Math.min(sheet.frames-1,Math.max(0,Math.floor(frame)%sheet.frames)),swing=sheet.frames===3&&sheet.fw>=70;
    const hx=swing?[-7,-8,-35][f]:-2;
    const yShift=swing?[4,0,5][f]:0;
    const cutoff=jobTier===2?-45:jobTier>=3?-41:jobTier===1?-45:-53;
    return {f,swing,hx,yShift,hatBottom:cutoff+yShift,torsoX:swing?[2,-5,-21][f]:-2};
  }
  function recoloredOverlay(sheet,frame,jobTier,equipment,anchor){
    if(typeof document==="undefined"||!sheet.img?.complete||!sheet.img.naturalWidth)return null;
    let cache=overlayCache.get(sheet.img);
    if(!cache){cache=new Map();overlayCache.set(sheet.img,cache);}
    const key=jobTier+"/"+anchor.f+"/"+equipmentKey(equipment);
    if(cache.has(key))return cache.get(key);
    if(cache.size>=18)cache.delete(cache.keys().next().value);
    const canvas=document.createElement("canvas");canvas.width=sheet.fw;canvas.height=sheet.fh;
    const c=canvas.getContext("2d",{willReadFrequently:true});
    try {
      c.drawImage(sheet.img,anchor.f*sheet.fw,0,sheet.fw,sheet.fh,0,0,sheet.fw,sheet.fh);
      const image=c.getImageData(0,0,sheet.fw,sheet.fh),pixels=image.data;
      const shades={};
      for(const slot of ["hat","robe","glove","cape","weapon"])if(showItem(equipment[slot]))shades[slot]=rgb(colorFor(equipment[slot]));
      for(let y=0;y<sheet.fh;y++)for(let x=0;x<sheet.fw;x++){
        const o=(y*sheet.fw+x)*4,a=pixels[o+3];if(!a)continue;
        const [r,g,b]=[pixels[o],pixels[o+1],pixels[o+2]],rx=x-sheet.ax,ry=y-sheet.ay;
        const skin=r>g+7&&g>b+8&&r>145&&g>100&&b>65&&(r-b)<125;
        const pink=r>120&&b>g+35&&r>g+35;
        const inFace=ry>anchor.hatBottom-1&&ry<(-28+anchor.yShift)&&Math.abs(rx-anchor.hx)<=24;
        let target=null;
        if(shades.hat&&jobTier>0&&ry<=anchor.hatBottom&&Math.abs(rx-anchor.hx)<38&&
           !(skin&&jobTier<3&&ry>anchor.hatBottom-3))target=shades.hat;
        else if(!inFace&&shades.cape&&jobTier>=3&&pink&&ry>=-34)target=shades.cape;
        else if(!inFace&&shades.robe&&ry>-31+anchor.yShift&&ry<-8&&Math.abs(rx-anchor.torsoX)<=11&&!skin)target=shades.robe;
        else if(!inFace&&shades.weapon&&ry>-35&&ry<-5&&Math.abs(rx-anchor.torsoX)>9&&!skin&&!pink)target=shades.weapon;
        else if(!inFace&&shades.glove&&ry>-28&&ry<-13&&Math.abs(rx-anchor.torsoX)>=6&&!skin)target=shades.glove;
        if(!target){pixels[o+3]=0;continue;}
        const lum=(r*.25+g*.55+b*.20)/255;
        if(lum<.12){pixels[o+3]=0;continue;}
        const shine=Math.max(0,lum-.64)*.85;
        for(let n=0;n<3;n++){
          const tone=target[n]*(.32+lum*.95)+255*shine;
          pixels[o+n]=Math.max(0,Math.min(255,Math.round(tone*.90+pixels[o+n]*.10)));
        }
      }
      c.putImageData(image,0,0);cache.set(key,canvas);return canvas;
    } catch(_){return null;}
  }
  function drawEquipment(ctx,options,layer="front"){
    const {x,y,scale,sheet,frame=0,facing=1,alpha=1,jobTier=0,equipment={},title=null}=options||{};
    if(!sheet||!Number.isFinite(x)||!Number.isFinite(y)||!(scale>0))return;
    const A=anchors(sheet,frame,jobTier), flip=facing>0?-1:1;
    const top=highestRarity(equipment);
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    if(layer==="behind"){
      if(top>=3){
        // Pixel-like floor rim. Not another full body effect; combat sprites stay readable.
        ctx.globalAlpha=.5*alpha;ctx.strokeStyle=auraColors[top];ctx.lineWidth=1.6;
        ctx.beginPath();ctx.ellipse(0,-2,22*scale,5*scale,0,0,Math.PI*2);ctx.stroke();
        if(top>=4){ctx.globalAlpha=.28*alpha;ctx.beginPath();ctx.ellipse(0,-2,28*scale,7*scale,0,0,Math.PI*2);ctx.stroke();}
      }
      ctx.scale(scale*flip,scale);ctx.globalAlpha=alpha;
      if(showItem(equipment.cape)){
        const base=colorFor(equipment.cape),cx=A.torsoX+7,cy=-29+A.yShift;
        const flare=A.swing?13:7;
        shape(ctx,"#2c2438",[cx-2,cy-1,cx+6,cy-1,cx+flare+6,cy+22,cx+flare,cy+26,cx-3,cy+21]);
        shape(ctx,base,[cx,cy,cx+5,cy+1,cx+flare+4,cy+21,cx+flare-1,cy+23,cx-1,cy+19]);
        shape(ctx,"#ffffff55",[cx+3,cy+2,cx+4,cy+5,cx+flare,cy+21,cx+flare-2,cy+19]);
      }
    } else if(layer==="front"){
      ctx.scale(scale*flip,scale);ctx.globalAlpha=alpha;
      if(Object.values(equipment).some(showItem)){
        const overlay=recoloredOverlay(sheet,frame,jobTier,equipment,A);
        if(overlay){ctx.imageSmoothingEnabled=false;ctx.drawImage(overlay,-sheet.ax,-sheet.ay);}
      }
      if(showItem(equipment.hat)){
        const color=colorFor(equipment.hat),cx=A.hx,hy=(jobTier>=3?-59:jobTier===2?-58:jobTier===1?-57:-58)+A.yShift;
        if(!jobTier){
          // The beginner sprite has bare hair; render a small cap aligned to the head.
          shape(ctx,"#25323a",[cx-19,hy+4,cx-14,hy-8,cx+13,hy-8,cx+18,hy+4,cx+21,hy+7,cx-22,hy+7]);
          shape(ctx,color,[cx-16,hy+3,cx-12,hy-6,cx+11,hy-6,cx+16,hy+3,cx+19,hy+5,cx-19,hy+5]);
        } else {
          // Different badges supplement the dyed hat silhouette.
          const type=equipment.hat.id;
          if(type==="field_0"){
            rectangle(ctx,"#334652",cx-11,hy-4,22,6);
            rectangle(ctx,color,cx-10,hy-4,20,4);
            rectangle(ctx,"#eff7f8",cx-4,hy-6,8,2);
          }else if(type==="field_8"||type==="1002357"){
            shape(ctx,"#4a3629",[cx-5,hy,cx,hy-9,cx+5,hy,cx,hy+7]);
            shape(ctx,"#fbe5a1",[cx-3,hy,cx,hy-6,cx+3,hy,cx,hy+4]);
          }else if(type==="1002109"){
            rectangle(ctx,"#ecf2b5",cx-4,hy-1,8,2);
          }else {
            rectangle(ctx,"#5a3d29",cx-5,hy,10,3);rectangle(ctx,"#e1ca7c",cx-3,hy,6,1);
          }
        }
      }
      if(showItem(equipment.glove)){
        // A visibly coloured sleeve cuff; actual attack pose is retained beneath it.
        const cx=A.torsoX+6,cy=-18+A.yShift;
        rectangle(ctx,"#402f3b",cx,cy,5,5); rectangle(ctx,colorFor(equipment.glove),cx,cy,4,3);
      }
      if(top>=4){
        ctx.globalAlpha=.85*alpha;
        const c=auraColors[top];
        const star=(sx,sy)=>{rectangle(ctx,c,sx-3,sy,7,1);rectangle(ctx,c,sx,sy-3,1,7);};
        star(-24,-26);star(25,-42);
        if(top===5)star(22,-68);
      }
      // Flip back for upright Korean lettering. Tiny title plate sits over the feet, never above the hat.
      if(title?.unlocked&&typeof title.name==="string"){
        ctx.scale(flip,1);
        ctx.globalAlpha=.95*alpha;ctx.font="bold "+Math.max(9,Math.round(10/Math.max(.7,scale)))+"px sans-serif";
        ctx.textAlign="center";ctx.textBaseline="middle";
        const tw=Math.min(120/scale,Math.max(40,ctx.measureText(title.name).width+12));
        rectangle(ctx,"#1e283be8",-tw/2,2,tw,13);
        rectangle(ctx,title.color||"#ffe5a3",-tw/2,2,tw,1);
        rectangle(ctx,title.color||"#ffe5a3",-tw/2,14,tw,1);
        ctx.fillStyle=title.color||"#ffe5a3";ctx.fillText(title.name,0,8.5,tw-6);
      }
    }
    ctx.restore();
  }
  return Object.freeze({titles,selectedTitle,normalizeTitle,dojoTheme,drawDojo,drawEquipment,equipmentKey,highestRarity});
})();
