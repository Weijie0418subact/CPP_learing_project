$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$publishDir = Join-Path $root 'publish_win'
$releasesDir = Join-Path $root 'releases'
$stageDir = Join-Path $releasesDir 'stage\CPPLearningAcademy'
$zipPath = Join-Path $releasesDir 'CPPLearningAcademy-Windows-x64.zip'

Write-Host '1. Publishing CPPLearningAcademy.exe (win-x64 single-file)...'
if (Test-Path $publishDir) { Remove-Item $publishDir -Recurse -Force }
dotnet publish (Join-Path $root 'desktop\CPPLearningAcademy.csproj') -c Release -r win-x64 --self-contained false -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o $publishDir
if ($LASTEXITCODE -ne 0) { throw 'dotnet publish failed' }

Write-Host '2. Staging release folder...'
if (Test-Path (Join-Path $releasesDir 'stage')) { Remove-Item (Join-Path $releasesDir 'stage') -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stageDir | Out-Null

Copy-Item (Join-Path $publishDir 'CPPLearningAcademy.exe') (Join-Path $stageDir 'CPPLearningAcademy.exe') -Force
Copy-Item (Join-Path $root 'static') (Join-Path $stageDir 'static') -Recurse -Force
Copy-Item (Join-Path $root 'data') (Join-Path $stageDir 'data') -Recurse -Force

$readmeWin = @"
Amber C++ Learning Academy（琥珀書房・C++ 循序漸進 72 題互動學院）— Windows x64
===============================================================================

【啟動方式】
1. 雙擊 CPPLearningAcademy.exe 即可開啟桌面版互動學院視窗（免開網路連接埠）。
2. 請將 CPPLearningAcademy.exe、static/ 與 data/ 保持在同一資料夾。

【環境需求】
1. Windows 10 / 11（內建 Microsoft Edge WebView2 Runtime）
2. .NET 10 Desktop Runtime：https://dotnet.microsoft.com/download/dotnet/10.0
3. 至少一種本機 C++ 編譯器：
   - g++（推薦 MSYS2 / MinGW-w64 UCRT64 / Dev-C++ / Code::Blocks）
   - Visual Studio MSVC（cl.exe，需安裝「使用 C++ 的桌面開發」；題目 140401A 需 MSVC）

【學習建議】
- 依照 Unit 0 ~ Unit 9 循序學習：觀念視覺化 → 快問快答 → 填空積木 → 微實作 → 單元實戰題組（共 72 題）！
- 進度與錯題本自動儲存於 %LocalAppData%\CPPLearningAcademy\progress.json。
"@
Set-Content -Path (Join-Path $stageDir 'README_WINDOWS.txt') -Value $readmeWin -Encoding UTF8

Write-Host '3. Creating CPPLearningAcademy-Windows-x64.zip...'
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
Compress-Archive -Path $stageDir -DestinationPath $zipPath -Force
Remove-Item (Join-Path $releasesDir 'stage') -Recurse -Force

Write-Host "DONE! Built $zipPath ($([Math]::Round((Get-Item $zipPath).Length / 1MB, 2)) MB)"
