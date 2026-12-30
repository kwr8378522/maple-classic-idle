#!/usr/bin/env python3
"""Reconstruct smooth HD glyphs using smooth digit outlines and Noto Hangul.
Original bundled atlas stays untouched. Rebuild requires Pillow, NumPy and SciPy.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter
import numpy as np
import base64, io, json, os
BASE=Path(__file__).resolve().parents[1]
S=4
units='만억조경해자양구간정재극'
font=ImageFont.truetype(os.environ.get('NOTO_KR_FONT','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'),180)
digit_font=ImageFont.truetype(os.environ.get('DAMAGE_DIGIT_FONT','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'),180)
palettes={
 'NoRed0': ['#ff763d','#ff3c10','#ff900a','#ffd91e','#fff183'],
 'NoCri0': ['#ff4568','#d90825','#ff337d','#ff69c4','#ffa6ec'],
 'NoViolet0':['#a86aff','#6d2fea','#a92ff0','#e63cfd','#ff9aff'],
}
stops=[0,.18,.52,.85,1]
def rgb(hex):
 return tuple(int(hex[i:i+2],16) for i in (1,3,5))
def mask_for_digit(d):
 # Use smooth type outlines instead of upscaling tiny digit edges.
 p=Image.new('L',(260,260));ImageDraw.Draw(p).text((15,0),d,font=digit_font,fill=255,stroke_width=3)
 return p.crop(p.getbbox())
def mask_for_unit(ch):
 p=Image.new('L',(260,260));ImageDraw.Draw(p).text((10,0),ch,font=font,fill=255,stroke_width=6)
 return p.crop(p.getbbox())
def glyph(ch,style):
 crit=style=='NoCri0'; unit=ch in units
 h=(39 if crit else 33)+(2 if unit else 0)
 fill_h=(31 if crit else 26) if unit else (32 if crit else 27)
 orig=mask_for_unit(ch) if unit else mask_for_digit(ch)
 # Retain the glyph's original proportions for Hangul. Its larger height
 # must also increase its width; fitting happens uniformly at render time.
 fill_w=max(9,round(fill_h*orig.width/orig.height*(1.06 if not unit else 1)))
 w=fill_w+(8 if unit else 6)
 mw,mh=fill_w*S,fill_h*S
 m=orig.resize((mw,mh),Image.Resampling.BICUBIC)
 field=np.zeros((h*S,w*S),dtype=np.float64)
 left=(w*S-mw)//2;top=(h*S-mh)//2
 field[top:top+mh,left:left+mw]=np.asarray(m)/255
 # Smooth silhouette corners without erasing counters. A subpixel signed
 # distance profile defines fresh thin round rims and antialiasing.
 field=gaussian_filter(field,.45)
 shape=field>=.48
 sdf=(distance_transform_edt(shape)-distance_transform_edt(~shape))/S
 aa=lambda threshold: np.clip((sdf+threshold)*S+.5,0,1)
 fills=aa(0)
 border=aa(2.6 if unit else 1.75)
 white=aa(1.65 if unit else 1.05)
 shadow=Image.fromarray(np.uint8(aa(1.65)*125)).filter(ImageFilter.GaussianBlur(1.1))
 def layer(color,alpha):
  x=Image.new('RGBA',(w*S,h*S),color)
  x.putalpha(Image.fromarray(np.uint8(alpha*255)) if isinstance(alpha,np.ndarray) else alpha);return x
 result=Image.new('RGBA',(w*S,h*S))
 result.alpha_composite(layer((28,16,35,255),shadow),(0,2))
 result.alpha_composite(layer((23,16,27,255) if unit else (40,20,36,255),border))
 result.alpha_composite(layer((255,255,252,255) if unit else (255,253,248,255),white))
 # A continuous gradient is recomputed across every silhouette, so digits
 # and Hangul share highlights and chroma with no pixelated banding.
 y=np.clip((np.arange(h*S)-top)/max(1,mh-1),0,1)
 cs=np.array([rgb(c) for c in palettes[style]])
 gradient=np.array([np.interp(y,stops,cs[:,i]) for i in range(3)]).T
 img=np.zeros((h*S,w*S,4),dtype=np.uint8)
 img[:,:,:3]=np.uint8(gradient[:,None,:]);img[:,:,3]=np.uint8(fills*255)
 result.alpha_composite(Image.fromarray(img))
 buf=io.BytesIO();result.save(buf,format='PNG',optimize=True)
 return {'w':w,'h':h,'src':'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode(),'hd':True},result
out={}
preview=Image.new('RGB',(1450,340),'#263e59')
for row,style in enumerate(palettes):
 out[style]={};x=10
 for ch in '0123456789'+units:
  v,im=glyph(ch,style);out[style][ch]=v
  # Show 1.6× logical size to inspect contours and counters.
  im=im.resize((round(v['w']*1.6),round(v['h']*1.6)),Image.Resampling.LANCZOS)
  preview.paste(im,(x,15+row*100),im);x+=im.width+3
if os.environ.get('DAMAGE_HD_PREVIEW'):preview.save(os.environ['DAMAGE_HD_PREVIEW'])
(BASE/'src/damage-hd.js').write_text('/* 4× antialiased classic damage atlas; redrawn outlines and matching Hangul units. */\nwindow.MAPLE_DAMAGE_HD = '+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
