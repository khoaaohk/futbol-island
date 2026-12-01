# python3 pbverify-compare.py OUTDIR PROFILE TIME  -> reads OUTDIR/{A1,A2,B}/PROFILE-TIME-<place>.png, writes rows JSON + contact sheet (A | B | diff)
import sys,os,json
import numpy as np
from PIL import Image,ImageDraw
d,prof,tm=sys.argv[1:4];T=8
def load(tag,f):
  p=os.path.join(d,tag,f);return np.asarray(Image.open(p).convert('RGB')).astype(np.int16) if os.path.exists(p) else None
def share(a,b):
  if a is None or b is None or a.shape!=b.shape:return None,None
  m=np.abs(a-b).max(axis=2)>T;return float(m.mean()*100),m
rows=[];tiles=[]
files=sorted(f for f in os.listdir(os.path.join(d,'A1')) if f.startswith(f'{prof}-{tm}-') and f.endswith('.png'))
order=json.loads(os.environ.get('PB_ORDER','[]'))
if order:files.sort(key=lambda f:order.index(f[len(prof)+len(tm)+2:-4]) if f[len(prof)+len(tm)+2:-4] in order else 99)
for f in files:
  place=f[len(prof)+len(tm)+2:-4];a1,a2,b=load('A1',f),load('A2',f),load('B',f)
  n,_=share(a1,a2);x1,m1=share(a1,b);x2,m2=share(a2,b)
  if x1 is None and x2 is None:diff=None;m=None
  elif x2 is None:diff,m=x1,m1
  elif x1 is None:diff,m=x2,m2
  else:diff,m=(x1+x2)/2,(m1 if x1<=x2 else m2)   # mean of A1-vs-B and A2-vs-B
  floor=n if n is not None else 0
  ok=diff is not None and diff<=floor+0.3
  rows.append({'place':place,'noise':None if n is None else round(n,3),'diff':None if diff is None else round(diff,3),'verdict':'PASS' if ok else 'FAIL'})
  if b is not None and a1 is not None:
    dm=(a1*0.45).astype(np.uint8)
    if m is not None and m.shape==a1.shape[:2]:dm[m]=[255,0,255]
    cw=320 if prof=='desktop' else 160
    def th(arr):
      im=Image.fromarray(arr.astype(np.uint8));h=int(im.height*cw/im.width);return im.resize((cw,h))
    row=Image.new('RGB',(cw*3+8,th(a1).height+14),(30,30,30));row.paste(th(a1),(0,14));row.paste(th(b),(cw+4,14));row.paste(th(dm),(2*cw+8,14))
    ImageDraw.Draw(row).text((2,1),f"{place}  noise {rows[-1]['noise']}  diff {rows[-1]['diff']}  {rows[-1]['verdict']}",fill=(255,255,255));tiles.append(row)
if tiles:
  cols=2 if prof=='phone' else 1
  rh=max(t.height for t in tiles);W=tiles[0].width
  nr=(len(tiles)+cols-1)//cols;sheet=Image.new('RGB',(W*cols,rh*nr),(0,0,0))
  for i,t in enumerate(tiles):sheet.paste(t,((i%cols)*W,(i//cols)*rh))
  sheet.save(os.path.join(d,f'sheet-{prof}-{tm}.png'))
print(json.dumps(rows))
