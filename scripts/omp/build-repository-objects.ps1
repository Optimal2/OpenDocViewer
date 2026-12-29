<#
.SYNOPSIS
Builds portable OMP objects from a repository manifest.

.DESCRIPTION
Reads a repository's omp-components.json and writes the module definition JSON
files plus selected artifact package zips to a common output shape:

  module-definitions/
  artifacts/
  host-configs/
  config-overlays/
  widgets/
  widget-data/

Runtime/customer configuration is supplied as command-line mappings instead of
being stored in the source repository:

  -ArtifactConfigurationFile 'component-key:relative/path.ext=C:\secure\file.ext'
  -HostConfigurationFile 'C:\secure\host.json'
  -ConfigOverlayFile 'C:\secure\overlay.zip'
  -WidgetFile 'C:\secure\widgets\my-widget.json'
  -WidgetDataFile 'C:\secure\widgets\my-widget-data.zip'

Point OutputRoot at an installer package's data/global folder to refresh that
package library directly.
#>
[CmdletBinding()]
param(
    [string]$RepositoryRoot = '',
    [string]$OutputRoot = '',
    [string]$OmpRepositoryRoot = '',
    [string[]]$ComponentKey = @(),
    [switch]$AllComponents,
    [switch]$BuildArtifacts,
    [string]$Configuration = 'Release',
    [string[]]$ArtifactConfigurationFile = @(),
    [string[]]$HostConfigurationFile = @(),
    [string[]]$ConfigOverlayFile = @(),
    [string[]]$WidgetFile = @(),
    [string[]]$WidgetDataFile = @()
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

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

. (Join-Path (Get-ScriptDirectory) 'runtime-configuration-files.ps1')
$validatorHelpersPath = Join-Path (Get-ScriptDirectory) 'validate-component-versions.helpers.ps1'
if (Test-Path -LiteralPath $validatorHelpersPath -PathType Leaf) {
    . $validatorHelpersPath
}

function Resolve-PathFromBase {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$BasePath
    )

    if ([System.IO.Path]::IsPathRooted($Path)) {
        return [System.IO.Path]::GetFullPath($Path)
    }

    return [System.IO.Path]::GetFullPath((Join-Path $BasePath $Path))
}

function Get-BuildRepositoryFinalPath {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$BasePath
    )

    $full = Resolve-PathFromBase -Path $Path -BasePath $BasePath
    # Resolve direct link aliases even when Add-Type is unavailable in a restricted child process.
    for ($linkHop = 0; $linkHop -lt 10; $linkHop++) {
        $item = Get-Item -LiteralPath $full -Force -ErrorAction SilentlyContinue
        if ($null -eq $item) {
            if ($linkHop -gt 0) {
                throw "'$Path' links to '$full', which does not exist."
            }
            throw "Folder '$full' does not exist."
        }
        $targetProperty = $item.PSObject.Properties['Target']
        if ($null -eq $targetProperty) {
            break
        }
        $targets = @($targetProperty.Value)
        if ($targets.Count -eq 0) {
            break
        }
        $target = [string]$targets[0]
        if ([string]::IsNullOrWhiteSpace($target)) {
            break
        }
        $full = Resolve-PathFromBase -Path $target -BasePath (Split-Path -Parent $full)
    }
    if (Get-Command Get-OmpCanonicalDirectoryPath -ErrorAction SilentlyContinue) {
        try {
            $full = Get-OmpCanonicalDirectoryPath -Path $full
        }
        catch {
            $full = [System.IO.Path]::GetFullPath($full)
        }
    }
    # A Unix absolute path is fully qualified on a non-Windows host, but the
    # shared helper only knows Windows qualification (drive letter or UNC) and
    # rejects it as root-relative (helpers.ps1:105). Dot-sourcing this script
    # for Update-OpenDocViewerIndexHtmlIntegrity on Linux (CI omp-pwsh-tests)
    # threw there with a /tmp/... fake platform root. Keep such paths on the
    # local normalization below; Windows routing is unchanged (C056-0).
    $isUnixAbsolutePath = $full.StartsWith('/', [StringComparison]::Ordinal) -and
        ([System.Environment]::OSVersion.Platform -ne [System.PlatformID]::Win32NT)
    if (-not $isUnixAbsolutePath -and (Get-Command Get-OmpPlatformFullPath -ErrorAction SilentlyContinue)) {
        return Get-OmpPlatformFullPath -Path $full -BasePath $BasePath
    }

    $pathRoot = [System.IO.Path]::GetPathRoot($full)
    if ($full.Length -gt $pathRoot.Length) {
        $full = $full.TrimEnd('\', '/')
    }
    return $full
}

function Find-OmpRepositoryRoot {
    <#
    .SYNOPSIS
        Returns the OpenModulePlatform checkout whose packaging script is used.
    .DESCRIPTION
        Order: -OmpRepositoryRoot, then the repository being built when it is
        the platform itself, then OMP_PLATFORM_ROOT, OpenModulePlatformRoot and
        the sibling checkout. Without an explicit root the platform packages
        itself, so a build in a second checkout or worktree does not use
        another commit's script.

        For a consumer the rules are those of resolve-platform-root.ps1: a root
        that is named but is not a platform checkout is an error, and so are two
        environment variables that name different checkouts. The rules are
        repeated here because this script also runs without the shared helpers.
        Relative values are anchored at the repository being built.
    #>
    param(
        [string]$ConfiguredRoot,
        [string]$CurrentRepositoryRoot
    )

    $packagingScript = 'scripts\deployment\new-omp-artifact-package.ps1'
    $comparison = if ([Environment]::OSVersion.Platform -eq [PlatformID]::Win32NT) {
        [StringComparison]::OrdinalIgnoreCase
    } else {
        [StringComparison]::Ordinal
    }
    if (Test-Path -LiteralPath (Join-Path $CurrentRepositoryRoot $packagingScript) -PathType Leaf) {
        $currentRoot = Get-BuildRepositoryFinalPath -Path $CurrentRepositoryRoot -BasePath $CurrentRepositoryRoot
        if ([string]::IsNullOrWhiteSpace($ConfiguredRoot)) {
            return $currentRoot
        }
        $explicitPath = Resolve-PathFromBase -Path $ConfiguredRoot -BasePath $CurrentRepositoryRoot
        if ((Test-Path -LiteralPath (Join-Path $explicitPath $packagingScript) -PathType Leaf) -and
            [string]::Equals($currentRoot, (Get-BuildRepositoryFinalPath -Path $explicitPath -BasePath $CurrentRepositoryRoot), $comparison)) {
            return $currentRoot
        }
    }

    if (-not [string]::IsNullOrWhiteSpace($env:OMP_PLATFORM_ROOT) -and
        -not [string]::IsNullOrWhiteSpace($env:OpenModulePlatformRoot)) {
        $ompRootPath = Get-BuildRepositoryFinalPath -Path $env:OMP_PLATFORM_ROOT -BasePath $CurrentRepositoryRoot
        $buildRootPath = Get-BuildRepositoryFinalPath -Path $env:OpenModulePlatformRoot -BasePath $CurrentRepositoryRoot
        if (-not [string]::Equals($ompRootPath, $buildRootPath, $comparison)) {
            throw "OMP_PLATFORM_ROOT and OpenModulePlatformRoot name different platform checkouts. OMP_PLATFORM_ROOT='$ompRootPath'; OpenModulePlatformRoot='$buildRootPath'. Set both to the same checkout, or clear one."
        }
    }

    $namedRoots = @(
        @{ Source = '-OmpRepositoryRoot'; Path = $ConfiguredRoot },
        @{ Source = 'OMP_PLATFORM_ROOT'; Path = $env:OMP_PLATFORM_ROOT },
        @{ Source = 'OpenModulePlatformRoot'; Path = $env:OpenModulePlatformRoot }
    )
    foreach ($namedRoot in $namedRoots) {
        if ([string]::IsNullOrWhiteSpace($namedRoot.Path)) {
            continue
        }

        $source = $namedRoot.Source
        try {
            $resolved = Get-BuildRepositoryFinalPath -Path $namedRoot.Path -BasePath $CurrentRepositoryRoot
        }
        catch {
            throw "The OpenModulePlatform root named by $source cannot be used: $($_.Exception.Message)"
        }
        if (-not (Test-Path -LiteralPath (Join-Path $resolved $packagingScript) -PathType Leaf)) {
            throw "The OpenModulePlatform root named by $source is not a platform checkout: '$resolved' does not contain $packagingScript."
        }
        return $resolved
    }

    $parent = Split-Path -Parent $CurrentRepositoryRoot
    if (-not [string]::IsNullOrWhiteSpace($parent)) {
        $sibling = Join-Path $parent 'OpenModulePlatform'
        if (Test-Path -LiteralPath (Join-Path $sibling $packagingScript) -PathType Leaf) {
            return $sibling
        }
    }

    throw "Could not locate an OpenModulePlatform repository with $packagingScript."
}

function Get-JsonPropertyValue {
    param(
        [Parameter(Mandatory = $true)][object]$Object,
        [Parameter(Mandatory = $true)][string]$Name
    )

    $property = $Object.PSObject.Properties[$Name]
    if ($null -eq $property) {
        return $null
    }

    return $property.Value
}

function Set-JsonPropertyValue {
    param(
        [Parameter(Mandatory = $true)][object]$Object,
        [Parameter(Mandatory = $true)][string]$Name,
        [object]$Value
    )

    $property = $Object.PSObject.Properties[$Name]
    if ($null -eq $property) {
        $Object | Add-Member -NotePropertyName $Name -NotePropertyValue $Value
        return
    }

    $property.Value = $Value
}

function Test-ArtifactComponent {
    param([object]$Component)

    return -not [string]::IsNullOrWhiteSpace([string](Get-JsonPropertyValue -Object $Component -Name 'moduleKey')) `
        -and -not [string]::IsNullOrWhiteSpace([string](Get-JsonPropertyValue -Object $Component -Name 'appKey')) `
        -and -not [string]::IsNullOrWhiteSpace([string](Get-JsonPropertyValue -Object $Component -Name 'packageType')) `
        -and -not [string]::IsNullOrWhiteSpace([string](Get-JsonPropertyValue -Object $Component -Name 'targetName')) `
        -and -not [string]::IsNullOrWhiteSpace([string](Get-JsonPropertyValue -Object $Component -Name 'version'))
}

function Get-ArtifactPackageName {
    param([object]$Component)

    return '{0}__{1}__{2}__{3}__{4}.zip' -f `
        [string]$Component.moduleKey,
        [string]$Component.appKey,
        [string]$Component.packageType,
        [string]$Component.targetName,
        [string]$Component.version
}

function Get-SafePathMapSegment {
    param([string]$Value)

    $safeChars = foreach ($ch in $Value.ToCharArray()) {
        if ([char]::IsLetterOrDigit($ch) -or $ch -eq '.' -or $ch -eq '_' -or $ch -eq '-') {
            $ch
        }
        else {
            '-'
        }
    }

    $safe = (-join $safeChars).Trim('-')
    if ([string]::IsNullOrWhiteSpace($safe)) {
        return 'repository'
    }

    return $safe
}

function Get-SafeFileNameSegment {
    param([string]$Value)

    $text = $Value.Trim()
    foreach ($character in [System.IO.Path]::GetInvalidFileNameChars()) {
        $text = $text.Replace($character, '-')
    }

    $text = $text.Trim('.', ' ')
    if ([string]::IsNullOrWhiteSpace($text)) {
        return 'item'
    }

    return $text
}

function Get-VersionedJsonFileName {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [string]$Version
    )

    $fileName = [System.IO.Path]::GetFileName($Path)
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($fileName)
    if ([string]::IsNullOrWhiteSpace($Version)) {
        return $fileName
    }

    $safeVersion = Get-SafeFileNameSegment -Value $Version
    if ($baseName.EndsWith("__$safeVersion", [StringComparison]::OrdinalIgnoreCase)) {
        return "$baseName.json"
    }

    return ('{0}__{1}.json' -f $baseName, $safeVersion)
}

function New-WidgetFileItem {
    param(
        [Parameter(Mandatory = $true)][string]$SourcePath,
        [string]$DestinationName,
        [string]$Version,
        [string]$DefaultVersion
    )

    [pscustomobject]@{
        SourcePath = $SourcePath.Trim()
        DestinationName = if ([string]::IsNullOrWhiteSpace($DestinationName)) { '' } else { $DestinationName.Trim() }
        Version = if ([string]::IsNullOrWhiteSpace($Version)) { '' } else { $Version.Trim() }
        DefaultVersion = if ([string]::IsNullOrWhiteSpace($DefaultVersion)) { '' } else { $DefaultVersion.Trim() }
    }
}

function Add-WidgetFileItemFromText {
    param(
        [Parameter(Mandatory = $true)][System.Collections.Generic.List[object]]$Items,
        [Parameter(Mandatory = $true)][string]$Entry,
        [string]$DefaultVersion
    )

    $separatorIndex = $Entry.IndexOf('=')
    if ($separatorIndex -ge 0) {
        $destinationName = $Entry.Substring(0, $separatorIndex).Trim()
        $sourcePath = $Entry.Substring($separatorIndex + 1).Trim()
    }
    else {
        $sourcePath = $Entry.Trim()
        $destinationName = ''
    }

    if ([string]::IsNullOrWhiteSpace($sourcePath)) {
        throw "Widget file source path is empty: $Entry"
    }

    $Items.Add((New-WidgetFileItem -SourcePath $sourcePath -DestinationName $destinationName -Version '' -DefaultVersion $DefaultVersion))
}

function Write-WidgetPackageFile {
    param(
        [Parameter(Mandatory = $true)][string]$SourcePath,
        [Parameter(Mandatory = $true)][string]$DestinationPath,
        [string]$Version,
        [string]$DefaultVersion
    )

    $document = Get-Content -LiteralPath $SourcePath -Raw -Encoding UTF8 | ConvertFrom-Json
    $resolvedVersion = $Version
    if ([string]::IsNullOrWhiteSpace($resolvedVersion)) {
        $resolvedVersion = [string](Get-JsonPropertyValue -Object $document -Name 'packageVersion')
    }

    if ([string]::IsNullOrWhiteSpace($resolvedVersion)) {
        $resolvedVersion = $DefaultVersion
    }

    if (-not [string]::IsNullOrWhiteSpace($resolvedVersion)) {
        Set-JsonPropertyValue -Object $document -Name 'packageVersion' -Value $resolvedVersion.Trim()
        foreach ($widget in @((Get-JsonPropertyValue -Object $document -Name 'widgets'))) {
            if ($null -ne $widget) {
                Set-JsonPropertyValue -Object $widget -Name 'widgetVersion' -Value $resolvedVersion.Trim()
            }
        }
    }

    $json = $document | ConvertTo-Json -Depth 50
    [System.IO.File]::WriteAllText($DestinationPath, $json + [Environment]::NewLine, [System.Text.UTF8Encoding]::new($false))
}

function Read-ConfigurationMappings {
    param([string[]]$Mappings)

    $result = @{}
    foreach ($mapping in $Mappings) {
        if ([string]::IsNullOrWhiteSpace($mapping)) {
            continue
        }

        $colonIndex = $mapping.IndexOf(':')
        $equalsIndex = $mapping.IndexOf('=')
        if ($colonIndex -le 0 -or $equalsIndex -le ($colonIndex + 1) -or $equalsIndex -eq ($mapping.Length - 1)) {
            throw "ArtifactConfigurationFile entries must use component-key:relative-path=source-path syntax: $mapping"
        }

        $componentKey = $mapping.Substring(0, $colonIndex).Trim()
        $relativePath = $mapping.Substring($colonIndex + 1, $equalsIndex - $colonIndex - 1).Trim()
        $sourcePath = [System.IO.Path]::GetFullPath($mapping.Substring($equalsIndex + 1).Trim())

        if (-not (Test-Path -LiteralPath $sourcePath -PathType Leaf)) {
            throw "Artifact configuration source file was not found: $sourcePath"
        }

        if (-not $result.ContainsKey($componentKey)) {
            $result[$componentKey] = [System.Collections.Generic.List[string]]::new()
        }

        $result[$componentKey].Add("$relativePath=$sourcePath")
    }

    return $result
}

function Merge-ComponentConfigurationMappings {
    <#
    .SYNOPSIS
        Merges manifest and caller artifact-configuration mappings for one component.
    .DESCRIPTION
        The manifest mappings (component artifactConfigurationFiles) and the
        caller mappings (-ArtifactConfigurationFile) are both relative-path=source-path
        pairs. When both name the same relative path, the package manifest would
        carry two entries and ArtifactPackageExtractor throws on the duplicate at
        import. The merge de-duplicates by normalized relative path: the caller
        mapping REPLACES the manifest mapping for the same path, and every other
        entry keeps its position (manifest order first, caller-only paths appended
        in caller order).
    #>
    param(
        [Parameter(Mandatory = $true)][string]$ComponentKey,
        [string[]]$ManifestMappings = @(),
        [string[]]$CallerMappings = @()
    )

    # Same normalization as Normalize-ZipPath in new-omp-artifact-package.ps1
    # and NormalizeRelativeDeploymentPath in ArtifactPackageExtractor: trim,
    # unify '\' and '/', drop empty segments (so 'config//x.json' folds to
    # 'config/x.json'), and compare case-insensitively (OrdinalIgnoreCase),
    # exactly like the duplicate detection on both sides of the package. The
    # same paths are refused as well ('.', '..' and ':'), here with the
    # component named, so './x.json' never passes for another file than 'x.json'.
    $normalizeRelativePath = {
        param([string]$Value)
        $unified = $Value.Trim().Replace('\', '/').Trim('/')
        $segments = $unified.Split('/', [System.StringSplitOptions]::RemoveEmptyEntries)
        if ($unified.Contains(':') -or $segments -contains '.' -or $segments -contains '..') {
            throw "Configuration mapping for component '$ComponentKey' must stay inside the package, without '.', '..' or ':': $Value"
        }
        return ($segments -join '/')
    }

    $merged = [System.Collections.Generic.List[string]]::new()
    $indexByNormalizedPath = [System.Collections.Generic.Dictionary[string,int]]::new([System.StringComparer]::OrdinalIgnoreCase)
    $callerSeenPaths = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)

    foreach ($mapping in @($ManifestMappings)) {
        if ([string]::IsNullOrWhiteSpace($mapping)) {
            continue
        }

        $separatorIndex = $mapping.IndexOf('=')
        if ($separatorIndex -le 0 -or $separatorIndex -eq ($mapping.Length - 1)) {
            throw "Configuration mapping for component '$ComponentKey' must use relative-path=source-path syntax: $mapping"
        }

        $normalizedPath = & $normalizeRelativePath $mapping.Substring(0, $separatorIndex)
        if ([string]::IsNullOrWhiteSpace($normalizedPath)) {
            throw "Configuration mapping for component '$ComponentKey' must use relative-path=source-path syntax: $mapping"
        }

        if ($indexByNormalizedPath.ContainsKey($normalizedPath)) {
            throw "Duplicate artifact configuration relative path '$normalizedPath' for component '$ComponentKey' in artifactConfigurationFiles manifest entries."
        }

        $indexByNormalizedPath[$normalizedPath] = $merged.Count
        $merged.Add($mapping)
    }

    foreach ($mapping in @($CallerMappings)) {
        if ([string]::IsNullOrWhiteSpace($mapping)) {
            continue
        }

        $separatorIndex = $mapping.IndexOf('=')
        if ($separatorIndex -le 0 -or $separatorIndex -eq ($mapping.Length - 1)) {
            throw "Configuration mapping for component '$ComponentKey' must use relative-path=source-path syntax: $mapping"
        }

        $normalizedPath = & $normalizeRelativePath $mapping.Substring(0, $separatorIndex)
        if ([string]::IsNullOrWhiteSpace($normalizedPath)) {
            throw "Configuration mapping for component '$ComponentKey' must use relative-path=source-path syntax: $mapping"
        }

        if (-not $callerSeenPaths.Add($normalizedPath)) {
            throw "Duplicate artifact configuration relative path '$normalizedPath' for component '$ComponentKey' in -ArtifactConfigurationFile caller mappings."
        }

        if ($indexByNormalizedPath.ContainsKey($normalizedPath)) {
            $merged[$indexByNormalizedPath[$normalizedPath]] = $mapping
        }
        else {
            $indexByNormalizedPath[$normalizedPath] = $merged.Count
            $merged.Add($mapping)
        }
    }

    Write-Output -NoEnumerate $merged.ToArray()
}

function Publish-DotNetComponent {
    param(
        [Parameter(Mandatory = $true)][object]$Component,
        [Parameter(Mandatory = $true)][string]$RepositoryRoot,
        [Parameter(Mandatory = $true)][string]$BuildRoot,
        [Parameter(Mandatory = $true)][string]$Configuration,
        [Parameter(Mandatory = $true)][string]$PathMapRoot,
        [Parameter(Mandatory = $false)][string]$OmpRepositoryRoot = ''
    )

    $projectPath = [string](Get-JsonPropertyValue -Object $Component -Name 'projectPath')
    if ([string]::IsNullOrWhiteSpace($projectPath)) {
        return ''
    }

    $projectRoot = Resolve-PathFromBase -Path $projectPath -BasePath $RepositoryRoot
    if (-not (Test-Path -LiteralPath $projectRoot)) {
        return ''
    }

    $projectFile = if (Test-Path -LiteralPath $projectRoot -PathType Leaf) {
        $projectRoot
    }
    else {
        $projectFileItem = Get-ChildItem -LiteralPath $projectRoot -Filter '*.csproj' -File |
            Sort-Object Name |
            Select-Object -First 1
        if ($null -eq $projectFileItem) {
            ''
        }
        else {
            $projectFileItem.FullName
        }
    }

    if ([string]::IsNullOrWhiteSpace($projectFile)) {
        return ''
    }

    $outputPath = Join-Path $BuildRoot ([string]$Component.componentKey)
    $pathMap = '{0}={1}' -f $RepositoryRoot.TrimEnd('\', '/'), $PathMapRoot
    $platformRootArgument = @()
    if (-not [string]::IsNullOrWhiteSpace($OmpRepositoryRoot)) {
        $platformRootArgument = @('-p:OpenModulePlatformRoot={0}' -f $OmpRepositoryRoot)
    }
    & dotnet publish $projectFile `
        -c $Configuration `
        -o $outputPath `
        --nologo `
        --verbosity minimal `
        -p:ContinuousIntegrationBuild=true `
        -p:Deterministic=true `
        "-p:PathMap=$pathMap" `
        @platformRootArgument | ForEach-Object { Write-Host $_ }
    if ($LASTEXITCODE -ne 0) {
        throw "dotnet publish failed for component '$($Component.componentKey)'."
    }

    return $outputPath
}

function Invoke-NativeChecked {
    param(
        [Parameter(Mandatory = $true)][string]$FileName,
        [Parameter(Mandatory = $true)][string[]]$Arguments,
        [Parameter(Mandatory = $true)][string]$WorkingDirectory
    )

    # A missing command must fail here: it does not end the script under
    # 'Continue' below.
    [void](Get-Command -Name $FileName -ErrorAction Stop)

    $previousPreference = $ErrorActionPreference
    Push-Location $WorkingDirectory
    try {
        # Windows PowerShell 5.1 turns redirected native stderr into a
        # terminating error under 'Stop', so a warning from a command that
        # succeeds would end the build. The exit code decides instead. It is
        # cleared first, so a value from an earlier command is never read.
        $ErrorActionPreference = 'Continue'
        $global:LASTEXITCODE = $null
        & $FileName @Arguments 2>&1 | ForEach-Object { Write-Host $_ }
        $exitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previousPreference
        Pop-Location
    }

    if ($null -eq $exitCode) {
        throw "$FileName did not report an exit code."
    }

    if ($exitCode -ne 0) {
        throw "$FileName failed with exit code $exitCode."
    }
}

function Publish-NodeWebComponent {
    param(
        [Parameter(Mandatory = $true)][object]$Component,
        [Parameter(Mandatory = $true)][string]$RepositoryRoot,
        [Parameter(Mandatory = $true)][string]$BuildRoot
    )

    if (-not [string]::Equals([string]$Component.packageType, 'web-app', [StringComparison]::OrdinalIgnoreCase)) {
        return ''
    }

    $projectPath = [string](Get-JsonPropertyValue -Object $Component -Name 'projectPath')
    if ([string]::IsNullOrWhiteSpace($projectPath)) {
        return ''
    }

    $projectRoot = Resolve-PathFromBase -Path $projectPath -BasePath $RepositoryRoot
    $projectDirectory = if (Test-Path -LiteralPath $projectRoot -PathType Leaf) {
        Split-Path -Parent $projectRoot
    }
    else {
        $projectRoot
    }

    if (-not (Test-Path -LiteralPath (Join-Path $projectDirectory 'package.json') -PathType Leaf)) {
        return ''
    }

    if (Test-Path -LiteralPath (Join-Path $projectDirectory 'package-lock.json') -PathType Leaf) {
        Invoke-NativeChecked -FileName 'npm' -Arguments @('ci') -WorkingDirectory $projectDirectory
    }

    Invoke-NativeChecked -FileName 'npm' -Arguments @('run', 'build') -WorkingDirectory $projectDirectory

    $distPath = Join-Path $projectDirectory 'dist'
    if (-not (Test-Path -LiteralPath $distPath -PathType Container)) {
        throw "Node web component '$($Component.componentKey)' did not produce a dist folder: $distPath"
    }

    $outputPath = Join-Path $BuildRoot ([string]$Component.componentKey)
    if (Test-Path -LiteralPath $outputPath) {
        Remove-Item -LiteralPath $outputPath -Recurse -Force
    }

    New-Item -ItemType Directory -Path $outputPath -Force | Out-Null
    Get-ChildItem -LiteralPath $distPath -Force | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination $outputPath -Recurse -Force
    }

    # Another build in the same checkout empties dist and fills it again, so the
    # copy can be incomplete although this build succeeded.
    $requiredFiles = @('index.html')
    if (Test-Path -LiteralPath (Join-Path $projectDirectory 'public\odv.config.js') -PathType Leaf) {
        $requiredFiles += 'odv.config.js'
    }

    foreach ($requiredFile in $requiredFiles) {
        if (-not (Test-Path -LiteralPath (Join-Path $outputPath $requiredFile) -PathType Leaf)) {
            throw "The build output of component '$($Component.componentKey)' has no $requiredFile, so no package was created. Make sure that no other build runs in $projectDirectory, and build again."
        }
    }

    return $outputPath
}

function Get-SubresourceIntegrityHash {
    param([Parameter(Mandatory = $true)][string]$Path)

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Cannot compute SRI hash; file not found: $Path"
    }

    $bytes = [System.IO.File]::ReadAllBytes($Path)
    $sha384 = [System.Security.Cryptography.SHA384]::Create()
    try {
        $hash = $sha384.ComputeHash($bytes)
        return 'sha384-' + [Convert]::ToBase64String($hash)
    }
    finally {
        $sha384.Dispose()
    }
}

function Update-OpenDocViewerIndexHtmlIntegrity {
    param(
        [Parameter(Mandatory = $true)][string]$PayloadPath,
        [Parameter(Mandatory = $true)][string]$ComponentKey,
        [System.Collections.IDictionary]$ConfigurationMappings
    )

    $indexHtmlPath = Join-Path $PayloadPath 'index.html'
    if (-not (Test-Path -LiteralPath $indexHtmlPath -PathType Leaf)) {
        Write-Warning "OpenDocViewer payload for '$ComponentKey' has no index.html; skipping SRI injection."
        return
    }

    $html = [System.IO.File]::ReadAllText($indexHtmlPath, [System.Text.UTF8Encoding]::new($false))
    $bootstrapMatch = [Regex]::Match($html, '<script\s+[^>]*data-odv-bootstrap[^>]*>', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    if (-not $bootstrapMatch.Success) {
        throw "OpenDocViewer payload index.html is missing the data-odv-bootstrap script tag. Ensure vite.config.js preserves the bootConfig entry."
    }
    $bootstrapTag = $bootstrapMatch.Value

    $defaultConfigPath = Join-Path $PayloadPath 'odv.config.js'
    if (-not (Test-Path -LiteralPath $defaultConfigPath -PathType Leaf)) {
        throw "OpenDocViewer payload is missing odv.config.js; cannot compute SRI hash."
    }

    $attributes = [ordered]@{
        'data-odv-config-integrity' = Get-SubresourceIntegrityHash -Path $defaultConfigPath
    }

    $siteConfigSource = $null
    if ($null -ne $ConfigurationMappings -and $ConfigurationMappings.Contains($ComponentKey)) {
        foreach ($mapping in @($ConfigurationMappings[$ComponentKey])) {
            if ([string]::IsNullOrWhiteSpace([string]$mapping)) {
                continue
            }

            $equalsIndex = $mapping.IndexOf('=')
            if ($equalsIndex -le 0 -or $equalsIndex -eq ($mapping.Length - 1)) {
                continue
            }

            $relativePath = $mapping.Substring(0, $equalsIndex).Trim()
            if (-not [string]::Equals($relativePath, 'odv.site.config.js', [StringComparison]::OrdinalIgnoreCase)) {
                continue
            }

            $siteConfigSource = $mapping.Substring($equalsIndex + 1).Trim()
            break
        }
    }

    if (-not [string]::IsNullOrWhiteSpace($siteConfigSource)) {
        if (-not (Test-Path -LiteralPath $siteConfigSource -PathType Leaf)) {
            throw "OpenDocViewer site config source was not found: $siteConfigSource"
        }

        $attributes['data-odv-site-config-integrity'] = Get-SubresourceIntegrityHash -Path $siteConfigSource
    }

    foreach ($attributeName in $attributes.Keys) {
        $attributeValue = [string]$attributes[$attributeName]
        $attributePattern = "$attributeName=""[^""]*"""
        $attributeReplacement = "$attributeName=""$attributeValue"""
        if ($bootstrapTag -match $attributePattern) {
            $bootstrapTag = $bootstrapTag -replace $attributePattern, $attributeReplacement
        }
        else {
            $bootstrapTag = $bootstrapTag -replace '>$', " $attributeReplacement>"
        }
    }

    $html = $html.Substring(0, $bootstrapMatch.Index) + $bootstrapTag + $html.Substring($bootstrapMatch.Index + $bootstrapMatch.Length)
    [System.IO.File]::WriteAllText($indexHtmlPath, $html, [System.Text.UTF8Encoding]::new($false))
    Write-Host "Injected runtime config SRI hashes into $indexHtmlPath"

    # The stand-alone manual page (manual/index.html, served as <base>/manual/)
    # boots through the same bootConfig loader and loads the same runtime
    # configuration files one level up, so it carries the same SRI hashes.
    $manualHtmlPath = Join-Path $PayloadPath (Join-Path 'manual' 'index.html')
    if (-not (Test-Path -LiteralPath $manualHtmlPath -PathType Leaf)) {
        Write-Warning "OpenDocViewer payload for '$ComponentKey' has no manual/index.html; skipping SRI injection for the stand-alone manual page."
        return
    }

    $manualHtml = [System.IO.File]::ReadAllText($manualHtmlPath, [System.Text.UTF8Encoding]::new($false))
    $manualBootstrapMatch = [Regex]::Match($manualHtml, '<script\s+[^>]*data-odv-bootstrap[^>]*>', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    if (-not $manualBootstrapMatch.Success) {
        throw "OpenDocViewer payload manual/index.html is missing the data-odv-bootstrap script tag. Ensure vite.config.js preserves the bootConfig entry."
    }
    $manualBootstrapTag = $manualBootstrapMatch.Value

    foreach ($attributeName in $attributes.Keys) {
        $attributeValue = [string]$attributes[$attributeName]
        $attributePattern = "$attributeName=""[^""]*"""
        $attributeReplacement = "$attributeName=""$attributeValue"""
        if ($manualBootstrapTag -match $attributePattern) {
            $manualBootstrapTag = $manualBootstrapTag -replace $attributePattern, $attributeReplacement
        }
        else {
            $manualBootstrapTag = $manualBootstrapTag -replace '>$', " $attributeReplacement>"
        }
    }

    $manualHtml = $manualHtml.Substring(0, $manualBootstrapMatch.Index) + $manualBootstrapTag + $manualHtml.Substring($manualBootstrapMatch.Index + $manualBootstrapMatch.Length)
    [System.IO.File]::WriteAllText($manualHtmlPath, $manualHtml, [System.Text.UTF8Encoding]::new($false))
    Write-Host "Injected runtime config SRI hashes into $manualHtmlPath"
}

function Copy-ExistingArtifactPackage {
    param(
        [Parameter(Mandatory = $true)][string]$SourcePath,
        [Parameter(Mandatory = $true)][string]$DestinationPath
    )

    # A reused artifact must satisfy the same runtime-configuration rule as a
    # freshly built one. Fail the build instead of silently bundling a stale
    # artifact that predates the payload strip; clean up or rebuild the
    # offending artifact and run again.
    Assert-OmpArtifactPackageHasNoRuntimeConfiguration `
        -ZipPath $SourcePath `
        -Description ("Reused artifact package '{0}'" -f (Split-Path -Leaf $SourcePath))

    # A repeated run finds the package of the earlier run in the output folder
    # itself. Copy-Item refuses to copy a file onto itself.
    if ([string]::Equals([System.IO.Path]::GetFullPath($SourcePath), [System.IO.Path]::GetFullPath($DestinationPath), [StringComparison]::OrdinalIgnoreCase)) {
        return
    }

    Copy-Item -LiteralPath $SourcePath -Destination $DestinationPath -Force
}

function Copy-PortableObjectFiles {
    param(
        [string[]]$Files,
        [string]$DestinationRoot,
        [string]$ObjectName
    )

    foreach ($entry in $Files) {
        if ([string]::IsNullOrWhiteSpace($entry)) {
            continue
        }

        $sourcePath = $entry
        $destinationName = ''
        $equalsIndex = $entry.IndexOf('=')
        if ($equalsIndex -gt 0 -and $equalsIndex -lt ($entry.Length - 1)) {
            $destinationName = $entry.Substring(0, $equalsIndex).Trim()
            $sourcePath = $entry.Substring($equalsIndex + 1).Trim()
        }

        $resolvedSource = Resolve-PathFromBase -Path $sourcePath -BasePath $repositoryRoot
        if (-not (Test-Path -LiteralPath $resolvedSource -PathType Leaf)) {
            throw "$ObjectName file was not found: $resolvedSource"
        }

        if ([string]::IsNullOrWhiteSpace($destinationName)) {
            $destinationName = [System.IO.Path]::GetFileName($resolvedSource)
        }

        $extension = [System.IO.Path]::GetExtension($destinationName)
        if (-not ($extension.Equals('.json', [StringComparison]::OrdinalIgnoreCase) -or $extension.Equals('.zip', [StringComparison]::OrdinalIgnoreCase))) {
            throw "$ObjectName files must be JSON or zip files: $destinationName"
        }

        Copy-Item -LiteralPath $resolvedSource -Destination (Join-Path $DestinationRoot $destinationName) -Force
    }
}

function Copy-WidgetFiles {
    param(
        [object[]]$Items,
        [string]$DestinationRoot
    )

    foreach ($item in @($Items)) {
        if ($null -eq $item) {
            continue
        }

        $sourcePath = [string]$item.SourcePath
        $resolvedSource = Resolve-PathFromBase -Path $sourcePath -BasePath $repositoryRoot
        if (-not (Test-Path -LiteralPath $resolvedSource -PathType Leaf)) {
            throw "Widget file was not found: $resolvedSource"
        }

        $version = [string]$item.Version
        if ([string]::IsNullOrWhiteSpace($version)) {
            $version = [string]$item.DefaultVersion
        }

        $destinationName = [string]$item.DestinationName
        if ([string]::IsNullOrWhiteSpace($destinationName)) {
            $destinationName = Get-VersionedJsonFileName -Path $resolvedSource -Version $version
        }

        if ([string]::IsNullOrWhiteSpace($destinationName)) {
            throw "Widget file destination name is empty: $sourcePath"
        }

        if (-not [System.IO.Path]::GetExtension($destinationName).Equals('.json', [StringComparison]::OrdinalIgnoreCase)) {
            throw "Widget files must be JSON files: $destinationName"
        }

        Write-WidgetPackageFile `
            -SourcePath $resolvedSource `
            -DestinationPath (Join-Path $DestinationRoot $destinationName) `
            -Version $version `
            -DefaultVersion ([string]$item.DefaultVersion)
    }
}

function Copy-WidgetDataFiles {
    param(
        [string[]]$Files,
        [string]$DestinationRoot
    )

    foreach ($entry in @($Files)) {
        if ([string]::IsNullOrWhiteSpace($entry)) {
            continue
        }

        $separatorIndex = $entry.IndexOf('=')
        if ($separatorIndex -ge 0) {
            $destinationName = $entry.Substring(0, $separatorIndex).Trim()
            $sourcePath = $entry.Substring($separatorIndex + 1).Trim()
        }
        else {
            $sourcePath = $entry.Trim()
            $destinationName = [System.IO.Path]::GetFileName($sourcePath)
        }

        if ([string]::IsNullOrWhiteSpace($destinationName)) {
            throw "Widget runtime data destination name is empty: $entry"
        }

        if (-not [System.IO.Path]::GetExtension($destinationName).Equals('.zip', [StringComparison]::OrdinalIgnoreCase)) {
            throw "Widget runtime data files must be zip files: $destinationName"
        }

        $resolvedSource = Resolve-PathFromBase -Path $sourcePath -BasePath $repositoryRoot
        if (-not (Test-Path -LiteralPath $resolvedSource -PathType Leaf)) {
            throw "Widget runtime data file was not found: $resolvedSource"
        }

        Copy-Item -LiteralPath $resolvedSource -Destination (Join-Path $DestinationRoot $destinationName) -Force
    }
}

$scriptDirectory = Get-ScriptDirectory
if ([string]::IsNullOrWhiteSpace($RepositoryRoot)) {
    $RepositoryRoot = (Resolve-Path (Join-Path $scriptDirectory '..\..')).Path
}

$repositoryRoot = [System.IO.Path]::GetFullPath($RepositoryRoot)
$manifestPath = Join-Path $repositoryRoot 'omp-components.json'
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
    throw "Component manifest was not found: $manifestPath"
}

if ([string]::IsNullOrWhiteSpace($OutputRoot)) {
    $OutputRoot = Join-Path $repositoryRoot 'artifacts\omp-objects'
}
$outputRoot = [System.IO.Path]::GetFullPath($OutputRoot)
$definitionsRoot = Join-Path $outputRoot 'module-definitions'
$artifactsRoot = Join-Path $outputRoot 'artifacts'
$hostConfigsRoot = Join-Path $outputRoot 'host-configs'
$configOverlaysRoot = Join-Path $outputRoot 'config-overlays'
$widgetsRoot = Join-Path $outputRoot 'widgets'
$widgetDataRoot = Join-Path $outputRoot 'widget-data'
New-Item -ItemType Directory -Path $definitionsRoot -Force | Out-Null
New-Item -ItemType Directory -Path $artifactsRoot -Force | Out-Null
New-Item -ItemType Directory -Path $hostConfigsRoot -Force | Out-Null
New-Item -ItemType Directory -Path $configOverlaysRoot -Force | Out-Null
New-Item -ItemType Directory -Path $widgetsRoot -Force | Out-Null
New-Item -ItemType Directory -Path $widgetDataRoot -Force | Out-Null

$manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
$repositoryVersion = [string](Get-JsonPropertyValue -Object $manifest -Name 'repositoryVersion')
$widgetFileItems = [System.Collections.Generic.List[object]]::new()
foreach ($entry in @($WidgetFile)) {
    if (-not [string]::IsNullOrWhiteSpace($entry)) {
        Add-WidgetFileItemFromText -Items $widgetFileItems -Entry $entry -DefaultVersion $repositoryVersion
    }
}

$selectedComponents = @($manifest.components | Where-Object { Test-ArtifactComponent -Component $_ })
$selectedModuleKeys = $null
if ($ComponentKey.Count -gt 0) {
    $keySet = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($key in $ComponentKey) {
        [void]$keySet.Add($key)
    }

    $selectedComponents = @($selectedComponents | Where-Object { $keySet.Contains([string]$_.componentKey) })
    $selectedComponentKeys = @($selectedComponents | ForEach-Object { [string]$_.componentKey })
    foreach ($key in $keySet) {
        if (-not [string]::IsNullOrWhiteSpace($key) -and $selectedComponentKeys -notcontains $key) {
            throw "ComponentKey '$key' does not match any artifact component in $manifestPath."
        }
    }

    $selectedModuleKeys = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($component in $selectedComponents) {
        $moduleKey = [string](Get-JsonPropertyValue -Object $component -Name 'moduleKey')
        if (-not [string]::IsNullOrWhiteSpace($moduleKey)) {
            [void]$selectedModuleKeys.Add($moduleKey.Trim())
        }
    }
}
elseif (-not $AllComponents) {
    $selectedComponents = @()
}

if ($AllComponents -or $ComponentKey.Count -gt 0) {
    foreach ($entry in @((Get-JsonPropertyValue -Object $manifest -Name 'widgetFiles'))) {
        if ($null -eq $entry) {
            continue
        }

        if ($entry -is [string]) {
            if (-not [string]::IsNullOrWhiteSpace($entry)) {
                $widgetFileItems.Add((New-WidgetFileItem -SourcePath $entry -DestinationName '' -Version $repositoryVersion -DefaultVersion $repositoryVersion))
            }

            continue
        }

        $entryModuleKey = [string](Get-JsonPropertyValue -Object $entry -Name 'moduleKey')
        $hasScopedModuleKey = -not [string]::IsNullOrWhiteSpace($entryModuleKey)
        if ($null -ne $selectedModuleKeys -and $hasScopedModuleKey -and -not $selectedModuleKeys.Contains($entryModuleKey.Trim())) {
            continue
        }

        $sourcePath = [string](Get-JsonPropertyValue -Object $entry -Name 'sourcePath')
        if ([string]::IsNullOrWhiteSpace($sourcePath)) {
            $sourcePath = [string](Get-JsonPropertyValue -Object $entry -Name 'path')
        }

        if ([string]::IsNullOrWhiteSpace($sourcePath)) {
            throw 'Manifest widgetFiles entries must provide sourcePath or path.'
        }

        $destinationName = [string](Get-JsonPropertyValue -Object $entry -Name 'destinationName')
        $widgetVersion = [string](Get-JsonPropertyValue -Object $entry -Name 'widgetVersion')
        if ([string]::IsNullOrWhiteSpace($widgetVersion)) {
            $widgetVersion = [string](Get-JsonPropertyValue -Object $entry -Name 'packageVersion')
        }
        if ([string]::IsNullOrWhiteSpace($widgetVersion)) {
            $widgetVersion = [string](Get-JsonPropertyValue -Object $entry -Name 'version')
        }

        $widgetFileItems.Add((New-WidgetFileItem `
            -SourcePath $sourcePath `
            -DestinationName $destinationName `
            -Version $widgetVersion `
            -DefaultVersion $repositoryVersion))
    }
}

foreach ($definition in @($manifest.moduleDefinitions)) {
    if ($null -eq $definition) {
        continue
    }

    $definitionModuleKey = [string](Get-JsonPropertyValue -Object $definition -Name 'moduleKey')
    if ($null -ne $selectedModuleKeys -and -not $selectedModuleKeys.Contains($definitionModuleKey)) {
        continue
    }

    $definitionPath = Resolve-PathFromBase -Path ([string]$definition.path) -BasePath $repositoryRoot
    if (-not (Test-Path -LiteralPath $definitionPath -PathType Leaf)) {
        throw "Module definition file was not found: $definitionPath"
    }

    Copy-Item -LiteralPath $definitionPath -Destination (Join-Path $definitionsRoot ([System.IO.Path]::GetFileName($definitionPath))) -Force
}

$configurationMappings = Read-ConfigurationMappings -Mappings $ArtifactConfigurationFile
$selectedComponentKeys = @($selectedComponents | ForEach-Object { [string]$_.componentKey })
foreach ($mappedComponentKey in $configurationMappings.Keys) {
    if ($selectedComponentKeys -notcontains $mappedComponentKey) {
        throw "Component '$mappedComponentKey' in ArtifactConfigurationFile is not one of the selected components. In a host profile shared by several repositories, put the entry under modules.<moduleKey>."
    }
}

# This repository has no component-manifest configuration mappings (no
# artifactConfigurationFiles): the merge runs with an empty manifest list so a
# caller that names the same normalized path twice fails the build with the
# component and the path instead of producing a duplicate package-manifest
# entry that ArtifactPackageExtractor rejects at import.
$mergedConfigurationMappings = @{}
foreach ($mappedComponentKey in $configurationMappings.Keys) {
    $mergedConfigurationMappings[$mappedComponentKey] = Merge-ComponentConfigurationMappings `
        -ComponentKey $mappedComponentKey `
        -ManifestMappings @() `
        -CallerMappings @($configurationMappings[$mappedComponentKey])
}

$ompRoot = Find-OmpRepositoryRoot -ConfiguredRoot $OmpRepositoryRoot -CurrentRepositoryRoot $repositoryRoot
$ompRoot = Get-BuildRepositoryFinalPath -Path $ompRoot -BasePath $repositoryRoot
$repositoryFinalPath = Get-BuildRepositoryFinalPath -Path $repositoryRoot -BasePath $repositoryRoot
$publishPlatformRoot = ''
if (-not [string]::Equals($ompRoot, $repositoryFinalPath, [StringComparison]::OrdinalIgnoreCase)) {
    $publishPlatformRoot = $ompRoot
}
$newArtifactPackageScript = Join-Path $ompRoot 'scripts\deployment\new-omp-artifact-package.ps1'
$buildRoot = Join-Path ([System.IO.Path]::GetTempPath()) ('omp-repository-objects-' + [Guid]::NewGuid().ToString('N'))
$repositoryKey = [string](Get-JsonPropertyValue -Object $manifest -Name 'repositoryKey')
if ([string]::IsNullOrWhiteSpace($repositoryKey)) {
    $repositoryKey = Split-Path -Leaf $repositoryRoot
}

$pathMapRoot = '/_/' + (Get-SafePathMapSegment -Value $repositoryKey)

try {
    foreach ($component in $selectedComponents) {
        $packageName = Get-ArtifactPackageName -Component $component
        $existingPackage = @(
            Join-Path $repositoryRoot "artifacts\$packageName"
            Join-Path $repositoryRoot "artifacts\archive\$packageName"
            Join-Path $artifactsRoot $packageName
        ) | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1

        # Configuration files are added when the package is built, never to an
        # existing package.
        $hasConfigurationMappings = $configurationMappings.ContainsKey([string]$component.componentKey)

        if (-not [string]::IsNullOrWhiteSpace($existingPackage) -and -not $BuildArtifacts) {
            if ($hasConfigurationMappings) {
                throw "Component '$($component.componentKey)' has ArtifactConfigurationFile entries, but the existing package '$existingPackage' would be used without them. Build the package: pass -BuildArtifacts, or leave out -UseExistingArtifacts."
            }

            Copy-ExistingArtifactPackage -SourcePath $existingPackage -Destination (Join-Path $artifactsRoot $packageName)
            continue
        }

        $payloadPath = Publish-DotNetComponent `
            -Component $component `
            -RepositoryRoot $repositoryRoot `
            -BuildRoot $buildRoot `
            -Configuration $Configuration `
            -PathMapRoot $pathMapRoot `
            -OmpRepositoryRoot $publishPlatformRoot

        if ([string]::IsNullOrWhiteSpace($payloadPath)) {
            $payloadPath = Publish-NodeWebComponent `
                -Component $component `
                -RepositoryRoot $repositoryRoot `
                -BuildRoot $buildRoot
        }

        if ([string]::IsNullOrWhiteSpace($payloadPath)) {
            if ($hasConfigurationMappings) {
                throw "Component '$($component.componentKey)' has ArtifactConfigurationFile entries, but no publishable .NET or Node web projectPath is configured, so no package can be built with them."
            }

            if (-not [string]::IsNullOrWhiteSpace($existingPackage)) {
                Copy-ExistingArtifactPackage -SourcePath $existingPackage -Destination (Join-Path $artifactsRoot $packageName)
                continue
            }

            Write-Warning "Skipping component '$($component.componentKey)' because no existing package was found and no publishable .NET or Node web projectPath is configured."
            continue
        }

        if ([string]::Equals([string]$component.packageType, 'web-app', [StringComparison]::OrdinalIgnoreCase)) {
            $indexHtmlPath = Join-Path $payloadPath 'index.html'
            $odvConfigPath = Join-Path $payloadPath 'odv.config.js'
            if ((Test-Path -LiteralPath $indexHtmlPath -PathType Leaf) -and
                (Test-Path -LiteralPath $odvConfigPath -PathType Leaf)) {
                Update-OpenDocViewerIndexHtmlIntegrity `
                    -PayloadPath $payloadPath `
                    -ComponentKey ([string]$component.componentKey) `
                    -ConfigurationMappings $mergedConfigurationMappings
            }
        }

        # Strip runtime configuration (canonical list: appsettings.json,
        # appsettings.*.json, odv.site.config.js) from the payload before
        # zipping. A developer's gitignored public/odv.site.config.js can leak
        # via Vite's publicDir (dist -> payload); only the '.sample' template
        # file is meant to ship.
        Remove-OmpRuntimeConfigurationFilesFromFolder -Path $payloadPath

        $configurationFileArgs = @()
        if ($hasConfigurationMappings) {
            $configurationFileArgs = @($mergedConfigurationMappings[[string]$component.componentKey])
        }

        $artifactPackageArgs = @{
            ModuleKey = [string]$component.moduleKey
            AppKey = [string]$component.appKey
            PackageType = [string]$component.packageType
            TargetName = [string]$component.targetName
            Version = [string]$component.version
            PayloadPath = $payloadPath
            OutputPath = $artifactsRoot
            ConfigurationFile = $configurationFileArgs
        }
        $minModuleDefinitionVersion = [string](Get-JsonPropertyValue -Object $component -Name 'minModuleDefinitionVersion')
        if (-not [string]::IsNullOrWhiteSpace($minModuleDefinitionVersion)) {
            $artifactPackageArgs.MinModuleDefinitionVersion = $minModuleDefinitionVersion.Trim()
        }

        & $newArtifactPackageScript @artifactPackageArgs
        if ($LASTEXITCODE -ne 0) {
            throw "Artifact package creation failed for component '$($component.componentKey)'."
        }

        Assert-OmpArtifactPackageHasNoRuntimeConfiguration `
            -ZipPath (Join-Path $artifactsRoot $packageName) `
            -Description "Artifact package '$packageName'"
    }
}
finally {
    Remove-Item -LiteralPath $buildRoot -Recurse -Force -ErrorAction SilentlyContinue
}

Copy-PortableObjectFiles -Files $HostConfigurationFile -DestinationRoot $hostConfigsRoot -ObjectName 'Host configuration'
Copy-PortableObjectFiles -Files $ConfigOverlayFile -DestinationRoot $configOverlaysRoot -ObjectName 'Config overlay'
Copy-WidgetFiles -Items $widgetFileItems.ToArray() -DestinationRoot $widgetsRoot
Copy-WidgetDataFiles -Files $WidgetDataFile -DestinationRoot $widgetDataRoot

Write-Host "OMP module definitions: $definitionsRoot"
Write-Host "OMP artifact packages:   $artifactsRoot"
Write-Host "OMP host configs:        $hostConfigsRoot"
Write-Host "OMP config overlays:     $configOverlaysRoot"
Write-Host "OMP widgets:             $widgetsRoot"
Write-Host "OMP widget runtime data: $widgetDataRoot"
