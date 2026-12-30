#!/usr/bin/env python3
"""Compute optical ink bounds and pair kerning from the bundled damage sprites.
No external assets; uses each image's visible/colored pixels, not nominal width.
"""
from pathlib import Path
from PIL import Image
import base64,io,json
import numpy as np

BASE=Path(__file__).resolve().parents[1]
raw=json.loads((BASE/'index.html').read_text().split('<script>window.__MAPLE_ASSETS__=',1)[1].split(';</script>',1)[0])['damage']
def module(name):
 return json.loads((BASE/'src'/name).read_text().split(' = ',1)[1].rstrip().rstrip(';'))
units=module('damage-classic-units.js');hd=module('damage-hd.js')
chars='0123456789만억조경해자양구간정재극'
sets=('NoRed0','NoCri0','NoViolet0')
def glyph_image(quality,style,ch):
 if quality=='retro' and ch.isdigit():
  source=raw[style.replace('0','1')][ch]
  return source,source['w']*.87,source['h']*.87
 source=(hd if quality=='hd' else units)[style][ch]
 return source,source['w'],source['h']
def profile(quality,style,ch):
 item,w,h=glyph_image(quality,style,ch)
 a=np.array(Image.open(io.BytesIO(base64.b64decode(item['src'].split(',')[1]))).convert('RGBA'))
 v=a[:,:,:3].astype(int)
 fill=(v.max(2)-v.min(2)>55)&(a[:,:,3]>125)&(v.max(2)>130)
 ink=a[:,:,3]>100
 strong=a[:,:,3]>180
 ys,xs=np.where(fill)
 ya,xa=np.where(ink)
 if not len(xs):raise ValueError((quality,style,ch))
 sx=w/a.shape[1];sy=h/a.shape[0]
 bottom=(ys.max()+1)*sy
 # Colored baselines are aligned; unit symbols retain their slightly smaller height.
 y0=-bottom
 def row(m,y):
  py=int(np.floor((y-y0)/sy))
  if not 0<=py<a.shape[0]:return None
  ix=np.flatnonzero(m[py])
  return None if not len(ix) else (ix.min()*sx,(ix.max()+1)*sx)
 metrics={'left':round(xa.min()*sx,3),'right':round((xa.max()+1)*sx,3),'top':round(ya.min()*sy+y0,3),'bottom':round((ya.max()+1)*sy+y0,3),'y':round(y0,3),'fillWidth':round((xs.max()-xs.min()+1)*sx,3),'fillHeight':round((ys.max()-ys.min()+1)*sy,3)}
 return metrics,lambda y:row(fill,y),lambda y:row(strong,y)

def kern(a,b,unit_pair=False):
 ma,af,aa=a;mb,bf,ba=b
 # Tight, readable spacing: let the outer outlines touch, but never
 # cover the other glyph's colored body. Sample the actual silhouette
 # rather than the whole image's transparent padding.
 advance=0.0
 for y in np.arange(min(ma['top'],mb['top']),max(ma['bottom'],mb['bottom']),.2):
  fa,fb,sa,sb=af(y),bf(y),aa(y),ba(y)
  if fa and fb:advance=max(advance,fa[1]-fb[0]+.85)
  if fa and sb:advance=max(advance,fa[1]-sb[0]+(.10 if unit_pair else -1.15))
  if sa and fb:advance=max(advance,sa[1]-fb[0]+(.10 if unit_pair else -1.15))
 # Avoid strange interlocking on two narrow shapes.
 return round(max(advance,ma['fillWidth']*.68,6),2)
out={}
for q in ['retro','hd']:
 out[q]={}
 for style in sets:
  glyphs={c:profile(q,style,c) for c in chars}
  out[q][style]={'glyphs':{c:x[0] for c,x in glyphs.items()},'pairs':{a+b:kern(glyphs[a],glyphs[b],not(a.isdigit() and b.isdigit())) for a in chars for b in chars}}
  for sample in ['5만7742','1억5678만9887','1111만1111','8888만8888','9억1만1']:
   old=sum(glyph_image(q,style,c)[1]-(2 if not c.isdigit() else 3) for c in sample[:-1])+glyph_image(q,style,sample[-1])[1]
   p=out[q][style]['pairs'];g=out[q][style]['glyphs'];width=sum(p[a+b] for a,b in zip(sample,sample[1:]))+g[sample[-1]]['right']-g[sample[0]]['left']
   print(q,style,sample,round(old,1),round(width,1),round((1-width/old)*100,1))
(BASE/'src/damage-spacing.js').write_text('/* Optical glyph metrics generated from existing bundled sprites. */\nwindow.MAPLE_DAMAGE_SPACING = '+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
