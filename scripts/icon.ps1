Add-Type -AssemblyName System.Drawing
$bmp=[Drawing.Bitmap]::new(256,256)
$g=[Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode='AntiAlias'
$bg=[Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Point]::new(24,0),[Drawing.Point]::new(232,256),[Drawing.Color]::FromArgb(255,118,246,209),[Drawing.Color]::FromArgb(255,36,142,140))
$round=[Drawing.Drawing2D.GraphicsPath]::new()
$round.AddArc(0,0,118,118,180,90)
$round.AddArc(137,0,118,118,270,90)
$round.AddArc(137,137,118,118,0,90)
$round.AddArc(0,137,118,118,90,90)
$round.CloseFigure()
$g.FillPath($bg,$round)
$pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb(255,12,37,40),19)
$pen.StartCap='Round'
$pen.EndCap='Round'
$g.DrawLine($pen,58,121,58,151)
$g.DrawLine($pen,93,85,93,179)
$g.DrawLine($pen,128,57,128,149)
$g.DrawLine($pen,163,107,163,181)
$g.DrawLine($pen,198,127,198,151)
$g.FillEllipse([Drawing.Brushes]::MistyRose,184,61,28,28)
$data=[IO.MemoryStream]::new()
$bmp.Save($data,[Drawing.Imaging.ImageFormat]::Png)
$out=[IO.BinaryWriter]::new([IO.File]::Create((Join-Path $PSScriptRoot '..\resources\icon.ico')))
try {
 $out.Write([byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0))
 $out.Write([int]$data.Length)
 $out.Write([int]22)
 $out.Write($data.ToArray())
} finally {
 $out.Dispose()
 $data.Dispose()
 $bmp.Dispose()
 $pen.Dispose()
 $round.Dispose()
 $bg.Dispose()
 $g.Dispose()
}

Copy-Item "$PSScriptRoot\..\resources\icon.ico" "$PSScriptRoot\..\resources\tray.ico"
