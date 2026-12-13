import soundfile as sf,numpy as np,json
from kokoro_onnx import Kokoro
from pathlib import Path
p=Path('/tmp/tmx')
model=Kokoro(p/'kokoro-v1.0.int8.onnx',p/'voices-v1.0.bin')
# Original copy, time in and maximum duration. The studio master retains the natural phrase breaks.
takes=[
(.06,2.65,'One minute can last ten hours.',.91),
(3.02,1.39,'Six hundred people.',.97),
(4.58,1.25,'One minute each.',.94),
(5.99,.93,'All at once.',1),
(7.02,2.87,'A thousand miles from home, something sounds familiar.',1.01),
(10,1.77,'A step becomes a dance.',.98),
(12,1.81,'A stranger becomes a friend.',.97),
(14,1.80,'But somebody booked the room.',1),
(16,1.57,'Balanced the budget.',.96),
(17.94,1.87,'Organized the rehearsals.',.98),
(19.85,2.01,'Answered the same question. Again.',1.02),
(22,2.9,'While everyone else is keeping time... they’re keeping track.',1.06),
(25.16,1.85,'What if we shared that part, too?',1.02),
(27.3,1.93,'With ChaptOS, we can.',.93),
(31.68,2.10,'So the hands that made all this happen...',1),
(33.99,.90,'can do this.',.91),
(39,2.83,'Because time, together, multiplies.',.92),
(42,1.05,'ChaptOS.',.91),
(43.2,1.5,'Make time together.',.89)]
voice=.67*model.get_voice_style('af_heart')+.33*model.get_voice_style('af_bella')
def stamp(s):
 m=int(s/60);return f'00:{m:02}:{int(s)%60:02},{int(round(s*1000))%1000:03}'
data=[]
with open('out/ChaptOS-Time-Multiplies.en.srt','w')as sub:
 for i,(t,maxd,line,speed) in enumerate(takes):
    for _ in range(3):
        x,sr=model.create(line.replace('ChaptOS','Chapt O S').replace('... they','... they'),voice=voice,speed=speed)
        idx=np.where(abs(x)>np.max(abs(x))*.011)[0]
        x=x[max(0,idx[0]-420):idx[-1]+730]
        d=len(x)/sr
        if d<=maxd:break
        speed*=min(1.2,d/maxd*1.01)
    print(i,line,round(d,3),flush=True)
    sf.write(f'audio/{i:02}.wav',.87*x/np.max(abs(x)),sr)
    data.append([t,d,line])
    sub.write(f'{i+1}\n{stamp(t)} --> {stamp(t+min(d+.14,maxd+.03))}\n{line}\n\n')
json.dump(data,open('audio/lines.json','w'),indent=2)
