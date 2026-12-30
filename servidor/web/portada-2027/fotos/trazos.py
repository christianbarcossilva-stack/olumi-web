"""hilos.json (los 12 hilos proyectados por la cámara de la foto) → trazos SVG livianos para la capa digital. Uso: trazos.py hilos.json salida.js"""
import json,sys,numpy as np
d=json.load(open(sys.argv[1])); O=[]
for p in d['hilos']:
    p=np.array(p); k=np.argmax(p[:,0]>d['peine']-3); q=p[:k+1]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; n=26
    u=np.linspace(0,s[-1],n); c=np.stack([np.interp(u,s,q[:,j]) for j in (0,1)],1); t=np.gradient(c,axis=0)/3
    f=lambda a:('%.1f'%a).rstrip('0').rstrip('.')
    t_='M'+f(c[0,0])+' '+f(c[0,1])+''.join('C'+' '.join(f(v) for v in (*(c[i]+t[i]),*(c[i+1]-t[i+1]),*c[i+1])) for i in range(n-1))+'H1040'; O.append(t_)
V=d.get('vaina') or [[],[]]; g=lambda L:' '.join(f'{a} {b}' for a,b in L if a>-60)
va='M'+g(V[0])+'L'+g(V[1][::-1])
json.dump({'vaina':va,'alto':d['alto'],'peine':d['peine'],'y':[round(p[-1][1],1) for p in d['hilos']],'d':O},open(sys.argv[2],'w'),separators=(',',':'))
import os; print(os.path.getsize(sys.argv[2])//1024,'KB',d['alto'],d['peine'],[p[-1][1] for p in d['hilos']])
