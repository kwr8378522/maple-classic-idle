#!/usr/bin/env python3
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from collections import Counter
import json,io,base64,os
os.chdir(Path(__file__).resolve().parents[1])
path=Path('index.html');data=json.loads(path.read_text().split('<script>window.__MAPLE_ASSETS__=',1)[1].split(';</script>',1)[0])
font=ImageFont.truetype(os.environ.get('NOTO_KR_FONT','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'),64)
sets=['NoRed0','NoCri0','NoViolet0'];units='만억조경해자양구간정재극'
out={}
sheet=Image.new('RGB',(len(units)*66,3*86),'#7eb5cc')
for y,setname in enumerate(sets):
 original=Image.open(io.BytesIO(base64.b64decode(data['damage'][setname]['8']['src'].split(',')[1]))).convert('RGBA')
 colors=[]
 for i in range(original.height):
  pixels=[original.getpixel((x,i)) for x in range(original.width)]
  p=Counter(c[:3] for c in pixels if c[3]>200 and max(c[:3])-min(c[:3])>65)
  if p:colors.append((i,p.most_common(1)[0][0]))
 # Actual original colors per row; avoid pastel edge by selecting interior range.
 colors=[c for i,c in colors if 5<=i<=original.height-6]
 H=30 if setname!='NoCri0' else 36
 W=30 if setname!='NoCri0' else 35
 out[setname]={}
 for j,letter in enumerate(units):
  m=Image.new('L',(96,96));d=ImageDraw.Draw(m);d.text((8,0),letter,font=font,fill=255)
  m=m.crop(m.getbbox());m.thumbnail((W-8,H-8),Image.Resampling.LANCZOS)
  m=m.point(lambda c:255 if c>=110 else 0)
  mask=Image.new('L',(W,H));mask.paste(m,((W-m.width)//2,(H-m.height)//2-1))
  edge=mask.filter(ImageFilter.MaxFilter(7));white=mask.filter(ImageFilter.MaxFilter(5))
  im=Image.new('RGBA',(W,H));shadow=Image.new('RGBA',(W,H),(55,62,68,0));shadow.putalpha(edge.point(lambda v:int(v*.65)));im.alpha_composite(shadow,(0,1))
  stroke=Image.new('RGBA',(W,H),(10,12,15,255));stroke.putalpha(edge);im.alpha_composite(stroke)
  white_layer=Image.new('RGBA',(W,H),(255,255,255,255));white_layer.putalpha(white);im.alpha_composite(white_layer)
  fill=Image.new('RGBA',(W,H));draw=ImageDraw.Draw(fill)
  top=(H-m.height)//2-1
  for yy in range(H):
   k=round(max(0,min(1,(yy-top)/max(1,m.height-1)))*(len(colors)-1));draw.line((0,yy,W,yy),fill=(*colors[k],255))
  fill.putalpha(mask);im.alpha_composite(fill)
  # Add thin white highlights at top of thick glyph strokes similar to digit atlas.
  h=Image.new('RGBA',(W,H))
  for yy in range(1,H):
   for xx in range(W):
    if mask.getpixel((xx,yy)) and not mask.getpixel((xx,yy-1)):
     h.putpixel((xx,yy),(255,255,255,100))
  im.alpha_composite(h)
  buf=io.BytesIO();im.save(buf,format='PNG',optimize=True)
  out[setname][letter]={'w':W,'h':H,'src':'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()}
  vi=im.resize((W*2,H*2),Image.Resampling.NEAREST);sheet.paste(vi,(j*66,y*86),vi)
if os.environ.get('DAMAGE_UNIT_PREVIEW'):sheet.save(os.environ['DAMAGE_UNIT_PREVIEW'])
p=Path('src/damage-units.js');p.write_text('/* Original Hangul unit glyphs, rendered from Noto Sans CJK Bold with a palette matching the existing user-provided digit sprites. */\nwindow.MAPLE_DAMAGE_UNITS = '+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
