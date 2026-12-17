param([switch]$GPU,[switch]$DocRes)
$ErrorActionPreference="Stop"
Set-Location (Split-Path $PSScriptRoot)
New-Item -ItemType Directory -Force .data/tessdata,.data/models,.data/research | Out-Null
if (!(Test-Path ai-service/.venv/Scripts/python.exe)) {
 py -3.12 -m venv ai-service/.venv
 if ($LASTEXITCODE) { throw "Install 64-bit Python 3.12 first" }
}
$python="ai-service/.venv/Scripts/python.exe"
& $python -m pip install --no-cache-dir -r ai-service/requirements.txt
if ($LASTEXITCODE) {throw "Python dependency installation failed"}
function Get-VerifiedFile($url,$path,$hash) {
 if (!(Test-Path $path) -or (Get-FileHash $path).Hash -ne $hash) {
   curl.exe --fail --retry 2 --location --output "$path.partial" $url
   if ($LASTEXITCODE -or (Get-FileHash "$path.partial").Hash -ne $hash) {throw "Failed checksum for $path"}
   if (Test-Path $path) {throw "Existing file $path differs. Review it before installing."}
   Move-Item -LiteralPath "$path.partial" -Destination $path
 }
}
$hashes=@{tam="D02FBEC24BE4B07E32E80D0CCFC3B6B67A3C5D61C9D0A7C8532677990912C6EC";eng="7D4322BD2A7749724879683FC3912CB542F19906C83BCC1A52132556427170B2";osd="9CF5D576FCC47564F11265841E5CA839001E7E6F38FF7F7AACF46D15A96B00FF"}
foreach($lang in $hashes.Keys){Get-VerifiedFile "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/$lang.traineddata" ".data/tessdata/$lang.traineddata" $hashes[$lang]}
if ($GPU -or $DocRes) {
 & $python -m pip install --no-cache-dir torch==2.11.0 torchvision==0.26.0 --index-url https://download.pytorch.org/whl/cu128
 if ($LASTEXITCODE) {throw "PyTorch installation failed"}
}
if ($DocRes) {
 if (!(Test-Path .data/research/DocRes)) {git clone https://github.com/ZZZHANG-jx/DocRes.git .data/research/DocRes;git -C .data/research/DocRes checkout d3e3a18c7c7ad10e4615ca2eb6a10f83128d8560}
 if ((git -C .data/research/DocRes rev-parse HEAD) -ne "d3e3a18c7c7ad10e4615ca2eb6a10f83128d8560") {throw "Unexpected DocRes revision"}
 $base="https://huggingface.co/spaces/qubvel-hf/documents-restoration/resolve/e9d734906ea26ec569a8daeac0bfd14f495990ab"
 Get-VerifiedFile "$base/checkpoints/docres.pkl" ".data/models/docres.pkl" "1d6a89d754fe1e58ffd1865eab0ef3f03344798d39197b2d9a77ce4fbc8c02fd"
 Get-VerifiedFile "$base/data/MBD/checkpoint/mbd.pkl" ".data/models/mbd.pkl" "7c2dc15a6b0e613adf7c3a794891f44caef544b92c5898ac610ae689e9cd9085"
}
