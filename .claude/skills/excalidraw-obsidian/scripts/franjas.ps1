# Parte un PNG alto en franjas horizontales para poder inspeccionarlas con detalle.
param([string]$In, [string]$Prefix, [int]$N = 4, [int]$Solape = 60)
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile((Resolve-Path $In))
$alto = [int][math]::Ceiling($src.Height / $N)
for ($i = 0; $i -lt $N; $i++) {
  $y0 = [math]::Max(0, $i * $alto - $Solape)
  $y1 = [math]::Min($src.Height, ($i + 1) * $alto + $Solape)
  $h = $y1 - $y0
  $bmp = New-Object System.Drawing.Bitmap($src.Width, $h)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, $src.Width, $h)),
    (New-Object System.Drawing.Rectangle(0, $y0, $src.Width, $h)), [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  $out = "$Prefix-$($i + 1).png"
  $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Output "$out  ($($src.Width) x $h, y $y0..$y1)"
}
$src.Dispose()
