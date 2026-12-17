#requires -Version 5.1
# Shadow both native commands in this script's scope. Never run the real adapter or Vitest.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-ci-vitest.ps1')
$scratch = if ($env:AO_JOB_SCRATCH) { $env:AO_JOB_SCRATCH } else { [IO.Path]::GetTempPath() }
$work = Join-Path $scratch "vitest contract $([guid]::NewGuid())"
$savedAdapter = $env:LOCAL_CI_OFFLOAD
$savedActions = $env:GITHUB_ACTIONS

function python {
    param($adapter, $repo, $dest)
    $calls.Adapter++
    if ($adapter -ne 'fake adapter.py' -or $repo -ne $work -or !(Test-Path -LiteralPath $dest)) {
        throw 'Unexpected adapter arguments.'
    }
    $global:LASTEXITCODE = $code
    if ($code -ne 0) { return }
    Set-Content -LiteralPath (Join-Path $dest 'offload.json') -Value $manifest
    if ($case -eq 'no-report') { return }
    $folder = New-Item -ItemType Directory -Path (Join-Path $dest 'offload')
    $skip = if ($case -eq 'empty') { '' } else { '<skipped/>' }
    $xml = "<testsuites tests='3'><testsuite name='a file.test.js'><testcase/><testcase>$skip</testcase></testsuite><testsuite name='b.test.js'><testcase>$skip</testcase></testsuite></testsuites>"
    if ($case -eq 'zero') { $xml = '<testsuites tests="0"/>' }
    Set-Content -LiteralPath (Join-Path $folder.FullName 'vitest.xml') -Value $xml
}

function npx {
    $calls.Local++
    $calls.Args = $args
    $global:LASTEXITCODE = 0
    if ($case -eq 'local-failure') { $global:LASTEXITCODE = 1 }
    if ($case -eq 'missing-local') { return }
    $rows = @(@{ name = (Join-Path $work 'a file.test.js'); assertionResults = @(1,2) })
    if ($case -ne 'partial') { $rows += @{ name = (Join-Path $work 'b.test.js'); assertionResults = @(1) } }
    @{ numTotalTests = 3; testResults = $rows } | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $report
}

function Test-Case {
    param($case, $code = 0, $manifest = '{"files":["a file.test.js","b.test.js"]}', [switch]$Red)
    $env:LOCAL_CI_OFFLOAD = if ($case -eq 'absent') { $null } else { 'fake adapter.py' }
    $env:GITHUB_ACTIONS = if ($case -eq 'actions') { 'true' } else { $null }
    $calls = @{ Adapter = 0; Local = 0 }
    $report = Join-Path $work "$case.json"
    $failed = $false
    try { $result = Invoke-VitestRun $work (Join-Path $work $case) $report 6>$null }
    catch { if (!$Red) { throw }; $failed = $true }
    if ($calls.Adapter -ne [int]($case -notin 'absent','actions') -or $failed -ne [bool]$Red) {
        throw "Wrong adapter call count or verdict for $case."
    }
    if ($Red) {
        if ($calls.Local -and $case -notin 'partial','missing-local','local-failure') { throw "Unexpected fallback for $case." }
        return
    }
    if ($case -eq 'empty') {
        if ($calls.Local -or $result.Passed -ne 3) { throw 'Expected remote only.' }
        return
    }
    $expected = @('vitest','run')
    if ($case -eq 'remainder') {
        $expected += 'a file.test.js','b.test.js'
        if ($result.Passed -ne 1 -or $result.LocalTotal -ne 3) { throw 'Wrong split counts.' }
    }
    elseif ($null -ne $result) { throw "Expected full local suite for $case." }
    $expected += '--reporter=default','--reporter=json',"--outputFile=$report"
    if ($calls.Local -ne 1 -or ($calls.Args -join '|') -cne ($expected -join '|')) { throw "Wrong Vitest arguments for $case." }
}

try {
    $null = New-Item -ItemType Directory -Path $work
    $null = New-Item -ItemType File -Path (Join-Path $work 'a file.test.js'),(Join-Path $work 'b.test.js')
    Test-Case absent
    Test-Case actions
    Test-Case remainder
    Test-Case empty -manifest '{"files":[]}'
    Test-Case fallback 3
    Test-Case lost 4 -Red
    Test-Case failure 1 -Red
    Test-Case malformed -manifest '{' -Red
    Test-Case invalid -manifest '{"files":null}' -Red
    Test-Case unknown -manifest '{"files":["a file.test.js","z.test.js"]}' -Red
    Test-Case duplicate -manifest '{"files":["a file.test.js","a file.test.js"]}' -Red
    Test-Case omitted -manifest '{"files":[]}' -Red
    foreach ($name in 'zero','no-report','partial','missing-local','local-failure') { Test-Case $name -Red }
}
finally {
    $env:LOCAL_CI_OFFLOAD = $savedAdapter
    $env:GITHUB_ACTIONS = $savedActions
    Remove-Item -LiteralPath $work -Recurse -Force
}
Write-Host 'Vitest offload contract passed.'
exit 0
