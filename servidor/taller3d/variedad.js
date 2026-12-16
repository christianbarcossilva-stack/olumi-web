// Variedad de las personas (piel, pelo, ropa y equipo de seguridad). Fuente de motor/avatar.js: se arma con servidor/taller3d/motor_avatar.py.
// Antes vivía adentro de la oficina de siempre de Olumi (olumi/beta/oficina.html), que se sacó el 16/12.
const AVV={
  PIEL:[[1,1,1],[.95,.88,.82],[.84,.71,.61],[.66,.5,.4],[.48,.35,.27]],              // de más clara a más oscura (multiplica la piel del modelo)
  PELO:['#14100e','#2e211a','#5a3a24','#8a5c33','#c9a06a','#9b9ba1','#3d2b22'],      // negro, castaños, rubio, canoso
  ROPA:{casual:['#3d5d8f','#2b2d33','#a99a7e','#4f5a3a','#6e2e37','#365a6e'],
        mujer:['#6e2e37','#2f3d55','#3d5a4a','#55473e','#7a5a8a','#2b2b30'],
        tecnico:['#3c6db0','#24334f','#56595f','#b4561f','#2f5d43'],
        polo:['#d9d9dc','#FF7A1A','#203150','#3c3c42','#7a2030'],
        lisa:['#e9e6df','#7a2e33','#2f3d55','#3d5a4a','#b9a78c','#a8483a'],   // remera de mujer sin logo (remera_lisa.py), con jean
        remera:['#e9e6df','#2b2d33','#3d5d8f','#6e7f5a','#8a2f3a','#c9b48a'],   // remeras (17/11: más ropa distinta)
        sueter:['#7a2e33','#2f3d55','#b9a78c','#3d5a4a','#5a4a3e','#8a8f98','#a8483a']},   // suéter tejido (mujer con pantalón, 15/11)
  // técnicos con equipo de seguridad: casco (null = el blanco del modelo), chaleco (null = el amarillo del modelo) y pantalón; sin esto
  // dos técnicos juntos parecían mellizos (el chaleco y el casco tapan casi toda la ropa)
  // en la textura de «camisa y jean» (male_casualsuit01) el jean es la columna del medio: se tiñe solo la camisa
  MASCARA:{casual:'(vMapUv.x<.34&&vMapUv.y>.30)||(vMapUv.x>.72&&vMapUv.y>.20)',lisa:'vMapUv.y<.44||(vMapUv.x>.72&&vMapUv.y>.55&&vMapUv.y<.83)'},
  CASCO:[null,'#2f6fd6','#f2c200','#ff7a1a'],CHALECO:[null,'#ff6a00'],PANTALON:['#2b2f38','#3a3f4a','#4a4234','#1f2a3d'],
  BOTAS:['#2a2523','#4a3527','#1d1d20','#6a5444']};   // las botas del modelo son blancas: negras o marrones, cada una la suya
function avvMedia(tex){try{const im=tex&&tex.image;if(!im)return .2;const c=document.createElement('canvas');c.width=c.height=12;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(im,0,0,12,12);const d=g.getImageData(0,0,12,12).data;let s=0,n=0;
  for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const l=x=>{x/=255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)};s+=.2126*l(d[i])+.7152*l(d[i+1])+.0722*l(d[i+2]);n++}
  return n?Math.max(.01,s/n):.2}catch(e){return .2}}
const AVV_MED=new WeakMap();
// cambia el color de una tela o del pelo conservando su dibujo: el color nuevo por la luz relativa de cada punto de la textura
function avvTinte(m,hex,mezcla,mascara,tope){if(!m.map)return;let med=AVV_MED.get(m.map);if(med==null){med=avvMedia(m.map);AVV_MED.set(m.map,med)}
  // mascara: qué parte de la textura se tiñe (p. ej. solo la camisa en un conjunto camisa + jean); tope: cuánto puede aclarar un brillo (el pelo menos, si no se ve decolorado)
  const u={tinte:{value:new THREE.Color(hex)},mezcla:{value:mezcla},media:{value:med}};m.userData.avv=u;
  m.onBeforeCompile=sh=>{sh.uniforms.uAvTinte=u.tinte;sh.uniforms.uAvMezcla=u.mezcla;sh.uniforms.uAvMedia=u.media;
    sh.fragmentShader='uniform vec3 uAvTinte;uniform float uAvMezcla;uniform float uAvMedia;\n'+sh.fragmentShader.replace('#include <map_fragment>',
      '#ifdef USE_MAP\n vec4 sampledDiffuseColor=texture2D(map,vMapUv);float avL=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));\n'+
      ' float avM='+(mascara?'(('+mascara+')?uAvMezcla:0.)':'uAvMezcla')+';\n'+
      ' sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,uAvTinte*clamp(avL/uAvMedia,.15,'+(tope||2).toFixed(2)+'),avM);diffuseColor*=sampledDiffuseColor;\n#endif')};
  m.customProgramCacheKey=()=>'avv'+(mascara||'')+(tope||2);m.needsUpdate=true}
