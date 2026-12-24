#requires -Version 7.0
<#
.SYNOPSIS
    Tests OpenDocViewer MSI payload extraction or administrator-file preservation.

.DESCRIPTION
    Extract mode performs an administrative installation into a fresh scratch
    directory and compares every extracted file with the release zip's dist
    payload by relative path and SHA-256.

    Upgrade mode must be started from an elevated PowerShell 7 session. It never
    attempts to elevate itself. By default it downloads and builds MSIs for
    v2.12.0 and v2.13.0, then verifies first install over a manual deployment
    and over one that was updated in place, major upgrade, a separately rebuilt MSI of the same newer version, repair,
    and uninstall. All installation targets are fresh directories below the test
    run directory. Existing administrator files are checked byte-for-byte after
    every relevant operation. Before the first MSI transaction the script refuses
    to run if any product related to the OpenDocViewer UpgradeCode is registered,
    and it verifies that no related product remains after cleanup.

    Exit codes: 0 = passed, 1 = test or execution failure, 10 = upgrade test not
    run because the session is not elevated, 11 = related product already
    registered, so the upgrade test refused to run.

.PARAMETER Mode
    Extract compares an MSI with its input zip. Upgrade runs the elevated
    install, upgrade, repair, and uninstall sequence.

.PARAMETER MsiPath
    Extract mode: MSI to test.

.PARAMETER DistZip
    Extract mode: release distribution zip that produced the MSI.

.PARAMETER CurrentMsiPath
    Upgrade mode: optional existing MSI for the older version. If omitted, the
    older MSI is built from CurrentDistZip.

.PARAMETER NextMsiPath
    Upgrade mode: optional existing MSI for the newer version. If omitted, the
    newer MSI is built from NextDistZip.

.PARAMETER CurrentDistZip
    Upgrade mode: optional older release zip. If omitted, CurrentTag is
    downloaded from the public OpenDocViewer GitHub release.

.PARAMETER NextDistZip
    Upgrade mode: optional newer release zip. If omitted, NextTag is downloaded
    from the public OpenDocViewer GitHub release.

.PARAMETER CurrentTag
    Upgrade mode: older release tag used for a missing zip or MSI. Defaults to
    v2.12.0.

.PARAMETER NextTag
    Upgrade mode: newer release tag used for a missing zip or MSI. Defaults to
    v2.13.0.

.PARAMETER ScratchRoot
    Parent for a unique test run directory. Defaults to OpenDocViewer-installer-
    tests below AO_JOB_SCRATCH when set, otherwise the repository's ignored
    artifacts/standalone-installer-tests directory. The script never removes or
    reuses the parent or an existing run directory.

.PARAMETER PrecheckOnly
    Upgrade mode: run only the related-product safety check. Returns 11 without
    any MSI transaction if a related product is registered, otherwise returns 0.

.EXAMPLE
    pwsh -NoProfile -NonInteractive -File scripts/test-standalone-installer.ps1 -Mode Extract -MsiPath .\OpenDocViewer-2.13.0.msi -DistZip .\OpenDocViewer-dist-v2.13.0.zip

.EXAMPLE
    pwsh -NoProfile -NonInteractive -File scripts/test-standalone-installer.ps1 -Mode Upgrade -ScratchRoot G:\AI_Workdir\odv-installer-tests
#>
[CmdletBinding(DefaultParameterSetName = 'Upgrade')]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Extract', 'Upgrade')]
    [string]$Mode,

    [Parameter(Mandatory = $true, ParameterSetName = 'Extract')]
    [string]$MsiPath,

    [Parameter(Mandatory = $true, ParameterSetName = 'Extract')]
    [string]$DistZip,

    [Parameter(ParameterSetName = 'Upgrade')]
    [string]$CurrentMsiPath = '',

    [Parameter(ParameterSetName = 'Upgrade')]
    [string]$NextMsiPath = '',

    [Parameter(ParameterSetName = 'Upgrade')]
    [string]$CurrentDistZip = '',

    [Parameter(ParameterSetName = 'Upgrade')]
    [string]$NextDistZip = '',

    [Parameter(ParameterSetName = 'Upgrade')]
    [ValidatePattern('^v\d+\.\d+\.\d+$')]
    [string]$CurrentTag = 'v2.12.0',

    [Parameter(ParameterSetName = 'Upgrade')]
    [ValidatePattern('^v\d+\.\d+\.\d+$')]
    [string]$NextTag = 'v2.13.0',

    [Parameter(ParameterSetName = 'Upgrade')]
    [switch]$PrecheckOnly,

    [string]$ScratchRoot = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$env:GIT_TERMINAL_PROMPT = '0'
$env:GH_PROMPT_DISABLED = '1'
$openDocViewerUpgradeCode = '{1AF80756-5C7F-43A9-8A49-2E77308EE9EA}'

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

public static class OpenDocViewerInstallerNativeMethods
{
    [DllImport("msi.dll", CharSet = CharSet.Unicode)]
    private static extern uint MsiEnumRelatedProducts(string upgradeCode, uint reserved, uint productIndex, StringBuilder productCode);

    public static string[] GetRelatedProducts(string upgradeCode)
    {
        var products = new List<string>();
        for (uint index = 0; ; index++)
        {
            var productCode = new StringBuilder(39);
            uint result = MsiEnumRelatedProducts(upgradeCode, 0, index, productCode);
            if (result == 259)
            {
                break;
            }
            if (result != 0)
            {
                throw new Win32Exception((int)result, "MsiEnumRelatedProducts failed with error " + result + ".");
            }
            products.Add(productCode.ToString());
        }
        return products.ToArray();
    }
}
'@

function Get-RelatedProductCodes {
    param([string]$UpgradeCode)

    return @([OpenDocViewerInstallerNativeMethods]::GetRelatedProducts($UpgradeCode) | Sort-Object -Unique)
}

function Get-MsiProductCode {
    param([string]$Path)

    $installer = $null
    $database = $null
    $view = $null
    $record = $null
    try {
        $installer = New-Object -ComObject WindowsInstaller.Installer
        $database = $installer.OpenDatabase($Path, 0)
        $view = $database.OpenView("SELECT ``Value`` FROM ``Property`` WHERE ``Property`` = 'ProductCode'")
        [void]$view.Execute()
        $record = $view.Fetch()
        if ($null -eq $record) {
            throw "MSI ProductCode was not found: $Path"
        }
        return [string]$record.StringData(1)
    }
    finally {
        if ($null -ne $record) {
            [void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($record)
        }
        if ($null -ne $view) {
            [void]$view.Close()
            [void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($view)
        }
        if ($null -ne $database) {
            [void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($database)
        }
        if ($null -ne $installer) {
            [void][System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($installer)
        }
    }
}

function ConvertTo-RelativePayloadPath {
    param([string]$Path)

    $normalized = $Path.Replace('\', '/')
    if ([string]::IsNullOrWhiteSpace($normalized) -or
        [System.IO.Path]::IsPathRooted($normalized) -or
        $normalized.StartsWith('/') -or
        @($normalized.Split('/') | Where-Object { $_ -eq '' -or $_ -eq '.' -or $_ -eq '..' }).Count -gt 0) {
        throw "Invalid relative payload path '$Path'."
    }
    return $normalized
}

function ConvertTo-PayloadGlobRegex {
    param([string]$Pattern)

    $escaped = [System.Text.RegularExpressions.Regex]::Escape($Pattern)
    $expression = $escaped.Replace('\*\*', '.*').Replace('\*', '[^/]*').Replace('\?', '[^/]')
    return [System.Text.RegularExpressions.Regex]::new(
        '^' + $expression + '$',
        [System.Text.RegularExpressions.RegexOptions]::IgnoreCase -bor
        [System.Text.RegularExpressions.RegexOptions]::CultureInvariant)
}

function Read-AdminRules {
    param([string]$Path)

    $config = Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json
    $shippedExact = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    $adminExact = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    $adminGlobs = New-Object 'System.Collections.Generic.List[regex]'

    foreach ($entry in @($config.files)) {
        $relativePath = ConvertTo-RelativePayloadPath -Path ([string]$entry.path)
        if ($entry.category -eq 'shipped-editable') {
            $shippedExact.Add($relativePath) | Out-Null
        }
        elseif ($entry.category -eq 'admin-created') {
            if ($relativePath.IndexOfAny([char[]]@('*', '?')) -ge 0) {
                $adminGlobs.Add((ConvertTo-PayloadGlobRegex -Pattern $relativePath)) | Out-Null
            }
            else {
                $adminExact.Add($relativePath) | Out-Null
            }
        }
        else {
            throw "Unsupported administrator-file category '$($entry.category)'."
        }
    }

    return [pscustomobject]@{
        Entries       = @($config.files)
        ShippedExact  = $shippedExact
        AdminExact    = $adminExact
        AdminGlobs    = $adminGlobs
    }
}

function Test-AdminOwnedPath {
    param(
        [string]$RelativePath,
        [object]$Rules,
        [System.Collections.Generic.HashSet[string]]$ShippedPaths
    )

    if ($Rules.ShippedExact.Contains($RelativePath) -or $Rules.AdminExact.Contains($RelativePath)) {
        return $true
    }

    # A glob only owns files absent from every release payload involved in the
    # test. This preserves shipped samples such as help/site/*.sample.html.
    if ($ShippedPaths.Contains($RelativePath)) {
        return $false
    }

    foreach ($glob in $Rules.AdminGlobs) {
        if ($glob.IsMatch($RelativePath)) {
            return $true
        }
    }
    return $false
}

function Expand-DistPayload {
    param(
        [string]$ZipPath,
        [string]$Destination
    )

    New-Item -ItemType Directory -Path $Destination -Force | Out-Null
    Expand-Archive -LiteralPath $ZipPath -DestinationPath $Destination -Force
    $dist = Get-ChildItem -LiteralPath $Destination -Force -Directory |
        Where-Object { $_.Name -eq 'dist' } |
        Select-Object -First 1
    if ($null -ne $dist) {
        return $dist.FullName
    }
    return (Get-Item -LiteralPath $Destination).FullName
}

function Get-PayloadMap {
    param([string]$PayloadRoot)

    $map = New-Object 'System.Collections.Generic.Dictionary[string, object]' ([System.StringComparer]::OrdinalIgnoreCase)
    if (-not (Test-Path -LiteralPath $PayloadRoot -PathType Container)) {
        return $map
    }

    $root = (Get-Item -LiteralPath $PayloadRoot).FullName
    foreach ($file in @(Get-ChildItem -LiteralPath $root -Recurse -Force -File)) {
        $relativePath = [System.IO.Path]::GetRelativePath($root, $file.FullName).Replace('\', '/')
        $map[$relativePath] = [pscustomobject]@{
            FullName = $file.FullName
            Hash     = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
        }
    }
    return $map
}

function Compare-PayloadMaps {
    param(
        [System.Collections.Generic.Dictionary[string, object]]$Expected,
        [System.Collections.Generic.Dictionary[string, object]]$Actual,
        [object]$Rules = $null,
        [System.Collections.Generic.HashSet[string]]$ShippedPaths = $null,
        [switch]$ExcludeAdminFiles
    )

    $expectedPaths = New-Object 'System.Collections.Generic.List[string]'
    $actualPaths = New-Object 'System.Collections.Generic.List[string]'
    foreach ($path in $Expected.Keys) {
        if (-not $ExcludeAdminFiles -or -not (Test-AdminOwnedPath -RelativePath $path -Rules $Rules -ShippedPaths $ShippedPaths)) {
            $expectedPaths.Add($path) | Out-Null
        }
    }
    foreach ($path in $Actual.Keys) {
        if (-not $ExcludeAdminFiles -or -not (Test-AdminOwnedPath -RelativePath $path -Rules $Rules -ShippedPaths $ShippedPaths)) {
            $actualPaths.Add($path) | Out-Null
        }
    }

    $missing = @($expectedPaths | Where-Object { -not $Actual.ContainsKey($_) } | Sort-Object)
    $extra = @($actualPaths | Where-Object { -not $Expected.ContainsKey($_) } | Sort-Object)
    $mismatching = @($expectedPaths | Where-Object {
        $Actual.ContainsKey($_) -and $Expected[$_].Hash -ne $Actual[$_].Hash
    } | Sort-Object)

    return [pscustomobject]@{
        ExpectedCount = $expectedPaths.Count
        ActualCount   = $actualPaths.Count
        Missing       = $missing
        Extra         = $extra
        Mismatching   = $mismatching
        Passed        = ($missing.Count -eq 0 -and $extra.Count -eq 0 -and $mismatching.Count -eq 0)
    }
}

function Write-PayloadDifferences {
    param([object]$Comparison)

    foreach ($group in @(
        [pscustomobject]@{ Name = 'Missing'; Paths = @($Comparison.Missing) },
        [pscustomobject]@{ Name = 'Extra'; Paths = @($Comparison.Extra) },
        [pscustomobject]@{ Name = 'Mismatching'; Paths = @($Comparison.Mismatching) }
    )) {
        Write-Host "$($group.Name) files ($($group.Paths.Count)):"
        if ($group.Paths.Count -eq 0) {
            Write-Host '  <none>'
        }
        else {
            foreach ($path in $group.Paths) {
                Write-Host "  $path"
            }
        }
    }
}

function Invoke-MsiExec {
    param(
        [string[]]$Arguments,
        [string]$Description,
        [hashtable]$Properties = @{},
        [int[]]$SuccessExitCodes = @(0, 3010),
        [ValidateRange(1, 86400)]
        [int]$TimeoutSeconds = 900,
        [string]$MsiExecPath = 'msiexec.exe'
    )

    # /qb and /qn+ are not accepted: they show a progress window or a final dialog.
    if (@($Arguments -match '^[/-](q|qn|quiet)$').Count -eq 0) {
        throw "$Description was not started: msiexec needs a quiet switch (/qn or /quiet)."
    }

    # msiexec expects PROPERTY="value", which ArgumentList would quote as
    # "PROPERTY=value" when the path contains spaces. Trailing backslashes are doubled,
    # so that the last one cannot escape the closing quote.
    # The command line is printed when the time limit expires: never pass a secret here.
    $commandLine = foreach ($argument in $Arguments) {
        if ($argument -match '\s') { '"{0}"' -f ($argument -replace '(\\+)$', '$1$1') }
        else { $argument }
    }
    $propertyArguments = foreach ($property in $Properties.GetEnumerator()) {
        '{0}="{1}"' -f $property.Key, ($property.Value -replace '(\\+)$', '$1$1')
    }

    $startInfo = [System.Diagnostics.ProcessStartInfo]::new()
    $startInfo.FileName = $MsiExecPath
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    $startInfo.Arguments = (@($commandLine) + @($propertyArguments) + '/norestart') -join ' '

    $process = [System.Diagnostics.Process]::Start($startInfo)
    try {
        # msiexec opens a modal help dialog, despite /qn, when it cannot parse its command line.
        if (-not $process.WaitForExit($TimeoutSeconds * 1000)) {
            $logPath = '<no log requested>'
            for ($index = 0; $index -lt $Arguments.Count - 1; $index++) {
                if ($Arguments[$index] -match '^[/-]l') { $logPath = $Arguments[$index + 1] }
            }
            # This ends the processes the call started. The Windows Installer service is not one
            # of them and may still finish or roll back a transaction that had begun.
            $stopped = 'Its process tree was stopped.'
            try {
                $process.Kill($true)
                if (-not $process.WaitForExit(10000)) { $stopped = 'It was still running 10 seconds after the stop request.' }
            }
            catch {
                $stopped = "Stopping its process tree failed: $($_.Exception.Message)"
            }
            throw "$Description did not finish within $TimeoutSeconds seconds. $stopped Command line: $MsiExecPath $($startInfo.Arguments) Log: $logPath"
        }
        $exitCode = $process.ExitCode
    }
    finally {
        $process.Dispose()
    }

    Write-Host "$Description exit code: $exitCode"
    if ($exitCode -notin $SuccessExitCodes) {
        $failure = [System.InvalidOperationException]::new("$Description failed with exit code $exitCode.")
        $failure.Data['ExitCode'] = $exitCode
        throw $failure
    }
    if ($exitCode -eq 3010) {
        Write-Host 'The installer requested a restart; no restart was initiated.'
    }
}

# The Windows Installer service holds this mutex while it executes a transaction.
function Wait-InstallerIdle {
    param(
        [int]$TimeoutSeconds = 600,
        [string]$MutexName = 'Global\_MSIExecute'
    )

    $limit = $TimeoutSeconds * 1000
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    do {
        $mutex = $null
        try {
            $mutex = [System.Threading.Mutex]::OpenExisting($MutexName)
        }
        catch [System.Threading.WaitHandleCannotBeOpenedException] {
            return
        }
        catch [System.UnauthorizedAccessException] {
            # The mutex exists but cannot be waited for, so look again until it is gone.
            Start-Sleep -Milliseconds 500
        }
        if ($null -ne $mutex) {
            try {
                try {
                    $idle = $mutex.WaitOne([int][Math]::Max(0, $limit - $watch.ElapsedMilliseconds))
                }
                catch [System.Threading.AbandonedMutexException] {
                    $idle = $true
                }
                if ($idle) {
                    $mutex.ReleaseMutex()
                    return
                }
            }
            finally {
                $mutex.Dispose()
            }
        }
    } while ($watch.ElapsedMilliseconds -lt $limit)
    throw "Windows Installer was still executing a transaction after $TimeoutSeconds seconds."
}

# Uninstalls the related products that are registered now but were not before the run, and
# returns their product codes. An install that timed out may still complete in the service, so
# what is registered decides, not which call succeeded. Set InstallMayBeRunning after a failed
# run: the product of such an install is perhaps not registered yet. Otherwise an unrelated
# installation delays the cleanup only when there is something to remove.
function Remove-AddedProducts {
    param(
        [string]$UpgradeCode,
        [Parameter(Mandatory)]
        [AllowEmptyCollection()]
        [string[]]$ProductsBefore,
        [string]$LogDirectory,
        [switch]$InstallMayBeRunning,
        [int]$MaxAttempts = 10,
        [int]$RetryDelaySeconds = 30,
        [string]$MsiExecPath = 'msiexec.exe'
    )

    $findAdded = { Get-RelatedProductCodes -UpgradeCode $UpgradeCode | Where-Object { $_ -notin $ProductsBefore } }
    if (-not $InstallMayBeRunning -and @(& $findAdded).Count -eq 0) {
        return
    }
    Wait-InstallerIdle
    $added = @(& $findAdded)
    foreach ($productCode in $added) {
        for ($attempt = 1; ; $attempt++) {
            try {
                # 1605: the product is no longer installed.
                Invoke-MsiExec -Description "Cleanup uninstall of $productCode" -MsiExecPath $MsiExecPath -SuccessExitCodes @(0, 1605, 3010) -Arguments @(
                    '/x', $productCode,
                    '/qn',
                    '/l*v', (Join-Path $LogDirectory "cleanup-uninstall-$($productCode.Trim('{}'))-$attempt.log")
                )
                break
            }
            catch {
                # 1618: another installation is in progress.
                if ($_.Exception.Data['ExitCode'] -ne 1618 -or $attempt -ge $MaxAttempts) {
                    throw
                }
                Write-Host "Windows Installer is busy; attempt $attempt of $MaxAttempts."
                Start-Sleep -Seconds $RetryDelaySeconds
            }
        }
    }
    return $added
}

function Add-TestResult {
    param(
        [System.Collections.Generic.List[object]]$Results,
        [string]$Name,
        [bool]$Passed,
        [string]$Details
    )

    $Results.Add([pscustomobject]@{
        Check   = $Name
        Result  = if ($Passed) { 'PASS' } else { 'FAIL' }
        Details = $Details
    }) | Out-Null
    Write-Host "$(if ($Passed) { 'PASS' } else { 'FAIL' }): $Name - $Details"
}

function Assert-Test {
    param(
        [System.Collections.Generic.List[object]]$Results,
        [string]$Name,
        [bool]$Condition,
        [string]$Details
    )

    Add-TestResult -Results $Results -Name $Name -Passed $Condition -Details $Details
    if (-not $Condition) {
        throw "Assertion failed: $Name. $Details"
    }
}

function Add-MarkerBytes {
    param(
        [string]$Path,
        [byte[]]$Marker
    )

    $stream = [System.IO.File]::Open($Path, [System.IO.FileMode]::Append, [System.IO.FileAccess]::Write, [System.IO.FileShare]::Read)
    try {
        $stream.Write($Marker, 0, $Marker.Length)
    }
    finally {
        $stream.Dispose()
    }
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
}

function New-AdministratorFiles {
    param(
        [string]$InstallRoot,
        [object]$Rules,
        [string]$Token,
        [System.Collections.Generic.List[object]]$States
    )

    $marker = [System.Text.Encoding]::ASCII.GetBytes("`r`nODV_ADMIN_TEST_$Token`r`n")
    $entryIndex = 0
    foreach ($entry in $Rules.Entries) {
        $entryIndex++
        $relativePath = ConvertTo-RelativePayloadPath -Path ([string]$entry.path)
        if ($entry.category -eq 'shipped-editable') {
            $targetPath = Join-Path $InstallRoot ($relativePath.Replace('/', '\'))
            if (-not (Test-Path -LiteralPath $targetPath -PathType Leaf)) {
                throw "Expected shipped-editable file was not installed: $relativePath"
            }
            $hash = Add-MarkerBytes -Path $targetPath -Marker $marker
        }
        elseif ($entry.category -eq 'admin-created') {
            if ($relativePath.IndexOfAny([char[]]@('*', '?')) -ge 0) {
                $wildcardIndex = $relativePath.IndexOfAny([char[]]@('*', '?'))
                $folderPrefix = $relativePath.Substring(0, $wildcardIndex).TrimEnd('/')
                if ([string]::IsNullOrEmpty($folderPrefix)) {
                    throw "Administrator glob must have a fixed parent folder: $relativePath"
                }
                $relativePath = $folderPrefix + "/odv-admin-test-$entryIndex-$Token.txt"
            }

            $targetPath = Join-Path $InstallRoot ($relativePath.Replace('/', '\'))
            if (Test-Path -LiteralPath $targetPath) {
                throw "Administrator test file already exists: $relativePath"
            }
            New-Item -ItemType Directory -Path (Split-Path -Parent $targetPath) -Force | Out-Null
            [System.IO.File]::WriteAllBytes($targetPath, $marker)
            $hash = (Get-FileHash -LiteralPath $targetPath -Algorithm SHA256).Hash
        }
        else {
            throw "Unsupported administrator-file category '$($entry.category)'."
        }

        $States.Add([pscustomobject]@{
            RelativePath = $relativePath
            FullName     = $targetPath
            Hash         = $hash
        }) | Out-Null
    }
}

function Assert-AdministratorFiles {
    param(
        [System.Collections.Generic.List[object]]$Results,
        [System.Collections.Generic.List[object]]$States,
        [string]$Name
    )

    $missing = New-Object 'System.Collections.Generic.List[string]'
    $changed = New-Object 'System.Collections.Generic.List[string]'
    foreach ($state in $States) {
        if (-not (Test-Path -LiteralPath $state.FullName -PathType Leaf)) {
            $missing.Add($state.RelativePath) | Out-Null
        }
        elseif ((Get-FileHash -LiteralPath $state.FullName -Algorithm SHA256).Hash -ne $state.Hash) {
            $changed.Add($state.RelativePath) | Out-Null
        }
    }

    $passed = ($missing.Count -eq 0 -and $changed.Count -eq 0)
    $details = "$($States.Count) files; missing=$($missing.Count); changed=$($changed.Count)"
    if ($missing.Count -gt 0) {
        $details += '; missing paths: ' + ($missing -join ', ')
    }
    if ($changed.Count -gt 0) {
        $details += '; changed paths: ' + ($changed -join ', ')
    }
    Assert-Test -Results $Results -Name $Name -Condition $passed -Details $details
}

function Get-ReleaseZip {
    param(
        [string]$ExplicitPath,
        [string]$Tag,
        [string]$DownloadDirectory
    )

    if (-not [string]::IsNullOrWhiteSpace($ExplicitPath)) {
        if (-not (Test-Path -LiteralPath $ExplicitPath -PathType Leaf)) {
            throw "Distribution zip was not found: $ExplicitPath"
        }
        return (Resolve-Path -LiteralPath $ExplicitPath).Path
    }

    $assetName = "OpenDocViewer-dist-$Tag.zip"
    $destination = Join-Path $DownloadDirectory $assetName
    New-Item -ItemType Directory -Path $DownloadDirectory -Force | Out-Null
    Write-Host "Downloading $assetName..."
    & gh release download $Tag -R 'Optimal2/OpenDocViewer' -p $assetName --dir $DownloadDirectory | Out-Host
    if ($LASTEXITCODE -ne 0) {
        throw "gh release download failed for $Tag with exit code $LASTEXITCODE."
    }
    if (-not (Test-Path -LiteralPath $destination -PathType Leaf)) {
        throw "Downloaded release asset was not found: $destination"
    }
    return $destination
}

function Resolve-UpgradeMsi {
    param(
        [string]$ExplicitPath,
        [string]$ZipPath,
        [string]$Version,
        [string]$OutputDirectory,
        [string]$BuildScript,
        [string]$ProductCode = ''
    )

    if (-not [string]::IsNullOrWhiteSpace($ExplicitPath)) {
        if (-not (Test-Path -LiteralPath $ExplicitPath -PathType Leaf)) {
            throw "MSI was not found: $ExplicitPath"
        }
        return (Resolve-Path -LiteralPath $ExplicitPath).Path
    }

    New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
    $buildParameters = @{
        DistZip = $ZipPath
        Version = $Version
        OutputDirectory = $OutputDirectory
    }
    if (-not [string]::IsNullOrWhiteSpace($ProductCode)) {
        $buildParameters.ProductCode = $ProductCode
    }
    & $BuildScript @buildParameters | Out-Host
    $msiPath = Join-Path $OutputDirectory "OpenDocViewer-$Version.msi"
    if (-not (Test-Path -LiteralPath $msiPath -PathType Leaf)) {
        throw "Build did not produce the expected MSI: $msiPath"
    }
    return $msiPath
}

function Write-ResultTable {
    param([System.Collections.Generic.List[object]]$Results)

    Write-Host ''
    Write-Host 'Test summary:'
    $Results | Format-Table -AutoSize | Out-String -Width 240 | Write-Host
}

if ($Mode -eq 'Upgrade') {
    $isElevated = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator)
    if (-not $isElevated) {
        Write-Host 'NOT RUN: not elevated - upgrade test NOT run.'
        Write-Host 'Start this script in an elevated PowerShell 7 session. No elevation was attempted.'
        exit 10
    }

    # This check must stay before every MSI transaction: the test is allowed to
    # touch only products that it registers itself during this run.
    $relatedBeforeRun = @(Get-RelatedProductCodes -UpgradeCode $openDocViewerUpgradeCode)
    if ($relatedBeforeRun.Count -gt 0) {
        Write-Host "REFUSING: $($relatedBeforeRun.Count) product(s) related to UpgradeCode $openDocViewerUpgradeCode are already registered: $($relatedBeforeRun -join ', ')."
        Write-Host 'The upgrade test could upgrade or remove an existing installation. No MSI transaction was run. Exit code: 11.'
        exit 11
    }
    Write-Host "Related-product precheck: no registered product for UpgradeCode $openDocViewerUpgradeCode."
    if ($PrecheckOnly) {
        exit 0
    }
}

$repositoryRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if ([string]::IsNullOrWhiteSpace($ScratchRoot)) {
    if (-not [string]::IsNullOrWhiteSpace($env:AO_JOB_SCRATCH)) {
        $ScratchRoot = Join-Path $env:AO_JOB_SCRATCH 'OpenDocViewer-installer-tests'
    }
    else {
        $ScratchRoot = Join-Path $repositoryRoot 'artifacts\standalone-installer-tests'
    }
}
$ScratchRoot = [System.IO.Path]::GetFullPath($ScratchRoot)
New-Item -ItemType Directory -Path $ScratchRoot -Force | Out-Null
$runRoot = Join-Path $ScratchRoot ('run-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $runRoot | Out-Null
Write-Host "Test run directory: $runRoot"

if ($Mode -eq 'Extract') {
    $resolvedMsi = (Resolve-Path -LiteralPath $MsiPath).Path
    $resolvedZip = (Resolve-Path -LiteralPath $DistZip).Path
    $zipPayload = Expand-DistPayload -ZipPath $resolvedZip -Destination (Join-Path $runRoot 'zip')
    $extractRoot = Join-Path $runRoot 'extracted'
    $logPath = Join-Path $runRoot 'msiexec-administrative-install.log'
    Invoke-MsiExec -Description 'Administrative installation' -Arguments @(
        '/a', $resolvedMsi,
        '/qn',
        '/l*v', $logPath
    ) -Properties @{ TARGETDIR = $extractRoot }

    # msiexec /a also copies the source MSI beside the administrative image.
    # The payload itself follows the package's ProgramFiles64Folder directory.
    $adminImagePayload = Join-Path $extractRoot 'PFiles64\OpenDocViewer'
    if (-not (Test-Path -LiteralPath $adminImagePayload -PathType Container)) {
        throw "Administrative image payload directory was not created: $adminImagePayload"
    }
    $expected = Get-PayloadMap -PayloadRoot $zipPayload
    $actual = Get-PayloadMap -PayloadRoot $adminImagePayload
    $comparison = Compare-PayloadMaps -Expected $expected -Actual $actual
    Write-Host ''
    Write-Host "Expected payload files: $($comparison.ExpectedCount)"
    Write-Host "Extracted payload files: $($comparison.ActualCount)"
    Write-PayloadDifferences -Comparison $comparison
    Write-Host "msiexec log: $logPath"

    $results = New-Object 'System.Collections.Generic.List[object]'
    Add-TestResult -Results $results -Name 'Administrative extraction matches zip' -Passed $comparison.Passed -Details "expected=$($comparison.ExpectedCount); actual=$($comparison.ActualCount); missing=$($comparison.Missing.Count); extra=$($comparison.Extra.Count); mismatching=$($comparison.Mismatching.Count)"
    Write-ResultTable -Results $results
    if (-not $comparison.Passed) {
        exit 1
    }
    exit 0
}

$results = New-Object 'System.Collections.Generic.List[object]'
$adminStates = New-Object 'System.Collections.Generic.List[object]'
$testFailed = $false
$failureMessage = ''

try {
    $downloadRoot = Join-Path $runRoot 'downloads'
    $currentZip = Get-ReleaseZip -ExplicitPath $CurrentDistZip -Tag $CurrentTag -DownloadDirectory $downloadRoot
    $nextZip = Get-ReleaseZip -ExplicitPath $NextDistZip -Tag $NextTag -DownloadDirectory $downloadRoot
    $buildScript = Join-Path $PSScriptRoot 'build-standalone-installer.ps1'
    $currentMsi = Resolve-UpgradeMsi -ExplicitPath $CurrentMsiPath -ZipPath $currentZip -Version $CurrentTag.Substring(1) -OutputDirectory (Join-Path $runRoot 'current-msi') -BuildScript $buildScript
    $nextMsi = Resolve-UpgradeMsi -ExplicitPath $NextMsiPath -ZipPath $nextZip -Version $NextTag.Substring(1) -OutputDirectory (Join-Path $runRoot 'next-msi') -BuildScript $buildScript
    $nextRebuildMsi = Resolve-UpgradeMsi -ExplicitPath '' -ZipPath $nextZip -Version $NextTag.Substring(1) -OutputDirectory (Join-Path $runRoot 'next-rebuilt-msi') -BuildScript $buildScript -ProductCode ([Guid]::NewGuid().ToString('B').ToUpperInvariant())
    $nextProductCode = Get-MsiProductCode -Path $nextMsi
    $nextRebuildProductCode = Get-MsiProductCode -Path $nextRebuildMsi
    Assert-Test -Results $results -Name 'Same-version rebuild has a distinct ProductCode' -Condition ($nextProductCode -ne $nextRebuildProductCode) -Details "first=$nextProductCode; rebuilt=$nextRebuildProductCode; version=$($NextTag.Substring(1)); input=$nextZip"

    $currentPayload = Expand-DistPayload -ZipPath $currentZip -Destination (Join-Path $runRoot 'current-zip')
    $nextPayload = Expand-DistPayload -ZipPath $nextZip -Destination (Join-Path $runRoot 'next-zip')
    $currentMap = Get-PayloadMap -PayloadRoot $currentPayload
    $nextMap = Get-PayloadMap -PayloadRoot $nextPayload
    $shippedPaths = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($path in $currentMap.Keys) { $shippedPaths.Add($path) | Out-Null }
    foreach ($path in $nextMap.Keys) { $shippedPaths.Add($path) | Out-Null }
    $rules = Read-AdminRules -Path (Join-Path $PSScriptRoot 'standalone-installer-admin-files.json')
    $token = [Guid]::NewGuid().ToString('N')

    # First install over a manual zip deployment must preserve its web.config.
    $manualRoot = Join-Path $runRoot 'manual-install'
    $manualPayload = Expand-DistPayload -ZipPath $currentZip -Destination $manualRoot
    $manualWebConfig = Join-Path $manualPayload 'web.config'
    $manualMarker = [System.Text.Encoding]::ASCII.GetBytes("`r`n<!-- ODV_FIRST_INSTALL_$token -->`r`n")
    $manualHash = Add-MarkerBytes -Path $manualWebConfig -Marker $manualMarker
    Invoke-MsiExec -Description 'First install over manual deployment' -Arguments @(
        '/i', $currentMsi,
        '/qn',
        '/l*v', (Join-Path $runRoot 'first-install.log')
    ) -Properties @{ INSTALLFOLDER = $manualPayload }
    $actualManualHash = (Get-FileHash -LiteralPath $manualWebConfig -Algorithm SHA256).Hash
    Assert-Test -Results $results -Name 'First install preserves existing web.config' -Condition ($actualManualHash -eq $manualHash) -Details 'SHA-256 matches the edited manual-deployment file'
    Invoke-MsiExec -Description 'Uninstall after first-install check' -Arguments @(
        '/x', $currentMsi,
        '/qn',
        '/l*v', (Join-Path $runRoot 'first-uninstall.log')
    )
    $manualHashAfterUninstall = (Get-FileHash -LiteralPath $manualWebConfig -Algorithm SHA256).Hash
    Assert-Test -Results $results -Name 'First-install cleanup preserves web.config' -Condition ($manualHashAfterUninstall -eq $manualHash) -Details 'Edited file remains byte-identical after uninstall'

    # A manual deployment that was updated in place: every file was modified after it was created.
    $updatedRoot = Join-Path $runRoot 'updated-manual-install'
    $updatedPayload = Expand-DistPayload -ZipPath $currentZip -Destination $updatedRoot
    foreach ($file in @(Get-ChildItem -LiteralPath $updatedPayload -Recurse -Force -File)) {
        $file.CreationTimeUtc = $file.LastWriteTimeUtc.AddDays(-1)
    }
    $updatedWebConfig = Join-Path $updatedPayload 'web.config'
    # The marker makes the file differ from both releases, so that a replacement is always seen.
    $updatedHash = Add-MarkerBytes -Path $updatedWebConfig -Marker $manualMarker
    Invoke-MsiExec -Description 'First install of next MSI over updated manual deployment' -Arguments @(
        '/i', $nextMsi,
        '/qn',
        '/l*v', (Join-Path $runRoot 'updated-manual-install.log')
    ) -Properties @{ INSTALLFOLDER = $updatedPayload }
    # Files that only the older zip has stay in the folder, so extra files are not a fault here.
    $updatedComparison = Compare-PayloadMaps -Expected $nextMap -Actual (Get-PayloadMap -PayloadRoot $updatedPayload) -Rules $rules -ShippedPaths $shippedPaths -ExcludeAdminFiles
    Assert-Test -Results $results -Name 'First install replaces the files of an updated manual deployment' -Condition ($updatedComparison.Missing.Count -eq 0 -and $updatedComparison.Mismatching.Count -eq 0) -Details "missing=$($updatedComparison.Missing.Count); mismatching=$($updatedComparison.Mismatching.Count)"
    Assert-Test -Results $results -Name 'First install over an updated manual deployment preserves web.config' -Condition ((Get-FileHash -LiteralPath $updatedWebConfig -Algorithm SHA256).Hash -eq $updatedHash) -Details 'SHA-256 matches the edited manual-deployment file'
    Invoke-MsiExec -Description 'Uninstall after updated-manual-deployment check' -Arguments @(
        '/x', $nextMsi,
        '/qn',
        '/l*v', (Join-Path $runRoot 'updated-manual-uninstall.log')
    )

    # Install N and put every configured administrator file into an edited state.
    $installRoot = Join-Path $runRoot 'upgrade-install'
    Invoke-MsiExec -Description 'Install current MSI' -Arguments @(
        '/i', $currentMsi,
        '/qn',
        '/l*v', (Join-Path $runRoot 'current-install.log')
    ) -Properties @{ INSTALLFOLDER = $installRoot }
    New-AdministratorFiles -InstallRoot $installRoot -Rules $rules -Token $token -States $adminStates
    Assert-AdministratorFiles -Results $results -States $adminStates -Name 'Administrator test files created'

    Invoke-MsiExec -Description 'Upgrade to next MSI' -Arguments @(
        '/i', $nextMsi,
        '/qn',
        '/l*v', (Join-Path $runRoot 'next-upgrade.log')
    ) -Properties @{ INSTALLFOLDER = $installRoot }
    Assert-AdministratorFiles -Results $results -States $adminStates -Name 'Upgrade preserves administrator files'
    $relatedAfterNext = @(Get-RelatedProductCodes -UpgradeCode $openDocViewerUpgradeCode)
    Assert-Test -Results $results -Name 'Version upgrade leaves exactly one registered product' -Condition ($relatedAfterNext.Count -eq 1 -and $relatedAfterNext[0] -eq $nextProductCode) -Details "count=$($relatedAfterNext.Count); products=$($relatedAfterNext -join ', ')"

    # Build and install a second package with the same version and payload. Its
    # new ProductCode must replace the first registration, not coexist with it.
    # INSTALLFOLDER is left out: the upgrade must find the custom folder itself,
    # and the payload comparison below reads that folder.
    Invoke-MsiExec -Description 'Same-version rebuilt MSI upgrade' -Arguments @(
        '/i', $nextRebuildMsi,
        '/qn',
        '/l*v', (Join-Path $runRoot 'same-version-rebuild-upgrade.log')
    )
    $relatedAfterRebuild = @(Get-RelatedProductCodes -UpgradeCode $openDocViewerUpgradeCode)
    Assert-Test -Results $results -Name 'Same-version rebuild leaves exactly one registered product' -Condition ($relatedAfterRebuild.Count -eq 1 -and $relatedAfterRebuild[0] -eq $nextRebuildProductCode) -Details "count=$($relatedAfterRebuild.Count); products=$($relatedAfterRebuild -join ', '); previous=$nextProductCode; rebuilt=$nextRebuildProductCode"
    Assert-AdministratorFiles -Results $results -States $adminStates -Name 'Same-version rebuild preserves administrator files'

    $upgradedMap = Get-PayloadMap -PayloadRoot $installRoot
    $upgradeComparison = Compare-PayloadMaps -Expected $nextMap -Actual $upgradedMap -Rules $rules -ShippedPaths $shippedPaths -ExcludeAdminFiles
    Write-PayloadDifferences -Comparison $upgradeComparison
    Assert-Test -Results $results -Name 'Upgrade matches next zip outside administrator files' -Condition $upgradeComparison.Passed -Details "expected=$($upgradeComparison.ExpectedCount); actual=$($upgradeComparison.ActualCount); missing=$($upgradeComparison.Missing.Count); extra=$($upgradeComparison.Extra.Count); mismatching=$($upgradeComparison.Mismatching.Count)"

    $oldOnlyPaths = @($currentMap.Keys | Where-Object { -not $nextMap.ContainsKey($_) } | Sort-Object)
    $remainingOldOnly = @($oldOnlyPaths | Where-Object {
        Test-Path -LiteralPath (Join-Path $installRoot ($_.Replace('/', '\')))
    })
    Assert-Test -Results $results -Name 'Upgrade removes files only in current zip' -Condition ($remainingOldOnly.Count -eq 0) -Details "old-only=$($oldOnlyPaths.Count); remaining=$($remainingOldOnly.Count)$(if ($remainingOldOnly.Count -gt 0) { ': ' + ($remainingOldOnly -join ', ') })"

    Invoke-MsiExec -Description 'Repair upgraded MSI' -Arguments @(
        '/fa', $nextRebuildMsi,
        '/qn',
        '/l*v', (Join-Path $runRoot 'next-repair.log')
    )
    Assert-AdministratorFiles -Results $results -States $adminStates -Name 'Repair preserves administrator files'

    Invoke-MsiExec -Description 'Uninstall upgraded MSI' -Arguments @(
        '/x', $nextRebuildMsi,
        '/qn',
        '/l*v', (Join-Path $runRoot 'next-uninstall.log')
    )
    Assert-AdministratorFiles -Results $results -States $adminStates -Name 'Uninstall preserves administrator files'

    $remainingMap = Get-PayloadMap -PayloadRoot $installRoot
    $remainingApplicationFiles = @($remainingMap.Keys | Where-Object {
        -not (Test-AdminOwnedPath -RelativePath $_ -Rules $rules -ShippedPaths $shippedPaths)
    } | Sort-Object)
    Assert-Test -Results $results -Name 'Uninstall removes all non-administrator files' -Condition ($remainingApplicationFiles.Count -eq 0) -Details "remaining=$($remainingApplicationFiles.Count)$(if ($remainingApplicationFiles.Count -gt 0) { ': ' + ($remainingApplicationFiles -join ', ') })"
}
catch {
    $testFailed = $true
    $failureMessage = $_.Exception.Message
    Write-Host "FAIL: $failureMessage"
}
finally {
    try {
        $removedProducts = @(Remove-AddedProducts -UpgradeCode $openDocViewerUpgradeCode -ProductsBefore $relatedBeforeRun -LogDirectory $runRoot -InstallMayBeRunning:$testFailed)
        if ($removedProducts.Count -gt 0) {
            Add-TestResult -Results $results -Name 'Finally uninstall' -Passed $true -Details "Installed test product removed: $($removedProducts -join ', ')"
        }
    }
    catch {
        $testFailed = $true
        if ([string]::IsNullOrEmpty($failureMessage)) {
            $failureMessage = $_.Exception.Message
        }
        Add-TestResult -Results $results -Name 'Finally uninstall' -Passed $false -Details $_.Exception.Message
    }

    try {
        $relatedAfterCleanup = @(Get-RelatedProductCodes -UpgradeCode $openDocViewerUpgradeCode)
        $noRelatedProductRemains = $relatedAfterCleanup.Count -eq 0
        Add-TestResult -Results $results -Name 'No related product remains after cleanup' -Passed $noRelatedProductRemains -Details "count=$($relatedAfterCleanup.Count); products=$($relatedAfterCleanup -join ', ')"
        if (-not $noRelatedProductRemains) {
            $testFailed = $true
            if ([string]::IsNullOrEmpty($failureMessage)) {
                $failureMessage = "Related product(s) remain registered after cleanup: $($relatedAfterCleanup -join ', ')."
            }
        }
    }
    catch {
        $testFailed = $true
        if ([string]::IsNullOrEmpty($failureMessage)) {
            $failureMessage = $_.Exception.Message
        }
        Add-TestResult -Results $results -Name 'No related product remains after cleanup' -Passed $false -Details $_.Exception.Message
    }
}

Write-Host "Test run directory and msiexec logs: $runRoot"
Write-ResultTable -Results $results
if ($testFailed) {
    Write-Host "Upgrade test FAILED: $failureMessage"
    exit 1
}

Write-Host 'Upgrade test PASSED.'
exit 0
