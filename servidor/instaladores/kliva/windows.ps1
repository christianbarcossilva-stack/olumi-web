# Arma el instalador de Kliva para Windows: Kliva-Instalador-Windows.exe (deja Kliva como servicio).
# Corre en Windows (GitHub Actions, windows-latest). Baja Node 22 oficial (comprobado con su lista SHA-256) y WinSW de GitHub, y usa NSIS.
# Uso: pwsh servidor/instaladores/kliva/windows.ps1   (deja el .exe en servidor/instaladores/salida/)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$H = Split-Path -Parent $MyInvocation.MyCommand.Path
$Inst = Resolve-Path "$H/.."
$Version = (Get-Content "$H/app/package.json" -Raw | ConvertFrom-Json).version
$Tmp = Join-Path ([IO.Path]::GetTempPath()) 'inst-kliva'; Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue; New-Item -ItemType Directory $Tmp | Out-Null
$Sal = "$Inst/salida"; New-Item -ItemType Directory -Force $Sal | Out-Null

# Node 22 (la versión con SQLite adentro que usa Kliva), el último de esa línea
$Base = 'https://nodejs.org/dist/latest-v22.x'
$Linea = ((Invoke-WebRequest "$Base/SHASUMS256.txt" -UseBasicParsing).Content -split "`n") | Where-Object { $_ -match '\snode-v[\d.]+-win-x64\.zip$' } | Select-Object -First 1
$Hash, $Zip = $Linea.Trim() -split '\s+'
Write-Host "== Kliva $Version con $Zip"
Invoke-WebRequest "$Base/$Zip" -OutFile "$Tmp/node.zip"
if ((Get-FileHash "$Tmp/node.zip" -Algorithm SHA256).Hash.ToLower() -ne $Hash) { throw 'Node bajado no coincide con su SHA-256' }
Expand-Archive "$Tmp/node.zip" -DestinationPath "$Tmp/node"

$Dir = "$Tmp/Kliva"; New-Item -ItemType Directory $Dir | Out-Null
Copy-Item (Get-ChildItem "$Tmp/node" -Recurse -Filter node.exe | Select-Object -First 1).FullName "$Dir/node.exe"
Copy-Item (Get-ChildItem "$Tmp/node" -Recurse -Filter LICENSE | Select-Object -First 1).FullName "$Dir/LICENCIA-node.txt"
Copy-Item -Recurse "$H/app" "$Dir/app"
Invoke-WebRequest 'https://github.com/winsw/winsw/releases/download/v2.12.0/WinSW-x64.exe' -OutFile "$Dir/kliva-servicio.exe"
Write-Host "WinSW SHA-256: $((Get-FileHash "$Dir/kliva-servicio.exe" -Algorithm SHA256).Hash)"
Copy-Item "$H/kliva-servicio.xml" "$Dir/"
Copy-Item "$H/recuperar.cmd" "$Dir/"
Copy-Item "$Inst/kliva.ico" "$Dir/"
# Kliva.exe: la ventana propia (con el compilador de .NET que ya trae Windows)
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /optimize+ /platform:anycpu "/win32icon:$((Resolve-Path "$Inst/kliva.ico").Path)" /reference:System.Windows.Forms.dll "/out:$Dir\Kliva.exe" (Resolve-Path "$H/Kliva.cs").Path
if ($LASTEXITCODE -ne 0) { throw "csc falló ($LASTEXITCODE)" }
Copy-Item "$H/LEEME-windows.txt" "$Dir/LEEME.txt"

$Mk = @("${env:ProgramFiles(x86)}\NSIS\makensis.exe", "$env:ProgramFiles\NSIS\makensis.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $Mk) { choco install nsis -y --no-progress | Out-Null; $Mk = @("${env:ProgramFiles(x86)}\NSIS\makensis.exe", "$env:ProgramFiles\NSIS\makensis.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $Mk) { throw 'No encuentro NSIS (makensis.exe)' }
$Out = "$Sal/Kliva-Instalador-Windows.exe"
& $Mk /V2 /INPUTCHARSET UTF8 "/DVERSION=$Version" "/DSRC=$((Resolve-Path $Dir).Path)" "/DICO=$((Resolve-Path "$Inst/kliva.ico").Path)" "/DBMP=$((Resolve-Path "$Inst/kliva-asistente.bmp").Path)" "/DOUT=$Out" "$H/kliva.nsi"
if ($LASTEXITCODE -ne 0) { throw "makensis falló ($LASTEXITCODE)" }
Write-Host ("Listo: {0} ({1:N1} MB)" -f $Out, ((Get-Item $Out).Length / 1MB))
