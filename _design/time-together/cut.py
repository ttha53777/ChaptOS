"""Frame-locked negative list. Time, media, in-point in seconds, start and end zoom, crop centre, source-frame stride."""
from pathlib import Path
import os,subprocess as sp,concurrent.futures as cf
P=Path(os.environ.get('CHAPT_CACHE','/tmp/chaptos45'))
fps=24
# A video clip is an integer source ID. Still photographs are named.
reel=[
 (0,3653,1.3,1.12,1.31,.47,.49,3),
 (.5,722,.333,1.16,1.05,.5,.5),
 (1,3280,1.54,1.18,1.29,.51,.56),
 (1.375,4148,.42,1.09,1,.5,.5,4),
 (2,'flight',0,1.90,1.90,.562,.47),
 (2.333,'flight',0,1,1,.5,.5),
 (4.125,'apollo',0,1.91,1.7,.473,.74),
 (4.4167,'apollo',0,1.04,1,.489,.322),
 (5,'earth',0,1.22,1.025,.551,.616),
 (6.1667,'boot',0,1.1,1.265,.548,.590),
 (7,722,.24,1.67,1.31,.53,.545),
 (7.5,4519,.75,1.1,1.005,.5,.5,2),
 (8.5,'u47',0,1.09,1.16,.55,.5),
 (9,4821,2.87,1.35,1.17,.63,.48),
 (10.5,'u6',0,1.29,1.145,.445,.52),
 (12,4794,4.55,1.04,1.1,.5,.54),
 (13,4588,4.15,1.3,1.49,.43,.52,2),
 (13.75,'u32',0,1.1,1.28,.51,.59),
 (14,2291,0,1.02,1.05,.42,.58),
 (14.5,2275,2.15,1.1,1.15,.51,.47,2),
 (15,442,2.15,1.18,1.09,.61,.53),
 (15.5,3280,5.54,1.05,1.15,.51,.54),
 (16,3272,1,1.13,1.01,.51,.5),
 (17,4269,1.46,1,1.14,.5,.62),
 (17.5,4188,8.5,1.22,1.02,.5,.5,2),
 (18,'u11',0,1.18,1.04,.55,.44),
 (19,'u10',0,1.07,1.15,.49,.52),
 (20.375,'black'),
 (20.625,4806,2.9,1.035,1.115,.58,.46),
 (22,4533,2.8,1.24,1.35,.61,.625,2),
 (22.75,242,3.46,1,1.09,.49,.515),
 (23.375,221,10.5,1.3,1.18,.545,.48),
 (24,4915,2.7,1.155,1.03,.5,.51),
 (25,242,5.74,1.21,1.36,.43,.6,2),
 (25.625,4915,5,1.3,1.37,.48,.55,2),
 (26,221,5,1.54,1.82,.46,.5),
 (26.5,'black'),
 (27,'ask'),
 (30.6667,4632,2.29,1.16,1.04,.54,.47,2),
 (31,3272,7.25,1.04,1.21,.5,.52),
 (31.75,4788,5.25,1.14,1.025,.51,.47),
 (32.5,'u57',0,1.2,1.07,.5,.485),
 (33,'u42',0,1.17,1.045,.5,.522),
 (33.5,4709,1.18,1.105,1.22,.54,.48),
 (35.5,'u61',0,1.09,1.02,.5,.493),
 (36,4556,12.08,1.05,1.15,.47,.44,2),
 (36.5,'u45',0,1.12,1.04,.5,.45),
 (36.75,'u34',0,1.15,1.09,.5,.495),
 (37,'u0',0,1.15,1.025,.5,.485),
 (37.625,'u10',0,1.29,1.14,.515,.48),
 (38.25,'u8',0,1.06,1.085,.5,.465),
 (39,'u3',0,1,1,.5,.5),
 (42,'brand'),
 (45,'end')]
shots=[(round(x[0]*24),round(y[0]*24),*x[1:]) for x,y in zip(reel,reel[1:])]
def negative(shot):
    s,e,i,*p=shot
    if not isinstance(i,int):return
    file=Path(f'media/c{s}.mp4')
    if file.exists() and file.stat().st_size>0:return
    seek,_,_,_,_,*opt=p
    stride=opt[0] if opt else 1
    sp.run(['ffmpeg','-v','error','-threads','3','-ss',str(seek),'-i',str(P/f'{i}.mp4'),'-an','-vf',f"select=not(mod(n\\,{stride})),setpts=N/24/TB",'-frames:v',str(e-s),'-r','24','-fps_mode','cfr','-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-preset','veryfast','-crf','13','-y',str(file)],check=True)
    n=sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',str(file)])
    assert int(n)==e-s,(s,e,i,n)
if __name__=='__main__':
    import shutil
    for s,e,i,*p in shots:
        if str(i).startswith('u'):shutil.copy(P/(i+'.jpg'),'media/'+i+'.jpg')
    with cf.ThreadPoolExecutor(2) as pool:list(pool.map(negative,shots))
    print(len(shots),'cuts ready')
