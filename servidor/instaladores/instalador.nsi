; Instalador de Windows de las apps de escritorio de Unity Tech (Olumi, Ondi).
; Lo arma servidor/instaladores/windows.ps1 (GitHub Actions, «Instaladores · Windows y Mac»). A mano:
;   makensis /INPUTCHARSET UTF8 /DAPP=Olumi /DAPPID=olumi /DVERSION=1.15.0 /DSRC=<carpeta con Olumi.exe> /DICO=olumi.ico /DBMP=olumi-asistente.bmp /DOUT=Olumi-Instalador-Windows.exe instalador.nsi
; (/INPUTCHARSET UTF8: este archivo está en UTF-8; sin eso los acentos salen mal en el asistente)
; Instala para el usuario que lo abre (no pide administrador): %LOCALAPPDATA%\Programs\<App>, acceso en el menú Inicio y en el escritorio,
; y aparece en Configuración → Aplicaciones para desinstalarla. En silencio: /S (lo usa la prueba automática).

Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel user
ManifestDPIAware true

!include "MUI2.nsh"
!include "FileFunc.nsh"

Name "${APP}"
Caption "Instalar ${APP}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
InstallDirRegKey HKCU "Software\Unity Tech\${APP}" "Carpeta"
BrandingText "Unity Tech · unitytech.uy"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=0 "ProductName" "${APP}"
VIAddVersionKey /LANG=0 "CompanyName" "Unity Tech"
VIAddVersionKey /LANG=0 "FileDescription" "Instalador de ${APP}"
VIAddVersionKey /LANG=0 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=0 "LegalCopyright" "© 2026 Unity Tech"

!define UNINST "Software\Microsoft\Windows\CurrentVersion\Uninstall\UnityTech.${APPID}"
!define MUI_ICON "${ICO}"
!define MUI_UNICON "${ICO}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${BMP}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Instalar ${APP}"
!define MUI_WELCOMEPAGE_TEXT "Este asistente instala ${APP} ${VERSION} en esta computadora.$\r$\n$\r$\nNo hace falta ser administrador. ${APP} abre siempre la última versión de la app, así que no hay que actualizar nada a mano.$\r$\n$\r$\nTocá Siguiente para seguir."
!define MUI_FINISHPAGE_TITLE "${APP} quedó instalado"
!define MUI_FINISHPAGE_TEXT "Lo encontrás en el menú Inicio y en el escritorio."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP}.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir ${APP} ahora"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

Section "${APP}"
  ; si la app está abierta, se cierra para poder reemplazar los archivos
  nsExec::Exec 'taskkill /IM "${APP}.exe" /F'
  Sleep 600
  SetOutPath "$INSTDIR"
  ; una versión anterior en la misma carpeta se borra entera (si no, quedan archivos viejos de Electron mezclados)
  IfFileExists "$INSTDIR\${APP}.exe" 0 nuevo
    RMDir /r "$INSTDIR\resources"
    RMDir /r "$INSTDIR\locales"
  nuevo:
  File /r "${SRC}\*.*"
  File "/oname=$INSTDIR\${APPID}.ico" "${ICO}"
  WriteUninstaller "$INSTDIR\Desinstalar ${APP}.exe"
  CreateShortCut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\${APP}.exe" "" "$INSTDIR\${APPID}.ico" 0
  CreateShortCut "$DESKTOP\${APP}.lnk" "$INSTDIR\${APP}.exe" "" "$INSTDIR\${APPID}.ico" 0
  WriteRegStr HKCU "Software\Unity Tech\${APP}" "Carpeta" "$INSTDIR"
  WriteRegStr HKCU "${UNINST}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNINST}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINST}" "Publisher" "Unity Tech"
  WriteRegStr HKCU "${UNINST}" "URLInfoAbout" "https://unitytech.uy/${APPID}/"
  WriteRegStr HKCU "${UNINST}" "DisplayIcon" "$INSTDIR\${APPID}.ico"
  WriteRegStr HKCU "${UNINST}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST}" "UninstallString" '"$INSTDIR\Desinstalar ${APP}.exe"'
  WriteRegStr HKCU "${UNINST}" "QuietUninstallString" '"$INSTDIR\Desinstalar ${APP}.exe" /S'
  WriteRegDWORD HKCU "${UNINST}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${UNINST}" "EstimatedSize" "$0"
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM "${APP}.exe" /F'
  Sleep 600
  Delete "$SMPROGRAMS\${APP}.lnk"
  Delete "$DESKTOP\${APP}.lnk"
  ; solo se borra la carpeta entera si es la de la app (con /D= alguien pudo elegir otra); si no, solo lo que puso el instalador
  ${GetFileName} "$INSTDIR" $R0
  StrCmp $R0 "${APP}" 0 soloLoNuestro
    RMDir /r "$INSTDIR"
    Goto listo
  soloLoNuestro:
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\*.json"
  Delete "$INSTDIR\${APP}.exe"
  Delete "$INSTDIR\${APPID}.ico"
  Delete "$INSTDIR\LEEME.txt"
  Delete "$INSTDIR\Desinstalar ${APP}.exe"
  RMDir "$INSTDIR"
  listo:
  DeleteRegKey HKCU "${UNINST}"
  DeleteRegKey HKCU "Software\Unity Tech\${APP}"
  DeleteRegKey /ifempty HKCU "Software\Unity Tech"
SectionEnd
