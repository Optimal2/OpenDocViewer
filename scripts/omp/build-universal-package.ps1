<#
.SYNOPSIS
Builds a universal OMP package for this repository with convenient defaults.

.DESCRIPTION
This wrapper calls scripts/omp/export-universal-package.ps1. With no component
selection it exports all components and builds artifact payloads. The default
package name uses repositoryKey and repositoryVersion from omp-components.json.
#>
[CmdletBinding()]
param(
    [string]$RepositoryRoot = '',
    [string]$OutputDirectory = '',
    [string]$OutputPath = '',
    [string]$PackageVersion = '',
    [string]$PackageKey = '',
    [string]$TargetHostProfile = '',
    [string]$HostProfilePath = '',
    [string[]]$ComponentKey = @(),
    [switch]$AllComponents,
    [switch]$UseExistingArtifacts,
    [string]$Configuration = 'Release',
    [string[]]$ArtifactConfigurationFile = @(),
    [string[]]$HostConfigurationFile = @(),
    [string[]]$ConfigOverlayFile = @(),
    [string[]]$WidgetFile = @(),
    [string[]]$WidgetDataFile = @(),
    [switch]$Pause
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Get-ScriptDirectory {
    if (-not [string]::IsNullOrWhiteSpace($PSScriptRoot)) {
        return $PSScriptRoot
    }

    $scriptPath = $PSCommandPath
    if ([string]::IsNullOrWhiteSpace($scriptPath)) {
        $scriptPath = $MyInvocation.MyCommand.Path
    }

    if ([string]::IsNullOrWhiteSpace($scriptPath)) {
        throw 'Could not resolve script directory. Pass -RepositoryRoot explicitly.'
    }

    return Split-Path -Parent $scriptPath
}

function Wait-ForUser {
    param([switch]$Enabled)

    if ($Enabled) {
        [void](Read-Host 'Press Enter to close')
    }
}

function Get-SafeName {
    param([Parameter(Mandatory = $true)][string]$Value)

    $safe = $Value -replace '[^A-Za-z0-9._-]+', '-'
    $safe = $safe.Trim('-')
    if ([string]::IsNullOrWhiteSpace($safe)) {
        return 'package'
    }

    return $safe
}

function Get-HostProfileTarget {
    # Returns targetHostProfile from a host profile file, or an empty string.
    # A relative path is resolved as in export-universal-package.ps1.
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$BasePath
    )

    $fullPath = $Path
    if (-not [System.IO.Path]::IsPathRooted($Path)) {
        $fullPath = Join-Path $BasePath $Path
    }

    if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
        throw "Host profile file was not found: $fullPath"
    }

    $hostProfile = Get-Content -LiteralPath $fullPath -Raw -Encoding UTF8 | ConvertFrom-Json
    $property = $hostProfile.PSObject.Properties['targetHostProfile']
    if ($null -eq $property -or $null -eq $property.Value) {
        return ''
    }

    return ([string]$property.Value).Trim()
}

$exitCode = 0
try {
    $scriptDirectory = Get-ScriptDirectory
    if ([string]::IsNullOrWhiteSpace($RepositoryRoot)) {
        $RepositoryRoot = (Resolve-Path (Join-Path $scriptDirectory '..\..')).Path
    }

    $repositoryRoot = [System.IO.Path]::GetFullPath($RepositoryRoot)
    $manifestPath = Join-Path $repositoryRoot 'omp-components.json'
    if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
        throw "Component manifest not found: $manifestPath"
    }

    $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ([string]::IsNullOrWhiteSpace($PackageKey)) {
        $PackageKey = [string]$manifest.repositoryKey
    }

    if ([string]::IsNullOrWhiteSpace($PackageKey)) {
        $PackageKey = Split-Path -Leaf $repositoryRoot
    }

    if ([string]::IsNullOrWhiteSpace($PackageVersion)) {
        $PackageVersion = [string]$manifest.repositoryVersion
    }

    if ([string]::IsNullOrWhiteSpace($PackageVersion)) {
        $PackageVersion = [DateTime]::UtcNow.ToString('yyyyMMddHHmmss')
    }

    if (-not $AllComponents -and $ComponentKey.Count -eq 0) {
        $AllComponents = $true
    }

    if ([string]::IsNullOrWhiteSpace($OutputPath)) {
        if ([string]::IsNullOrWhiteSpace($OutputDirectory)) {
            $OutputDirectory = $env:OMP_UNIVERSAL_PACKAGE_OUTPUT_DIR
        }

        if ([string]::IsNullOrWhiteSpace($OutputDirectory)) {
            $OutputDirectory = Join-Path $repositoryRoot 'artifacts\universal-packages'
        }

        # The exporter resolves relative paths from the process directory, which
        # Set-Location does not change.
        $OutputDirectory = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)

        # The name must say which host the package is for, also when only the
        # host profile file names it. A host package never takes the global name.
        if ([string]::IsNullOrWhiteSpace($TargetHostProfile) -and -not [string]::IsNullOrWhiteSpace($HostProfilePath)) {
            $TargetHostProfile = Get-HostProfileTarget -Path $HostProfilePath -BasePath $repositoryRoot
            if ([string]::IsNullOrWhiteSpace($TargetHostProfile)) {
                throw "The host profile has no targetHostProfile: $HostProfilePath. Pass -TargetHostProfile or -OutputPath."
            }
        }

        $targetPart = 'global'
        if (-not [string]::IsNullOrWhiteSpace($TargetHostProfile)) {
            $targetPart = $TargetHostProfile
        }

        New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
        $fileName = '{0}__{1}__{2}.zip' -f (Get-SafeName -Value $PackageKey), (Get-SafeName -Value $targetPart), (Get-SafeName -Value $PackageVersion)
        $OutputPath = Join-Path $OutputDirectory $fileName
    }
    else {
        $OutputPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)
    }

    $exportScript = Join-Path $scriptDirectory 'export-universal-package.ps1'
    if (-not (Test-Path -LiteralPath $exportScript -PathType Leaf)) {
        throw "Universal package exporter not found: $exportScript"
    }

    $exportArgs = @{
        RepositoryRoot = $repositoryRoot
        OutputPath = $OutputPath
        PackageKey = $PackageKey
        PackageVersion = $PackageVersion
        TargetHostProfile = $TargetHostProfile
        HostProfilePath = $HostProfilePath
        ComponentKey = $ComponentKey
        Configuration = $Configuration
        ArtifactConfigurationFile = $ArtifactConfigurationFile
        HostConfigurationFile = $HostConfigurationFile
        ConfigOverlayFile = $ConfigOverlayFile
        WidgetFile = $WidgetFile
        WidgetDataFile = $WidgetDataFile
    }

    if ($AllComponents) {
        $exportArgs.AllComponents = $true
    }

    if (-not $UseExistingArtifacts) {
        $exportArgs.BuildArtifacts = $true
    }

    & $exportScript @exportArgs
    Write-Host ''
    Write-Host "Universal package: $OutputPath"
}
catch {
    $exitCode = 1
    Write-Error $_
}
finally {
    Wait-ForUser -Enabled:$Pause
}

if ($exitCode -ne 0) {
    exit $exitCode
}
