#requires -Version 7.0
<#
.SYNOPSIS
    Builds or accepts an OpenDocViewer MSI and tests its Authenticode signature.

.DESCRIPTION
    When DistZip or Tag is used, builds the MSI through
    scripts/build-standalone-installer.ps1 with -Sign -RequireSignature.
    Alternatively, MsiPath accepts an MSI that was already built and signed by
    that build script.

    The test requires the original signature status to be Valid and prints the
    signer and timestamp certificate subjects. It then copies the signed MSI and
    flips one bit at offset 1024 (0x400), a compound-file data sector following
    the 512-byte header. This is signed MSI content, not the separate
    digital-signature stream. The copy must no longer be Valid.

    Exit codes:
      0  The original is Valid and the tampered copy is not Valid.
      1  An unexpected build or test error occurred.
      2  A signature verification assertion failed.
      3  Signing is not configured, so the signature test was not run.

.PARAMETER DistZip
    Path to an existing OpenDocViewer distribution zip. Mutually exclusive with
    Tag and MsiPath.

.PARAMETER Tag
    Release tag in the form vX.Y.Z. The build script downloads its distribution
    zip. Mutually exclusive with DistZip and MsiPath.

.PARAMETER MsiPath
    Path to an existing MSI that was already signed by the build script.
    Mutually exclusive with DistZip and Tag.

.PARAMETER Version
    Three-part MSI product version for a DistZip or Tag build. Defaults to the
    version in package.json, following the build script's version rule.

.PARAMETER OutputDirectory
    Destination for the built MSI and tampered copy. Defaults to the git-ignored
    artifacts/standalone-installer-signature-test directory.

.PARAMETER SignScript
    Optional path to the external signing helper. The default is resolved by the
    build script. No signing configuration is stored in this repository.

.EXAMPLE
    pwsh -NoProfile -NonInteractive -File scripts/test-standalone-installer-signature.ps1 -Tag v2.13.0

.EXAMPLE
    pwsh -NoProfile -NonInteractive -File scripts/test-standalone-installer-signature.ps1 -MsiPath .\artifacts\standalone-installer\OpenDocViewer-2.13.0.msi
#>
[CmdletBinding(DefaultParameterSetName = 'DistZip')]
param(
    [Parameter(Mandatory = $true, ParameterSetName = 'DistZip')]
    [string]$DistZip,

    [Parameter(Mandatory = $true, ParameterSetName = 'Tag')]
    [ValidatePattern('^v\d+\.\d+\.\d+$')]
    [string]$Tag,

    [Parameter(Mandatory = $true, ParameterSetName = 'MsiPath')]
    [string]$MsiPath,

    [Parameter(ParameterSetName = 'DistZip')]
    [Parameter(ParameterSetName = 'Tag')]
    [string]$Version,

    [Parameter()]
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\artifacts\standalone-installer-signature-test'),

    [Parameter(ParameterSetName = 'DistZip')]
    [Parameter(ParameterSetName = 'Tag')]
    [string]$SignScript = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$env:GIT_TERMINAL_PROMPT = '0'
$env:GH_PROMPT_DISABLED = '1'

function Write-SignatureDetails {
    param(
        [string]$Label,
        [System.Management.Automation.Signature]$Signature
    )

    Write-Host "$Label status: $($Signature.Status)"
    Write-Host "$Label status message: $($Signature.StatusMessage)"
    if ($null -ne $Signature.SignerCertificate) {
        Write-Host "$Label signer certificate subject: $($Signature.SignerCertificate.Subject)"
    }
    else {
        Write-Host "$Label signer certificate subject: (none)"
    }
    if ($null -ne $Signature.TimeStamperCertificate) {
        Write-Host "$Label timestamp certificate subject: $($Signature.TimeStamperCertificate.Subject)"
    }
    else {
        Write-Host "$Label timestamp certificate subject: (none)"
    }
}

try {
    New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
    $resolvedOutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path

    if ($PSCmdlet.ParameterSetName -eq 'MsiPath') {
        if (-not (Test-Path -LiteralPath $MsiPath -PathType Leaf)) {
            throw "MSI was not found: $MsiPath"
        }
        $resolvedMsiPath = (Resolve-Path -LiteralPath $MsiPath).Path
        Write-Host "Testing existing signed MSI: $resolvedMsiPath"
    }
    else {
        $repositoryRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
        $buildScript = Join-Path $PSScriptRoot 'build-standalone-installer.ps1'
        $buildParameters = @{
            OutputDirectory = $resolvedOutputDirectory
            Sign = $true
            RequireSignature = $true
        }
        if ($PSCmdlet.ParameterSetName -eq 'Tag') {
            $buildParameters.Tag = $Tag
        }
        else {
            $buildParameters.DistZip = $DistZip
        }
        if (-not [string]::IsNullOrWhiteSpace($SignScript)) {
            $buildParameters.SignScript = $SignScript
        }

        $resolvedVersion = $Version
        if ([string]::IsNullOrWhiteSpace($resolvedVersion)) {
            $packageJson = Get-Content -LiteralPath (Join-Path $repositoryRoot 'package.json') -Raw | ConvertFrom-Json
            $resolvedVersion = [string]$packageJson.version
        }
        if ($PSBoundParameters.ContainsKey('Version')) {
            $buildParameters.Version = $Version
        }

        Write-Host 'Building and signing through build-standalone-installer.ps1 -Sign -RequireSignature...'
        try {
            & $buildScript @buildParameters
        }
        catch {
            if ($_.Exception.Message -match '(?i)signing not configured:|Trusted Signing is not configured') {
                Write-Host 'Signing not configured - signature test NOT run.'
                Write-Host 'Configure the external signing helper on the operator machine, then rerun this test.'
                exit 3
            }
            if ($_.Exception.Message -match '(?i)signing (?:script )?failed') {
                Write-Host "FAIL: signing was configured but failed: $($_.Exception.Message)"
                exit 2
            }
            throw
        }

        $msiName = "OpenDocViewer-$resolvedVersion.msi"
        $resolvedMsiPath = Join-Path $resolvedOutputDirectory $msiName
        if (-not (Test-Path -LiteralPath $resolvedMsiPath -PathType Leaf)) {
            throw "Build completed without the expected MSI: $resolvedMsiPath"
        }
    }

    $originalSignature = Get-AuthenticodeSignature -LiteralPath $resolvedMsiPath
    Write-SignatureDetails -Label 'Original' -Signature $originalSignature
    if ($originalSignature.Status -ne 'Valid') {
        Write-Host "FAIL: the original MSI signature is not Valid (actual status: $($originalSignature.Status))."
        exit 2
    }

    $msiItem = Get-Item -LiteralPath $resolvedMsiPath
    $tamperOffset = [int64]1024
    if ($msiItem.Length -le ($tamperOffset + 1)) {
        throw "MSI is too small for the signed-content tamper offset $tamperOffset."
    }

    $tamperedPath = Join-Path $resolvedOutputDirectory ($msiItem.BaseName + '.tampered.msi')
    Copy-Item -LiteralPath $resolvedMsiPath -Destination $tamperedPath -Force
    Write-Host "Tamper offset: $tamperOffset (0x400), a compound-file data sector following the 512-byte header; signed MSI content, not the separate digital-signature stream."

    $stream = [System.IO.File]::Open($tamperedPath, [System.IO.FileMode]::Open, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
    try {
        $null = $stream.Seek($tamperOffset, [System.IO.SeekOrigin]::Begin)
        $originalByte = $stream.ReadByte()
        if ($originalByte -lt 0) {
            throw "Could not read the MSI at tamper offset $tamperOffset."
        }
        $tamperedByte = $originalByte -bxor 1
        $null = $stream.Seek($tamperOffset, [System.IO.SeekOrigin]::Begin)
        $stream.WriteByte([byte]$tamperedByte)
        $stream.Flush()
    }
    finally {
        $stream.Dispose()
    }
    Write-Host ('Tampered copy: {0}' -f $tamperedPath)
    Write-Host ('Byte at offset {0}: 0x{1:X2} -> 0x{2:X2}' -f $tamperOffset, $originalByte, $tamperedByte)

    $tamperedSignature = Get-AuthenticodeSignature -LiteralPath $tamperedPath
    Write-SignatureDetails -Label 'Tampered' -Signature $tamperedSignature
    if ($tamperedSignature.Status -eq 'Valid') {
        Write-Host 'FAIL: the tampered MSI signature is still Valid.'
        exit 2
    }

    Write-Host "PASS: original signature is Valid; tampered copy is no longer Valid (actual status: $($tamperedSignature.Status))."
    exit 0
}
catch {
    Write-Host "Signature test failed: $($_.Exception.Message)"
    exit 1
}
