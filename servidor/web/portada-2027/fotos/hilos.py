"""Los 12 hilos sobre la mesa. En planta: curvas dibujadas a mano que se relajan como una varilla elástica (largo fijo, sin quiebres).
En altura: cada cruce pasa por arriba o por abajo, y el hilo sube y baja con su rigidez. Deja render/hilos.npz."""
import numpy as np, json, sys
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
R=.092; N=260
J=np.array([-5.05,-2.35]); A0=np.radians(7); DJ=np.array([np.cos(A0),np.sin(A0)]); nJ=np.array([-DJ[1],DJ[0]])
PX=.72; Y0=.18; DY=.31; yf=[Y0-DY*i for i in range(12)]
P=json.load(open('render/dibujo.json')); P={int(k):v for k,v in P['hilos'].items()}
capa=[7,9,4,3,5,6,8,1,2,10,0,11]            # quién pasa por arriba de quién (más alto, más arriba)
sal=[ .30, .20, .05, .12,-.10, .0, .26,-.05,-.22,-.15,-.27,-.32]   # de dónde sale cada uno en la punta de la vaina (de arriba a abajo)
alt=[ .60, .80, .36, .62, .30, .84, .40, .56, .74, .34, .60, .46]
X=[];Ls=[]
for i in range(12):
    a=J-DJ*.6+nJ*sal[i]; b=J+DJ*.15+nJ*sal[i]*1.04
    e=np.array([PX-.5,yf[i]]); pts=np.array([a,b,*P[i],e,[PX,yf[i]]])
    t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1)**.6)]
    q=CubicSpline(t,pts,bc_type=((1,DJ*1.2),(1,(1.2,0))))(np.linspace(0,t[-1],5000)); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
    X.append(np.stack([np.interp(np.linspace(0,s[-1],N),s,q[:,k]) for k in range(2)],1)); Ls.append(s[-1]/(N-1))
X=np.array(X); L=np.array(Ls)[:,None]; F0,F1=8,8; X0=X.copy()
for i in range(12):
    X0[i,:F0]=J-DJ*.6+nJ*sal[i]+DJ*L[i]*np.arange(F0)[:,None]; X0[i,-F1:]=np.c_[PX-np.arange(F1)[::-1]*L[i,0],np.full(F1,yf[i])]
fix=np.zeros(N,bool); fix[:F0]=fix[-F1:]=True; X[:,fix]=X0[:,fix]
for it in range(int(sys.argv[1]) if len(sys.argv)>1 else 260):
    for k in (1,3,7):                        # rigidez a varias escalas: sin ondas chicas
        m=(X[:,:-2*k]+X[:,2*k:])/2-X[:,k:-k]; d=np.zeros_like(X); d[:,k:-k]+=m*.25; X+=d; X[:,fix]=X0[:,fix]
    for _ in range(30):
        v=X[:,1:]-X[:,:-1]; n=np.linalg.norm(v,axis=2,keepdims=True); c=v*(1-L[:,None]/n)*.5; X[:,:-1]+=c*.9; X[:,1:]-=c*.9; X[:,fix]=X0[:,fix]
# liso de verdad: se vuelve a pasar una curva por pocos puntos
for i in range(12):
    a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(X[i],axis=0),axis=1))]; k=np.unique(np.r_[np.linspace(0,N-1,34).astype(int),2,N-4]); c=CubicSpline(a[k],X[i][k],bc_type=((1,DJ),(1,(1.,0.)))); X[i]=c(np.linspace(0,a[-1],N))
# altura
Q=X.reshape(-1,2); idx=np.repeat(np.arange(12),N); num=np.tile(np.arange(N),12); z=np.full((12,N),R)
u=np.linspace(0,1,N)
for i in range(12): z[i]=R+(alt[i]-R)*np.exp(-(np.arange(N)/26.)**2)
z0=z.copy(); Fz=14
pr=cKDTree(Q).query_pairs(2*R,output_type='ndarray'); pr=pr[(idx[pr[:,0]]!=idx[pr[:,1]])|(abs(num[pr[:,0]]-num[pr[:,1]])>12)]
pr=pr[(num[pr]>Fz).all(1)]
rk=np.array(capa)[idx]*1000+num; sw=rk[pr[:,0]]>rk[pr[:,1]]; pr[sw]=pr[sw][:,::-1]     # pr[:,1] pasa por arriba
g=np.sqrt(np.maximum((2*R)**2-np.sum((Q[pr[:,0]]-Q[pr[:,1]])**2,1),0))*1.03
z=z.ravel()
for it in range(6000):
    Z=z.reshape(12,N)
    for k in (1,4):
        m=(Z[:,:-2*k]+Z[:,2*k:])/2-Z[:,k:-k]; Z[:,k:-k]+=m*.35
    Z-=.0009; Z[:,:Fz]=z0[:,:Fz]; Z[:,-F1:]=R; z=np.maximum(Z,R).ravel()
    f=g-(z[pr[:,1]]-z[pr[:,0]]); q=f>0
    if q.any(): np.maximum.at(z,pr[q,1],z[pr[q,1]]+f[q]*.5); 
from scipy.ndimage import gaussian_filter1d
z=z.reshape(12,N); zz=gaussian_filter1d(z,3.2,axis=1,mode='nearest'); zz[:,-F1:]=R; z=np.maximum(zz,R)
X=np.dstack([X,z])
out=[np.r_[X[i],np.c_[np.linspace(PX+.06,11,60),np.full(60,yf[i]),np.full(60,R)]] for i in range(12)]
np.savez('render/hilos.npz',h=np.array(out),J=J,DJ=DJ,PX=PX,yf=yf,R=R,A0=A0)
import PIL.Image as I, PIL.ImageDraw as D
C=['#0B5FFF','#FF7A1A','#18A957','#8A5A3C','#8D979F','#FFFFFF','#E5383B','#1b1d1f','#F7C600','#7A4FE0','#F58FB6','#19C6C1']
im=I.new('RGB',(1600,900),'#cfd4d1'); g=D.Draw(im); f=lambda p:(800+p[0]*100,450-p[1]*100)
seg=sorted(((o[k,2]+o[k+1,2],i,k) for i,o in enumerate(out) for k in range(len(o)-1)))
for _,i,k in seg:
    a,b=f(out[i][k]),f(out[i][k+1]); g.line([a,b],fill='#00000033' if 0 else '#555',width=22)
    g.line([a,b],fill=C[i],width=18); g.ellipse([b[0]-9,b[1]-9,b[0]+9,b[1]+9],fill=C[i])
a=J-DJ*4; g.line([f(a),f(J)],fill='#111',width=104)
im.save('ref/hilos.png'); print('zmax',z.max().round(2),'pares',len(pr))
