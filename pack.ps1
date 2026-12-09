# Remove any existing package artifacts
if (Test-Path aniworld-ap.xpi) {
    Remove-Item aniworld-ap.xpi
}

if (Test-Path web-ext-artifacts) {
    Remove-Item web-ext-artifacts -Recurse -Force
}

$stagingRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("aniworld-enhanced-pack-" + [System.Guid]::NewGuid().ToString("N"))

try {
    # Read version from manifest.json
    $manifest = Get-Content manifest.json -Raw | ConvertFrom-Json
    $version = $manifest.version
    $currentDate = Get-Date -Format "dd.MM.yyyy"

    # Stamp version and date into popup.html (separate spans, see .footer).
    # The whole span is rewritten instead of using backreferences: "$1" directly
    # followed by a date starting with a digit would be read as "$12".
    $popupPath = "src/popup.html"
    $popupContent = Get-Content $popupPath -Raw
    $versionSpan = '<span id="version" class="version">v' + $version + "</span>"
    $dateSpan = '<span id="releaseDate">' + $currentDate + "</span>"
    $popupContent = $popupContent -replace '<span id="version"[^>]*>[^<]*</span>', $versionSpan
    $popupContent = $popupContent -replace '<span id="releaseDate"[^>]*>[^<]*</span>', $dateSpan
    Set-Content -Path $popupPath -Value $popupContent -NoNewline

    # Build the Firefox MV2 archive with web-ext (ignore rules live in .web-ext-config.mjs).
    $firefoxZip = "aniworld_enhanced-$version-firefox.zip"
    try {
        web-ext build --filename $firefoxZip --overwrite-dest
    }
    catch {
        Write-Host "web-ext not found" -ForegroundColor Red
        Write-Host "pls run: " -NoNewline -ForegroundColor Red
        Write-Host "npm install --global web-ext" -ForegroundColor Blue
        throw "canceled"
    }

    if ($LASTEXITCODE -ne 0) {
        throw "web-ext build (Firefox) failed with exit code $LASTEXITCODE"
    }

    $firefoxArchive = Join-Path "web-ext-artifacts" $firefoxZip
    if (-not (Test-Path $firefoxArchive)) {
        throw "web-ext did not produce $firefoxArchive"
    }

    # Generate the Chrome MV3 archive from the exact same packaged files:
    # Firefox stays on MV2 (zero-setup host permissions on install, about:debugging & AMO updates),
    # while Chrome gets a clean MV3 manifest (Chrome grants MV3 host_permissions automatically).
    $chromeDir = Join-Path $stagingRoot "chrome"
    New-Item -ItemType Directory -Path $chromeDir -Force | Out-Null
    Expand-Archive -Path $firefoxArchive -DestinationPath $chromeDir -Force

    $chManifestPath = Join-Path $chromeDir "manifest.json"
    $src = Get-Content $chManifestPath -Raw | ConvertFrom-Json

    $apiPerms = @()
    $hostPerms = @()
    foreach ($perm in $src.permissions) {
        if ($perm -eq "<all_urls>" -or $perm -match "://") {
            $hostPerms += $perm
        } else {
            $apiPerms += $perm
        }
    }
    if ($apiPerms -notcontains "scripting") {
        $apiPerms += "scripting"
    }

    $chromeManifest = [ordered]@{
        manifest_version = 3
        name             = $src.name
        version          = $src.version
        description      = $src.description
        author           = $src.author
        homepage_url     = $src.homepage_url
        icons            = $src.icons
        permissions      = $apiPerms
        host_permissions = $hostPerms
        action           = $src.browser_action
        content_scripts  = $src.content_scripts
        background       = [ordered]@{
            service_worker = "src/background.js"
        }
        web_accessible_resources = @(
            [ordered]@{
                resources = $src.web_accessible_resources
                matches   = @("<all_urls>")
            }
        )
    }

    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    $chJson = ($chromeManifest | ConvertTo-Json -Depth 10) -replace '\\u003c', '<' -replace '\\u003e', '>'
    [System.IO.File]::WriteAllText($chManifestPath, $chJson, $utf8NoBom)

    $chromeZip = "aniworld_enhanced-$version-chrome.zip"
    web-ext build --source-dir $chromeDir --artifacts-dir web-ext-artifacts --filename $chromeZip --overwrite-dest
    if ($LASTEXITCODE -ne 0) {
        throw "web-ext build (Chrome) failed"
    }

    Write-Host "Packages created successfully with Version $version ($currentDate):" -ForegroundColor Green
    Write-Host "  - web-ext-artifacts/$firefoxZip (Firefox MV2)" -ForegroundColor Cyan
    Write-Host "  - web-ext-artifacts/$chromeZip (Chrome MV3)" -ForegroundColor Cyan
}
catch {
    Write-Host "Error creating archive: $_" -ForegroundColor Red
    exit 1
}
finally {
    if (Test-Path $stagingRoot) {
        Remove-Item -Path $stagingRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}
