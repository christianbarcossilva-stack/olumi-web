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
    # la captura va también al registro, chica: así se puede mirar cómo quedó sin entrar a GitHub
    $c = New-Object System.Drawing.Bitmap $bmp, 900, ([int](900 * $b.Height / $b.Width)); $m = New-Object IO.MemoryStream; $c.Save($m, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    Write-Host "CAPTURA $([Convert]::ToBase64String($m.ToArray()))"
  } catch { Write-Host "(no se pudo sacar la captura: $_)" }
}

Write-Host '== El asistente, como lo ve la persona'
$w = Start-Process -FilePath $Inst -PassThru
Start-Sleep -Seconds 6; Captura 'asistente'
Stop-Process -Id $w.Id -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2

function Api($m, $ruta, $cuerpo, $token) { $h = @{}; if ($token) { $h.authorization = "Bearer $token" }; $a = @{ Uri = "http://localhost:8088$ruta"; Method = $m; Headers = $h; ContentType = 'application/json' }; if ($cuerpo) { $a.Body = $cuerpo }; Invoke-RestMethod @a }
$Version = (Get-Content "$H/app/package.json" -Raw | ConvertFrom-Json).version
$Entrar = '{"email":"ana@ejemplo.uy","password":"una-clave-larga-1"}'

Write-Host '== Actualizar desde la publicada: la misma cuenta y las mismas personas'
$Vieja = "$env:TEMP\kliva-publicada.exe"; $bajo = $true
try { Invoke-WebRequest 'https://github.com/christianbarcossilva-stack/olumi-web/releases/download/kliva/Kliva-Instalador-Windows.exe' -OutFile $Vieja -UseBasicParsing } catch { $bajo = $false; Write-Host '::warning::No se pudo bajar la version publicada: no se probo actualizar' }
if ($bajo) {
  Start-Process -FilePath $Vieja -ArgumentList '/S' -Wait
  Espera 'la publicada contesta' { Contesta }
  Write-Host "publicada: $((Api Get '/api/state').version)"
  $t = (Api Post '/api/setup' '{"db":{"engine":"sqlite"},"org":"Prueba","admin":{"name":"Ana","email":"ana@ejemplo.uy","password":"una-clave-larga-1"}}').token
  Api Post '/api/people' '{"name":"Rosa Ejemplo"}' $t | Out-Null
  $p = Start-Process -FilePath $Inst -ArgumentList '/S' -Wait -PassThru
  if ($p.ExitCode -ne 0) { Falla "Instalar encima terminó con $($p.ExitCode)" }
  Espera "contesta la $Version después de actualizar" { try { (Api Get '/api/state').version -eq $Version } catch { $false } }
  $t = (Api Post '/api/login' $Entrar).token
  if ((Api Get '/api/people' $null $t).name -notcontains 'Rosa Ejemplo') { Falla 'Al actualizar se perdieron las personas' }
  foreach ($f in @("$Dir\Abrir Kliva.url", "$env:ProgramData\Microsoft\Windows\Start Menu\Programs\Kliva\Abrir Kliva.url", "$env:PUBLIC\Desktop\Kliva.url")) { if (Test-Path $f) { Falla "Quedó el acceso viejo $f" } }
  Start-Process -FilePath "$Dir\Desinstalar Kliva.exe" -ArgumentList "/S /BORRARDATOS _?=$Dir" -Wait
  Remove-Item -Recurse -Force $Dir -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2
}

Write-Host '== Instalar en silencio'
$p = Start-Process -FilePath $Inst -ArgumentList '/S' -Wait -PassThru
if ($p.ExitCode -ne 0) { Falla "El instalador terminó con $($p.ExitCode)" }
foreach ($f in @("$Dir\node.exe", "$Dir\app\server\kliva.mjs", "$Dir\app\web\dist\index.html", "$Dir\kliva-servicio.exe", "$Dir\Desinstalar Kliva.exe", "$Dir\Kliva.exe", "$Dir\recuperar.cmd", "$env:PUBLIC\Desktop\Kliva.lnk")) { if (-not (Test-Path $f)) { Falla "Falta $f" } }
foreach ($n in 'Kliva', 'Recuperar la contraseña', 'Desinstalar Kliva') { if (-not (Test-Path "$env:ProgramData\Microsoft\Windows\Start Menu\Programs\Kliva\$n.lnk")) { Falla "Falta «$n» en el menú Inicio" } }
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

Write-Host '== La ventana propia'
Start-Process "$Dir\Kliva.exe"
Espera 'se abre la ventana de Kliva, sin pestañas' { Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*--app=http://localhost:8088/*' } } 30
Start-Sleep -Seconds 8; Captura 'kliva'
$v = Get-Process msedge, chrome -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle } | Select-Object -First 1
Write-Host "ventana: $($v.ProcessName) «$($v.MainWindowTitle)»"
if ($v.MainWindowTitle -notlike 'Kliva*') { Falla 'La ventana no muestra Kliva' }
$v | Stop-Process -Force -ErrorAction SilentlyContinue

Write-Host '== Recuperar la contraseña'
$env:KLIVA_SIN_PAUSA = '1'; [Console]::OutputEncoding = [Text.Encoding]::UTF8
$sal = & cmd /c "`"$Dir\recuperar.cmd`"" | Out-String
if ($sal -notmatch 'Contraseña:\s+(\S+)') { Falla "Recuperar no dio una contraseña: $sal" }
if (-not (Api Post '/api/login' "{`"email`":`"ana@ejemplo.uy`",`"password`":`"$($Matches[1])`"}").token) { Falla 'La contraseña temporal no entra' }
try { Api Post '/api/login' $Entrar | Out-Null; $sigue = $true } catch { $sigue = $false }
if ($sigue) { Falla 'La contraseña de antes seguía entrando' }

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
