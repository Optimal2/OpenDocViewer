#requires -Version 5.1
<#
.SYNOPSIS
    Local pre-push CI gate for the OpenDocViewer repository.

.DESCRIPTION
    This is a public repository; CI runs automatically on push, but still run
    locally before pushing to catch build breaks, test failures, module SQL
    import failures and version lockstep issues.

    Steps:
      1. Build the web application: npm run build
      2. Run the Vitest suite: npx vitest run (with a JSON report for the count)
      3. Validate module definitions: check embedded SQL freshness, run the
         OMP-MODULE-SQL-CONFIG-OWNERSHIP import guard with its self-test, and
         prove that the import step rejects a forbidden embedded SQL write
      4. Validate version lockstep: scripts/omp/validate-component-versions.ps1
         (run with -Strict, so Check 15 - shared-script drift against the
         OpenModulePlatform checkout - fails when it cannot run)
      5. Verify generated agent documentation is fresh: npm run doc:agent,
         then fail unless scripts/verify-agent-docs-fresh.mjs finds docs-agent
         identical in the working tree, the index and HEAD (shared with CI)

    Exit code 0 if all steps pass, 1 if any fail.

.PARAMETER BaseCommit
    Git ref the version validator diffs against. Defaults to origin/main;
    pass another ref when the default branch is named differently or the
    remote-tracking ref is stale and you want to compare against a fresh one.

.PARAMETER PlatformRepositoryRoot
    OpenModulePlatform checkout for the build environment, module definition
    validators and Check 15. Resolved through scripts/omp/resolve-platform-root.ps1:
    this parameter, then $env:OMP_PLATFORM_ROOT, then $env:OpenModulePlatformRoot,
    then a sibling folder named OpenModulePlatform. A missing checkout or
    conflicting environment roots fail the gate.

.PARAMETER AllowUnverifiedSharedScripts
    Run Check 15 without -Strict. The module definition validators still
    require the checkout.

.EXAMPLE
    $env:OMP_PLATFORM_ROOT = '<workspace>\OpenModulePlatform'
    .\scripts\local-ci.ps1
#>
[CmdletBinding()]
param(
    [string]$BaseCommit = 'origin/main',

    [string]$PlatformRepositoryRoot = '',

    [switch]$AllowUnverifiedSharedScripts
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $PSScriptRoot
$Validator = Join-Path (Join-Path (Join-Path $RepoRoot 'scripts') 'omp') 'validate-component-versions.ps1'

# --- Local-ci telemetry (best-effort; never changes the gate's exit code) ----
# One compact JSONL line per run under
# %APPDATA%\@private\ai-orchestrator\local-ci-telemetry\OpenDocViewer.jsonl.
# The test count adds remote passes to local JSON numTotalTests. When a local
# report is missing or unreadable the count stays $null with an explicit
# reason, never 0. No TRX file is produced here, so the helper's TRX counter
# path and the 'unreadable-trx' status do not apply.
$localCiTimer = [System.Diagnostics.Stopwatch]::StartNew()
$buildDurationMs = $null
$telemetryTestStatus = 'not-run'
$telemetryTestCount = $null
$telemetrySkipReason = 'test step did not run'
$telemetryHelperPath = Join-Path (Join-Path $RepoRoot 'scripts') 'local-ci-telemetry.ps1'
if (Test-Path -LiteralPath $telemetryHelperPath -PathType Leaf) {
    try {
        . $telemetryHelperPath
    }
    catch {
        Write-Warning "Local-ci telemetry helper for OpenDocViewer could not be loaded: $($_.Exception.Message)"
    }
}
else {
    Write-Warning 'Local-ci telemetry helper not found (scripts\local-ci-telemetry.ps1); this run writes no telemetry.'
}

$overallSuccess = $true

function Write-StepResult {
    param(
        [string]$StepName,
        [bool]$Passed
    )
    if ($Passed) {
        Write-Host "PASS: $StepName" -ForegroundColor Green
    }
    else {
        Write-Host "FAIL: $StepName" -ForegroundColor Red
    }
}

try {
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "OpenDocViewer Local CI Gate" -ForegroundColor Cyan
    Write-Host "Repository root: $RepoRoot" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""

    $PlatformRepositoryRoot = & (Join-Path $PSScriptRoot 'omp/resolve-platform-root.ps1') `
        -RepositoryRoot $RepoRoot -PlatformRepositoryRoot $PlatformRepositoryRoot

    # --- Step 1: Build web app -------------------------------------------------
    $buildPassed = $false
    $buildStopwatch = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        Write-Host "[1/5] Building web application: npm run build" -ForegroundColor Cyan
        $savedPlatformRoot = $env:OpenModulePlatformRoot
        Push-Location $RepoRoot
        try {
            $env:OpenModulePlatformRoot = $PlatformRepositoryRoot
            # npm.cmd sets $LASTEXITCODE, but reset it first so a stale value
            # from an earlier native call can never be mistaken for the build
            # verdict if npm itself fails to launch.
            $global:LASTEXITCODE = 0
            & npm run build
            if ($LASTEXITCODE -eq 0) {
                $buildPassed = $true
            }
        }
        finally {
            $env:OpenModulePlatformRoot = $savedPlatformRoot
            Pop-Location
        }
    }
    catch {
        Write-Host "Build step threw an exception: $_" -ForegroundColor Red
        $buildPassed = $false
    }
    $buildStopwatch.Stop()
    $buildDurationMs = $buildStopwatch.ElapsedMilliseconds
    Write-StepResult -StepName "Build" -Passed $buildPassed
    if (-not $buildPassed) { $overallSuccess = $false }
    Write-Host ""

    # --- Step 2: Unit tests ----------------------------------------------------
    $testTimer = [Diagnostics.Stopwatch]::StartNew()
    $testPassed = $false
    $scratch = if ($env:AO_JOB_SCRATCH) { $env:AO_JOB_SCRATCH } else { [IO.Path]::GetTempPath() }
    $results = Join-Path $scratch "odv-local-ci-vitest-$([guid]::NewGuid())"
    $testReportPath = "$results.json"
    try {
        Write-Host "[2/5] Running unit tests: npx vitest run" -ForegroundColor Cyan
        Push-Location $RepoRoot
        try {
            . (Join-Path $PSScriptRoot 'local-ci-vitest.ps1')
            if ($env:LOCAL_CI_OFFLOAD -and $null -eq $env:GITHUB_ACTIONS) {
                $global:LASTEXITCODE = $null
                & (Join-Path $PSScriptRoot 'test-local-ci-offload.ps1')
                if ($LASTEXITCODE -ne 0) { throw 'Vitest offload contract test failed.' }
            }
            $plan = Invoke-VitestRun $RepoRoot $results $testReportPath
            $testPassed = $LASTEXITCODE -eq 0
        }
        finally {
            Pop-Location
        }
        $telemetryTestStatus = if ($testPassed) { 'passed' } else { 'failed' }

        if ($null -ne $plan) {
            $telemetryTestCount = $plan.Passed
            $telemetrySkipReason = ''
            if ($plan.Files.Count) { $telemetryTestCount += $plan.LocalTotal }
        }
        elseif (Test-Path -LiteralPath $testReportPath -PathType Leaf) {
            try {
                $testReport = Get-Content -LiteralPath $testReportPath -Raw | ConvertFrom-Json
                $reportedTotal = [int]$testReport.numTotalTests
                if ($reportedTotal -gt 0) {
                    $telemetryTestCount = $reportedTotal
                    $telemetrySkipReason = ''
                }
                else {
                    $telemetrySkipReason = 'vitest JSON report contained no tests'
                }
            }
            catch {
                $telemetrySkipReason = "vitest JSON report unreadable: $($_.Exception.Message)"
            }
        }
        else {
            $telemetrySkipReason = 'vitest JSON report was not written'
        }
    }
    catch {
        Write-Host "Test step threw an exception: $_" -ForegroundColor Red
        $testPassed = $false
        $telemetryTestStatus = 'failed'
        $telemetrySkipReason = "test step threw: $($_.Exception.Message)"
    }
    finally {
        Write-Host "Vitest step duration: $($testTimer.Elapsed)"
        if (Test-Path -LiteralPath $results -PathType Container) {
            Remove-Item -LiteralPath $results -Force -Recurse -ErrorAction SilentlyContinue
        }
        if (Test-Path -LiteralPath $testReportPath -PathType Leaf) {
            Remove-Item -LiteralPath $testReportPath -Force -ErrorAction SilentlyContinue
        }
    }
    Write-StepResult -StepName "Unit tests" -Passed $testPassed
    if (-not $testPassed) { $overallSuccess = $false }
    Write-Host ""

    # --- Step 3: Validate module definitions -----------------------------------
    $moduleDefinitionsPassed = $false
    try {
        Write-Host "[3/5] Validating module definitions" -ForegroundColor Cyan
        & (Join-Path $PSScriptRoot 'validate-module-sql-import.ps1') -RepositoryRoot $RepoRoot -PlatformRepositoryRoot $PlatformRepositoryRoot
        $global:LASTEXITCODE = 0
        & (Join-Path $PSScriptRoot 'omp/test-module-sql-import.ps1') -PlatformRepositoryRoot $PlatformRepositoryRoot
        if ($LASTEXITCODE -ne 0) {
            throw "Module SQL import regression test exited with code $LASTEXITCODE."
        }
        $moduleDefinitionsPassed = $true
    }
    catch {
        Write-Host "Module definition validation failed: $_" -ForegroundColor Red
    }
    Write-StepResult -StepName "Validate module definitions" -Passed $moduleDefinitionsPassed
    if (-not $moduleDefinitionsPassed) { $overallSuccess = $false }
    Write-Host ""

    # --- Step 4: Validate component versions -----------------------------------
    $validatePassed = $false
    # The exception is scoped to this step: an ambient OMP_ALLOW_MISSING_PLATFORM
    # from the caller's session is cleared, and the previous value is restored in
    # finally so it never leaks into later steps of this process.
    $savedAllowMissingPlatform = $env:OMP_ALLOW_MISSING_PLATFORM
    try {
        Write-Host "[4/5] Validating component version lockstep" -ForegroundColor Cyan
        if (-not (Test-Path $Validator)) {
            throw "Validator script not found: $Validator"
        }
        # The validator ends with an explicit 'exit 0' / 'exit 1', so
        # $LASTEXITCODE reflects its verdict rather than that of the last
        # native git call it made internally. Reset it first so a stale value
        # from an earlier step can never be mistaken for a validator result.
        if ($AllowUnverifiedSharedScripts) {
            Write-Warning 'Check 15 runs without -Strict (-AllowUnverifiedSharedScripts).'
            $env:OMP_ALLOW_MISSING_PLATFORM = '1'
        }
        else {
            $env:OMP_ALLOW_MISSING_PLATFORM = $null
        }
        $global:LASTEXITCODE = 0
        & $Validator -BaseCommit $BaseCommit -Strict:(-not $AllowUnverifiedSharedScripts) -PlatformRepositoryRoot $PlatformRepositoryRoot
        if ($LASTEXITCODE -eq 0) {
            $validatePassed = $true
        }
    }
    catch {
        Write-Host "Validation step threw an exception: $_" -ForegroundColor Red
        $validatePassed = $false
    }
    finally {
        $env:OMP_ALLOW_MISSING_PLATFORM = $savedAllowMissingPlatform
    }
    Write-StepResult -StepName "Validate component versions" -Passed $validatePassed
    if (-not $validatePassed) { $overallSuccess = $false }
    Write-Host ""

    # --- Step 5: Agent documentation freshness ---------------------------------
    # The shared generator first checks the known JSDoc exclusions against both
    # path separator forms, then regenerates docs-agent (as in agent-docs.yml).
    # The comparison is scripts/verify-agent-docs-fresh.mjs, the same script
    # agent-docs.yml runs: docs-agent in the working tree and the index must
    # equal HEAD, and no untracked (or gitignored) file may exist there, so a
    # staged change cannot move the comparison base as `git diff` let it.
    # Staged or untracked files outside docs-agent are not considered.
    # The generator enforces scripts/agent-docs-environment.json, the pin CI
    # reads too: AgentDocMap revision and installed dependencies must match,
    # the collation is forced to the pinned locale and verified, and Node runs
    # at the pinned version. Unlike CI, an ambient Node of another version is
    # tolerated: the generator prints a NOTE and runs AgentDocMap with the
    # pinned binary (ODV_AGENT_DOCS_NODE, fnm or nvm), and fails with an
    # install hint when none is found. AGENTDOCMAP_ROOT can select the tool in
    # a worktree; a checkout at another commit is not an error, the generator
    # runs the pinned commit from a temporary worktree of it instead.
    $agentDocsPassed = $false
    try {
        Write-Host "[5/5] Verifying generated agent documentation is fresh" -ForegroundColor Cyan
        Push-Location $RepoRoot
        try {
            & npm run doc:agent
            if ($LASTEXITCODE -ne 0) {
                throw "npm run doc:agent exited with code $LASTEXITCODE"
            }
            # Capture the gate's stderr so the message below can name the
            # specific cause (stale docs-agent vs. sparse-checkout vs. manual
            # index flag vs. path resolution). The gate prints its reason to
            # stderr; stdout stays empty on failure. We ALSO echo the captured
            # output to the console on both branches: on failure so the drift
            # list, status-letter legend, and the cause-specific match are
            # visible above the remedy line, and on success so the operator
            # sees the gate's own "is fresh" confirmation instead of this step
            # silently going green. 2>&1 can mix ErrorRecord objects into the
            # captured array; render them as their text so the console never
            # prints PowerShell object noise.
            $global:LASTEXITCODE = 0
            $agentDocsOutput = & node scripts/verify-agent-docs-fresh.mjs 2>&1
            $agentDocsExit = $global:LASTEXITCODE
            foreach ($line in @($agentDocsOutput)) {
                if ($null -eq $line) { continue }
                if ($line -is [System.Management.Automation.ErrorRecord]) {
                    Write-Host $line.ToString()
                }
                else {
                    Write-Host $line
                }
            }
            if ($agentDocsExit -eq 0) {
                $agentDocsPassed = $true
            }
            else {
                # Pick the message that actually applies. The gate throws
                # specific text for each cause, so the substring match is
                # safe and never false-positives on a stale-docs-agent run.
                $remedy = $null
                if ($agentDocsOutput -match '(?m)^\s*Failed to run git\b|^\s*git .* exited with code\b|^\s*Failed to run git\b') {
                    $remedy = "docs-agent gate could not run a git query (see gate output above). Resolve the git error before re-running."
                }
                elseif ($agentDocsOutput -match '(?s)cone sparse-checkout') {
                    $remedy = "docs-agent is hidden by a cone sparse-checkout. Edit .git/info/sparse-checkout (or run 'git sparse-checkout reapply') so docs-agent is materialised, then re-run."
                }
                elseif ($agentDocsOutput -match '(?s)skip-worktree or assume-unchanged') {
                    $remedy = "docs-agent has a manual --skip-worktree / --assume-unchanged index bit. Clear it with 'git update-index --no-skip-worktree -- <file>' and 'git update-index --no-assume-unchanged -- <file>' for the listed files, then re-run."
                }
                elseif ($agentDocsOutput -match '(?s)is stale:') {
                    $remedy = "docs-agent is stale or has staged/untracked files (see gate output above). Run 'npm run doc:agent', 'git add docs-agent' and commit the result."
                }
                else {
                    $remedy = "docs-agent gate failed for an unknown reason (see gate output above). Re-read the gate's stderr before re-running."
                }
                Write-Host $remedy -ForegroundColor Red
            }
        }
        finally {
            Pop-Location
        }
    }
    catch {
        Write-Host "Agent documentation freshness step threw an exception: $_" -ForegroundColor Red
        $agentDocsPassed = $false
    }
    Write-StepResult -StepName "Agent documentation freshness" -Passed $agentDocsPassed
    if (-not $agentDocsPassed) { $overallSuccess = $false }
    Write-Host ""

    # --- Telemetry: one compact JSONL line per run. Written AFTER the gate
    # result is decided, in its own try/catch: a failure here is a visible
    # Write-Warning and can never change the exit code. ---
    $localCiTimer.Stop()
    $telemetryStatus = if ($overallSuccess) { 'pass' } else { 'fail' }
    try {
        if (Get-Command Write-LocalCiTelemetry -ErrorAction SilentlyContinue) {
            Write-LocalCiTelemetry -Repo 'OpenDocViewer' -RepositoryRoot $RepoRoot -Status $telemetryStatus -DurationMs $localCiTimer.ElapsedMilliseconds -BuildDurationMs $buildDurationMs -TestStatus $telemetryTestStatus -TestCount $telemetryTestCount -TestSkipReason $telemetrySkipReason
        }
    }
    catch {
        $telemetryTarget = '(unknown: APPDATA not set)'
        if (-not [string]::IsNullOrWhiteSpace($env:APPDATA)) {
            $telemetryTarget = Join-Path $env:APPDATA '@private\ai-orchestrator\local-ci-telemetry\OpenDocViewer.jsonl'
        }
        Write-Warning "Local-ci telemetry failed for OpenDocViewer (target: $telemetryTarget): $($_.Exception.Message)"
    }

    # --- Summary ---------------------------------------------------------------
    Write-Host "========================================" -ForegroundColor Cyan
    if ($overallSuccess) {
        Write-Host "LOCAL CI PASSED" -ForegroundColor Green
        Write-Host "========================================" -ForegroundColor Cyan
        exit 0
    }
    else {
        Write-Host "LOCAL CI FAILED" -ForegroundColor Red
        Write-Host "========================================" -ForegroundColor Cyan
        exit 1
    }
}
catch {
    Write-Host "Unexpected error in local-ci.ps1: $_" -ForegroundColor Red
    exit 1
}
