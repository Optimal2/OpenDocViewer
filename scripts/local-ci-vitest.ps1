#requires -Version 5.1
function Invoke-OffloadContract {
    & (Join-Path $PSScriptRoot 'test-local-ci-offload.ps1')
}

function Get-VitestPlan {
    param($Root, $Results)
    if (-not $env:LOCAL_CI_OFFLOAD -or $null -ne $env:GITHUB_ACTIONS) { return }

    $global:LASTEXITCODE = $null
    Invoke-OffloadContract | Out-Host
    if ($LASTEXITCODE -ne 0) { throw 'Vitest offload contract test failed.' }

    $null = New-Item -ItemType Directory -Path $Results
    $PSNativeCommandUseErrorActionPreference = $false
    $global:LASTEXITCODE = $null
    & python $env:LOCAL_CI_OFFLOAD $Root $Results | Out-Host
    if ($LASTEXITCODE -eq 3) {
        Write-Host 'No remote tests started. Running the full suite locally.'
        return
    }
    if ($LASTEXITCODE -ne 0) { throw "Test adapter exited with code $LASTEXITCODE." }

    $json = [IO.File]::ReadAllText((Join-Path $Results 'offload.json'))
    $plan = $json | ConvertFrom-Json
    if ($json -notmatch '^\s*\{' -or (@($plan.PSObject.Properties.Name) -join ',') -cne 'files' -or
        $plan.files -isnot [array]) { throw 'Expected a files array in offload.json.' }

    # Cross-check the manifest against the skipped suites, including the empty plan.
    $reports = @(Get-ChildItem -LiteralPath (Join-Path $Results 'offload') -Filter vitest.xml -File -Recurse)
    if ($reports.Count -ne 1) { throw 'Expected one remote Vitest report.' }
    [xml]$xml = [IO.File]::ReadAllText($reports[0].FullName)
    $total = $xml.SelectNodes('/testsuites/testsuite/testcase').Count
    $skipped = $xml.SelectNodes('/testsuites/testsuite/testcase/skipped').Count
    if (!$total -or $total -ne [int]$xml.testsuites.tests -or $xml.SelectSingleNode('//failure|//error')) {
        throw 'Empty, incomplete or failed remote Vitest report.'
    }
    # The remainder must exactly match skipped suites below, so even files
    # rerun locally must have a nonempty suite in the remote report.
    $covered = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    foreach ($suite in $xml.SelectNodes('/testsuites/testsuite[testcase]')) {
        $null = $covered.Add($suite.GetAttribute('name'))
    }
    $inventory = @(& npx vitest list --filesOnly)
    if ($LASTEXITCODE -ne 0) { throw "Vitest inventory exited with code $LASTEXITCODE." }
    if (!$inventory.Count) { throw 'Empty Vitest inventory.' }
    foreach ($path in $inventory) {
        $relative = $path.Replace('\', '/')
        if (!$covered.Contains($relative)) { throw "Missing remote Vitest results for $relative." }
    }

    $expected = [Collections.Generic.Dictionary[string,int]]::new([StringComparer]::Ordinal)
    foreach ($suite in $xml.SelectNodes('/testsuites/testsuite[testcase/skipped]')) {
        $expected.Add($suite.GetAttribute('name'), $suite.SelectNodes('testcase').Count)
    }
    if ($expected.Count -ne $plan.files.Count) { throw 'Incomplete or unexpected Vitest remainder.' }
    $previous = ''
    foreach ($file in $plan.files) {
        if ($file -isnot [string] -or $file.Contains('\') -or $file -match '^-|[:\x00-\x1f"]|(^|/)\.{0,2}(/|$)' -or
            $file -notmatch '\.(test|spec)\.[cm]?[jt]sx?$') {
            throw "Invalid test path in offload.json: $file"
        }
        if ([string]::CompareOrdinal($previous, $file) -ge 0) { throw "Unsorted or duplicate test path: $file" }
        if (!$expected.ContainsKey($file)) { throw "Unknown skipped suite: $file" }
        if (!(Test-Path -LiteralPath (Join-Path $Root $file) -PathType Leaf)) { throw "Missing test file: $file" }
        $previous = $file
    }
    Write-Host "Remote Vitest passed $($total - $skipped), skipped $skipped. Local files: $($plan.files.Count)."
    return @{ Files = $plan.files; Expected = $expected; Passed = $total - $skipped; LocalTotal = 0 }
}

function Invoke-VitestRun {
    param($Root, $Results, $Report)
    $plan = Get-VitestPlan $Root $Results
    $files = @()
    if ($null -ne $plan) {
        $files = $plan.Files
        if (!$files.Count) { return $plan }
    }
    $global:LASTEXITCODE = 0
    & npx vitest run @files --reporter=default --reporter=json --outputFile="$Report" | ForEach-Object { Write-Host $_ }
    if ($null -ne $plan) {
        if ($LASTEXITCODE -ne 0) { throw "Vitest exited with code $LASTEXITCODE." }
        # A positional filter can silently match nothing when another filter matches.
        $local = [IO.File]::ReadAllText($Report) | ConvertFrom-Json
        if ([int]$local.numTotalTests -le 0) { throw 'Empty local Vitest remainder.' }
        foreach ($file in $files) {
            $path = [IO.Path]::GetFullPath((Join-Path $Root $file))
            $match = @($local.testResults | Where-Object { [IO.Path]::GetFullPath($_.name) -eq $path })
            if ($match.Count -ne 1 -or $match[0].assertionResults.Count -lt $plan.Expected[$file]) {
                throw "Missing or incomplete local Vitest results for $file."
            }
        }
        $plan.LocalTotal = [int]$local.numTotalTests
        Write-Host "Local Vitest remainder: $($local.numTotalTests) tests (including whole-file reruns)."
    }
    return $plan
}

function Invoke-VitestStep {
    param($Root, $Results, $TestReportPath)
    $plan = Invoke-VitestRun $Root $Results $TestReportPath
    $passed = $LASTEXITCODE -eq 0
    $telemetryTestCount = $null
    $telemetrySkipReason = ''
    if ($null -ne $plan) {
        $telemetryTestCount = $plan.Passed + $plan.LocalTotal
    }
    elseif (Test-Path -LiteralPath $testReportPath -PathType Leaf) {
        try {
            $testReport = Get-Content -LiteralPath $testReportPath -Raw | ConvertFrom-Json
            $reportedTotal = [int]$testReport.numTotalTests
            if ($reportedTotal -gt 0) {
                $telemetryTestCount = $reportedTotal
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
    return @{ Passed = $passed; CountedTests = $telemetryTestCount; SkipReason = $telemetrySkipReason }
}
