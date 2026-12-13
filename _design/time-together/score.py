"""Twelve Seconds • original score, effects and mix at 48 kHz."""
import numpy as np, soundfile as sf, glob, os, functools
from scipy import signal as S, ndimage
from pathlib import Path
P=Path(os.environ.get('CHAPT_CACHE','/tmp/chaptos45'))
r=48000
N=r*45
def silence():return np.zeros((N,2),np.float32)
def fs(n):return np.arange(int(n*r))/r
def filt(x,hz,typ='lowpass',order=2):
    return S.sosfilt(S.butter(order,hz,btype=typ,fs=r,output='sos'),x,axis=0).astype('f')
def level(x):return np.sqrt(np.mean(x*x)+1e-11)
def env(x,a,b):
    x=x.copy();m=min(int(a*r),len(x));n=min(int(b*r),len(x))
    if m:x[:m]*=np.linspace(0,1,m).reshape((m,)+(1,)*(x.ndim-1))
    if n:x[-n:]*=np.linspace(1,0,n).reshape((n,)+(1,)*(x.ndim-1))
    return x
@functools.lru_cache(80)
def src(path):
    x,sr=sf.read(path,always_2d=True,dtype='float32')
    if sr!=r:x=S.resample_poly(x,r//np.gcd(r,sr),sr//np.gcd(r,sr),axis=0)
    if x.shape[1]==1:x=np.repeat(x,2,axis=1)
    return x
def stretch(x,v):
    if v==1:return x
    j=np.arange(0,len(x)-1,v)
    return np.stack([np.interp(j,np.arange(len(x)),a) for a in x.T],1).astype('f')
def put(group,t,x,vol,pan=0):
    a=round(t*r);b=min(N,a+len(x))
    if a<0:x=x[-a:];a=0
    if b<=a:return
    if x.ndim==1:x=x[:,None]
    group[a:b]+=x[:b-a]*vol*np.sqrt([1-pan,1+pan])
def fx(i,t,d,vol,start=0,v=1,a=.005,b=.055,p=0,lo=16000,hi=70):
    x=src(P/f'fx/{i}.wav')[int(start*r):int((start+d*v)*r)]
    x=filt(filt(stretch(x,v),lo),hi,'highpass')
    put(effects,t,env(x,a,b),min(vol/level(x),vol*8/max(.001,abs(x).max())),p)
def room(x,sec,amount,delay=.021):
    a=fs(sec);out=x.copy()
    for ch in (0,1):
        h=filt(rng.normal(size=len(a)),5500)*np.exp(-6.3*a/sec)
        h[:int(r*delay)]=0;h/=np.linalg.norm(h)
        out[:,ch]+=amount*S.oaconvolve(h,x[:,ch])[:N]
    return out
def curve(knots):
    a,v=zip(*knots)
    return np.interp(np.arange(N)/r,a,v).astype('f')[:,None]
rng=np.random.default_rng(51)
music=silence();beats=silence();effects=silence();voice=silence()
# Full-range cinematic piano, strings, horn and bell. VSCO labels middle C as C3 in strings.
banks={'p':('UR1_{}_pp_RR1',[36,43,48,55,60,67,72,79,84,91]),'P':('UR1_{}_mf_RR1',[36,43,48,55,60,67,72,79,84,91]),
 'c':('susvib_{}_v3_1',[36,40,43,57,60,64,67]),'v':('VlnEns_susVib_{}_v2',[55,57,62,69,79]),
 'h':('MOHorn_sus_{}_v3_1',[43,50,53,57]),'s':('spic_{}_v2_RR1',[43,50,57,67]),'j':('VlnEns_Spic_{}_v2_rr1',[55,57,62,69,79]),
 'g':('glock_medium_{}',[84,91])}
def play(t,kind,m,d,g,pan=0,attack=.008,rel=None):
    fmt,candidates=banks[kind]
    n=min(candidates,key=lambda v:abs(m-v))
    name='CCDDEFFGGAAB'[n%12]+str(n//12-(1 if kind in 'pP' else 2))
    f=P/'inst'/(fmt.format(name)+'.wav')
    rate=2**((m-n)/12)
    x=stretch(src(f)[:int(r*d*rate)],rate)
    if kind in 'pcvh':x=filt(x,4100 if kind=='p' else 5100)
    if kind in 'pcvhP':x=filt(x,41,'highpass')
    dur=.16 if kind in 'sjpgP' else 1.1
    norm=max(level(x[:int(r*dur)]),level(x)*.68)
    y=x/norm
    y=env(y,attack,rel if rel!=None else min(.5,d*.5))
    put(music,t,y,g,pan)
def base(t,m,d,g):
    a=fs(d);freq=440*2**((m-69)/12);p=2*np.pi*freq*a
    x=(np.sin(p)+.33*np.sin(2*p)+.13*np.sin(3*p))*(.86+.14*np.cos(2*np.pi*2*a))
    put(music,t,env(x,.06,.34),g)
def hit(t,scale=1):
    a=fs(.94);x=np.sin(2*np.pi*(46*a+2.85*(1-np.exp(-a*38))))*np.exp(-a*8)
    put(beats,t,env(x,.002,.01),scale*.38)
def drum(t,f,g,v=1,p=0):
    x=stretch(src(P/'inst'/(f+'.wav')),v)
    put(beats,t,x/np.max(abs(x)),g,p)
def boom(t,g=1):
    drum(t-.004,'BDrumNewhit_v7_rr1_Sum',.47*g,.82)
    a=fs(2)
    put(beats,t,env((np.sin(2*np.pi*(36*a+3.8*(1-np.exp(-a*15))))+.28*np.sin(a*2*np.pi*73))*np.exp(-3.8*a),.007,.4),.41*g)
def sn(t,g=1):
    drum(t,'snare1_f_2',.24*g,.85,-.15);drum(t+.009,'snare3_fff_1',.19*g,.73,.19)
    drum(t-.02,'tenorH_f_2',.21*g,.82,.05)
def air(t,d,g,v=1):
    a=fs(d);u=a/d
    if v<0:u=1-u
    n=rng.normal(0,1,(len(a),2));x=filt(n,540)+.23*filt(n,5300)*u[:,None]
    x=filt(x,100,'highpass');x=env(x*(u**2)[:,None],.018,.035)
    x[:,0]*=np.sqrt(1.4-u);x[:,1]*=np.sqrt(.45+u)
    put(effects,t,x/level(x),g)
B=(35,[47,54,59,62,69,73]);G=(31,[43,50,57,59,62,69]);D=(38,[50,54,57,62,66,76]);A=(33,[45,52,57,61,64,71]);F=(30,[42,50,57,62,66,69])
def bar(t,ch,k=1,flow=False,d=2):
    m,ns=ch
    base(t,m,d+.25,.094*k)
    play(t,'P',m+12,d+.65,.058*k,-.12)
    play(t-.13,'c',ns[0],d+.63,.057*k,-.26,.35,.57)
    for i,n in enumerate(ns[2:5]):play(t-.07+i*.021,'v' if n>=55 else 'c',n,d+.62,(.026 if i<2 else .033)*k,[-.48,.44,.1][i],.53,.57)
    for j,n in enumerate([1,3,4,5]):play(t+.029*j,'p',ns[n],d+.49,.048*k*(1-j*.09),-.24+j*.16)
    if not flow:return
    play(t-.05,'h',ns[1],d+.25,.025*k,.28,.3,.35)
    for j in range(round(d*4)):
        p=t+j*.25+rng.uniform(-.008,.008)
        play(p-.066,'s',ns[[0,1,0,2,1,0,1,2][j%8]],.62,.045*k*(.66 if j%2 else 1),-.4)
        play(p-.06,'j',ns[[2,4,3,2,4,2,3,4][j%8]],.55,.031*k*(1 if j%3==0 else .64),.49)
        if j%2:play(p,'P',ns[4]+[0,7,12,7][j//2%4],1.1,.021*k,.32)
    for i in range(round(d*2)):
        k1=.89 if i==0 else .53
        hit(t+i*.5,k*k1)
        if i%2:sn(t+i*.5,.73*k)
        drum(t+i*.5+.25,'Claves1_Hit_v2_rr1_Sum',.057*k,1.4,(-1)**i*.5)
    if d>1.8:hit(t+1.75,.32*k)
def lead(t,notes,g=1):
    for dt,n in notes:
        play(t+dt,'P',n,2.13,.056*g,.15)
        play(t+dt-.01,'v',n,1.1,.026*g,-.25,.18,.54)
        play(t+dt,'g',n+12,1.9,.012*g,.42)
# Question, ascent, lunar silence
for t,ch,k in [(0,B,.44),(2,G,.72),(4,D,.92),(6,A,.56),(8,G,.57)]:
    bar(t,ch,k)
for t in [0,2,4.25,7,12,16,18,27,31,33,35,37,39,42]:boom(t,.78 if t in [0,2,7,27,39,42] else 1.12)
lead(2,[(0,69),(.75,73),(1.5,74),(2.25,78)],.83)
for i in range(10):
    fx(1059,i,.29,.054 if i<4 else .029,.095+(i%2)*.50,p=(-1)**i*.41)
for t in [.5,1,1.25,1.5,1.75,3.5,3.75,4,7,7.5,8,8.5,9,9.25,9.5,9.75]:hit(t,.49)
air(.8,1.2,.025);air(2,1.4,.017,-1);air(3.3,.93,.031)
fx(1438,1.964,.86,.065);fx(1586,2.1,2.6,.055,15.8,.89,.12,.48,-.12,3900)
fx(1717,3.77,2.4,.086,20.2,1.0,.42,.54,.2,4000)
air(6.625,.39,.022);fx(444,7.32,6.61,.024,4.2,1,.42,.6)
for t in [7.9,9.23,10.49]:play(t,'p',74 if t<9 else 69,2,.047,-.21)
# Campus and club surge
for t,c,k in [(12,G,.91),(14,B,.93),(16,A,1.1),(18,D,.61)]:bar(t,c,k,t<18)
lead(12,[(0,74),(.75,76),(1.5,78),(2.5,81),(4,76),(5.25,73)],.73)
air(11.35,.63,.029);air(12,.75,.025,-1)
fx(2076,14.04,.48,.06,0);fx(2084,14.5,.72,.048,.09)
sn(15,.96);sn(15.25,.65);sn(15.75,.73)
fx(462,15.96,3.74,.074,1.9,1,.55,.43,lo=8000)
air(17.55,.45,.045);fx(1430,18.87,.62,.058,.083);fx(1438,20.32,.8,.065,.04)
# The interruption
fx(494,20.29,6.1,.056,3.1,1,.07,.28,lo=1000,hi=26)
fx(2531,21.8,4.65,.04,3.15,1,.2,.1,p=.16)
fx(1387,24.65,1.96,.047,4.9,1.25,.03,.07,-.29)
for t in [20.5,21.5,22.5,23,23.5,24,24.5,24.75,25,25.25,25.5,25.75,26,26.125,26.25,26.375]:
    fx(1061,t,.24,.034,.182,.86 if t%1==0 else 1.08,p=rng.uniform(-.5,.5))
    if t>=22:play(t-.048,'s',47 if t<24 else 45,.52,.039,.05)
for t in [21.95,22.34,24.1,24.36,25.5]:
    a=fs(.19);put(effects,t,env(np.sin(2*np.pi*150*a)+.35*np.sin(2*np.pi*311*a),.04,.05),.048)
for i,n in enumerate([23.95,24.53,24.99,25.37,25.63,25.84,26,26.125,26.23,26.31,26.38,26.44]):
    a=fs(.51);f=[880,1108.73,659.26][i%3]
    y=(np.sin(2*np.pi*f*a)+.49*np.sin(2*np.pi*1.5*f*a))*np.exp(-a*14)
    put(effects,n,env(y,.004,.08),.073,rng.uniform(-.59,.59))
air(24.87,1.66,.039)
# Resolve to a single answer
for t,c,k in [(27,G,.57),(29,F,.74),(31,A,.95),(33,B,1),(35,G,1.17),(37,D,1.21)]:
    bar(t,c,k,t>=31)
for t in [28.5,29.5,30,30.5,30.75]:hit(t,.55)
lead(27,[(0,69),(.75,73),(1.5,74),(2.5,78)],.76)
lead(31,[(0,76),(.75,73),(1.5,74),(2,78),(3,81),(4,83),(4.75,81),(5.5,76),(6,78),(6.75,74)],1.04)
for t in [30.42,33.5,34.64,36.18,38.52]:air(t,31-t if t<31 else .41,.026)
air(31,1.28,.03,-1);air(35,1.21,.035,-1);air(37,.9,.031,-1)
for t in [30.5,30.75,32.75,34.75,36.25,36.5,36.75]:sn(t,.66)
fx(502,30.53,3.2,.034,5,1,.32,.62,-.1)
fx(3022,34.3,4.22,.061,3.5,1,.57,.74)
fx(460,37.65,2.75,.023,.07,1.12,.14,.4)
fx(1430,38.93,.58,.074,.073);fx(1438,39.22,.85,.054,.014)
bar(39,G,.68,False,2.7)
for t,n in [(39,74),(40,69),(40.75,73),(41.5,74)]:play(t,'p',n,2.56,.052,.3)
air(41.42,.56,.021)
bar(42,D,.61,False,2.85)
for i,n in enumerate([62,66,69]):
    play(42+i*.168,'P',n,2.63,.053,(i-1)*.21)
    play(42+i*.168,'g',n+12,2.63,.014,(i-1)*.25)
# Arrange dialogue with space for sync sound.
starts=[(.04,'hook'),(2.14,'flight'),(5.01,'moon'),(7.1,'college'),(10.55,'sit'),(12.16,'team'),(15.16,'band'),(18.17,'photo'),(20.66,'you'),(22.04,'dues'),(23.87,'room'),(27.08,'chapt'),(31.9,'person'),(35.04,'there'),(37.48,'hey'),(38.12,'here'),(42.45,'end')]
for t,f in starts:
    x=filt(src('audio/'+f+'.wav'),85,'highpass')
    x=filt(x,14000)+.14*filt(x,[1600,5100],'bandpass')
    x=x/level(x)
    x=np.tanh(x*.27)*.88
    human=f in ['sit','hey','here']
    put(voice,t,env(x,.006,.03),.98 if human else 1,.09 if human else 0)
    if human:
        put(voice,t+.054,x,.114,-.47);put(voice,t+.082,x,.089,.4)
music=room(music,2.58,.53);beats=room(beats,1.83,.36);voice=room(voice,.94,.105)
bed=music*.91+beats*1.03
bed*=curve([(0,.85),(4.2,1),(6,.96),(7,.65),(9.6,.89),(10.1,.14),(11.35,.24),(12,1),(17.75,1.1),(18.35,.7),(20,.46),(20.35,.03),(21.6,.22),(25,1),(26.43,1),(26.53,.005),(26.97,.005),(27.13,.83),(30.6,.87),(31,1),(36,1.12),(37.48,.96),(38.81,1.12),(39.08,.8),(41,.78),(42,.85),(43.3,.69),(44.92,0)])
effects*=curve([(0,1),(26.46,1),(26.55,.01),(26.95,.01),(27.02,1),(45,1)])
presence=ndimage.uniform_filter1d(np.abs(voice[:,0]),int(.11*r))
duck=ndimage.uniform_filter1d(np.clip(presence*14,0,1),int(.135*r))
bed*=(1-.4*duck[:,None])
effects*=(1-.19*duck[:,None])
for s,x in [('bed',bed),('effects',effects),('vo',voice)]:print(s,round(float(level(x)),3),abs(x).max())
out=voice+bed+effects
out=env(.91*np.tanh(out*1.12),.003,.45)
sf.write(P/'premix.wav',out,r,subtype='PCM_24')
