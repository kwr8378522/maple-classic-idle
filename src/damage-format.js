/* Exact East Asian 10,000-place grouping; no fractional truncation. */
window.MAPLE_DAMAGE = (() => {
  "use strict";
  function format(value,mode="full") {
    let n=Number(value);
    if(!Number.isFinite(n)||n<0)return "0";
    n=Math.floor(n);
    if(n<10000)return String(n);
    // BigInt avoids scientific notation and repeated floating division for huge hits.
    const units=["","만","억","조","경","해","자","양","구","간","정","재","극"];
    let big=BigInt(n),part=0,out="";
    // Only floating combat labels opt into abridgment. Truncate, never
    // round or modify the actual damage value; preserve empty place groups.
    if(mode!=="full"&&big>=100000000n){
      let lead=big,power=1n;
      while(lead>=10000n){lead/=10000n;power*=10000n;}
      const cutoff=mode==="minimal"?power:power/10000n;
      big=big/cutoff*cutoff;
    }
    while(big>0n && part<units.length){
      const digit=big%10000n;
      if(digit)out=String(digit)+units[part]+out;
      big/=10000n;part++;
    }
    return big>0n?n.toExponential(2):out||"0";
  }
  // Center the actual ink, not the transparent sprite rectangles. Offsets
  // are in native logical pixels, before the single scale for this label.
  function measure(str,atlas) {
    if(!atlas||!str)return null;
    let x=0,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    const glyphs=[];
    for(let i=0;i<str.length;i++){
      const ch=str[i],g=atlas.glyphs[ch];
      if(!g)return null;
      if(i)x+=atlas.pairs[str[i-1]+ch];
      left=Math.min(left,x+g.left);right=Math.max(right,x+g.right);
      top=Math.min(top,g.top);bottom=Math.max(bottom,g.bottom);
      glyphs.push({ch,x,y:g.y});
    }
    const center=(left+right)/2;
    for(const g of glyphs){g.x-=center;g.y-=bottom;}
    return {glyphs,width:right-left,height:bottom-top};
  }
  // Choose the closest strictly free baseline, not a multiple of the current
  // label's height. Differently sized crits and Korean strings nest closely.
  function place(entries,width,minY,maxY) {
    const used=[],result=new Map(),gap=1.25;
    for(const e of entries){
      const w=Math.min(Math.max(1,width-8),e.width),h=e.height;
      const x=Math.max(w/2+4,Math.min(width-w/2-4,e.x));
      const base=Math.max(minY,Math.min(maxY,e.y));
      const l=x-w/2,r=x+w/2,neighbors=used.filter(b=>l<b.right+1&&r+1>b.left);
      const candidates=[base,minY,maxY];
      for(const b of neighbors)candidates.push(b.top-gap,b.bottom+gap+h);
      candidates.sort((a,b)=>Math.abs(a-base)-Math.abs(b-base)||a-b);
      for(const y of candidates){
        if(y<minY||y>maxY||neighbors.some(b=>y>b.top-gap+.001&&y-h<b.bottom+gap-.001))continue;
        const box={x,y,left:l,right:r,top:y-h,bottom:y};
        result.set(e.key,box);used.push(box);break;
      }
    }
    return result;
  }
  return Object.freeze({format,measure,place,popup:(n,mode)=>format(n,mode==="minimal"||mode==="full"?mode:"brief")});
})();
