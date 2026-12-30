"""foto + máscara → la foto de fondo y la capa de lo que va delante de las letras (con transparencia; solo la franja donde puede haber letras).
Uso: capas.py foto.png mascara.png salida(sin extensión) ancho [q=82] [hasta=.62] [corte=.36,.725] [suf=-m]"""
import sys, os, numpy as np; from PIL import Image
f,m,o,w=sys.argv[1:5]; w=int(w); K=dict(a.split('=') for a in sys.argv[5:]); q=int(K.get('q',82)); ha=float(K.get('hasta',1)); suf=K.get('suf','')
F=Image.open(f).convert('RGB'); M=Image.open(m).convert('L').resize(F.size,Image.LANCZOS)
if 'corte' in K: a,b=[float(v) for v in K['corte'].split(',')]; c=(round(F.width*a),0,round(F.width*b),F.height); F=F.crop(c); M=M.crop(c)
h=round(F.height*w/F.width); F=F.resize((w,h),Image.LANCZOS); M=M.resize((w,h),Image.LANCZOS)
F.save(o+suf+'.webp',quality=q,method=6)
A=np.asarray(M).astype(float)/255; A=np.clip((A-.12)/.80,0,1); A[int(h*ha):]=0; C=np.dstack([np.asarray(F),(A*255).astype('uint8')]); C[A==0]=0
Image.fromarray(C.astype('uint8'),'RGBA').save(o+'-hilos'+suf+'.webp',quality=q,method=6,alpha_quality=90)
print(o+suf,{k:os.path.getsize(k)//1024 for k in (o+suf+'.webp',o+'-hilos'+suf+'.webp')},'KB')
