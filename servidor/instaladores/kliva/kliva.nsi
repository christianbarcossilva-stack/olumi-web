; Instalador de Kliva para Windows. Kliva no es una app que se abre y se cierra: es el servidor del control de acceso de la empresa.
; Queda como servicio de Windows (arranca con la compu, aunque nadie inicie sesión, y se levanta solo si se cae), abre el puerto 8088
; en el firewall para que entren desde otras compus y celulares de la red, y deja «Kliva» en el menú Inicio y en el escritorio, que lo
; abre en su propia ventana (Kliva.exe), y «Recuperar la contraseña» en el menú Inicio.
; Lo arma servidor/instaladores/kliva/windows.ps1 (GitHub Actions, «Kliva · instaladores»). A mano:
;   makensis /INPUTCHARSET UTF8 /DVERSION=0.6.0 /DSRC=<carpeta con node.exe, app\, Kliva.exe y kliva-servicio.exe> /DICO=..\kliva.ico /DBMP=..\kliva-asistente.bmp /DOUT=Kliva-Instalador-Windows.exe kliva.nsi
; En silencio: /S (lo usa la prueba automática). Los datos (la base, la configuración y las copias) quedan en %ProgramData%\Kliva
; y no se borran al desinstalar, salvo que se pida (en silencio: /BORRARDATOS).

Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel admin
ManifestDPIAware true

!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"

!define APP "Kliva"
!define PUERTO 8088
!define DATOS "$APPDATA\Kliva"   ; con SetShellVarContext all, $APPDATA es C:\ProgramData (NSIS no tiene $COMMONAPPDATA)
!define UNINST "Software\Microsoft\Windows\CurrentVersion\Uninstall\UnityTech.kliva"

Name "${APP}"
Caption "Instalar ${APP}"
OutFile "${OUT}"
InstallDir "$PROGRAMFILES64\${APP}"
InstallDirRegKey HKLM "Software\Unity Tech\${APP}" "Carpeta"
BrandingText "Unity Tech · unitytech.uy"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=0 "ProductName" "${APP}"
VIAddVersionKey /LANG=0 "CompanyName" "Unity Tech"
VIAddVersionKey /LANG=0 "FileDescription" "Instalador de ${APP}"
VIAddVersionKey /LANG=0 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "LegalCopyright" "© 2026 Unity Tech"

!define MUI_ICON "${ICO}"
!define MUI_UNICON "${ICO}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${BMP}"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${BMP}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Instalar ${APP}"
!define MUI_WELCOMEPAGE_TEXT "Este asistente instala ${APP} ${VERSION} en esta computadora.$\r$\n$\r$\nKliva queda prendido como servicio: arranca con la computadora. Acá se abre en su ventana; desde cualquier otra compu o celular de la red, en el navegador.$\r$\n$\r$\nInstalalo en la computadora o el servidor que queda siempre encendido y conectado a la misma red que los equipos.$\r$\n$\r$\nTocá Siguiente para seguir."
!define MUI_FINISHPAGE_TITLE "${APP} quedó instalado"
!define MUI_FINISHPAGE_TEXT "Kliva ya está andando. La primera vez te pide crear la cuenta de la instaladora y elegir dónde guardar los datos.$\r$\n$\r$\nDesde otras computadoras de la red se entra con la dirección de esta compu y el puerto ${PUERTO}."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION Abrir
!define MUI_FINISHPAGE_RUN_TEXT "Abrir Kliva ahora"
!define MUI_FINISHPAGE_NOREBOOTSUPPORT

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Kliva necesita Windows de 64 bits."
    Abort
  ${EndIf}
  SetRegView 64
FunctionEnd

Function Abrir
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\Kliva.exe"'   ; por el Explorador: la ventana se abre con los permisos de la persona, no con los del instalador
FunctionEnd

Section "Kliva" SecMain
  SetShellVarContext all
  ; si ya estaba instalado (actualización), se para el servicio antes de pisar los archivos; los datos no se tocan
  IfFileExists "$INSTDIR\kliva-servicio.exe" 0 +3
    nsExec::Exec '"$INSTDIR\kliva-servicio.exe" stop'
    Sleep 1500
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*.*"
  CreateDirectory "${DATOS}"
  ; la configuración guarda claves: solo el sistema y los administradores pueden leer la carpeta de datos
  nsExec::Exec 'icacls "${DATOS}" /inheritance:r /grant:r "*S-1-5-18:(OI)(CI)F" "*S-1-5-32-544:(OI)(CI)F"'
  WriteUninstaller "$INSTDIR\Desinstalar Kliva.exe"

  ; el servicio (WinSW): instala si no estaba y arranca
  nsExec::Exec '"$INSTDIR\kliva-servicio.exe" install'
  nsExec::ExecToStack '"$INSTDIR\kliva-servicio.exe" start'
  Pop $0
  ${If} $0 != 0
    Sleep 2000
    nsExec::Exec '"$INSTDIR\kliva-servicio.exe" start'
  ${EndIf}

  ; el firewall deja entrar a la red local al puerto de Kliva
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Kliva"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="Kliva" dir=in action=allow protocol=TCP localport=${PUERTO} profile=domain,private'

  ; «Kliva» en el menú Inicio y en el escritorio; los accesos de antes (hasta la 0.6.1 abrían el navegador) se van
  Delete "$INSTDIR\Abrir Kliva.url"
  Delete "$SMPROGRAMS\Kliva\Abrir Kliva.url"
  Delete "$DESKTOP\Kliva.url"
  CreateDirectory "$SMPROGRAMS\Kliva"
  CreateShortcut "$SMPROGRAMS\Kliva\Kliva.lnk" "$INSTDIR\Kliva.exe"
  CreateShortcut "$DESKTOP\Kliva.lnk" "$INSTDIR\Kliva.exe"
  CreateShortcut "$SMPROGRAMS\Kliva\Recuperar la contraseña.lnk" "$INSTDIR\recuperar.cmd" "" "$INSTDIR\kliva.ico"
  CreateShortcut "$SMPROGRAMS\Kliva\Desinstalar Kliva.lnk" "$INSTDIR\Desinstalar Kliva.exe"

  WriteRegStr HKLM "Software\Unity Tech\${APP}" "Carpeta" "$INSTDIR"
  WriteRegStr HKLM "${UNINST}" "DisplayName" "${APP}"
  WriteRegStr HKLM "${UNINST}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINST}" "Publisher" "Unity Tech"
  WriteRegStr HKLM "${UNINST}" "URLInfoAbout" "https://unitytech.uy/kliva/"
  WriteRegStr HKLM "${UNINST}" "DisplayIcon" "$INSTDIR\kliva.ico"
  WriteRegStr HKLM "${UNINST}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINST}" "UninstallString" '"$INSTDIR\Desinstalar Kliva.exe"'
  WriteRegStr HKLM "${UNINST}" "QuietUninstallString" '"$INSTDIR\Desinstalar Kliva.exe" /S'
  WriteRegDWORD HKLM "${UNINST}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINST}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINST}" "EstimatedSize" "$0"
SectionEnd

Function un.onInit
  SetRegView 64
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec '"$INSTDIR\kliva-servicio.exe" stop'
  Sleep 1500
  nsExec::Exec '"$INSTDIR\kliva-servicio.exe" uninstall'
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Kliva"'
  Delete "$DESKTOP\Kliva.lnk"
  RMDir /r "$SMPROGRAMS\Kliva"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKLM "${UNINST}"
  DeleteRegKey HKLM "Software\Unity Tech\${APP}"
  ; los datos del personal y los equipos quedan, salvo que se pida lo contrario: se puede volver a instalar y sigue todo.
  ; /BORRARDATOS (en silencio) los borra; si no está en silencio, se pregunta.
  StrCpy $0 $CMDLINE   ; la línea de comando entera (sin depender de GetParameters en el desinstalador)
  StrCpy $5 0
  StrLen $2 $0
  StrCpy $1 0
  buscar:
    IntCmp $1 $2 visto 0 visto   ; sólo termina al llegar al final (antes salía en la primera vuelta)
    StrCpy $3 $0 12 $1
    StrCmp $3 "/BORRARDATOS" 0 +3
      StrCpy $5 1
      Goto visto
    IntOp $1 $1 + 1
    Goto buscar
  visto:
  ${If} $5 == 0
  ${AndIfNot} ${Silent}
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Borrar también los datos de Kliva (personas, eventos, equipos y copias)?$\r$\n$\r$\nSi elegís No, quedan en ${DATOS} y vuelven si instalás Kliva de nuevo." IDNO +2
      StrCpy $5 1
  ${EndIf}
  ; queda anotado qué pidió y qué hizo (sirve para revisar una desinstalación que no anduvo)
  FileOpen $4 "$TEMP\kliva-desinstalar.txt" w
  FileWrite $4 "linea=$CMDLINE$\r$\nborrar=$5$\r$\ndatos=${DATOS}$\r$\n"
  FileClose $4
  ${If} $5 == 1
    RMDir /r "${DATOS}"
    IfFileExists "${DATOS}\*.*" 0 +3
      Sleep 2000
      RMDir /r "${DATOS}"
  ${EndIf}
SectionEnd
