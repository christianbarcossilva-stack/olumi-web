"""La letra de la portada 2027: Recursive (OFL) con los ejes que se usan: CASL (0 línea, 1 pincel), MONO (0 texto, 1 código) y peso. Solo los signos latinos.
Sale de @fontsource-variable/recursive (npm). Uso: letra.py entrada.woff2 salida.woff2"""
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
import os,sys
f=TTFont(sys.argv[1]); g=instancer.instantiateVariableFont(f,{'slnt':0,'CRSV':.5,'wght':(380,900)} if len(sys.argv)>3 else {'slnt':0,'CRSV':.5})
v=g['gvar'].variations
for n in g.getGlyphOrder():
    if n not in v: v[n]=[]
o=subset.Options(); o.flavor='woff2'; o.layout_features=['*']; o.layout_features=['kern','rvrn','rclt','ccmp','locl','mark','mkmk','calt','tnum','zero']; o.notdef_outline=True; o.name_IDs=[0,1,2,13,14]
s=subset.Subsetter(o); s.populate(unicodes=list(range(0x20,0x7f))+list(range(0xa0,0x100))+[0x152,0x153,0x2013,0x2014,0x2018,0x2019,0x201c,0x201d,0x2022,0x2026,0x2030,0x20ac,0x2212]); s.subset(g)
g.flavor='woff2'; g.save(sys.argv[2]); print(os.path.getsize(sys.argv[2])//1024,'KB',[(a.axisTag,a.minValue,a.defaultValue,a.maxValue) for a in g['fvar'].axes],len(g.getGlyphOrder()))
