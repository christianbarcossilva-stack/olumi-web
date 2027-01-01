#!/usr/bin/env python3
"""Un .glb de persona, listo para la web: las mismas formas y las mismas fotos en menos lugar. No saca triángulos ni achica fotos.
  python3 servidor/taller3d/glb_web.py olumi/beta/3d motor/beta/3d of-h tec-h …      (sin nombres: todas las del catálogo)
Fotos: a WebP (color 88, relieve y las que recortan 92). Puntos: la posición queda igual; hacia dónde mira, en 16 bits; los pesos de los huesos en 8 y el lugar en la foto en 16 (todo del estándar glTF 2.0 con KHR_mesh_quantization)."""
import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
T = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def web(de, a):
    b = de.read_bytes(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; V, ac = j['bufferViews'], j['accessors']
    def lee(i): A = ac[i]; v = V[A['bufferView']]; k = N[A['type']]; t = np.dtype('<' + T[A['componentType']]); o = v.get('byteOffset', 0) + A.get('byteOffset', 0); s = v.get('byteStride') or t.itemsize * k; return np.stack([np.frombuffer(B, t, k, o + s * q) for q in range(A['count'])]) if s != t.itemsize * k else np.frombuffer(B, t, A['count'] * k, o).reshape(-1, k)
    assert all('sparse' not in A and 'bufferView' in A for A in ac), 'accesor raro'
    sal, nv = bytearray(), []
    def pone(x, paso=0, para=0): sal.extend(b'\0' * (-len(sal) % 4)); nv.append({'buffer': 0, 'byteOffset': len(sal), 'byteLength': len(x), **({'byteStride': paso} if paso else {}), **({'target': para} if para else {})}); sal.extend(x); return len(nv) - 1
    uso = {}; [uso.setdefault(i, k) for m in j['meshes'] for p in m['primitives'] for k, i in p['attributes'].items()]; ind = {p['indices'] for m in j['meshes'] for p in m['primitives'] if 'indices' in p}
    for i, A in enumerate(ac):
        x, k = lee(i), uso.get(i); A.pop('byteOffset', None)
        if k == 'NORMAL' and A['componentType'] == 5126: x = np.pad(np.round(np.clip(x, -1, 1) * 32767), ((0, 0), (0, 1))).astype('<i2'); A.update(componentType=5122, normalized=True); [A.pop(q, None) for q in ('min', 'max')]
        elif k == 'WEIGHTS_0' and A['componentType'] == 5126:
            s = x.sum(1, keepdims=True); q = x / np.where(s > 0, s, 1) * 255; f = np.floor(q); falta = np.round(255 - f.sum(1)).astype(int) * (s[:, 0] > 0); o = np.argsort(-(q - f), 1); [f.__setitem__((np.arange(len(f)), o[:, c]), f[np.arange(len(f)), o[:, c]] + (falta > c)) for c in range(4)]
            x = f.astype('u1'); A.update(componentType=5121, normalized=True); [A.pop(q, None) for q in ('min', 'max')]
        elif k == 'TEXCOORD_0' and A['componentType'] == 5126 and x.min() >= 0 and x.max() <= 1: x = np.round(x * 65535).astype('<u2'); A.update(componentType=5123, normalized=True); [A.pop(q, None) for q in ('min', 'max')]
        elif k == 'JOINTS_0' and x.max() < 256: x = x.astype('u1'); A['componentType'] = 5121
        A['bufferView'] = pone(x.tobytes(), x.dtype.itemsize * x.shape[1] if k else 0, 34963 if i in ind else 34962 if k else 0)
    rel = {j['textures'][m['normalTexture']['index']].get('source') for m in j['materials'] if 'normalTexture' in m}
    for i, I in enumerate(j.get('images', [])):
        v = V[I['bufferView']]; d = B[v.get('byteOffset', 0):][:v['byteLength']]; im = Image.open(io.BytesIO(d)); im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') and ('A' in im.getbands() or 'transparency' in im.info) else 'RGB'); s = io.BytesIO(); im.save(s, 'WEBP', quality=92 if i in rel or im.mode == 'RGBA' else 88, method=6, exact=True)
        if len(s.getvalue()) < len(d): d = s.getvalue(); I['mimeType'] = 'image/webp'
        I['bufferView'] = pone(d)
    for t in j.get('textures', []):
        if j['images'][t['source']]['mimeType'] == 'image/webp': t['extensions'] = {'EXT_texture_webp': {'source': t.pop('source')}}
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted({*j.get(k, []), 'EXT_texture_webp', 'KHR_mesh_quantization'})
    sal.extend(b'\0' * (-len(sal) % 4)); j['bufferViews'] = nv; j['buffers'] = [{'byteLength': len(sal)}]; t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' ' * (-len(t) % 4)
    a.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(sal)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(sal), b'BIN\0') + sal); return len(b), a.stat().st_size
if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    D, A = map(Path, sys.argv[1:3]); x = y = 0
    for k in sys.argv[3:] or [q['id'] for q in json.loads((D / 'catalogo.json').read_text())['avatares']]: p, q = web(D / f'{k}.glb', A / f'{k}.glb'); x += p; y += q; print(f'{k}: {p / 1e6:.2f} → {q / 1e6:.2f} MB')
    print(f'total: {x / 1e6:.1f} → {y / 1e6:.1f} MB')
