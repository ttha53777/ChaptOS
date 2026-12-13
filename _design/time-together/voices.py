"""Offline narration. Cut lines are saved individually for timing the mix."""
import numpy as np,soundfile as sf, os
from kokoro_onnx import Kokoro
from pathlib import Path
P=Path(os.environ.get('CHAPT_CACHE','/tmp/chaptos45'))
k=Kokoro(P/'kokoro-v1.0.int8.onnx',P/'voices-v1.0.bin')
lines=[
('hook','What can twelve seconds change?',1.01),
('flight','That’s how long the first flight lasted.',1.01),
('moon','Look where it took us.',.94),
('college','In college, three words can change everything.',1.02),
('sit','Sit with us.',.91),
('team','One table becomes a team.',.98),
('band','A basement band packs the house.',.997),
('photo','But when your club takes the group photo...',1.),
('you','Where are you?',.91),
('dues','Still chasing down dues?',.96),
('room','Answering, “What room?” for the twelfth time?',.97),
('chapt','Chapt O S puts your club’s plans, dues, and decisions in one place.',1.025),
('person','So the person who brings everyone together...',.945),
('there','gets to be there, too.',.895),
('hey','Hey!',.95),
('here','Get in here!',.95),
('end','Chapt O S.',.94)]
mix=[]
for name,line,speed in lines:
 voice=(.82*k.get_voice_style('am_michael')+.18*k.get_voice_style('am_echo')) if name not in ('sit','hey') else (.56*k.get_voice_style('af_bella')+.44*k.get_voice_style('af_heart'))
 if name in ('here','hey'):voice='af_sarah'
 x,sr=k.create(line,voice=voice,speed=speed)
 inds=np.where(abs(x)>np.max(abs(x))*.009)[0]
 if name in ('college','hey','here'):x=x/np.max(abs(x))*.89
 else:
    x=x[max(0,inds[0]-600):inds[-1]+1000]
    x=x/np.max(abs(x))*.88
 sf.write('audio/'+name+'.wav',x,sr)
 print(name,round(len(x)/sr,3),flush=True)
 mix.extend([x,np.zeros(int(sr*.34))])
sf.write(P/'narr.wav',np.concatenate(mix),sr)
