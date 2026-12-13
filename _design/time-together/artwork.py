"""Titles, paper and motion elements for the 1920 x 1080 negative."""
import cv2 as cv, numpy as np, os,math,functools
from PIL import Image,ImageFont,ImageDraw
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from cut import P
cv.setNumThreads(3)
W,H=1920,1080
ink='#26211B';yellow='#FFE5A0';paper='#FFFCF6';purple='#6941ac'
def rgb(s):return tuple(bytes.fromhex(s[1:])[::-1])
def fontprep():
    for n,path,weight in [('display','../../assets/fonts/BricolageGrotesque',785),('text','../../assets/fonts/Inter',540),('mono','../../assets/fonts/IBMPlexMono-500',0),('hand','media/Caveat-500_700',700)]:
        f=P/(n+'.ttf')
        if not f.exists():
            face=TTFont(path+'.woff2');face.flavor=None
            if weight:instantiateVariableFont(face,{'wght':weight},inplace=True)
            face.save(f)
P.mkdir(parents=True,exist_ok=True)
fontprep()
@functools.lru_cache(160)
def label(txt,size=100,col=ink,face='display',tracking=None):
    f=ImageFont.truetype(str(P/(face+'.ttf')),size)
    if tracking is None:tracking={'display':-.043,'text':-.027,'mono':.063,'hand':-.01}[face]
    gap=size*tracking
    im=Image.new('RGBA',(int(f.getlength(txt)+size*3+abs(gap)*len(txt)),size*3))
    draw=ImageDraw.Draw(im)
    x=size*.75
    for i,c in enumerate(txt):
        if i:x+=f.getlength(txt[i-1]+c)-f.getlength(c)+gap
        draw.text((x,size*.44),c,col,font=f)
    return np.ascontiguousarray(np.array(im.crop(im.getbbox()))[:,:,[2,1,0,3]])
def bound(t):return max(0,min(t,1))
def ease(t):return 1-(1-bound(t))**4
def smooth(t):
    x=bound(t);return x*x*(3-2*x)
def pop(t):
    x=bound(t)-1;return 1+2.24*x*x*x+1.24*x*x
def flat(w,h,col):
    return np.full((h,w,3),rgb(col),np.uint8)
def rect(w,h,col,rad=0,edge=ink,th=0):
    im=Image.new('RGBA',(w*2,h*2))
    ImageDraw.Draw(im).rounded_rectangle((1,1,w*2-1,h*2-1),rad*2,col,edge if th else None,th*2)
    return cv.resize(np.array(im)[:,:,[2,1,0,3]],(w,h),interpolation=cv.INTER_AREA)
def put(dst,im,x,y,z=1,anchor=.5,op=1,angle=0,reveal=1):
    if op<=.001 or z<=.005 or reveal<=0:return
    if z!=1:
        im=cv.resize(im,None,fx=z,fy=z,interpolation=cv.INTER_LINEAR if z>1 else cv.INTER_AREA)
    h,w=im.shape[:2]
    if angle:
        M=cv.getRotationMatrix2D((w/2,h/2),angle,1)
        nw=int(abs(M[0,0])*w+abs(M[0,1])*h)+3;nh=int(abs(M[1,0])*w+abs(M[1,1])*h)+3
        M[:,2]+=[(nw-w)/2,(nh-h)/2];im=cv.warpAffine(im,M,(nw,nh))
        h,w=im.shape[:2]
    left=int(round(x-w*anchor));top=int(round(y-.5*h))
    l=max(0,left);tt=max(0,top);rr=min(dst.shape[1],left+int(w*reveal));bb=min(dst.shape[0],top+h)
    if l>=rr or bb<=tt:return
    m=im[tt-top:bb-top,l-left:rr-left];d=dst[tt:bb,l:rr,:3]
    if m.shape[2]==3:
        if op==1:d[:]=m
        else:cv.addWeighted(d,1-op,m,op,0,dst=d)
    else:
        alpha=(m[:,:,3:4].astype(np.float32)*(min(1,op)/255.0))
        d[:]=(d*(1-alpha)+m[:,:,:3]*alpha+.5).astype(np.uint8)
@functools.lru_cache(24)
def bubble(txt,sz,color):
    l=label(txt,sz,ink,'text')
    h,w=l.shape[:2];gap=round(sz*.67)
    im=rect(w+gap*2,h+gap*2,color,int(sz*.75),'#C4B3DA' if color=='#EEE7F8' else '#FFFCF6',2)
    put(im,l,im.shape[1]/2,im.shape[0]/2)
    return im
@functools.lru_cache(8)
def underline(w,h,col,up=False):
    im=np.zeros((h*4,w*4,4),np.uint8)
    t=np.linspace(0,1,256);u=1-t
    y=.44+(-1 if up else 1)*(.2-.19*4*u*t)+np.sin(17*t)*.028
    rad=.19*(.1+.98*np.sin(t*np.pi)**.4)
    a=np.stack((w*4*t,h*4*(y-rad)),1)
    b=np.stack((w*4*t,h*4*(y+rad)),1)
    cv.fillPoly(im,[np.vstack((a,b[::-1])).astype(np.int32)],(*rgb(col),255))
    return cv.resize(im,(w,h),interpolation=cv.INTER_AREA)
def stroke(im,w,x,y,u,col=yellow):
    put(im,underline(w,45,col),x,y,reveal=bound(u))
@functools.lru_cache(1)
def star():
    im=np.zeros((360,360,4),np.uint8)
    for x,y,a in [(125,194,114),(267,80,58),(262,262,38)]:
        v=np.arange(0,np.pi*2,.02)
        p=np.column_stack((x+a*np.cos(v)**3,y+a*np.sin(v)**3))
        cv.fillPoly(im,[p.astype(np.int32)],(*rgb(purple),255))
    return cv.resize(im,(90,90),interpolation=cv.INTER_AREA)
rng=np.random.default_rng(627)
desk=flat(W,H,paper)
papergrain=rng.normal(0,1.4,(H,W)).astype(np.int16)
desk=cv.add(desk,np.repeat(papergrain[:,:,None],3,axis=2),dtype=cv.CV_8U)
logo=cv.imread('media/mark.png',cv.IMREAD_UNCHANGED)
def shade(frame,col,amt):
    if amt<=0:return
    cv.addWeighted(frame,1-min(1.,amt),flat(W,H,col),min(amt,1),0,dst=frame)
def opening(frame,f):
    if f<12:
        a=label('What can',230,paper)
        z=1.02-.08*ease(f/6)+.005*f
    elif f<33:
        a=label('12 seconds',246,yellow)
        z=.93+.045*ease((f-12)/6)+(f-12)*.002
    else:
        a=label('change?',270,paper)
        z=1.13-.145*ease((f-33)/6)+.001*(f-33)
    put(frame,a,960,531,z)
    if 33<=f<48:stroke(frame,635,987,691,(f-33)/8)
def date_label(b,txt,black=False):
    a=label(txt,37,paper,'mono',.055)
    cv.line(b,(111,935),(164,935),rgb(yellow),5,cv.LINE_AA)
    put(b,a,190,935,anchor=0)
def questions(im,t):
    times=[23.95,24.53,24.99,25.37,25.63,25.84,26,26.125,26.23,26.31,26.38,26.44]
    locations=[(956,518,93),(1374,275,60),(470,700,65),(445,263,65),(1404,721,62),(292,493,46),(1594,514,49),(906,885,62),(933,166,54),(278,899,49),(1672,124,45),(1617,899,51)]
    for j,(at,(x,y,size)) in enumerate(zip(times,locations)):
        if t<at:continue
        q=bubble('What room?',size,('#FFFCF6','#FFE5A0','#E2D6FF','#DFEDD9')[j%4])
        u=(t-at)/.16
        put(im,q,x,y+42*(1-ease(u)),(.72+.28*pop(u))*(1+.016*(t-at)),op=min(1,.74+u))
def answer(t):
    im=desk.copy()
    u=t-27
    # The flood of messages resolves to just one question.
    q=bubble('What room is rehearsal in?',74,'#EEE7F8')
    v=smooth((u-.37)/.57)
    put(im,q,960+143*v,529-211*v,1.065-.065*ease(u/.3)-.06*v)
    v=ease((u-.69)/.32)
    put(im,star(),436,546+32*(1-v),.88,op=v)
    put(im,label('Ask Chapt',55,purple),493,549+32*(1-v),anchor=0,op=v)
    v=ease((u-1.12)/.43)
    if v>0:
        w=bound((u-1.5)/.36)
        cv.fillPoly(im,[np.int32([[393,734],[393+595*w,715],[394+595*w,785],[395,798]])],rgb(yellow))
        put(im,label('Room 204',125),394,704+50*(1-v),anchor=0,op=v)
    v=ease((u-1.65)/.39)
    put(im,label('at 7 PM.',124,ink),1007,704+49*(1-v),anchor=0,op=v)
    if u>2.14:
        v=ease((u-2.14)/.4)
        put(im,label('MUSIC CLUB   /   TONIGHT',34,'#726658','mono'),402,863+16*(1-v),anchor=0,op=v)
    return im
def brand(t):
    im=desk.copy();u=t-42
    q=label('ChaptOS',192,ink,'display',-.052)
    wide=q.shape[1]+236
    p=1-(1-bound(u/.63))**3
    x=960+(-wide/2+104)*p
    z=.88+.12*pop(u/.35)
    put(im,logo,x,496,217/logo.shape[1]*z,angle=(1-p)*-11)
    put(im,q,x+132,513,anchor=0,op=ease((u-.16)/.33),reveal=ease((u-.17)/.72))
    v=ease((u-.62)/.4)
    put(im,label('chaptos.com',46,'#574C41','mono',.03),960,692+24*(1-v),op=v)
    return im
