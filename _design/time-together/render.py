"""Run 'python render.py sheet' for a proof, 'python render.py film' for the master."""
from artwork import *
from cut import shots
import sys, subprocess as sp
field=np.linspace(-1,1,W)[None,:]**2+np.linspace(-1,1,H)[:,None]**2
def atten(a):return cv.merge([np.uint8(255*np.clip(a,0,1))]*3)
vignette=atten(1-.142*field**1.18)
archive=atten((1-.09*field)*(1-.63*np.linspace(0,1,H)[:,None]**4*np.linspace(1,.3,W)[None,:]))
feet=atten((1-.105*field)*(1-.61*(np.linspace(0,1,H)[:,None]**3)))
left=atten((1-.13*field)*(1-.53*(np.linspace(1,0,W)[None,:]**2)))
noise=rng.normal(0,3.25,(H+320,W+350)).round().astype(np.int16)
def grain(b,n,seed):
    y=(seed*139)%319;x=(seed*193)%347
    g=noise[y:y+H,x:x+W]
    if n==2:g=g*2
    return cv.add(b,cv.merge([g,g,g]),dtype=cv.CV_8U)
def grade(lut):
    return np.uint8(np.stack([np.interp(np.arange(256),[0,26,68,130,190,230,255],a) for a in lut],1).reshape(256,1,3))
warm=grade([[15,28,62,122,179,218,244],[11,23,60,129,190,231,250],[9,18,58,137,203,242,255]])
night=grade([[15,27,63,116,164,201,230],[11,21,53,109,159,202,233],[8,15,47,102,163,213,245]])
mono=grade([[15,26,65,124,179,219,240],[13,26,66,130,191,230,249],[12,24,66,134,197,241,255]])
def lens(b,zoom,x,y,jitter=0):
    h,w=b.shape[:2]
    if (w,h)==(W,H) and zoom==1:return b
    s=max(W/w,H/h)*zoom
    l=min(0,max(W-s*w,W/2-x*w*s));u=min(0,max(H-s*h,H/2-y*h*s))
    if jitter:l+=rng.normal(0,jitter);u+=rng.normal(0,jitter)
    return cv.warpAffine(b,np.float32([[s,0,l],[0,s,u]]),(W,H),flags=cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
def border(im,cx,cy,z,angle):
    # The print comes to rest on the same cream stock as the final lockup.
    d=desk.copy()
    q=math.radians(angle);c,s=math.cos(q),math.sin(q)
    a=z*c;b=z*s
    m=np.float32([[a,b,cx-a*960-b*540],[-b,a,cy+b*960-a*540]])
    pp=np.int32(np.float32([[-46,-46,1],[1966,-46,1],[1966,1148,1],[-46,1148,1]]) @ m.T)
    cv.fillConvexPoly(d,pp+[13,20],rgb('#E2D7C2'),cv.LINE_AA)
    cv.fillConvexPoly(d,pp,rgb('#FFFFFF'),cv.LINE_AA)
    cv.polylines(d,[pp],True,rgb('#D3C6B2'),2,cv.LINE_AA)
    cv.warpAffine(im,m,(W,H),dst=d,borderMode=cv.BORDER_TRANSPARENT,flags=cv.INTER_LINEAR)
    return d
def closing(im,t):
    a=smooth((t-39.35)/.61)
    if a==0:return im
    b=border(im,960-375*a,540+8*a,1-.506*a,4.3*a)
    for i,text in enumerate(['Be in the','moments','you make.']):
        u=(t-39.80-.132*i)/.34
        if u<0:continue
        x=1160
        y=[395,528,679][i]
        if i==2:
            v=smooth((t-40.42)/.35)
            cv.fillConvexPoly(b,np.int32([[x-8,y+16],[x+v*642,y-5],[x+v*645,y+44],[x-12,y+64]]),rgb(yellow),cv.LINE_AA)
        put(b,label(text,133),x+44*(1-ease(u)),y,anchor=0,op=ease(u))
    return b
def frame(raw,shot,f):
    start,stop,id,*args=shot
    p=(f-start)/max(1,stop-start-1);t=f/24
    if id=='ask':
        b=answer(t)
        return lens(b,1+.029*p+.22*bound((p-.94)/.06)**3,.49,.52)
    if id=='brand':return brand(t)
    if id=='black':
        b=flat(W,H,'#100F0E')
        if t<21 and f==489:shade(b,paper,.84)
        return b
    _,z0,z1,x,y,*stride=args
    z=z0+(z1-z0)*p
    if id=='flight':z=z0
    if id=='apollo':
        y+=.057*(.5-p)
    if id=='u3':z=1
    b=lens(raw,z,x,y)
    if t<4.125 or (20.4<t<26.5) or id=='u47' or id=='u42':
        if t<1.37 or 2<=t<4.125 or id=='u42':
            b=cv.cvtColor(cv.cvtColor(b,cv.COLOR_BGR2GRAY),cv.COLOR_GRAY2BGR)
            b=cv.LUT(b,mono)
        else:b=cv.LUT(b,night)
    else:
        b=cv.LUT(b,warm)
    if id=='u6':vid=feet
    elif id in ['flight','earth','boot']:vid=archive
    elif id==4806:vid=left
    else:vid=vignette
    b=cv.multiply(b,vid,scale=1./255)
    if t<1.38:shade(b,'#0B0A08',.46)
    if 24<=t<27:shade(b,'#090909',.13+.25*(t-24)/2.5)
    if t<2:opening(b,f)
    if 2.333<=t<4.125:date_label(b,'NORTH CAROLINA   /   1903')
    if 5<=t<6.166:date_label(b,'LUNAR ORBIT   /   1968')
    if id=='boot':date_label(b,'TRANQUILITY BASE   /   1969')
    if id=='u6':
        a=label('Sit with us.',154,paper,'hand')
        put(b,a,960,815-.9*(f-start),.97+.03*ease(p*1.7),angle=3,reveal=ease((t-10.45)/.96))
        stroke(b,165,1172,862,(t-11.045)/.21)
    if id==4806:
        v=pop((t-20.625)/.37)
        put(b,label('Where',134,paper),155,387+24*(1-v),anchor=0,op=min(1,.5+v))
        v=pop((t-20.91)/.28)
        if v>0:put(b,label('are you?',134,yellow),155,535+25*(1-v),anchor=0,op=v)
    if 24<=t<26.5:questions(b,t)
    if t>=39:
        b=closing(b,t)
    # Isolated photographic flashes, never a repeating strobe.
    if f in (48,49,456,457,936,937,938):
        shade(b,'#FFF7DC',{48:.31,49:.11,456:.56,457:.13,936:.84,937:.32,938:.1}[f])
    if f in (107,108,109,110,111,112,113,114,115,116,117,118,119):shade(b,'#e78931',.1*(119-f)/12)
    if t<39.85:
        b=grain(b,2 if 2<=t<5 else 1,f)
    return b
def seq(only=None):
    for shot in shots:
        s,e,i,*p=shot
        ns=list(range(s,e)) if only==None else sorted(set(range(s,e))&only)
        if not ns:continue
        cap=None;src=None
        if isinstance(i,int):cap=cv.VideoCapture(f'media/c{s}.mp4')
        elif p:src=cv.imread(f'media/{i}.jpg');assert src is not None,i
        k=s
        for n in ns:
            if cap:
                while k<n:cap.grab();k+=1
                ok,src=cap.read();assert ok,(s,e,n);k+=1
            yield n,frame(src,shot,n)
        if cap:cap.release()
dest='out/ChaptOS-Twelve-Seconds-master.mp4'
def film():
    args=['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','24','-i','-','-i','audio/mix.wav','-map','0:v','-map','1:a','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1','-c:v','libx264','-preset','fast','-crf','16','-threads','5','-profile:v','high','-level','4.1','-g','48','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','320k','-ar','48000','-movflags','+faststart','-metadata','title=ChaptOS | Twelve Seconds','-metadata','artist=ChaptOS',dest]
    proc=sp.Popen(args,stdin=sp.PIPE)
    try:
        for n,b in seq():
            proc.stdin.write(b.data)
            if n%120==0:print(n//24,'s',flush=True)
    finally:
        proc.stdin.close()
        if proc.wait()!=0:raise RuntimeError('ffmpeg')
def sheet():
    times={(s+e)//2 for s,e,*x in shots}|{round(t*24) for t in (10.85,21.5,24.64,25.85,26.42,27.04,27.84,28.54,29.7,39.23,39.8,40.8,42.24,43.7)}
    w,h=336,189
    a=np.zeros((((len(times)+3)//4)*(h+20),4*w,3),np.uint8)
    for i,(n,b) in enumerate(seq(times)):
        x=i%4*w;y=i//4*(h+20);a[y:y+h,x:x+w]=cv.resize(b,(w,h),interpolation=cv.INTER_AREA)
        cv.putText(a,'%.2f'%(n/24),(x+4,y+h+16),cv.FONT_HERSHEY_SIMPLEX,.48,(230,230,230),1,cv.LINE_AA)
    cv.imwrite(str(P/'proof.jpg'),a,[cv.IMWRITE_JPEG_QUALITY,91])
if __name__=='__main__':
    if sys.argv[1]=='sheet':sheet()
    elif sys.argv[1]=='film':film()
    else:
        for n,b in seq({round(float(t)*24) for t in sys.argv[1:]}):cv.imwrite(str(P/f'frame{n}.jpg'),b)
