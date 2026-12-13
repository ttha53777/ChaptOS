"""Build optional captions, with space to read short voice takes."""
from pathlib import Path
import json
def stamp(t):
 m,s=divmod(round(t*1000),60000)
 return f'00:{m:02}:{s//1000:02},{s%1000:03}'
a=json.loads(Path('audio/lines.json').read_text())
lines=[]
for i,(time,d,line) in enumerate(a):
 end=min(a[i+1][0]-.055 if i+1<len(a) else 44.94,time+max(1.24,d+.36))
 if i==4:line=line.replace('home, ','home,\n')
 if i==11:line=line.replace('time... ','time…\n')
 if i==15:end=34.97
 lines.append((time,end,line))
lines.extend([(29.44,31.4,'[The rhythm builds]'),(35,38.79,'[Hands clap. The crowd cheers.]')])
with open('out/ChaptOS-Time-Multiplies.en.srt','w')as file:
 for i,(time,end,line) in enumerate(sorted(lines),1):file.write(f'{i}\n{stamp(time)} --> {stamp(end)}\n{line}\n\n')
