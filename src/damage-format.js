/* Exact East Asian 10,000-place grouping; no fractional truncation. */
window.MAPLE_DAMAGE = (() => {
  "use strict";
  function format(value) {
    let n=Number(value);
    if(!Number.isFinite(n)||n<0)return "0";
    n=Math.floor(n);
    if(n<10000)return String(n);
    // BigInt avoids scientific notation and repeated floating division for huge hits.
    const units=["","만","억","조","경","해","자","양","구","간","정","재","극"];
    let big=BigInt(n),part=0,out="";
    while(big>0n && part<units.length){
      const digit=big%10000n;
      if(digit)out=String(digit)+units[part]+out;
      big/=10000n;part++;
    }
    return big>0n?n.toExponential(2):out||"0";
  }
  // The newest numbers keep their natural position. Older numbers use a free
  // nearby vertical lane, or are omitted if every lane is occupied.
  function place(entries,width,minY,maxY) {
    const used=[],result=new Map();
    const collide=(a,b)=>a.left<b.right+3&&a.right+3>b.left&&a.top<b.bottom+2&&a.bottom+2>b.top;
    for(const e of entries){
      const w=Math.min(width-8,e.width),h=e.height, x=Math.max(w/2+4,Math.min(width-w/2-4,e.x));
      const base=Math.max(minY,Math.min(maxY,e.y));
      let accepted=null;
      for(const offset of [0,-1,1,-2,2,-3,3,-4,4,-5,5]){
        const y=base+offset*(h+3);if(y<minY||y>maxY)continue;
        const box={x,y,left:x-w/2,right:x+w/2,top:y-h,bottom:y};
        if(!used.some(other=>collide(box,other))){accepted=box;break;}
      }
      if(accepted){used.push(accepted);result.set(e.key,accepted);}
    }
    return result;
  }
  return Object.freeze({format,place});
})();
