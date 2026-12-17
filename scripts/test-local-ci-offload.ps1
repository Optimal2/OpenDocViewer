#requires -Version 5.1
# Shadow both native commands in this script's scope. Never run the real adapter or Vitest.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-ci-vitest.ps1')
$scratch = if ($env:AO_JOB_SCRATCH) { $env:AO_JOB_SCRATCH } else { [IO.Path]::GetTempPath() }
$work = Join-Path $scratch "vitest contract $([guid]::NewGuid())"
$savedAdapter = $env:LOCAL_CI_OFFLOAD
$savedActions = $env:GITHUB_ACTIONS

function Invoke-OffloadContract {
    $calls.Contract++
    $global:LASTEXITCODE = [int]($case -eq 'contract')
}

function python {
    param($adapter, $repo, $dest)
    $calls.Adapter++
    if ($adapter -ne 'fake adapter.py' -or $repo -ne $work -or !(Test-Path -LiteralPath $dest)) {
        throw 'Unexpected adapter arguments.'
    }
    $global:LASTEXITCODE = $code
    if ($code -ne 0) { return }
    Set-Content -LiteralPath (Join-Path $dest 'offload.json') -Value $manifest
    $folder = New-Item -ItemType Directory -Path (Join-Path $dest 'offload')
    if ($case -eq 'no-report') { return }
    $skip = if ($case -in 'empty','missing-suite') { '' } else { '<skipped/>' }
    $xml = "<testsuites tests='3'><testsuite name='a file.test.js'><testcase/><testcase>$skip</testcase></testsuite><testsuite name='b.test.js'><testcase>$skip</testcase></testsuite></testsuites>"
    switch ($case) {
        zero { $xml = '<testsuites tests="0"/>' }
        mismatch { $xml = $xml.Replace("tests='3'", "tests='4'") }
        duplicate-suite { $xml = $xml.Replace("tests='3'", "tests='4'").Replace('</testsuites>',"<testsuite name='b.test.js'><testcase><skipped/></testcase></testsuite></testsuites>") }
        failure-node { $xml = $xml.Replace('<testcase/>','<testcase><failure/></testcase>') }
        error-node { $xml = $xml.Replace('<testcase/>','<testcase><error/></testcase>') }
        empty-suite { $xml = $xml.Replace('</testsuites>',"<testsuite name='nested/c.test.js'/></testsuites>") }
        nested { $xml = $xml.Replace("tests='3'", "tests='4'").Replace('</testsuites>',"<testsuite name='nested/c.test.js'><testcase/></testsuite></testsuites>") }
        missing-file { $xml = $xml.Replace('b.test.js','z.test.js') }
        two-reports {
            $other = New-Item -ItemType Directory -Path (Join-Path $folder.FullName 'other')
            Set-Content -LiteralPath (Join-Path $other.FullName 'vitest.xml') -Value $xml
        }
    }
    Set-Content -LiteralPath (Join-Path $folder.FullName 'vitest.xml') -Value $xml
}

function npx {
    $global:LASTEXITCODE = 0
    if ($args[1] -eq 'list') {
        $calls.List++
        if (($args -join ' ') -cne 'vitest list --filesOnly') { throw 'Wrong inventory command.' }
        if ($case -eq 'list-error') { $global:LASTEXITCODE = 1 }
        if ($case -eq 'list-empty') { return }
        'a file.test.js'
        if ($case -ne 'missing-file') { 'b.test.js' }
        if ($case -in 'nested','missing-suite','empty-suite','missing-split') { 'nested\c.test.js' }
        if ($case -eq 'wrong-case') { 'B.test.js' }
        return
    }
    $calls.Local++
    $calls.Args = $args
    if ($case -in 'local-failure','plain-failure') { $global:LASTEXITCODE = 1 }
    if ($case -in 'missing-local','plain-missing') { return }
    if ($case -eq 'plain-unreadable') { Set-Content -LiteralPath $report -Value '{'; return }
    $rows = @(@{ name = (Join-Path $work 'a file.test.js'); assertionResults = @(1,2) })
    if ($case -ne 'partial') { $rows += @{ name = (Join-Path $work 'b.test.js'); assertionResults = @(1) } }
    if ($case -eq 'short') { $rows[0].assertionResults = @(1) }
    if ($case -eq 'double') { $rows += $rows[0] }
    $count = if ($case -in 'local-zero','plain-zero') { 0 } else { 3 }
    @{ numTotalTests = $count; testResults = $rows } | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $report
}

function Test-Case {
    param($case, $code = 0, $manifest = '{"files":["a file.test.js","b.test.js"]}', $reject = '', $reason = '')
    $plain = $case -eq 'absent' -or $case -like 'plain-*'
    $env:LOCAL_CI_OFFLOAD = if ($plain) { $null } else { 'fake adapter.py' }
    $env:GITHUB_ACTIONS = if ($case -eq 'actions') { 'true' } else { $null }
    $calls = @{ Contract = 0; Adapter = 0; List = 0; Local = 0 }
    $report = Join-Path $work "$case.json"
    $errorText = ''
    try { $result = Invoke-VitestStep $work (Join-Path $work $case) $report 6>$null }
    catch { $errorText = $_.Exception.Message }
    $enabled = !$plain -and $case -ne 'actions'
    if ($calls.Contract -ne [int]$enabled -or $calls.Adapter -ne [int]($enabled -and $case -ne 'contract')) {
        throw "Wrong preflight for $case."
    }
    if ($reject) {
        if (!$errorText -or $errorText -notlike "*$reject*") { throw "$case expected $reject, got '$errorText'." }
        if ($calls.Local -and $case -notin 'partial','short','double','local-zero','missing-local','local-failure') { throw "Unexpected fallback for $case." }
        return
    }
    if ($errorText) { throw "$case failed: $errorText" }
    if ($calls.List -ne [int]($enabled -and !$code) -or $result.Passed -ne ($case -ne 'plain-failure')) { throw "Wrong discovery or status for $case." }
    if ($reason) {
        if ($null -ne $result.CountedTests -or $result.SkipReason -notlike "$reason*") { throw "Wrong telemetry for $case." }
        return
    }
    $count = switch ($case) { remainder { 4 } nested { 5 } default { 3 } }
    if ($result.CountedTests -ne $count -or $result.SkipReason) { throw "Wrong count for $case." }
    if ($case -eq 'empty') {
        if ($calls.Local) { throw 'Expected remote only.' }
        return
    }
    $expected = @('vitest','run')
    if ($case -in 'remainder','nested') {
        $expected += 'a file.test.js','b.test.js'
    }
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
    Test-Case nested
    Test-Case plain-failure
    Test-Case plain-zero -reason 'vitest JSON report contained no tests'
    Test-Case plain-missing -reason 'vitest JSON report was not written'
    Test-Case plain-unreadable -reason 'vitest JSON report unreadable'
    Test-Case contract -reject 'contract test failed'
    Test-Case lost 4 -reject 'adapter exited with code 4'
    Test-Case failure 1 -reject 'adapter exited with code 1'
    Test-Case malformed -manifest '{' -reject '*'
    Test-Case wrapped -manifest '[{"files":["a file.test.js","b.test.js"]}]' -reject 'Expected a files array'
    Test-Case extra -manifest '{"files":[],"other":1}' -reject 'Expected a files array'
    Test-Case casing -manifest '{"Files":[]}' -reject 'Expected a files array'
    Test-Case scalar -manifest '{"files":"a file.test.js"}' -reject 'Expected a files array'
    Test-Case invalid -manifest '{"files":null}' -reject 'Expected a files array'
    Test-Case unknown -manifest '{"files":["a file.test.js","z.test.js"]}' -reject 'Unknown skipped suite'
    Test-Case missing-file -manifest '{"files":["a file.test.js","z.test.js"]}' -reject 'Missing test file'
    Test-Case duplicate -manifest '{"files":["a file.test.js","a file.test.js"]}' -reject 'Unsorted or duplicate'
    Test-Case unsorted -manifest '{"files":["b.test.js","a file.test.js"]}' -reject 'Unsorted or duplicate'
    Test-Case omitted -manifest '{"files":[]}' -reject 'Incomplete or unexpected'
    Test-Case number -manifest '{"files":[1,"b.test.js"]}' -reject 'Invalid test path'
    $index = 0
    foreach ($path in 'a\b.test.js','-a.test.js','a:b.test.js','../a.test.js','a//b.test.js','a.js','a"b.test.js',"a`tb.test.js",'./a.test.js') {
        $bad = @{ files = @($path,'b.test.js') } | ConvertTo-Json
        $index++
        Test-Case "path-$index" -manifest $bad -reject 'Invalid test path'
    }
    foreach ($name in 'zero','mismatch','failure-node','error-node') { Test-Case $name -reject 'Empty, incomplete or failed' }
    foreach ($name in 'no-report','two-reports') { Test-Case $name -reject 'Expected one remote' }
    Test-Case list-error -reject 'inventory exited'
    Test-Case list-empty -reject 'Empty Vitest inventory'
    Test-Case missing-suite -manifest '{"files":[]}' -reject 'Missing remote Vitest results for nested/c.test.js'
    Test-Case missing-split -reject 'Missing remote Vitest results for nested/c.test.js'
    Test-Case empty-suite -reject 'Missing remote Vitest results for nested/c.test.js'
    Test-Case wrong-case -reject 'Missing remote Vitest results for B.test.js'
    Test-Case duplicate-suite -reject 'Add'
    foreach ($name in 'partial','double','short') { Test-Case $name -reject 'Missing or incomplete local' }
    Test-Case missing-local -reject 'ReadAllText'
    Test-Case local-failure -reject 'Vitest exited'
    Test-Case local-zero -reject 'Empty local Vitest remainder'
}
finally {
    $env:LOCAL_CI_OFFLOAD = $savedAdapter
    $env:GITHUB_ACTIONS = $savedActions
    Remove-Item -LiteralPath $work -Recurse -Force
}
Write-Host 'Vitest offload contract passed.'
exit 0
