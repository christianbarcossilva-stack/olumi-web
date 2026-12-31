"""Video: la cámara vuela a ras de los hilos, desde la punta del cable hasta el peine. Usa la misma escena de cable.py. python vuelo.py f0=0 f1=240 n=240 w=1280 h=720 spp=24 dir=…"""
import sys, os, runpy
AA=dict(a.split('=') for a in sys.argv[1:]); here=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,here)
sys.argv=[os.path.join(here,'cable.py'),'foto=0']; g=runpy.run_path(sys.argv[0]); globals().update({k:v for k,v in g.items() if not k.startswith('__')})
N=int(AA.get('n',240)); f0=int(AA.get('f0',0)); f1=int(AA.get('f1',N)); W=int(AA.get('w',1280)); H=int(AA.get('h',720)); SPP=int(AA.get('spp',24)); DIR=AA['dir']; os.makedirs(DIR,exist_ok=True); paso=int(AA.get('paso',1))
import numpy as np; from scipy.interpolate import CubicSpline
xs=[float(V[-1][0]),PX]; print('punta',V[-1],'peine',PX,'y',yf[0],yf[-1],'R',R)
x0,x1=xs; ym=float(yf[0]+yf[-1])/2; jy=float(V[-1][1])
t=[0,.22,.5,.78,1]
P=np.array([[x0-2.6,jy-2.2,2.6],[x0-.4,jy-2.0,2.3],[x0+2.2,ym-2.3,2.2],[x1-1.6,ym-2.9,3.0],[x1-.2,ym-1.6,7.6]]); M_=np.array([[x0-.7,jy+.1,.45],[x0+.9,jy+.1,.3],[x0+4.2,ym+.2,.2],[x1-.1,ym+.1,.15],[x1-.3,ym+.1,0]])
cp,cm=CubicSpline(t,P),CubicSpline(t,M_)
c=bpy.data.cameras.new('v'); c.lens=32; c.sensor_width=36; o=bpy.data.objects.new('v',c); s.collection.objects.link(o); s.camera=o; c.dof.use_dof=True; c.dof.aperture_fstop=1.1
s.render.use_persistent_data=True
for k in range(f0,f1,paso):
    q=k/(N-1); q=q*q*(3-2*q)*.7+q*.3; p=Vector(cp(q)); m=Vector(cm(q)); o.location=p; o.rotation_euler=(m-p).to_track_quat('-Z','Y').to_euler(); c.dof.focus_distance=(m-p).length
    f=f'{DIR}/{k:04d}.png'
    if not os.path.exists(f): sacar(f,W,H,SPP,um=.05,reb=5)
