# Installs the last version of Songbird on Windows, for the current user.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$file = 'songbird-windows-x64.zip'
$from = 'https://github.com/luiz0451/songbird/releases/latest/download'
$folder = Join-Path $env:LOCALAPPDATA 'Programs\songbird'
$work = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid())
New-Item -ItemType Directory $work | Out-Null

try {
  Write-Host "Downloading $file"
  Invoke-WebRequest "$from/$file" -OutFile "$work\$file" -UseBasicParsing
  Invoke-WebRequest "$from/checksums.txt" -OutFile "$work\checksums.txt" -UseBasicParsing
  $line = Select-String -Path "$work\checksums.txt" -SimpleMatch $file
  $expected = ($line.Line -split '\s+')[0]
  $actual = (Get-FileHash "$work\$file" -Algorithm SHA256).Hash
  if ($actual -ne $expected) { throw "The checksum of $file is wrong." }
  Expand-Archive "$work\$file" $work
  New-Item -ItemType Directory -Force $folder | Out-Null
  Move-Item -Force "$work\songbird.exe" "$folder\songbird.exe"
} finally {
  Remove-Item -Recurse -Force $work
}

$path = [Environment]::GetEnvironmentVariable('Path', 'User')
if (($path -split ';') -notcontains $folder) {
  [Environment]::SetEnvironmentVariable('Path', "$path;$folder".TrimStart(';'), 'User')
}
if (($env:Path -split ';') -notcontains $folder) { $env:Path += ";$folder" }
Write-Host "Songbird $(& "$folder\songbird.exe" --version) is ready. Run: songbird"
