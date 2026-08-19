# Render aproximado de una escena Excalidraw a PNG, para revisar el layout antes de entregar.
# No imita roughness ni la tipografía real: sirve para detectar solapes y proporciones.
#   .\preview.ps1 -In dibujo.excalidraw.md -Out preview.png
param([string]$In, [string]$Out)
Add-Type -AssemblyName System.Drawing

$md = Get-Content $In -Raw -Encoding UTF8
$m = [regex]::Match($md, '(?s)\n##? Drawing\r?\n```json\r?\n(.*?)\r?\n```')
if (-not $m.Success) { throw "No se encontró el bloque ```json de '## Drawing' (¿está comprimido?)" }
$scene = $m.Groups[1].Value | ConvertFrom-Json
$els = $scene.elements

# Bordes reales. En líneas y flechas x/y es el PRIMER punto, no la esquina: si los puntos van
# hacia la izquierda son negativos y x+width se sale del lienzo. Hay que mirar los points.
# Cast explícito: ConvertFrom-Json mezcla int/double y Measure-Object los compararía como texto.
$bx = New-Object System.Collections.ArrayList
$by = New-Object System.Collections.ArrayList
foreach ($e in $els) {
  if ($e.isDeleted) { continue }
  if ($e.points -and $e.points.Count -ge 1) {
    $px = @($e.points | ForEach-Object { [double]$_[0] })
    $py = @($e.points | ForEach-Object { [double]$_[1] })
    [void]$bx.Add([double]$e.x + ($px | Measure-Object -Minimum).Minimum)
    [void]$bx.Add([double]$e.x + ($px | Measure-Object -Maximum).Maximum)
    [void]$by.Add([double]$e.y + ($py | Measure-Object -Minimum).Minimum)
    [void]$by.Add([double]$e.y + ($py | Measure-Object -Maximum).Maximum)
  } else {
    [void]$bx.Add([double]$e.x)
    [void]$bx.Add([double]$e.x + [double]$e.width)
    [void]$by.Add([double]$e.y)
    [void]$by.Add([double]$e.y + [double]$e.height)
  }
}
$minX = ($bx | Measure-Object -Minimum).Minimum
$maxX = ($bx | Measure-Object -Maximum).Maximum
$minY = ($by | Measure-Object -Minimum).Minimum
$maxY = ($by | Measure-Object -Maximum).Maximum

# NOTA: PowerShell no distingue mayúsculas en nombres de variable ($w y $W son la misma).
# Por eso el lienzo usa nombres largos y los elementos $ex/$ey/$ew/$eh.
$pad = 40
$canvasW = [int]($maxX - $minX + 2 * $pad)
$canvasH = [int]($maxY - $minY + 2 * $pad)
$ox = $pad - $minX
$oy = $pad - $minY

$bmp = New-Object System.Drawing.Bitmap($canvasW, $canvasH)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.TextRenderingHint = 'AntiAliasGridFit'
$g.Clear([System.Drawing.Color]::White)

function ConvertTo-Color([string]$hex, [int]$alpha = 255) {
  if (-not $hex -or $hex -eq 'transparent') { return $null }
  $v = $hex.TrimStart('#')
  if ($v.Length -eq 3) { $v = "$($v[0])$($v[0])$($v[1])$($v[1])$($v[2])$($v[2])" }
  return [System.Drawing.Color]::FromArgb($alpha,
    [Convert]::ToInt32($v.Substring(0,2),16), [Convert]::ToInt32($v.Substring(2,2),16), [Convert]::ToInt32($v.Substring(4,2),16))
}

foreach ($e in $els) {
  if ($e.isDeleted) { continue }
  $ex = [double]$e.x + $ox
  $ey = [double]$e.y + $oy
  $ew = [math]::Max([double]$e.width, 1)
  $eh = [math]::Max([double]$e.height, 1)
  $sc = ConvertTo-Color $e.strokeColor
  $bc = ConvertTo-Color $e.backgroundColor 190
  $pen = if ($sc) { New-Object System.Drawing.Pen($sc, [float][math]::Max($e.strokeWidth, 1)) } else { $null }
  if ($e.strokeStyle -eq 'dashed' -and $pen) { $pen.DashStyle = 'Dash' }
  if ($e.strokeStyle -eq 'dotted' -and $pen) { $pen.DashStyle = 'Dot' }

  switch ($e.type) {
    'rectangle' {
      if ($bc) { $g.FillRectangle((New-Object System.Drawing.SolidBrush($bc)), $ex, $ey, $ew, $eh) }
      if ($pen) { $g.DrawRectangle($pen, $ex, $ey, $ew, $eh) }
    }
    'ellipse' {
      if ($bc) { $g.FillEllipse((New-Object System.Drawing.SolidBrush($bc)), $ex, $ey, $ew, $eh) }
      if ($pen) { $g.DrawEllipse($pen, $ex, $ey, $ew, $eh) }
    }
    'diamond' {
      $pts = @(
        (New-Object System.Drawing.PointF(($ex + $ew/2), $ey)),
        (New-Object System.Drawing.PointF(($ex + $ew), ($ey + $eh/2))),
        (New-Object System.Drawing.PointF(($ex + $ew/2), ($ey + $eh))),
        (New-Object System.Drawing.PointF($ex, ($ey + $eh/2))))
      if ($bc) { $g.FillPolygon((New-Object System.Drawing.SolidBrush($bc)), $pts) }
      if ($pen) { $g.DrawPolygon($pen, $pts) }
    }
    { $_ -in 'line', 'arrow' } {
      $pts = @()
      foreach ($p in $e.points) { $pts += New-Object System.Drawing.PointF(($ex + $p[0]), ($ey + $p[1])) }
      # una 'line' con polygon=true es una figura cerrada y Excalidraw la rellena
      if ($pts.Count -ge 3 -and $e.polygon -and $bc) {
        $g.FillPolygon((New-Object System.Drawing.SolidBrush($bc)), $pts)
      }
      if ($pts.Count -ge 2 -and $pen) {
        $g.DrawLines($pen, $pts)
        if ($e.type -eq 'arrow' -and $e.endArrowhead) {
          $a = $pts[$pts.Count - 2]; $b = $pts[$pts.Count - 1]
          $ang = [math]::Atan2($b.Y - $a.Y, $b.X - $a.X); $L = 12
          $p1 = New-Object System.Drawing.PointF(($b.X - $L * [math]::Cos($ang - 0.4)), ($b.Y - $L * [math]::Sin($ang - 0.4)))
          $p2 = New-Object System.Drawing.PointF(($b.X - $L * [math]::Cos($ang + 0.4)), ($b.Y - $L * [math]::Sin($ang + 0.4)))
          $g.DrawLine($pen, $b, $p1); $g.DrawLine($pen, $b, $p2)
        }
      }
    }
    'text' {
      $font = New-Object System.Drawing.Font("Segoe UI", ([float]$e.fontSize * 0.92), [System.Drawing.GraphicsUnit]::Pixel)
      $brush = New-Object System.Drawing.SolidBrush($sc)
      $sf = New-Object System.Drawing.StringFormat
      if ($e.textAlign -eq 'center') { $sf.Alignment = 'Center' }
      # +12 de holgura: Segoe UI mide distinto que Excalifont y si no recorta la última letra
      $rect = New-Object System.Drawing.RectangleF($ex, $ey, [float]($ew + 12), [float]($eh + 6))
      $g.DrawString($e.text, $font, $brush, $rect, $sf)
    }
  }
  if ($pen) { $pen.Dispose() }
}

$g.Dispose()
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Output "PNG $canvasW x $canvasH -> $Out"
