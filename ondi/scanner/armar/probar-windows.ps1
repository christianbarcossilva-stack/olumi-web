# Prueba de verdad de los .exe publicados (ondi/scanner/descargas/*.exe) en un Windows de GitHub: que cada uno abra su
# propia ventana con WebView2 (con su nombre y su ícono, sin Edge ni el navegador), que el motor conteste y que al cerrar
# la ventana se cierre el programa. Deja una captura de cada uno en la carpeta que se le pasa.
# Uso: pwsh ondi/scanner/armar/probar-windows.ps1 <carpeta de capturas>
param([string]$Sal, [string]$Desc = 'descargas', [string[]]$Puertas = @('OndiScanner', 'OndiCamaras', 'OndiWifi'))   # la de prueba: -Desc descargas/prueba -Puertas OndiScanner
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Sal | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace W -Name U -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr GetClassLongPtrW(IntPtr h, int i);'
$fallas = 0
function Falla($t) { Write-Host "FALLA: $t"; $script:fallas++ }
function Puerto { try { (Invoke-WebRequest http://127.0.0.1:47800/ -UseBasicParsing -TimeoutSec 2).StatusCode } catch { 0 } }
$k = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\ClientState\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
Write-Host ("WebView2 instalado: " + (Get-ItemProperty $k -ErrorAction SilentlyContinue).EBWebView)
$edgeAntes = @(Get-Process msedge -ErrorAction SilentlyContinue).Count
foreach ($p in $Puertas) {
  Write-Host "== $p"
  $exe = Join-Path $env:RUNNER_TEMP "$p.exe"
  Copy-Item "ondi/scanner/$Desc/$p.exe" $exe -Force
  $pr = Start-Process $exe -PassThru
  $ok = $false
  for ($i = 0; $i -lt 60; $i++) { if ((Puerto) -eq 200) { $ok = $true; break }; Start-Sleep -Milliseconds 500 }
  if (-not $ok) { Falla "${p} no contesta en 127.0.0.1:47800" }
  for ($i = 0; $i -lt 40; $i++) { $pr.Refresh(); if ($pr.MainWindowHandle -ne 0) { break }; Start-Sleep -Milliseconds 500 }
  Start-Sleep 8   # que cargue la pantalla
  $pr.Refresh()
  Write-Host "  ventana: '$($pr.MainWindowTitle)' (handle $($pr.MainWindowHandle))"
  if ($pr.MainWindowHandle -eq 0) { Falla "${p} no abrió su ventana" }
  elseif ($pr.MainWindowTitle -notmatch '^Ondi') { Falla "${p}: la ventana no lleva el nombre del programa" }
  if ($pr.MainWindowHandle -ne 0 -and [W.U]::GetClassLongPtrW($pr.MainWindowHandle, -14) -eq [IntPtr]::Zero) { Falla "${p}: la ventana no tiene el ícono" }
  $wv = @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.ParentProcessId -eq $pr.Id })
  Write-Host "  procesos de WebView2 del programa: $($wv.Count)"
  if ($wv.Count -eq 0) { Falla "${p} no usa WebView2" }
  if (@(Get-Process msedge -ErrorAction SilentlyContinue).Count -gt $edgeAntes) { Falla "${p} abrió Edge" }
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  [System.Drawing.Graphics]::FromImage($bmp).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $bmp.Save((Join-Path $Sal "windows-$p.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  # cerrar la ventana (la X): sin Ondi web ni el celular, se cierra el programa
  $pr.CloseMainWindow() | Out-Null
  if ($pr.WaitForExit(15000)) { Write-Host "  se cerró al cerrar la ventana" } else { Falla "${p} no se cerró al cerrar la ventana"; Stop-Process $pr -Force }
  for ($i = 0; $i -lt 20; $i++) { if ((Puerto) -eq 0) { break }; Start-Sleep -Milliseconds 500 }
  if ((Puerto) -ne 0) { Falla "${p} sigue escuchando después de cerrar" }
  Start-Sleep 2
}
if ($fallas) { Write-Host "$fallas fallas"; exit 1 }
Write-Host "Windows: los tres abren en su propia ventana con WebView2 y se cierran bien"
