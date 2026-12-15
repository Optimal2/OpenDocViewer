#requires -Version 7.0
<#
.SYNOPSIS
    Builds, signs, verifies and publishes an OpenDocViewer MSI to an existing release.

.DESCRIPTION
    Downloads OpenDocViewer-dist-<tag>.zip from an existing OpenDocViewer release,
    prints the zip SHA-256, builds the MSI, signs it through the build script's
    -Sign -RequireSignature path, and requires Get-AuthenticodeSignature to report
    Valid. Only after those checks does it upload the MSI to the same release.

    The script never creates a tag or release and never edits release notes. It
    refuses a missing release or an existing MSI asset with the same name unless
    Clobber is specified. Upload is guarded by ShouldProcess, so -WhatIf performs
    the download, build, signing and verification but skips the upload.

    No signing configuration or credentials are stored in this repository.

.PARAMETER Tag
    Existing release tag in the form vX.Y.Z.

.PARAMETER OutputDirectory
    Destination for the signed MSI and temporary download. Defaults to the
    git-ignored artifacts/standalone-installer-publish directory.

.PARAMETER SignScript
    Optional path to the external signing helper. The default is resolved by the
    build script.

.PARAMETER Clobber
    Replace an existing release asset with the same MSI file name. Without this
    switch, an existing asset is an error and nothing is uploaded.

.PARAMETER SkipSign
    Test-only switch that builds without signing to exercise the refusal path.
    Signature verification then fails and no upload is attempted.

.EXAMPLE
    pwsh -NoProfile -NonInteractive -File scripts/publish-standalone-installer.ps1 -Tag v2.13.0 -WhatIf

.EXAMPLE
    pwsh -NoProfile -NonInteractive -File scripts/publish-standalone-installer.ps1 -Tag v2.13.0
#>
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^v\d+\.\d+\.\d+$')]
    [string]$Tag,

    [Parameter()]
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\artifacts\standalone-installer-publish'),

    [Parameter()]
    [string]$SignScript = '',

    [Parameter()]
    [switch]$Clobber,

    [Parameter()]
    [switch]$SkipSign
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$env:GIT_TERMINAL_PROMPT = '0'
$env:GH_PROMPT_DISABLED = '1'

$repository = 'Optimal2/OpenDocViewer'
$version = $Tag.Substring(1)
$assetName = "OpenDocViewer-dist-$Tag.zip"
$msiName = "OpenDocViewer-$version.msi"
$buildScript = Join-Path $PSScriptRoot 'build-standalone-installer.ps1'

Write-Host "Checking existing release $Tag and its assets..."
$releaseOutput = & gh release view $Tag -R $repository --json assets
if ($LASTEXITCODE -ne 0) {
    throw "Release '$Tag' does not exist or could not be read. No tag or release was created."
}
$release = (($releaseOutput -join [Environment]::NewLine) | ConvertFrom-Json)
$existingAssets = @($release.assets)
$existingMsi = @($existingAssets | Where-Object { $_.name -eq $msiName })
if ($existingMsi.Count -gt 0 -and -not $Clobber) {
    throw "Release '$Tag' already has asset '$msiName'. Use -Clobber to replace it. Nothing was uploaded."
}
Write-Host "Existing release confirmed; duplicate MSI asset check passed."

New-Item -ItemType Directory -Path $OutputDirectory -Force -WhatIf:$false | Out-Null
$resolvedOutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path
$workRoot = Join-Path $resolvedOutputDirectory ('.work-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $workRoot -Force -WhatIf:$false | Out-Null

try {
    Write-Host "Downloading $assetName from $Tag..."
    & gh release download $Tag -R $repository -p $assetName --dir $workRoot
    if ($LASTEXITCODE -ne 0) {
        throw "gh release download failed with exit code $LASTEXITCODE."
    }
    $distZip = Join-Path $workRoot $assetName
    if (-not (Test-Path -LiteralPath $distZip -PathType Leaf)) {
        throw "Downloaded distribution zip was not found: $distZip"
    }
    $zipHash = (Get-FileHash -LiteralPath $distZip -Algorithm SHA256).Hash
    Write-Host "Distribution zip SHA-256: $zipHash"

    $buildParameters = @{
        DistZip = $distZip
        Version = $version
        OutputDirectory = $resolvedOutputDirectory
    }
    if (-not $SkipSign) {
        $buildParameters.Sign = $true
        $buildParameters.RequireSignature = $true
        if (-not [string]::IsNullOrWhiteSpace($SignScript)) {
            $buildParameters.SignScript = $SignScript
        }
    }
    else {
        Write-Warning 'SkipSign is set: building an unsigned MSI solely to test the refusal path.'
    }

    Write-Host 'Building the MSI...'
    # WhatIf applies to the release upload only. The rehearsal must really
    # download, build and sign, so do not propagate it into the build script.
    $savedWhatIfPreference = $WhatIfPreference
    try {
        $WhatIfPreference = $false
        & $buildScript @buildParameters
    }
    finally {
        $WhatIfPreference = $savedWhatIfPreference
    }
    $msiPath = Join-Path $resolvedOutputDirectory $msiName
    if (-not (Test-Path -LiteralPath $msiPath -PathType Leaf)) {
        throw "Build completed without the expected MSI: $msiPath"
    }

    $signature = Get-AuthenticodeSignature -LiteralPath $msiPath
    Write-Host "MSI signature status: $($signature.Status)"
    Write-Host "MSI signature status message: $($signature.StatusMessage)"
    if ($null -ne $signature.SignerCertificate) {
        Write-Host "MSI signer certificate subject: $($signature.SignerCertificate.Subject)"
    }
    if ($null -ne $signature.TimeStamperCertificate) {
        Write-Host "MSI timestamp certificate subject: $($signature.TimeStamperCertificate.Subject)"
    }
    if ($signature.Status -ne 'Valid') {
        throw "REFUSING upload: MSI '$msiName' is unsigned or its signature is not Valid (actual status: $($signature.Status))."
    }

    if ($PSCmdlet.ShouldProcess("release $Tag asset $msiName", 'Upload verified signed MSI')) {
        $uploadArguments = @('release', 'upload', $Tag, $msiPath, '-R', $repository)
        if ($Clobber) {
            $uploadArguments += '--clobber'
        }
        & gh @uploadArguments
        if ($LASTEXITCODE -ne 0) {
            throw "gh release upload failed with exit code $LASTEXITCODE."
        }
        Write-Host "Uploaded $msiName to existing release $Tag."
    }
    else {
        Write-Host 'Upload skipped by ShouldProcess (for example -WhatIf). No release asset was changed.'
    }

    $msiHash = (Get-FileHash -LiteralPath $msiPath -Algorithm SHA256).Hash
    Write-Host "Final MSI: $msiPath"
    Write-Host "Final MSI SHA-256: $msiHash"
}
finally {
    if (Test-Path -LiteralPath $workRoot) {
        Remove-Item -LiteralPath $workRoot -Recurse -Force -WhatIf:$false
    }
}
