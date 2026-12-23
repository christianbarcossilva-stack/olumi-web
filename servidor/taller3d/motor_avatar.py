# Arma motor/beta/avatar.js: el núcleo de avatares de Olumi (postura, caminar, gestos) y la variedad de piel, pelo y ropa, como módulo del motor común.
# Una sola fuente: el núcleo sale de olumi/beta/avatares.html (la copia de avatar-core.js que ya controla verificar.js) y la variedad de servidor/taller3d/variedad.js.
# Se corre cada vez que cambia el núcleo o la variedad:  python3 servidor/taller3d/motor_avatar.py
import os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
av = open(os.path.join(R, 'olumi/beta/avatares.html'), encoding='utf-8').read()
A = 'const {avatarGLB,avPose,avGesto,AV_GES,avMat}=(function(THREE){'
i = av.index(A) + len(A); j = av.index('})(THREE);', i); core = av[i:j]
assert 'return {avatarGLB' in core and '</script' not in core
varia = open(os.path.join(R, 'servidor/taller3d/variedad.js'), encoding='utf-8').read()
varia = varia[varia.index('const AVV={'):]
for k in ('function avvMedia', 'function avvTinte', 'BOTAS:'): assert k in varia, k
out = """// Motor común · personas: el mismo núcleo de Olumi (reposo natural, caminar con pisada, gestos) y la misma variedad de piel, pelo y ropa.
// ARCHIVO ARMADO: no se edita a mano. Fuente: olumi/beta/avatares.html y servidor/taller3d/variedad.js; se rearma con servidor/taller3d/motor_avatar.py
import * as THREE from 'three';
export const {avatarGLB,avPose,avGesto,AV_GES,avMat}=(function(THREE){""" + core + """})(THREE);
""" + varia + """
export function hsh(s){let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h}
// variedad de una persona del motor: piel, pelo, ropa, casco, chaleco, pantalón y botas por su id (siempre la misma para el mismo id).
// look: lo que la persona eligió en «Mi personaje» de su app (skin, uno de los 5 tonos de Olumi; hair y top en #rrggbb) manda sobre lo que sale del id.
// Mismas reglas que tenía la oficina de Olumi (la que se sacó el 16/12): la remera lisa, la remera y el conjunto camisa y jean se tiñen aparte.
const SKIN_OLUMI=['#f6d5bd','#efc4a4','#dca681','#b97d57','#8d5b3d'];
export function variar(o,id,look){try{const h=hsh(String(id)+'·v'),L=look||{},ok=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c),si=SKIN_OLUMI.indexOf(L.skin),
    piel=AVV.PIEL[si>=0?si:h%AVV.PIEL.length],pelo=ok(L.hair)?L.hair:AVV.PELO[(h>>>4)%AVV.PELO.length],ropa=k=>ok(L.top)&&k!=='tecnico'?L.top:AVV.ROPA[k][(h>>>8)%AVV.ROPA[k].length],hecho=new Map();
  o.g.traverse(x=>{if(!x.isMesh||!x.material||Array.isArray(x.material))return;const n=(x.material.name||'')+' '+(x.name||'');
    const tipo=/body/i.test(n)?'piel':/short|ponytail|hair|pelo|bob|braid|bun|afro|long0/i.test(n)?'pelo':/elegantsuit/i.test(n)?'mujer':/\\.lisa/i.test(n)?'lisa':/(?<!fe)male_casualsuit01/i.test(n)?'casual':/casualsuit/i.test(n)?'':/t-?shirt/i.test(n)?'remera':/worksuit/i.test(n)?'tecnico':/polo/i.test(n)?'polo':
      /casco/i.test(n)?'casco':/chaleco/i.test(n)?'chaleco':/pants/i.test(n)?'pantalon':/sweater/i.test(n)?'sueter':/boot/i.test(n)?'botas':'';
    const epp=tipo==='casco'?AVV.CASCO[(h>>>12)%AVV.CASCO.length]:tipo==='chaleco'?AVV.CHALECO[(h>>>14)%AVV.CHALECO.length]:tipo==='pantalon'?AVV.PANTALON[(h>>>16)%AVV.PANTALON.length]:tipo==='botas'?AVV.BOTAS[(h>>>18)%AVV.BOTAS.length]:undefined;
    if(!tipo||epp===null)return;let m=hecho.get(x.material);if(!m){m=x.material.clone();hecho.set(x.material,m)}x.material=m;
    if(tipo==='piel'){m.color.setRGB(piel[0],piel[1],piel[2])}else if(tipo==='casco'){m.color.set(epp)}
    else avvTinte(m,epp||(tipo==='pelo'?pelo:ropa(tipo)),tipo==='pelo'?.85:tipo==='chaleco'?.75:.8,AVV.MASCARA[tipo],tipo==='pelo'?1.45:2)})}catch(e){}}
"""
open(os.path.join(R, 'motor/beta/avatar.js'), 'w', encoding='utf-8').write(out)   # va a la beta; pasa a la oficial con motor_pase.py (23/12: pedía el núcleo de la carpeta oficial y en la beta quedaban dos copias)
print('motor/beta/avatar.js', len(out))
