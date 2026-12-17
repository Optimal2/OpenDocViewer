# File: scripts/run-standalone-installer-tests.ps1
<#
.SYNOPSIS
Runs scripts/test-standalone-installer.Tests.ps1 with Pester and reports the result as an exit code.

.DESCRIPTION
Used by scripts/test-standalone-installer.test.mjs and by CI. Installs nothing. Exit code 0 only
when Pester 5 or later is available, at least one test ran and none failed. Set
ODV_TEST_REAL_MSIEXEC=1 on Windows to include the test that starts the real msiexec; it shows
the Windows Installer help dialog for about 20 seconds.
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$pester = Get-Module -ListAvailable -Name Pester |
  Where-Object { $_.Version -ge [version]'5.0.0' } |
  Sort-Object Version -Descending |
  Select-Object -First 1
if (-not $pester) {
  Write-Host 'INSTALLER-TESTS cannot run: Pester 5 or later is not installed.'
  exit 2
}
Import-Module $pester.Path -Force

$configuration = New-PesterConfiguration
$configuration.Run.Path = Join-Path $PSScriptRoot 'test-standalone-installer.Tests.ps1'
$configuration.Run.PassThru = $true
$configuration.Output.Verbosity = 'Detailed'
$configuration.TestResult.Enabled = $false

$result = Invoke-Pester -Configuration $configuration
Write-Host "INSTALLER-TESTS passed=$($result.PassedCount) failed=$($result.FailedCount) skipped=$($result.SkippedCount) pester=$($pester.Version)"
if ($env:ODV_TEST_REAL_MSIEXEC -eq '1' -and $result.SkippedCount -gt 0) {
  Write-Host 'INSTALLER-TESTS the real msiexec test was requested but did not run.'
  exit 1
}
if ($result.FailedCount -gt 0 -or $result.PassedCount -eq 0 -or $result.Result -ne 'Passed') { exit 1 }
exit 0
