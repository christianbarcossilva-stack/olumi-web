# opción B · las mismas piezas en grafito, aluminio y vidrio, con una sola parte encendida en azul
import colorsys,sys,os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','iconos3d.py')).read(); i=src.index("if __name__ == '__main__'"); G={'__name__':'x','__file__':__file__}; exec(compile(src[:i],'iconos3d','exec'),G)
M0=G['mat']; est={'ac':None}; PREF={}
def mat(nombre,color,rug=.5,metal=0,capa=0,brillo=.5,veta=None,luz=0,grano=0):
    if nombre in G['MAT']: return G['MAT'][nombre]
    h=color.lstrip('#'); r,g,b=[int(h[k:k+2],16)/255 for k in(0,2,4)]; H,L,S=colorsys.rgb_to_hls(r,g,b)
    if nombre.startswith('ladrillo'): return M0(nombre,['#3B434C','#454E58','#525C67','#363D46'][int(nombre[8:])%4],.42,.35,.2)
    if nombre=='mortero': return M0(nombre,'#8A95A0',.5,.3)
    if nombre=='vidrio' or nombre.startswith('pantalla') or nombre=='fondo': return M0(nombre,'#131B26',.08,0,1,.9)
    if luz: return M0(nombre,'#3C8CFF',.4,luz=2.2)
    ac=PREF.get(est['n'])
    if S>.38 and .2<L<.85 and not veta and nombre[:3] in('esm','piz','tel','tj0','tj1') and (ac==color if ac else est['ac'] in(None,color)):
        est['ac']=est['ac'] or color; return M0(nombre,'#0070FF',.26,0,1,.6,luz=.12)
    if nombre.startswith('hoja'): return M0(nombre,['#3E4A55','#4A5763','#56646F'][int(nombre[4:])%3],.45,.2,.2)
    l=.3*r+.59*g+.11*b
    if l<.3: return M0(nombre,'#22272E',.38,.2,.5)
    if l<.62: return M0(nombre,'#5B6570',.33,.75)
    return M0(nombre,'#C7CED5',.34,.55,.15)
G['mat']=mat
def nueva_vista():
    c=G['caja']; c(2.3,2.3,.1,(0,0,0),mat('base','#2B3037'),.05); c(.85,1.8,.62,(-.6,0,.1),G['BLANCO'](),.04); c(.95,.8,1.15,(.5,.45,.1),G['ESM']('#2C74E0'),.04); c(.95,.62,.4,(.5,-.55,.1),G['METAL'](),.04)
def nuevo_techo():
    c=G['caja']; c(1.9,1.5,.8,(0,0,0),G['BLANCO'](),.03); c(.5,.03,.5,(-.4,-.76,.0),G['mat']('fondo','#46525F'),.005); c(.5,.03,.5,(.4,-.76,.0),G['mat']('fondo','#46525F'),.005); c(2.1,1.7,.2,(0,0,1.25),G['ESM']('#2C74E0'),.05)
G['ICONOS'].update(vista=nueva_vista,techo=nuevo_techo)
PREF.update(capas='#2C74E0',plano='#2C74E0',acceso='#D8443B',contenedor='#EE7F2D',camara='#2C74E0')
import bpy
sale=sys.argv[1]
for n in sys.argv[2:]:
    est.update(ac=None,n=n); G['hacer']([n],sale)
