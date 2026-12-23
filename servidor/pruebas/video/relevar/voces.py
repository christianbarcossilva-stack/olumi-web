import json, os, hashlib
from partes import S
from voz import di
out=[]
for i,s in enumerate(S):
    for j,(q,t,_) in enumerate(s['say']):
        f='voz/%s.wav'%hashlib.md5((q+t).encode()).hexdigest()[:10]
        d=di(t,f,1.0) if not os.path.exists(f) else __import__('soundfile').info(f).duration
        out.append((i,j,q,f,round(d,2),t))
json.dump(out,open('voces.json','w'),ensure_ascii=False,indent=0); print(len(out), 'frases', round(sum(o[4] for o in out),1),'s de voz')
