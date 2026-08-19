# Captura una escena Three.js con Edge (o Chrome) headless y devuelve su diagnostico.
# Renderiza WebGL2 por software con SwiftShader: no hace falta GPU ni servidor web.
#
#   .\captura.ps1 -In escena.html -Out captura.png -T 2.5
#
# -T fija el instante de la animacion. Sin el, el fotograma depende del tiempo
# virtual del navegador y dos capturas de la MISMA escena salen distintas.
param(
  [Parameter(Mandatory = $true)][string]$In,
  [string]$Out = "captura.png",
  [int]$Ancho = 1400,
  [int]$Alto = 900,
  [double]$T = 1.5,          # instante congelado; -1 = no fijar
  [string]$Vista = "",       # clave de VISTAS: iso, frente, lado, arriba...
  [switch]$SinPanel,         # oculta el panel lateral
  [int]$Presupuesto = 12000  # ms de tiempo virtual: cubre la descarga del CDN
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$edge = @(
  "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Google\Chrome\Application\chrome.exe",
  "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw "No se encontro Edge ni Chrome para renderizar." }

$ruta = (Resolve-Path $In).Path -replace '\\', '/'
# captura=1 le dice a la plantilla que pare el bucle tras unos fotogramas. Sin eso
# el navegador headless nunca da por terminada la pagina: mientras quede un
# requestAnimationFrame vivo, el tiempo virtual no expira y el proceso se cuelga.
$q = @("captura=1")
if ($T -ge 0) { $q += "t=$($T.ToString([System.Globalization.CultureInfo]::InvariantCulture))" }
if ($Vista) { $q += "vista=$Vista" }
if ($SinPanel) { $q += "panel=0" }
$uri = "file:///" + $ruta + "?" + ($q -join "&")
Write-Output "url: $uri"

# Edge escupe avisos por stderr aunque todo vaya bien; en PowerShell 5.1 redirigir
# el stderr de un .exe convierte cada linea en un error de PowerShell y aborta el
# guion. Por eso se lanza con Start-Process y el stderr se descarta a un archivo.
# Cada invocacion usa SU PROPIO perfil: con el perfil compartido la segunda
# instancia choca con el bloqueo que la primera aun no ha soltado y no escribe nada.
$n = 0
function Invocar([string[]]$extra, [string]$salida) {
  $script:n++
  $perfil = Join-Path $env:TEMP "three-captura-$script:n"
  $err = [System.IO.Path]::GetTempFileName()
  $todos = @(
    "--headless=new", "--disable-gpu", "--enable-unsafe-swiftshader", "--no-sandbox",
    "--hide-scrollbars", "--force-device-scale-factor=1",
    "--user-data-dir=$perfil", "--window-size=$Ancho,$Alto",
    "--virtual-time-budget=$Presupuesto",
    # Sin esto el compositor puede fotografiar antes de haber llevado a la superficie
    # lo que WebGL acaba de dibujar, y sale un lienzo negro con las etiquetas HTML
    # encima: parece un fallo de la escena y no lo es.
    "--run-all-compositor-stages-before-draw", "--disable-new-content-rendering-timeout"
  ) + $extra + @($uri)
  $p = Start-Process -FilePath $edge -ArgumentList $todos -NoNewWindow -PassThru `
    -RedirectStandardOutput $salida -RedirectStandardError $err
  if (-not $p.WaitForExit($Presupuesto + 20000)) {
    $p | Stop-Process -Force -ErrorAction SilentlyContinue
    Write-Output "AVISO: el navegador no termino y hubo que matarlo."
  }
  Remove-Item $err -Force -ErrorAction SilentlyContinue
  Remove-Item $perfil -Recurse -Force -ErrorAction SilentlyContinue
}

$png = if ([System.IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path (Get-Location) $Out }
$basura = [System.IO.Path]::GetTempFileName()
$domArchivo = [System.IO.Path]::GetTempFileName()

Invocar @("--screenshot=$png") $basura
# El DOM ya renderizado: es lo que convierte la captura en una comprobacion y no
# solo en una foto. Un fallo del guion aparece aqui como texto, no como un lienzo
# negro mudo que no dice por que esta negro.
Invocar @("--dump-dom") $domArchivo

# WaitForExit(ms) devuelve en cuanto muere el proceso principal, pero los procesos
# hijos de Edge heredan el stdout redirigido y siguen escribiendo un instante mas.
# Leer sin mas da un archivo a medias; hay que esperar a poder abrirlo en exclusiva.
function LeerCuandoSeLibere([string]$ruta, [int]$msMax = 8000) {
  $reloj = [Diagnostics.Stopwatch]::StartNew()
  while ($reloj.ElapsedMilliseconds -lt $msMax) {
    try {
      $fs = [IO.File]::Open($ruta, 'Open', 'Read', 'None')
      $sr = New-Object IO.StreamReader($fs, [Text.Encoding]::UTF8)
      $txt = $sr.ReadToEnd(); $sr.Close(); $fs.Close()
      return $txt
    } catch { Start-Sleep -Milliseconds 150 }
  }
  return ""
}

$dom = LeerCuandoSeLibere $domArchivo
$m = [regex]::Match($dom, '(?s)id="diag"[^>]*>(.*?)</div>')
# El volcado llega a veces incompleto por pura carrera. Un solo reintento lo
# resuelve casi siempre y sale mas barato que dar por fallida una escena correcta.
if (-not $m.Success) {
  Invocar @("--dump-dom") $domArchivo
  $dom = LeerCuandoSeLibere $domArchivo
  $m = [regex]::Match($dom, '(?s)id="diag"[^>]*>(.*?)</div>')
}
$diag = if ($m.Success) { $m.Groups[1].Value.Trim() } else { $null }

Remove-Item $basura -Force -ErrorAction SilentlyContinue
if ($diag) {
  Remove-Item $domArchivo -Force -ErrorAction SilentlyContinue
} else {
  # Si no se pudo leer el diagnostico, el volcado se conserva: es la unica pista de
  # por que. Se escribe desde memoria en vez de mover el archivo, porque el proceso
  # del navegador puede seguir teniendolo abierto y Move-Item fallaria.
  $copia = [System.IO.Path]::ChangeExtension($png, ".dom.html")
  [System.IO.File]::WriteAllText($copia, $dom, [System.Text.Encoding]::UTF8)
  Remove-Item $domArchivo -Force -ErrorAction SilentlyContinue
  $diag = "(no se pudo leer #diag; volcado de $($dom.Length) caracteres en $copia)"
}

if (Test-Path $png) {
  $img = [System.Drawing.Image]::FromFile($png)
  Write-Output ("PNG {0} x {1} -> {2}" -f $img.Width, $img.Height, $Out)
  $img.Dispose()
} else {
  Write-Output "AVISO: no se genero $Out"
}
Write-Output "diag: $diag"
if ($diag -like "ERROR*" -or $diag -like "sin-arrancar*") {
  Write-Output ""
  Write-Output "La escena NO arranco. Mira la captura: la plantilla pinta el motivo en rojo."
  exit 1
}
if ($diag -like "MONTADO*") {
  Write-Output "Three.js cargo, pero el volcado se leyo antes del primer fotograma."
  Write-Output "No es un fallo por si mismo: confirmalo abriendo el PNG."
}
