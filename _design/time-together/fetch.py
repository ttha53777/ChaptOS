"""Optional source retrieval for remixing or extending editorial handles."""
from cut import P
from pathlib import Path
import concurrent.futures as cf, json, subprocess as sp, sys
groups={'sound':('inst/','fx/'),'voice':('kokoro-','voices-'),'camera':tuple('0123456789u')}
items=json.loads(Path('sources.json').read_text())
def fetch(name):
    file=P/name
    if file.is_file(): return
    file.parent.mkdir(exist_ok=True,parents=True)
    target=file.with_suffix('.part')
    sp.run(['curl','-fsSL','--retry','2',items[name],'-o',str(target)],check=True)
    target.replace(file)
if __name__=='__main__':
    with cf.ThreadPoolExecutor(3) as pool:
        list(pool.map(fetch,[i for i in items if i.startswith(groups[sys.argv[1]])]))
