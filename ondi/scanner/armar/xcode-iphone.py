#!/usr/bin/env python3
"""Arma «Ondi Scanner.xcodeproj» (la app y el widget) para que en la Mac solo haya que abrirlo y tocar ▶︎.
Reemplaza al App Playground (Ondi Scanner.swiftpm), que no admite widgets. Los identificadores salen del nombre de cada cosa:
correrlo de nuevo da el mismo archivo. Uso, desde la raíz: python3 ondi/scanner/armar/xcode-iphone.py
Para subir una compilación nueva: cambiar COMPILACION (y VERSION si corresponde) y correrlo."""
import hashlib, pathlib

VERSION, COMPILACION, EQUIPO = '1.1', '1', 'BK488K7F9V'
BUNDLE = 'uy.unitytech.ondiscanner'
APP, WID = 'Ondi Scanner', 'OndiScannerWidget'
R = pathlib.Path(__file__).resolve().parents[3]
P = R / 'ondi/scanner/iphone/Ondi Scanner'
X = P / 'Ondi Scanner.xcodeproj'

def i(clave):   # identificador fijo de 24 cifras
    return hashlib.md5(clave.encode()).hexdigest()[:24].upper()

def q(v):       # así escribe Xcode: entre comillas lo que tiene signos
    v = str(v)
    return v if v and all(c.isalnum() or c in '._/' for c in v) else '"' + v.replace('\\', '\\\\').replace('"', '\\"') + '"'

comunes = ['Compartido/Ping.swift', 'Compartido/Icmp.swift', 'Compartido/Sonda.swift', 'Compartido/Fijados.swift', 'Compartido/Estilo.swift']
fuentes = {APP: ['App/App.swift', 'App/Escaner.swift'] + comunes, WID: [f'{WID}/OndiScannerWidget.swift', f'{WID}/PingIntent.swift'] + comunes}
recursos = {APP: ['App/Assets.xcassets', 'App/PrivacyInfo.xcprivacy'], WID: [f'{WID}/Assets.xcassets', f'{WID}/PrivacyInfo.xcprivacy']}
otros = {APP: ['App/Info.plist', 'App/OndiScanner.entitlements'], WID: [f'{WID}/Info.plist', f'{WID}/OndiScannerWidget.entitlements']}
for f in sum([*fuentes.values(), *recursos.values(), *otros.values()], []):
    assert (P / f).exists(), f'falta {f}'

tipo = {'.swift': 'sourcecode.swift', '.xcassets': 'folder.assetcatalog', '.xcprivacy': 'text.xml', '.plist': 'text.plist.xml', '.entitlements': 'text.plist.entitlements'}
O = {}   # isa → {id: (comentario, dict)}
def obj(isa, ident, coment, d): O.setdefault(isa, {})[ident] = (coment, {'isa': isa, **dict(sorted(d.items()))})   # en orden alfabético, como Xcode

# archivos y carpetas
grupos = {'App': [], 'Compartido': [], WID: []}
todos = sorted(set(sum([*fuentes.values(), *recursos.values(), *otros.values()], [])))
for f in todos:
    g, n = f.split('/')
    obj('PBXFileReference', i('ref ' + f), n, {'lastKnownFileType': tipo[pathlib.Path(n).suffix], 'path': n, 'sourceTree': '<group>'})
    grupos[g].append(f)
productos = {APP: (i('producto app'), APP + '.app', 'wrapper.application'), WID: (i('producto widget'), WID + '.appex', 'wrapper.app-extension')}
for ident, nombre, t in productos.values():
    obj('PBXFileReference', ident, nombre, {'explicitFileType': t, 'includeInIndex': '0', 'path': nombre, 'sourceTree': 'BUILT_PRODUCTS_DIR'})
for g, fs in grupos.items():
    obj('PBXGroup', i('grupo ' + g), g, {'children': [(i('ref ' + f), f.split('/')[1]) for f in fs], 'path': g, 'sourceTree': '<group>'})
obj('PBXGroup', i('grupo productos'), 'Products', {'children': [(x[0], x[1]) for x in productos.values()], 'name': 'Products', 'sourceTree': '<group>'})
obj('PBXGroup', i('grupo raiz'), None, {'children': [(i('grupo ' + g), g) for g in grupos] + [(i('grupo productos'), 'Products')], 'sourceTree': '<group>'})

# fases de cada objetivo
def fase(isa, t, nombre, archivos, extra=None):
    ident = i(f'fase {nombre} {t}')
    bfs = []
    for f in archivos:
        b = i(f'build {t} {f}'); n = f.split('/')[1] if '/' in f else f
        obj('PBXBuildFile', b, f'{n} in {nombre}', {'fileRef': (i('ref ' + f) if '/' in f else productos[WID][0], n), **(extra or {})})
        bfs.append((b, f'{n} in {nombre}'))
    obj(isa, ident, nombre, {'buildActionMask': '2147483647', 'files': bfs, **({'dstPath': '', 'dstSubfolderSpec': '13', 'name': nombre} if isa == 'PBXCopyFilesBuildPhase' else {}),
                             'runOnlyForDeploymentPostprocessing': '0'})
    return (ident, nombre)

def ajustes(t, a):
    lista = i('lista ' + t)
    cs = []
    for c in ('Debug', 'Release'):
        obj('XCBuildConfiguration', i(f'config {t} {c}'), c, {'buildSettings': dict(sorted(a(c).items())), 'name': c})
        cs.append((i(f'config {t} {c}'), c))
    obj('XCConfigurationList', lista, f'Build configuration list for {"PBXProject" if t == "proyecto" else "PBXNativeTarget"} "{APP if t == "proyecto" else t}"',
        {'buildConfigurations': cs, 'defaultConfigurationIsVisible': '0', 'defaultConfigurationName': 'Release'})
    return (lista, f'Build configuration list for {"PBXProject" if t == "proyecto" else "PBXNativeTarget"} "{APP if t == "proyecto" else t}"')

def objetivo(t):
    a = lambda c: {
        'CODE_SIGN_ENTITLEMENTS': otros[t][1], 'CODE_SIGN_STYLE': 'Automatic', 'CURRENT_PROJECT_VERSION': COMPILACION, 'DEVELOPMENT_TEAM': EQUIPO,
        'ENABLE_PREVIEWS': 'YES', 'GENERATE_INFOPLIST_FILE': 'NO', 'INFOPLIST_FILE': otros[t][0], 'MARKETING_VERSION': VERSION,
        'PRODUCT_NAME': '$(TARGET_NAME)', 'SWIFT_EMIT_LOC_STRINGS': 'YES', 'SWIFT_VERSION': '5.0', 'TARGETED_DEVICE_FAMILY': '1,2',
        'ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME': 'AccentColor',
        **({'ASSETCATALOG_COMPILER_APPICON_NAME': 'AppIcon', 'IPHONEOS_DEPLOYMENT_TARGET': '16.0', 'PRODUCT_BUNDLE_IDENTIFIER': BUNDLE,
            'LD_RUNPATH_SEARCH_PATHS': ['$(inherited)', '@executable_path/Frameworks']} if t == APP else
           {'APPLICATION_EXTENSION_API_ONLY': 'YES', 'ASSETCATALOG_COMPILER_WIDGET_BACKGROUND_COLOR_NAME': 'WidgetBackground',
            'IPHONEOS_DEPLOYMENT_TARGET': '17.0', 'PRODUCT_BUNDLE_IDENTIFIER': BUNDLE + '.widget', 'SKIP_INSTALL': 'YES',
            'LD_RUNPATH_SEARCH_PATHS': ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']})}
    fases = [fase('PBXSourcesBuildPhase', t, 'Sources', fuentes[t]), fase('PBXFrameworksBuildPhase', t, 'Frameworks', []),
             fase('PBXResourcesBuildPhase', t, 'Resources', recursos[t])]
    deps = []
    if t == APP:   # la app lleva el widget adentro (PlugIns) y lo compila antes
        fases.append(fase('PBXCopyFilesBuildPhase', t, 'Embed Foundation Extensions', [WID + '.appex'], {'settings': {'ATTRIBUTES': ['RemoveHeadersOnCopy']}}))
        obj('PBXContainerItemProxy', i('proxy widget'), 'PBXContainerItemProxy', {'containerPortal': (i('proyecto'), 'Project object'), 'proxyType': '1',
            'remoteGlobalIDString': i('objetivo ' + WID), 'remoteInfo': WID})
        obj('PBXTargetDependency', i('dependencia widget'), 'PBXTargetDependency', {'target': (i('objetivo ' + WID), WID), 'targetProxy': (i('proxy widget'), 'PBXContainerItemProxy')})
        deps = [(i('dependencia widget'), 'PBXTargetDependency')]
    obj('PBXNativeTarget', i('objetivo ' + t), t, {'buildConfigurationList': ajustes(t, a), 'buildPhases': fases, 'buildRules': [], 'dependencies': deps,
        'name': t, 'productName': t, 'productReference': (productos[t][0], productos[t][1]),
        'productType': 'com.apple.product-type.application' if t == APP else 'com.apple.product-type.app-extension'})

objetivo(WID); objetivo(APP)

def proyecto(c):
    d = {'ALWAYS_SEARCH_USER_PATHS': 'NO', 'CLANG_ANALYZER_NONNULL': 'YES', 'CLANG_CXX_LANGUAGE_STANDARD': 'gnu++20', 'CLANG_ENABLE_MODULES': 'YES',
         'CLANG_ENABLE_OBJC_ARC': 'YES', 'CLANG_ENABLE_OBJC_WEAK': 'YES', 'CLANG_WARN_BLOCK_CAPTURE_AUTORELEASING': 'YES', 'CLANG_WARN_BOOL_CONVERSION': 'YES',
         'CLANG_WARN_COMMA': 'YES', 'CLANG_WARN_CONSTANT_CONVERSION': 'YES', 'CLANG_WARN_DEPRECATED_OBJC_IMPLEMENTATIONS': 'YES', 'CLANG_WARN_DIRECT_OBJC_ISA_USAGE': 'YES_ERROR',
         'CLANG_WARN_DOCUMENTATION_COMMENTS': 'YES', 'CLANG_WARN_EMPTY_BODY': 'YES', 'CLANG_WARN_ENUM_CONVERSION': 'YES', 'CLANG_WARN_INFINITE_RECURSION': 'YES',
         'CLANG_WARN_INT_CONVERSION': 'YES', 'CLANG_WARN_NON_LITERAL_NULL_CONVERSION': 'YES', 'CLANG_WARN_OBJC_IMPLICIT_RETAIN_SELF': 'YES',
         'CLANG_WARN_OBJC_LITERAL_CONVERSION': 'YES', 'CLANG_WARN_OBJC_ROOT_CLASS': 'YES_ERROR', 'CLANG_WARN_QUOTED_INCLUDE_IN_FRAMEWORK_HEADER': 'YES',
         'CLANG_WARN_RANGE_LOOP_ANALYSIS': 'YES', 'CLANG_WARN_STRICT_PROTOTYPES': 'YES', 'CLANG_WARN_SUSPICIOUS_MOVE': 'YES', 'CLANG_WARN_UNGUARDED_AVAILABILITY': 'YES_AGGRESSIVE',
         'CLANG_WARN_UNREACHABLE_CODE': 'YES', 'CLANG_WARN__DUPLICATE_METHOD_MATCH': 'YES', 'COPY_PHASE_STRIP': 'NO', 'ENABLE_STRICT_OBJC_MSGSEND': 'YES',
         'ENABLE_USER_SCRIPT_SANDBOXING': 'YES', 'GCC_C_LANGUAGE_STANDARD': 'gnu17', 'GCC_NO_COMMON_BLOCKS': 'YES', 'GCC_WARN_64_TO_32_BIT_CONVERSION': 'YES',
         'GCC_WARN_ABOUT_RETURN_TYPE': 'YES_ERROR', 'GCC_WARN_UNDECLARED_SELECTOR': 'YES', 'GCC_WARN_UNINITIALIZED_AUTOS': 'YES_AGGRESSIVE',
         'GCC_WARN_UNUSED_FUNCTION': 'YES', 'GCC_WARN_UNUSED_VARIABLE': 'YES', 'IPHONEOS_DEPLOYMENT_TARGET': '16.0', 'LOCALIZATION_PREFERS_STRING_CATALOGS': 'YES',
         'MTL_FAST_MATH': 'YES', 'SDKROOT': 'iphoneos'}
    if c == 'Debug':
        d.update({'DEBUG_INFORMATION_FORMAT': 'dwarf', 'ENABLE_TESTABILITY': 'YES', 'GCC_DYNAMIC_NO_PIC': 'NO', 'GCC_OPTIMIZATION_LEVEL': '0',
                  'GCC_PREPROCESSOR_DEFINITIONS': ['DEBUG=1', '$(inherited)'], 'MTL_ENABLE_DEBUG_INFO': 'INCLUDE_SOURCE', 'ONLY_ACTIVE_ARCH': 'YES',
                  'SWIFT_ACTIVE_COMPILATION_CONDITIONS': 'DEBUG $(inherited)', 'SWIFT_OPTIMIZATION_LEVEL': '-Onone'})
    else:
        d.update({'DEBUG_INFORMATION_FORMAT': 'dwarf-with-dsym', 'ENABLE_NS_ASSERTIONS': 'NO', 'MTL_ENABLE_DEBUG_INFO': 'NO',
                  'SWIFT_COMPILATION_MODE': 'wholemodule', 'VALIDATE_PRODUCT': 'YES'})
    return d

obj('PBXProject', i('proyecto'), 'Project object', {
    'attributes': {'BuildIndependentTargetsInParallel': '1', 'LastSwiftUpdateCheck': '2600', 'LastUpgradeCheck': '2600',
                   'TargetAttributes': {i('objetivo ' + t): {'CreatedOnToolsVersion': '26.0', 'DevelopmentTeam': EQUIPO} for t in (APP, WID)}},
    'buildConfigurationList': ajustes('proyecto', proyecto), 'compatibilityVersion': 'Xcode 14.0', 'developmentRegion': 'es', 'hasScannedForEncodings': '0',
    'knownRegions': ['es', 'Base'], 'mainGroup': i('grupo raiz'), 'productRefGroup': (i('grupo productos'), 'Products'), 'projectDirPath': '', 'projectRoot': '',
    'targets': [(i('objetivo ' + APP), APP), (i('objetivo ' + WID), WID)]})

# el texto, en el formato de Xcode (referencias con su comentario)
def v(x, n):
    t = '\t' * n
    if isinstance(x, tuple): return f'{x[0]} /* {x[1]} */'
    if isinstance(x, dict): return '{\n' + ''.join(f'{t}\t{q(k)} = {v(y, n + 1)};\n' for k, y in x.items()) + t + '}'
    if isinstance(x, list): return '(\n' + ''.join(f'{t}\t{v(y, n + 1)},\n' for y in x) + t + ')'
    return q(x)

def una_linea(x):   # PBXBuildFile y PBXFileReference van en una línea, como los escribe Xcode
    def w(y):
        if isinstance(y, tuple): return f'{y[0]} /* {y[1]} */'
        if isinstance(y, dict): return '{' + ''.join(f'{q(k)} = {w(z)}; ' for k, z in y.items()) + '}'
        if isinstance(y, list): return '(' + ''.join(f'{w(z)}, ' for z in y) + ')'
        return q(y)
    return w(x)

L = ['// !$*UTF8*$!', '{', '\tarchiveVersion = 1;', '\tclasses = {', '\t};', '\tobjectVersion = 56;', '\tobjects = {']
for isa in sorted(O):
    L += ['', f'/* Begin {isa} section */']
    for ident, (c, d) in sorted(O[isa].items()):
        cab = f'\t\t{ident}' + (f' /* {c} */' if c else '')
        L.append(f'{cab} = {una_linea(d)};' if isa in ('PBXBuildFile', 'PBXFileReference') else f'{cab} = {v(d, 2)};')
    L.append(f'/* End {isa} section */')
L += ['\t};', f'\trootObject = {i("proyecto")} /* Project object */;', '}', '']
X.mkdir(parents=True, exist_ok=True)
(X / 'project.pbxproj').write_text('\n'.join(L))

# el esquema compartido: ▶︎ compila la app (con el widget adentro) y la abre en el iPhone
br = lambda t, s: f'{s}<BuildableReference\n{s}   ' + f'\n{s}   '.join(f'{k} = "{x}"' for k, x in [('BuildableIdentifier', 'primary'), ('BlueprintIdentifier', i('objetivo ' + t)),
    ('BuildableName', productos[t][1]), ('BlueprintName', t), ('ReferencedContainer', f'container:{APP}.xcodeproj')]) + f'>\n{s}</BuildableReference>\n'
esquema = f'''<?xml version="1.0" encoding="UTF-8"?>
<Scheme
   LastUpgradeVersion = "2600"
   version = "1.7">
   <BuildAction
      parallelizeBuildables = "YES"
      buildImplicitDependencies = "YES">
      <BuildActionEntries>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
{br(APP, '            ')}         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      shouldUseLaunchSchemeArgsEnv = "YES">
   </TestAction>
   <LaunchAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      launchStyle = "0"
      useCustomWorkingDirectory = "NO"
      ignoresPersistentStateOnLaunch = "NO"
      debugDocumentVersioning = "YES"
      debugServiceExtension = "internal"
      allowLocationSimulation = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
{br(APP, '         ')}      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction
      buildConfiguration = "Release"
      shouldUseLaunchSchemeArgsEnv = "YES"
      savedToolIdentifier = ""
      useCustomWorkingDirectory = "NO"
      debugDocumentVersioning = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
{br(APP, '         ')}      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>
   <ArchiveAction
      buildConfiguration = "Release"
      revealArchiveInOrganizer = "YES">
   </ArchiveAction>
</Scheme>
'''
(X / 'xcshareddata/xcschemes').mkdir(parents=True, exist_ok=True)
(X / f'xcshareddata/xcschemes/{APP}.xcscheme').write_text(esquema)
print(f'Listo: {X.relative_to(R)} · app {BUNDLE} y widget {BUNDLE}.widget · versión {VERSION} ({COMPILACION}) · equipo {EQUIPO}')
