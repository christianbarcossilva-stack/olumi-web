# Prueba el instalador de Kliva en Windows como lo usaría una persona, pero en silencio: instala, comprueba que el servicio
# arranca y que Kliva contesta en el puerto 8088, que vuelve solo si se cae, y desinstala (primero dejando los datos, después borrándolos).
# Uso: pwsh servidor/instaladores/kliva/probar-windows.ps1
$ErrorActionPreference = 'Stop'
$H = Split-Path -Parent $MyInvocation.MyCommand.Path
$Inst = Resolve-Path "$H/../salida/Kliva-Instalador-Windows.exe"
$Dir = "$env:ProgramFiles\Kliva"
$Datos = "$env:ProgramData\Kliva"
function Falla($m) { Write-Host "::error::$m"; Get-ChildItem "$Datos\registro" -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "--- $($_.Name)"; Get-Content $_.FullName -Tail 40 }; exit 1 }
function Espera($que, [scriptblock]$cond, $seg = 60) { for ($i = 0; $i -lt $seg; $i++) { if (& $cond) { return } ; Start-Sleep 1 }; Falla "No pasó: $que" }
function Contesta { try { (Invoke-WebRequest 'http://localhost:8088/' -UseBasicParsing -TimeoutSec 3).Content -match 'kliva' } catch { $false } }
function Captura($que) {
  try {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    [System.Drawing.Graphics]::FromImage($bmp).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
    $f = "$H/../salida/captura-kliva-windows-$que.jpg"; $bmp.Save($f, [System.Drawing.Imaging.ImageFormat]::Jpeg)
  } catch { Write-Host "(no se pudo sacar la captura: $_)" }
}

Write-Host '== El asistente, como lo ve la persona'
$w = Start-Process -FilePath $Inst -PassThru
Start-Sleep -Seconds 6; Captura 'asistente'
Stop-Process -Id $w.Id -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2

Write-Host '== Instalar en silencio'
$p = Start-Process -FilePath $Inst -ArgumentList '/S' -Wait -PassThru
if ($p.ExitCode -ne 0) { Falla "El instalador terminó con $($p.ExitCode)" }
foreach ($f in @("$Dir\node.exe", "$Dir\app\server\kliva.mjs", "$Dir\app\web\dist\index.html", "$Dir\kliva-servicio.exe", "$Dir\Desinstalar Kliva.exe", "$Dir\Abrir Kliva.url")) { if (-not (Test-Path $f)) { Falla "Falta $f" } }
if (-not (Test-Path "$env:ProgramData\Microsoft\Windows\Start Menu\Programs\Kliva\Abrir Kliva.url")) { Falla 'Falta «Abrir Kliva» en el menú Inicio' }
$s = Get-Service Kliva -ErrorAction SilentlyContinue
if (-not $s) { Falla 'No quedó el servicio Kliva' }
if ($s.StartType -ne 'Automatic') { Falla "El servicio arranca como $($s.StartType), no automático" }
Espera 'el servicio queda andando' { (Get-Service Kliva).Status -eq 'Running' }
Espera 'Kliva contesta en http://localhost:8088' { Contesta }
foreach ($f in 'motor/index.html','motor/maqueta.js','motor/iconos/volumen-g.webp','olumi/beta/vendor/pdfjs/pdf.min.js','letras/hanken-grotesk.woff2') { if ((Invoke-WebRequest "http://localhost:8088/$f" -Method Head -UseBasicParsing -SkipHttpErrorCheck).StatusCode -ne 200) { Falla "Falta una parte del plano 3D: $f" } }
$r = Invoke-WebRequest 'http://localhost:8088/i18n/en.json' -UseBasicParsing; if ($r.StatusCode -ne 200) { Falla 'No sirve los idiomas' }
if (-not (Get-NetFirewallRule -DisplayName 'Kliva' -ErrorAction SilentlyContinue)) { Falla 'Falta la regla del firewall' }
if (-not (Test-Path "$Datos\config.json") -and -not (Test-Path $Datos)) { Falla "No está la carpeta de datos $Datos" }
$v = (Invoke-WebRequest 'http://localhost:8088/api/me' -UseBasicParsing -SkipHttpErrorCheck).StatusCode
Write-Host "Primera vez: /api/me contesta $v (falta la instalación inicial)"

Write-Host '== La primera instalación (como el asistente de la página)'
$cuerpo = '{"db":{"engine":"sqlite"},"org":"Prueba","admin":{"name":"Ana","email":"ana@ejemplo.uy","password":"una-clave-larga-1"}}'
$r = Invoke-RestMethod 'http://localhost:8088/api/setup' -Method Post -ContentType 'application/json' -Body $cuerpo
if (-not $r.token) { Falla 'La instalación inicial no devolvió sesión' }
if (-not (Test-Path "$Datos\config.json")) { Falla 'La configuración no quedó en la carpeta de datos' }

Write-Host '== Si se cae, vuelve solo'
$node = Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$Dir*" } | Select-Object -First 1
if (-not $node) { Falla 'No encuentro el proceso de Kliva' }
Stop-Process -Id $node.Id -Force
Start-Sleep -Seconds 3
Espera 'Kliva vuelve después de caerse' { Contesta }
Start-Process 'http://localhost:8088/'; Start-Sleep -Seconds 8; Captura 'kliva'

Write-Host '== Desinstalar dejando los datos'
# en una sola cadena: con un arreglo, PowerShell pone «_?=…» entre comillas (la carpeta tiene un espacio), NSIS no lo reconoce,
# se copia a Temp y -Wait vuelve antes de que termine
$p = Start-Process -FilePath "$Dir\Desinstalar Kliva.exe" -ArgumentList "/S _?=$Dir" -Wait -PassThru
Remove-Item -Recurse -Force $Dir -ErrorAction SilentlyContinue
Start-Sleep -Seconds 3
if (Get-Service Kliva -ErrorAction SilentlyContinue) { Falla 'El servicio quedó después de desinstalar' }
if (Get-NetFirewallRule -DisplayName 'Kliva' -ErrorAction SilentlyContinue) { Falla 'La regla del firewall quedó después de desinstalar' }
if (-not (Test-Path "$Datos\config.json")) { Falla 'Desinstalar sin /BORRARDATOS borró los datos' }

Write-Host '== Reinstalar (sigue todo) y desinstalar borrando los datos'
$p = Start-Process -FilePath $Inst -ArgumentList '/S' -Wait -PassThru
Espera 'Kliva contesta después de reinstalar' { Contesta }
$e = (Invoke-WebRequest 'http://localhost:8088/api/me' -UseBasicParsing -SkipHttpErrorCheck).StatusCode
if ($e -eq 503) { Falla 'Al reinstalar perdió la instalación inicial' }
$p = Start-Process -FilePath "$Dir\Desinstalar Kliva.exe" -ArgumentList "/S /BORRARDATOS _?=$Dir" -Wait -PassThru
Remove-Item -Recurse -Force $Dir -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
if (Test-Path $Datos) {
  Get-Content "$env:TEMP\kliva-desinstalar.txt" -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "desinstalar: $_" }
  icacls $Datos; Get-ChildItem -Recurse $Datos | Select-Object FullName, Length | Format-Table -AutoSize | Out-String | Write-Host
  Falla 'Con /BORRARDATOS los datos quedaron'
}
Write-Host 'Kliva en Windows: todo bien'
