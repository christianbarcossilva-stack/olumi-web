import cv2, numpy as np, json, subprocess, sys, soundfile as sf, wave
from scipy.signal import butter, sosfilt
from partes import S
FPS=30; W,H,B=1920,970,110; V=json.load(open('voces.json')); SR=44100
import os
def img(n): return cv2.imread(f'esc/{n}.png' if os.path.exists(f'esc/{n}.png') else f'cap/{n}.png')   # 2880×1456
subs={}; k=0
for i,s in enumerate(S):
    for j,_ in enumerate(s['say']): subs[(i,j)]=cv2.imread(f'sub/{k}.png'); k+=1
negro=np.full((B,W,3),(18,16,14),np.uint8); URL=[cv2.imread(f'sub/url{i}.png',-1) for i in (0,1)]
# ---- tiempos
t=0; TL=[]; AU=[]; SON=[]
for i,s in enumerate(S):
    t0=t; u=t0+(.55 if s.get('son') else .3); L=[]
    for (a,b,q,f,d,tx) in [x for x in V if x[0]==i]:
        L.append((u,u+d,b)); AU.append((u,f,q)); u+=d+.4
    fin=(L[-1][1] if L else t0+.3); clic=None
    if s.get('cur'):
        clic=max(fin-.35,t0+1.1) if not s.get('cur2') else max(t0+1.1,t0+1.3); 
        if s.get('cur2'): c2=max(fin-.1,clic+1.0); SON.append((c2,'clic')); u2=c2
        SON.append((clic,'clic')); fin=max(fin,(c2 if s.get('cur2') else clic)+.12)
    if s.get('son'): SON.append((t0+.05,s['son']))
    t=fin+s.get('pos',.4); TL.append(dict(s=s,t0=t0,t1=t,L=L,clic=clic,clic2=c2 if s.get('cur2') else None))
DUR=t+.4; print('dura',round(DUR,1)); json.dump([[x['s']['img'],round(x['t0'],2),round(x['t1'],2)] for x in TL],open('tiempos.json','w'))
# ---- sonido
A=np.zeros(int((DUR+1)*SR),np.float32); rng=np.random.default_rng(3)
def pon(x,t,g=1): a=int(t*SR); A[a:a+len(x)]+=x[:len(A)-a]*g
for (u,f,q) in AU:
    x,sr=sf.read(f,dtype='float32'); x=np.interp(np.arange(0,len(x),sr/SR),np.arange(len(x)),x).astype('float32')
    if q=='O': x=sosfilt(butter(2,[380,3600],'band',fs=SR,output='sos'),x).astype('float32')*1.35   # como sale del parlante de la notebook
    pon(x,u,.8)
def son(n):
    if n=='clic': e=np.arange(int(.05*SR))/SR; return (np.sin(2*np.pi*1500*e)*np.exp(-e*160)+rng.normal(0,.35,len(e))*np.exp(-e*420)).astype('float32')*.22
    e=np.arange(int(.34*SR))/SR; x=np.zeros(len(e)); x+=rng.normal(0,.6,len(e))*np.exp(-e*260)*.5
    for a,fq in ((.05,880),(.15,1318)): m=e>=a; x[m]+=np.sin(2*np.pi*fq*(e[m]-a))*np.exp(-(e[m]-a)*16)*.35
    return x.astype('float32')*.4
for (u,n) in SON: pon(son(n),u)
sf.write('out/audio.wav',np.clip(A,-1,1),SR)
if 'audio' in sys.argv: sys.exit()
# ---- imagen
ease=lambda x: 0 if x<=0 else 1 if x>=1 else x*x*(3-2*x)
def rect(c): cx,cy,z=c; w=1440/z; h=728/z; x=min(max(cx-w/2,0),1440-w); y=min(max(cy-h/2,0),728-h); return np.array([x,y,w])
def ver(I,r):
    x,y,w=r; z=W/(w*2); M=np.float32([[z,0,-x*2*z],[0,z,-y*2*z]]); return cv2.warpAffine(I,M,(W,H),flags=cv2.INTER_AREA if z<.8 else cv2.INTER_LINEAR if abs(z-1)>.004 else cv2.INTER_NEAREST) if z>=.8 else cv2.resize(I[int(round(y*2)):int(round(y*2+w*2*H/W)),int(round(x*2)):int(round(x*2+w*2))],(W,H),interpolation=cv2.INTER_AREA)
FL=np.array([[0,0],[0,31],[7.2,24.6],[11.8,35.2],[16.6,33.2],[12.1,22.9],[21.8,22.9]])*1.25
def flecha(F,x,y):
    P=np.round((FL+[x,y])*16).astype(np.int32); cv2.fillPoly(F,[P],(20,20,20),cv2.LINE_AA,4); cv2.polylines(F,[P],True,(255,255,255),3,cv2.LINE_AA,4)
def pega(F,P,x,y):
    h,w=P.shape[:2]; a=P[:,:,3:].astype(np.float32)/255; R=F[y:y+h,x:x+w]; R[:]=(R*(1-a)+P[:,:,:3]*a).astype(np.uint8)
N=int(DUR*FPS); solo=[float(x) for x in sys.argv[1:]] if len(sys.argv)>1 else None
C={}; 
def I(n):
    if n not in C:
        if len(C)>3: C.pop(next(iter(C)))
        C[n]=img(n)
    return C[n]
app=lambda s: not s['img'].startswith('k-')
def cuadro(tt):
    i=next((i for i,x in enumerate(TL) if tt<x['t1']),len(TL)-1); x=TL[i]; s=x['s']; d=tt-x['t0']; prev=TL[i-1]['s'] if i else None
    mismo=prev is not None and (app(prev)==app(s)) and not (s['img'] in('p0','h0','s0','baja') )
    a=rect(prev['cam']) if mismo else rect((s['cam'][0],s['cam'][1],max(1,s['cam'][2]-.06))); b=rect(s['cam']); r=a+(b-a)*ease(d/(.85 if mismo else 2.2))
    F=ver(I(s['img']),r).copy()
    f=d/.24
    if prev is not None and f<1: F=cv2.addWeighted(ver(I(prev['img']),a if mismo else rect(prev['cam'])),1-ease(f),F,ease(f),0)
    P=lambda p: ((p[0]-r[0])*W/r[2],(p[1]-r[1])*W/r[2])
    if s.get('anillo') and d>.6:
        bx,by,bw,bh=s['anillo']; q=P((bx+bw/2,by+bh/2)); ph=(d*.9)%1; O=F.copy(); cv2.circle(O,(int(q[0]*16),int(q[1]*16)),int((30+46*ph)*16),(30,160,255),4,cv2.LINE_AA,4); F=cv2.addWeighted(O,1-ph,F,ph,0)
    if s.get('cur'):
        ini=(s['cam'][0]+90/s['cam'][2]*2,s['cam'][1]+150/s['cam'][2]); 
        if mismo and prev.get('cur'): ini=prev.get('cur2') or prev['cur']
        p=np.array(ini)+(np.array(s['cur'])-ini)*ease((tt-(x['clic']-.95))/.8)
        if x['clic2']: p=p+(np.array(s['cur2'])-s['cur'])*ease((tt-(x['clic']+.25))/.7)
        q=P(p)
        for c in (x['clic'],x['clic2']):
            if c and 0<=tt-c<.45: e=(tt-c)/.45; O=F.copy(); cv2.circle(O,(int(q[0]*16),int(q[1]*16)),int((10+44*e)*16),(255,95,11),-1,cv2.LINE_AA,4); F=cv2.addWeighted(O,.45*(1-e),F,1-.45*(1-e),0)
        if d>.15: flecha(F,*q)
    if s.get('url') and d>.25: U=URL[0 if 'scanner' in s['url'] else 1]; pega(F,U,*s.get('upos',(520,H-U.shape[0]-60)))
    B_=negro
    for (u0,u1,j) in x['L']:
        if tt>=u0-.2: B_=subs[(i,j)]
    Z=np.empty((H+B,W,3),np.uint8); Z[:H]=F; Z[H:]=B_
    Z[H:H+4,:]=(30,27,24); Z[H:H+4,:int(W*tt/DUR)]=(255,95,11)
    if tt<.4: Z=(Z*ease(tt/.4)).astype(np.uint8)
    if DUR-tt<.4: Z=(Z*ease((DUR-tt)/.4)).astype(np.uint8)
    return Z
if solo:
    for tt in solo: cv2.imwrite(f'out/c{tt:06.2f}.png',cuadro(tt))
    sys.exit()
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H+B}','-r',str(FPS),'-i','-','-i','out/audio.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart','out/t.mp4'],stdin=subprocess.PIPE)
for k in range(N): ff.stdin.write(cuadro(k/FPS).tobytes())
ff.stdin.close(); assert ff.wait()==0; os.rename('out/t.mp4','out/video.mp4')
