# File: scripts/run-omp-script-tests.ps1
<#
.SYNOPSIS
Runs every Pester test file under scripts/omp and reports the result as an exit code.

.DESCRIPTION
Used by scripts/omp-script-tests.test.mjs (part of `npx vitest run`, which
scripts/local-ci.ps1 runs as its unit-test step). Exit code 0 only when Pester 5
or later is available, at least one *.Tests.ps1 file was found, at least one
test ran and none failed. A gate that cannot run must not read as passing.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$pester = Get-Module -ListAvailable -Name Pester |
  Where-Object { $_.Version -ge [version]'5.0.0' } |
  Sort-Object Version -Descending |
  Select-Object -First 1
if (-not $pester) {
  Write-Host 'OMP-SCRIPT-TESTS cannot run: Pester 5 or later is not installed.'
  exit 2
}
Import-Module $pester.Path -Force

$testDirectory = Join-Path $PSScriptRoot 'omp'
$testFiles = @(Get-ChildItem -LiteralPath $testDirectory -Filter '*.Tests.ps1' -File |
  Sort-Object Name |
  ForEach-Object { $_.FullName })
if ($testFiles.Count -eq 0) {
  Write-Host "OMP-SCRIPT-TESTS cannot run: no *.Tests.ps1 files were found under $testDirectory."
  exit 2
}

$configuration = New-PesterConfiguration
$configuration.Run.Path = $testFiles
$configuration.Run.PassThru = $true
$configuration.Output.Verbosity = 'Detailed'
$configuration.TestResult.Enabled = $false

$result = Invoke-Pester -Configuration $configuration
Write-Host "OMP-SCRIPT-TESTS passed=$($result.PassedCount) failed=$($result.FailedCount) skipped=$($result.SkippedCount) pester=$($pester.Version)"
if ($result.FailedCount -gt 0 -or $result.PassedCount -eq 0 -or $result.Result -ne 'Passed') { exit 1 }
exit 0
