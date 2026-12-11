# Prueba el instalador de Windows como lo usaría una persona, pero en silencio: instala, revisa accesos y registro,
# abre la app y mira que siga abierta, la cierra y desinstala. Si algo falla, el paso de GitHub Actions queda en rojo.
# Uso: pwsh servidor/instaladores/probar-windows.ps1 -App olumi
param([Parameter(Mandatory = $true)][ValidateSet('olumi', 'ondi')][string]$App)
$ErrorActionPreference = 'Stop'
$H = Split-Path -Parent $MyInvocation.MyCommand.Path
$Nombre = (Get-Culture).TextInfo.ToTitleCase($App)
$Inst = Resolve-Path "$H/salida/$Nombre-Instalador-Windows.exe"
$Dir = "$env:LOCALAPPDATA\Programs\$Nombre"
$Clave = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\UnityTech.$App"
function Falla($m) { Write-Host "::error::$m"; exit 1 }
# foto de la pantalla (para ver el asistente y la app sin estar ahí): queda en salida/ y, achicada, en el registro del paso
function Captura($que) {
  try {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    [System.Drawing.Graphics]::FromImage($bmp).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
    $ancho = 960; $alto = [int]($b.Height * $ancho / $b.Width); $chica = New-Object System.Drawing.Bitmap $bmp, $ancho, $alto   # ojo: en PowerShell $h y $H son la misma variable
    $f = "$H/salida/captura-$App-windows-$que.jpg"; $chica.Save($f, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $s = [Convert]::ToBase64String([IO.File]::ReadAllBytes($f))
    Write-Host "CAPTURA-INICIO $App-windows-$que"; for ($i = 0; $i -lt $s.Length; $i += 4000) { Write-Host ("CAPTURA " + $s.Substring($i, [Math]::Min(4000, $s.Length - $i))) }; Write-Host 'CAPTURA-FIN'
  } catch { Write-Host "(no se pudo sacar la captura: $_)" }
}

Write-Host "== El asistente, como lo ve la persona"
$w = Start-Process -FilePath $Inst -PassThru
Start-Sleep -Seconds 6
Captura 'asistente'
Stop-Process -Id $w.Id -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

Write-Host "== Instalar $Nombre en silencio"
$p = Start-Process -FilePath $Inst -ArgumentList '/S' -Wait -PassThru
if ($p.ExitCode -ne 0) { Falla "El instalador terminó con $($p.ExitCode)" }
foreach ($f in @("$Dir\$Nombre.exe", "$Dir\resources\app\main.js", "$Dir\Desinstalar $Nombre.exe", "$Dir\$App.ico")) { if (-not (Test-Path $f)) { Falla "Falta $f" } }
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) "$Nombre.lnk"
$esc = Join-Path ([Environment]::GetFolderPath('Desktop')) "$Nombre.lnk"
foreach ($f in @($menu, $esc)) { if (-not (Test-Path $f)) { Falla "Falta el acceso directo $f" } }
$r = Get-ItemProperty $Clave -ErrorAction SilentlyContinue
if (-not $r -or $r.DisplayName -ne $Nombre -or -not $r.UninstallString) { Falla 'No quedó en Aplicaciones (registro de desinstalación)' }
$v = (Get-Item "$Dir\$Nombre.exe").VersionInfo
Write-Host "Instalado en $Dir · $($v.ProductName) $($v.ProductVersion) · $([math]::Round((Get-ChildItem $Dir -Recurse | Measure-Object Length -Sum).Sum / 1MB)) MB"
if ($v.ProductName -ne $Nombre) { Falla "El .exe dice ser «$($v.ProductName)», no $Nombre" }

Write-Host "== Abrir $Nombre"
$a = Start-Process -FilePath "$Dir\$Nombre.exe" -PassThru
Start-Sleep -Seconds 20
$vivos = Get-Process -Name $Nombre -ErrorAction SilentlyContinue
if (-not $vivos) { Falla "$Nombre se cerró solo al abrirlo" }
$ventana = ($vivos | Where-Object { $_.MainWindowTitle }) | Select-Object -First 1
Write-Host "Abierto: $($vivos.Count) procesos · ventana: «$($ventana.MainWindowTitle)»"
Captura 'app'
$vivos | Stop-Process -Force
Start-Sleep -Seconds 3

Write-Host "== Desinstalar"
$u = Start-Process -FilePath "$Dir\Desinstalar $Nombre.exe" -ArgumentList '/S', "_?=$Dir" -Wait -PassThru
if ($u.ExitCode -ne 0) { Falla "El desinstalador terminó con $($u.ExitCode)" }
Remove-Item "$Dir\Desinstalar $Nombre.exe" -ErrorAction SilentlyContinue   # con _?= el desinstalador no se borra a sí mismo
if (Test-Path "$Dir\$Nombre.exe") { Falla 'La desinstalación dejó la app' }
foreach ($f in @($menu, $esc)) { if (Test-Path $f) { Falla "La desinstalación dejó $f" } }
if (Test-Path $Clave) { Falla 'La desinstalación dejó el registro' }
Write-Host "Todo bien: $Nombre se instala, abre y se desinstala."
