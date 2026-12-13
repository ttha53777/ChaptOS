import numpy as np, soundfile as sf, glob, os, functools
from scipy import signal as S, ndimage
from pathlib import Path
P=Path(os.environ.get('CHAPT_CACHE','/tmp/tmx'))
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
