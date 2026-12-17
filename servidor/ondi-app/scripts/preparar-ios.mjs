#!/usr/bin/env node
// Deja el proyecto de Xcode de Ondi listo para subir, después de «npx cap add ios». Se puede correr las veces que haga falta (npm run ios:widget).
// - Íconos y pantalla de arranque de Ondi, textos de permisos en castellano, enlace propio ondi://, «solo https» (cifrado exento).
// - La pantalla de la app (OndiViewController) con el puente al widget (OndiWidgetPlugin) y el grupo compartido group.uy.unitytech.ondi.
// - El objetivo nuevo OndiWidget (WidgetKit): chico, mediano y pantalla bloqueada, metido adentro de la app.
// Uso: npm run ios:widget     ·     número de compilación: npm run ios:numero -- 2
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), xcode = require('xcode'), plist = require('simple-plist');

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), IOS = join(KIT, 'ios/App'), NAT = join(KIT, 'nativo');
const PBX = join(IOS, 'App.xcodeproj/project.pbxproj');
const EQUIPO = 'BK488K7F9V', BUNDLE = 'uy.unitytech.ondi', WIDGET = 'OndiWidget', VERSION = '1.0';
if (!existsSync(PBX)) { console.error('Todavía no está el proyecto de iPhone. Corré primero: npm run ios:crear'); process.exit(1); }

const p = xcode.project(PBX); p.parseSync();
const O = p.hash.project.objects, uid = () => p.generateUuid();
const q = s => (/^[A-Za-z0-9_./]+$/.test(String(s)) ? String(s) : JSON.stringify(String(s)));   // así escribe Xcode: entre comillas lo que tiene signos
const sec = isa => (O[isa] = O[isa] || {});
const put = (isa, obj, comment) => { const id = uid(); sec(isa)[id] = { isa, ...obj }; sec(isa)[id + '_comment'] = comment; return id; };
const ref = (id, comment) => ({ value: id, comment });
const find = (isa, fn) => Object.entries(sec(isa)).find(([k, v]) => !k.endsWith('_comment') && fn(v));
const escribir = () => writeFileSync(PBX, p.writeSync().replace(/(Last\w*Check) = (\d{3});/g, '$1 = 0$2;'));   // el lector pierde el 0 de 0920
const numero = process.argv[2] === 'numero' ? String(parseInt(process.argv[3], 10) || '') : '';

// ---------- número de compilación (app y widget siempre iguales: Apple lo exige) ----------
if (process.argv[2] === 'numero') {
  if (!numero) { console.error('Decime el número: npm run ios:numero -- 2'); process.exit(1); }
  for (const [k, c] of Object.entries(sec('XCBuildConfiguration'))) if (!k.endsWith('_comment') && c.buildSettings && c.buildSettings.CURRENT_PROJECT_VERSION !== undefined) c.buildSettings.CURRENT_PROJECT_VERSION = numero;
  escribir(); console.log('Compilación ' + numero + ' en la app y en el widget.'); process.exit(0);
}

// ---------- archivos ----------
const copiar = (de, a) => { mkdirSync(dirname(a), { recursive: true }); cpSync(de, a, { recursive: true }); };
for (const f of ['OndiViewController.swift', 'OndiWidgetPlugin.swift', 'SceneDelegate.swift', 'App.entitlements', 'PrivacyInfo.xcprivacy']) copiar(join(NAT, 'App', f), join(IOS, 'App', f));
copiar(join(NAT, 'Compartido'), join(IOS, 'Compartido'));
rmSync(join(IOS, WIDGET), { recursive: true, force: true }); copiar(join(NAT, WIDGET), join(IOS, WIDGET));
for (const a of ['AppIcon.appiconset', 'Splash.imageset']) { rmSync(join(IOS, 'App/Assets.xcassets', a), { recursive: true, force: true }); copiar(join(NAT, 'App/Assets', a), join(IOS, 'App/Assets.xcassets', a)); }

// ---------- la pantalla de la app: OndiViewController en vez de la de Capacitor ----------
const SB = join(IOS, 'App/Base.lproj/Main.storyboard'); let sb = readFileSync(SB, 'utf8');
sb = sb.replace('customClass="CAPBridgeViewController" customModule="Capacitor"', 'customClass="OndiViewController" customModule="App" customModuleProvider="target"');
if (!sb.includes('OndiViewController')) throw new Error('No encontré la pantalla de Capacitor en Main.storyboard');
writeFileSync(SB, sb);

// ---------- Info.plist de la app ----------
const IP = join(IOS, 'App/Info.plist'), info = plist.readFileSync(IP);
Object.assign(info, {
  CFBundleDevelopmentRegion: 'es', CFBundleDisplayName: 'Ondi',
  CFBundleURLTypes: [{ CFBundleURLName: BUNDLE, CFBundleURLSchemes: ['ondi'] }],   // el widget abre la app con ondi://…
  ITSAppUsesNonExemptEncryption: false,                                           // solo https del sistema: no hay que presentar papeles de cifrado
  // el único permiso que usa: al subir el plano o la foto de un rack, iOS ofrece «Sacar foto»
  NSCameraUsageDescription: 'Ondi usa la cámara solo cuando elegís sacar una foto, por ejemplo del plano de un predio o de un rack, para subirla a la maqueta.',
  UIRequiredDeviceCapabilities: ['arm64'],
  // iOS 27 exige escenas: sin esto la app se cierra al abrir. La pantalla sigue saliendo de Main.storyboard.
  UIApplicationSceneManifest: { UIApplicationSupportsMultipleScenes: false, UISceneConfigurations: { UIWindowSceneSessionRoleApplication: [
    { UISceneConfigurationName: 'Default Configuration', UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate', UISceneStoryboardFile: 'Main' }] } } });
plist.writeFileSync(IP, info);

// ---------- proyecto ----------
const proyecto = Object.values(sec('PBXProject')).find(v => v && v.isa === 'PBXProject');
const [appId, app] = find('PBXNativeTarget', t => /^"?App"?$/.test(t.name));
const fase = (t, isa) => t.buildPhases.map(b => b.value).find(id => sec(isa)[id]);
const grupoRaiz = sec('PBXGroup')[proyecto.mainGroup], grupoApp = sec('PBXGroup')[grupoRaiz.children.find(c => c.comment === 'App').value];
const archivo = (path, tipo, grupo) => { const ya = grupo.children.map(c => c.value).find(id => (sec('PBXFileReference')[id] || {}).path === q(path)); if (ya) return ya;
  const id = put('PBXFileReference', { lastKnownFileType: tipo, path: q(path), sourceTree: '"<group>"' }, path); grupo.children.push(ref(id, path)); return id; };
const faseObj = id => sec('PBXSourcesBuildPhase')[id] || sec('PBXResourcesBuildPhase')[id] || sec('PBXCopyFilesBuildPhase')[id];
const faseNom = id => (sec('PBXSourcesBuildPhase')[id] ? 'Sources' : sec('PBXResourcesBuildPhase')[id] ? 'Resources' : 'Embed Foundation Extensions');
const enFase = (faseId, fileId, nombre, extra) => { const f = faseObj(faseId), n = nombre + ' in ' + faseNom(faseId);
  if (f.files.some(b => (sec('PBXBuildFile')[b.value] || {}).fileRef === fileId)) return;
  const b = put('PBXBuildFile', { fileRef: fileId, fileRef_comment: nombre, ...(extra || {}) }, n); f.files.push(ref(b, n)); };
const ajustes = (listaId, a) => { for (const c of sec('XCConfigurationList')[listaId].buildConfigurations) Object.assign(sec('XCBuildConfiguration')[c.value].buildSettings, a); };

// la app: los archivos nuevos, el grupo compartido y el equipo de firma
const fuentesApp = fase(app, 'PBXSourcesBuildPhase');
for (const f of ['OndiViewController.swift', 'OndiWidgetPlugin.swift', 'SceneDelegate.swift']) enFase(fuentesApp, archivo(f, 'sourcecode.swift', grupoApp), f);
archivo('App.entitlements', 'text.plist.entitlements', grupoApp);
enFase(fase(app, 'PBXResourcesBuildPhase'), archivo('PrivacyInfo.xcprivacy', 'text.xml', grupoApp), 'PrivacyInfo.xcprivacy');   // declara el uso del grupo compartido (Apple lo pide)
let grupoComp = find('PBXGroup', g => g.path === 'Compartido'); grupoComp = grupoComp ? grupoComp[1] : null;
if (!grupoComp) { const id = put('PBXGroup', { children: [], path: 'Compartido', sourceTree: '"<group>"' }, 'Compartido'); grupoRaiz.children.splice(1, 0, ref(id, 'Compartido')); grupoComp = sec('PBXGroup')[id]; }
const resumenId = archivo('OndiResumen.swift', 'sourcecode.swift', grupoComp);
enFase(fuentesApp, resumenId, 'OndiResumen.swift');
ajustes(app.buildConfigurationList, { CODE_SIGN_ENTITLEMENTS: 'App/App.entitlements', DEVELOPMENT_TEAM: EQUIPO, CODE_SIGN_STYLE: 'Automatic', MARKETING_VERSION: VERSION, IPHONEOS_DEPLOYMENT_TARGET: '17.0' });   // iOS 17, igual que el widget

// el widget: objetivo nuevo (si ya está, solo se renuevan sus archivos)
if (!find('PBXNativeTarget', t => t.name === WIDGET || t.name === q(WIDGET))) {
  const g = put('PBXGroup', { children: [], path: WIDGET, sourceTree: '"<group>"' }, WIDGET); grupoRaiz.children.splice(2, 0, ref(g, WIDGET));
  const prod = put('PBXFileReference', { explicitFileType: '"wrapper.app-extension"', includeInIndex: 0, path: WIDGET + '.appex', sourceTree: 'BUILT_PRODUCTS_DIR' }, WIDGET + '.appex');
  sec('PBXGroup')[proyecto.productRefGroup].children.push(ref(prod, WIDGET + '.appex'));
  const fases = ['PBXSourcesBuildPhase', 'PBXFrameworksBuildPhase', 'PBXResourcesBuildPhase'].map(isa => put(isa, { buildActionMask: 2147483647, files: [], runOnlyForDeploymentPostprocessing: 0 }, isa.slice(3, -10)));
  const base = { CODE_SIGN_ENTITLEMENTS: `${WIDGET}/${WIDGET}.entitlements`, CODE_SIGN_STYLE: 'Automatic', CURRENT_PROJECT_VERSION: 1, DEVELOPMENT_TEAM: EQUIPO,
    INFOPLIST_FILE: `${WIDGET}/Info.plist`, GENERATE_INFOPLIST_FILE: 'NO', IPHONEOS_DEPLOYMENT_TARGET: '17.0', MARKETING_VERSION: VERSION,
    LD_RUNPATH_SEARCH_PATHS: ['"$(inherited)"', '"@executable_path/Frameworks"', '"@executable_path/../../Frameworks"'],
    PRODUCT_BUNDLE_IDENTIFIER: BUNDLE + '.widget', PRODUCT_NAME: '"$(TARGET_NAME)"', SKIP_INSTALL: 'YES', SWIFT_VERSION: '5.0', SWIFT_EMIT_LOC_STRINGS: 'YES',
    TARGETED_DEVICE_FAMILY: '"1,2"', APPLICATION_EXTENSION_API_ONLY: 'YES', ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME: 'AccentColor',
    ASSETCATALOG_COMPILER_WIDGET_BACKGROUND_COLOR_NAME: 'WidgetBackground', CLANG_ENABLE_MODULES: 'YES', SDKROOT: 'iphoneos' };
  const cDebug = put('XCBuildConfiguration', { buildSettings: { ...base, SWIFT_ACTIVE_COMPILATION_CONDITIONS: 'DEBUG' }, name: 'Debug' }, 'Debug');
  const cRelease = put('XCBuildConfiguration', { buildSettings: { ...base, SWIFT_COMPILATION_MODE: 'wholemodule', SWIFT_OPTIMIZATION_LEVEL: '"-O"' }, name: 'Release' }, 'Release');
  const lista = put('XCConfigurationList', { buildConfigurations: [ref(cDebug, 'Debug'), ref(cRelease, 'Release')], defaultConfigurationIsVisible: 0, defaultConfigurationName: 'Release' }, `Build configuration list for PBXNativeTarget "${WIDGET}"`);
  const t = put('PBXNativeTarget', { buildConfigurationList: lista, buildPhases: fases.map((id, i) => ref(id, ['Sources', 'Frameworks', 'Resources'][i])), buildRules: [], dependencies: [],
    name: WIDGET, productName: WIDGET, productReference: prod, productType: '"com.apple.product-type.app-extension"' }, WIDGET);
  proyecto.targets.push(ref(t, WIDGET));
  const ta = proyecto.attributes.TargetAttributes = proyecto.attributes.TargetAttributes || {}; ta[t] = { CreatedOnToolsVersion: '16.0' };
  // la app lo lleva adentro (PlugIns) y lo compila antes
  const emb = put('PBXCopyFilesBuildPhase', { buildActionMask: 2147483647, dstPath: '""', dstSubfolderSpec: 13, files: [], name: '"Embed Foundation Extensions"', runOnlyForDeploymentPostprocessing: 0 }, 'Embed Foundation Extensions');
  app.buildPhases.push(ref(emb, 'Embed Foundation Extensions'));
  enFase(emb, prod, WIDGET + '.appex', { settings: { ATTRIBUTES: ['RemoveHeadersOnCopy'] } });
  const proxy = put('PBXContainerItemProxy', { containerPortal: p.hash.project.rootObject, proxyType: 1, remoteGlobalIDString: t, remoteInfo: WIDGET }, 'PBXContainerItemProxy');
  const dep = put('PBXTargetDependency', { target: t, targetProxy: proxy }, 'PBXTargetDependency');
  app.dependencies.push(ref(dep, 'PBXTargetDependency'));
}
const [, wt] = find('PBXNativeTarget', t => t.name === WIDGET || t.name === q(WIDGET)), wg = sec('PBXGroup')[find('PBXGroup', g => g.path === WIDGET)[0]];
const fw = fase(wt, 'PBXSourcesBuildPhase'), rw = fase(wt, 'PBXResourcesBuildPhase');
for (const f of readdirSync(join(IOS, WIDGET)).sort()) {
  if (f.endsWith('.swift')) enFase(fw, archivo(f, 'sourcecode.swift', wg), f);
  else if (f === 'Assets.xcassets') enFase(rw, archivo(f, 'folder.assetcatalog', wg), f);
  else if (f === 'PrivacyInfo.xcprivacy') enFase(rw, archivo(f, 'text.xml', wg), f);
  else if (f === 'Info.plist') archivo(f, 'text.plist.xml', wg);
  else if (f.endsWith('.entitlements')) archivo(f, 'text.plist.entitlements', wg);
}
enFase(fw, resumenId, 'OndiResumen.swift');   // el mismo archivo en los dos objetivos
escribir();
console.log(`Listo: app ${BUNDLE} y widget ${BUNDLE}.widget (equipo ${EQUIPO}, versión ${VERSION}). Abrí Xcode con: npm run ios`);
