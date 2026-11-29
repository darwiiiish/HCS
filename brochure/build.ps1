# Renders vision.html to HCS-Vision-Brochure.pdf with Edge headless (A4 landscape, 7 pages).
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$html = "file:///" + $here.Replace("\", "/") + "/vision.html"
& $edge --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=8000 "--print-to-pdf=$here\HCS-Vision-Brochure.pdf" $html
