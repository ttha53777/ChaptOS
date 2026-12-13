"""Time Multiplies. 90 beats. Singles to ensemble, typewriter substitution, final group clap."""
from instruments import *
import json
# Percussive voices. Hand drum with a sliding shell, syncopated fingertip slaps and a brush shaker.
def hand(t,pitch=160,vol=1,pan=-.26):
 a=fs(.45);p=2*np.pi*(a*pitch+1.08*(1-np.exp(-a*52)))
 x=(np.sin(p)+.51*np.sin(1.51*p)+.25*np.sin(2.1*p))*np.exp(-a*17)+filt(rng.normal(size=len(a)),3400)*np.exp(-a*100)
 put(beats,t,env(x,.001,.02),vol*.177,pan)
def clap(t,g=1,num=1):
 fx(481,t-.049,.15,.047*g,.055,1,.002,.019,p=.135*(-1)**num)
 for k in range(num):
    a=fs(.28)
    n=filt(rng.normal(size=len(a)),[710+rng.random()*220,7400],'bandpass')
    y=n*(.89*np.exp(-a*185)+.68*np.exp(-abs(a-.009)*280)+.82*np.exp(-abs(a-.017)*299)+.17*np.exp(-a*29))
    put(beats,t+rng.normal(0,.007 if num>1 else 0),env(y,.001,.012),g*.205/np.sqrt(num),rng.uniform(-.66,.66))
def shaker(t,g=.55):
 a=fs(.15);x=filt(rng.normal(size=len(a)),[6800,13800],'bandpass')
 put(beats,t,env(x*np.exp(-a*30),.011,.04),.068*g,.58)
def shine(t,n,g=1):
 a=fs(.63);p=2*np.pi*a*440*2**((n-69)/12)
 y=(np.sin(p)+.18*np.sin(p*3)+.35*np.sin(p*2.007))*np.exp(-a*8)
 put(effects,t,env(y,.006,.06),.11*g,rng.uniform(-.46,.46))
def wind(t,n,d,k):
 a=fs(d);p=2*np.pi*440*2**((n-69)/12)*a+.5*np.sin(2*np.pi*a*5)*np.minimum(a*4,1)-1.1*np.exp(-75*a)
 y=.64*np.sin(p)+.17*np.sin(2*p)+.042*np.sin(3*p)+.1*filt(rng.normal(size=len(a)),[1200,4100],'bandpass')
 put(music,t,env(y,.042,min(d/2,.16)),.1*k,-.15)
F=(29,[41,48,55,57,60,67]);C=(36,[48,55,60,64,67,74]);G=(31,[43,50,57,59,62,69]);A=(33,[45,52,55,60,64,71]);D=(38,[50,53,57,60,65,69]);E=(28,[40,47,55,59,62,67])
def harmony(t,ch,d,k,style):
 low,notes=ch
 base(t,low,d+.14,.105*k)
 for j,v in enumerate(notes):
    pan=(j%3-1)*.35
    play(t+.016*j,'P' if j<3 or style==3 else 'p',v,d+.35,(.051-j*.004)*k,pan)
    if j<5 and style!=2:play(t-.14+j*.024,'c' if j<2 else 'v',v,d+.48,(.036 if j<2 else .024)*k,pan,.28,.43)
 if style==3: play(t-.1,'h',notes[1],d+.25,.036*k,.34,.24,.48)
 for j in range(int(d*4)):
    b=t+j*.25
    if style>=1:
        play(b-.05,'s' if j%2==0 else 'j',notes[[0,3,1,4,2,4,1,3][j%8]],.52,k*.038*(1 if j in [0,3,6] else .69),-.37 if j%2==0 else .45)
        if j%2:shaker(b-.015,.86*k)
    if style in (1,3):
        if j in [0,3,4,7]:hit(b,k*(.78 if j in [0,4] else .39))
        if j in [2,6]:clap(b,k*(1.05 if style==3 else .67),7 if style==3 else 2)
        if j%4==2 and style==3:sn(b,k*.56)
        for off in [0,.125] if j in [1,4,7] else [0]:
           hand(b+off, [110,257,214,187,110,159,237,222][j%8]*(1.13 if off else 1),k*(.42 if off else .82),(-1)**j*.28)
    if style==2:
        fx(1061,b,.164,.026*k,.181,1.17 if j%2 else .91,p=.32*(-1)**j)
        if j%2==0:hit(b,.46*k)
# Pick-up. An intimate pulse becomes a roomful of claps.
clap(.03,1.36);hit(.04,.85);fx(1059,.34,.39,.05,.1)
for i,(b,n) in enumerate([(.5,60),(.75,64),(.875,67),(1,72),(1.25,76),(1.5,79)]):
    shine(b,n,.72);clap(b,.66,1+i)
air(.54,.91,.034);boom(1.49,.91)
harmony(1.5,F,1.5,.65,0);air(2.5,.49,.031)
for t,ch,k,style in [(3,C,.75,0),(5,G,.83,0),(7,A,.83,1),(9,F,.95,1),(11,C,.97,1),(13,G,.88,1)]:
 harmony(t,ch,2,k,style)
for j in range(8):
 t=3+.5*j;hit(t,.53);hand(t+.25,222+(j%3)*35,.7);clap(t,.65,1+j)
 if j%2:shaker(t+.13)
for t,m in [(3,72),(3.75,76),(4.5,79),(5.25,81),(5.75,79),(6.45,74),(7,72),(7.75,76),(8.5,79),(9,81),(9.75,79),(10.5,76),(11,72),(12,67),(12.75,72),(13.5,74)]:
 play(t,'p',m,1.3,.048,.21)
 if t>6:wind(t,m,.62,.7)
for t in [2.86,5.84,6.85,9.82,11.83,13.83,15.79,17.87,19.74,21.84]:air(t-.24,.38,.023)
fx(444,7.05,3.4,.025,7.9,1,.36,.4)
fx(460,12.52,1.49,.032,1.2,1.03,.23,.19)
fx(1438,12,.74,.042);fx(1430,13.4,.5,.051,.05)
# Dry, narrower, accelerating middle eight.
for t,ch,k in [(15,E,.84),(17,A,.91),(19,D,.88),(21,E,.94),(23,A,1.04)]:harmony(t,ch,2,k,2)
for t in [14,16,18,20,22,23.6]:boom(t,.64)
fx(2531,15.45,3.77,.032,2.9);fx(1387,19.7,2.35,.038,2.2)
for i in range(12):
 t=20+i*.155;shine(t,[79,86,83,77][i%4],.83);hand(t,191+i*20,.62)
for i in range(15):shaker(22.54+i*.125,.45+i*.055)
air(23.6,1.09,.039);fx(494,24.8,1.15,.028,3.2)
# Restoration. Give voice space, then reintroduce each acoustic layer.
for j,n in enumerate([60,64,67]):play(25.28+j*.24,'p',n,2.6,.046,(j-1)*.27)
for t,ch,k,s in [(27,F,.68,0),(29,G,.8,1),(31,A,.84,1),(33,G,.95,0),(35,F,1.28,3),(37,C,1.3,3),(39,G,1,1)]:
 harmony(t,ch,2,k,s)
for t,n in [(27.04,72),(27.37,76),(27.72,79),(29,76),(29.5,79),(30,81),(30.5,83),(31,84),(31.6,81),(32,76),(33,79)]:
 shine(t,n,.81);play(t,'P',n,1.29,.046)
for t in [26.65,28.49,29.79,30.9,31.64,32.58,33.2,34.45,35.7,36.65,37.74,38.35,40.95]:air(t,.38 if t!=34.45 else .54,.026)
for t in [27,29,32,35,37,39,42]:boom(t,.93)
fx(502,34.92,4.77,.036,5,1,.28,.85)
fx(3022,35.04,4.34,.049,2.9,.98,.31,.52)
fx(1438,38.35,.6,.065)
clap(35,2.25,12);air(35,1.2,.036,-1)
for j,n in enumerate([81,79,76,79,81,84,86,84,79,76,74,72]):
 t=35+[0,.5,.75,1.25,1.5,2,2.5,2.75,3.25,4,4.75,5.45][j]
 play(t,'P',n,1.1,.053,.22);play(t-.07,'v',n-12,1,.049,-.28,.21,.42)
 wind(t,n,.47 if j<9 else .8,1.04)
 if j<10:play(t,'g',n+12,1.21,.014,.35)
harmony(41,F,1,.7,0);harmony(42,C,2.93,.78,0)
for j,n in enumerate([72,76,79]):
 t=42.06+j*.24;play(t,'g',n+12,2.1,.022,.21);play(t,'P',n,2.45,.05,-.2)
clap(44.58,.54,3)
for i,(t,d,line) in enumerate(json.load(open('audio/lines.json'))):
 x=filt(src(f'audio/{i:02}.wav'),85,'highpass')
 x=filt(x,14000)+.105*filt(x,[1400,4200],'bandpass')
 x=np.tanh(.26*x/level(x))*.92
 put(voice,t,env(x,.006,.023),1)
music=room(music,2.02,.44);beats=room(beats,1.04,.23);voice=room(voice,.8,.073)
bed=music*.91+beats*.99
bed*=curve([(0,1),(7,1),(13,1.07),(14,.67),(17,.8),(22,.94),(24.6,.9),(24.78,0),(25.19,0),(25.4,.94),(30,1.06),(33,.91),(33.9,.04),(34.93,0),(35,1.05),(38.8,1.03),(39.35,.8),(42,.83),(44,.7),(45,0)])
p=ndimage.uniform_filter1d(abs(voice[:,0]),int(.095*r))
duck=ndimage.uniform_filter1d(np.clip(p*12,0,1),int(.14*r))
bed*=1-.44*duck[:,None];effects*=1-.24*duck[:,None]
for f,x in [('music',bed),('fx',effects),('voice',voice)]:
 print(f,level(x),abs(x).max());sf.write(P/(f+'.wav'),x*.7,r)
out=env(.91*np.tanh((voice+bed+effects)*1.12),.004,.28)
sf.write(P/'premix.wav',out,r,subtype='PCM_24')
