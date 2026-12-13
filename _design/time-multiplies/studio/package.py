"""Bundle only the plates used by the timeline, together with its composited dot atlas."""
import json,zipfile
from pathlib import Path
source=Path('render.mjs').read_text()
files=json.loads(source.split('const files = ',1)[1].split('async function prep',1)[0].strip().replace(',\n]',']'))
includes=['render.mjs','package.json','package-lock.json','README.md','*.sh','studio/*.py','studio/*.sh','studio/audio-sources.json','media/*.ttf','media/live/*','media/atlas.png','media/ids.json','audio/*','out/*.md','out/*.srt']
items=set()
for pattern in includes:
 if pattern not in ('studio/fetch.py','studio/fonts.py'):
  items.update(Path('.').glob(pattern))
items-=set(map(Path,['studio/fetch.py','studio/fonts.py']))
for _,_,photos,cuts in files:
 items.update(Path(f'media/{i}.jpg') for i in photos)
 items.update(Path(f'media/sub{i}.png') for i in cuts)
with zipfile.ZipFile('out/ChaptOS-Time-Multiplies-project.zip','w',zipfile.ZIP_DEFLATED,compresslevel=2) as z:
 for f in sorted(items):z.write(f,'time-multiplies/'+str(f))
