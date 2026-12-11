# Arma el instalador de Windows de una app de escritorio (Olumi u Ondi): <App>-Instalador-Windows.exe
# Corre en Windows (GitHub Actions, windows-latest) con PowerShell. Baja Electron y rcedit de GitHub y usa NSIS (si falta, lo instala con choco).
# Uso: pwsh servidor/instaladores/windows.ps1 -App olumi   (deja el .exe en servidor/instaladores/salida/)
param([Parameter(Mandatory = $true)][ValidateSet('olumi', 'ondi')][string]$App)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$H = Split-Path -Parent $MyInvocation.MyCommand.Path
$Raiz = Resolve-Path "$H/../.."
$Fuente = "$Raiz/servidor/escritorio-$App"
$Nombre = (Get-Culture).TextInfo.ToTitleCase($App)      # Olumi, Ondi
$Version = (Get-Content "$Fuente/app/package.json" -Raw | ConvertFrom-Json).version
$Electron = 'v38.3.0'                                    # la misma que usan los zip (empaquetar.sh)
$Tmp = Join-Path ([IO.Path]::GetTempPath()) "inst-$App"; Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue; New-Item -ItemType Directory $Tmp | Out-Null
$Sal = "$H/salida"; New-Item -ItemType Directory -Force $Sal | Out-Null

Write-Host "== $Nombre $Version (Electron $Electron)"
Invoke-WebRequest "https://github.com/electron/electron/releases/download/$Electron/electron-$Electron-win32-x64.zip" -OutFile "$Tmp/electron.zip"
Invoke-WebRequest 'https://github.com/electron/rcedit/releases/download/v2.0.0/rcedit-x64.exe' -OutFile "$Tmp/rcedit.exe"
$Dir = "$Tmp/$Nombre"
Expand-Archive "$Tmp/electron.zip" -DestinationPath $Dir
Rename-Item "$Dir/electron.exe" "$Nombre.exe"
Remove-Item "$Dir/resources/default_app.asar" -ErrorAction SilentlyContinue
Copy-Item -Recurse "$Fuente/app" "$Dir/resources/app"
Get-ChildItem "$Dir/locales" | Where-Object { $_.Name -notmatch '^(es|es-419|en-US|en-GB|pt-BR)\.pak$' } | Remove-Item
Copy-Item "$Fuente/LEEME-windows.txt" "$Dir/LEEME.txt"

# el .exe con el ícono, el nombre y la versión de la app (sin esto, el Administrador de tareas dice «Electron»)
& "$Tmp/rcedit.exe" "$Dir/$Nombre.exe" --set-icon "$H/$App.ico" `
  --set-version-string ProductName $Nombre --set-version-string FileDescription $Nombre `
  --set-version-string CompanyName 'Unity Tech' --set-version-string LegalCopyright '© 2026 Unity Tech' `
  --set-version-string OriginalFilename "$Nombre.exe" --set-version-string InternalName $Nombre `
  --set-file-version $Version --set-product-version $Version
if ($LASTEXITCODE -ne 0) { throw "rcedit falló ($LASTEXITCODE)" }

$Mk = @("${env:ProgramFiles(x86)}\NSIS\makensis.exe", "$env:ProgramFiles\NSIS\makensis.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $Mk) { choco install nsis -y --no-progress | Out-Null; $Mk = @("${env:ProgramFiles(x86)}\NSIS\makensis.exe", "$env:ProgramFiles\NSIS\makensis.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $Mk) { throw 'No encuentro NSIS (makensis.exe)' }
$Out = "$Sal/$Nombre-Instalador-Windows.exe"
& $Mk /V2 /INPUTCHARSET UTF8 "/DBMP=$((Resolve-Path "$H/$App-asistente.bmp").Path)" "/DAPP=$Nombre" "/DAPPID=$App" "/DVERSION=$Version" "/DSRC=$((Resolve-Path $Dir).Path)" "/DICO=$((Resolve-Path "$H/$App.ico").Path)" "/DOUT=$Out" "$H/instalador.nsi"
if ($LASTEXITCODE -ne 0) { throw "makensis falló ($LASTEXITCODE)" }
& "$Tmp/rcedit.exe" $Out --get-version-string ProductVersion
Get-Item $Out | Format-Table Name, Length
