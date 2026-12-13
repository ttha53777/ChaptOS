from pathlib import Path
import subprocess as sp,json,concurrent.futures as cf
s=json.load(open('studio/selection.json'));cat=json.load(open('studio/catalog.json'))
def one(i):
 p=Path(f'media/{i}.jpg')
 if p.exists():return
 w,h=(2000,2048) if i in s['hero']+s['matte'] else (560,660)
 url=f"https://images.unsplash.com/{cat[i]['img']}?w={w}&h={h}&q=90&fit=max"
 tmp=Path('/tmp/tmx')/f'plate{i}.jpg'
 if sp.call(['curl','-sLf','--retry','2','--max-time','30',url,'-o',str(tmp)])==0:tmp.rename(p)
 else:print('missing',i)
with cf.ThreadPoolExecutor(6) as pool:list(pool.map(one,sorted(set(sum(s.values(),[])),reverse=True)))
