# File: scripts/test-standalone-installer.Tests.ps1
<#
.SYNOPSIS
Pester tests for Invoke-MsiExec in test-standalone-installer.ps1.

.DESCRIPTION
test-standalone-installer.ps1 is never run here. Invoke-MsiExec is read from the syntax tree
and called in a thread job, so an implementation that never returns fails the test instead of
hanging it. No test installs anything: the MSI path they pass does not exist.

Most tests use a stand-in for msiexec that starts a child process and never exits. They open
no window and run on every platform.

The test tagged RealMsiExec starts the real msiexec with a command line it cannot parse. Windows
Installer answers with a modal help dialog despite /qn, so that test shows a window until the
time limit expires. It runs only on Windows with ODV_TEST_REAL_MSIEXEC=1, which CI sets.

Run through scripts/test-standalone-installer.test.mjs (part of `npx vitest run`) or directly:
  pwsh -NoProfile -NonInteractive -File scripts/run-standalone-installer-tests.ps1
#>

BeforeDiscovery {
  $script:RunRealMsiExec = $IsWindows -and $env:ODV_TEST_REAL_MSIEXEC -eq '1'
}

BeforeAll {
  Set-StrictMode -Version Latest
  $ErrorActionPreference = 'Stop'

  $scriptPath = Join-Path $PSScriptRoot 'test-standalone-installer.ps1'
  $tokens = $null
  $parseErrors = $null
  $ast = [System.Management.Automation.Language.Parser]::ParseFile($scriptPath, [ref]$tokens, [ref]$parseErrors)
  if ($parseErrors.Count) { throw "test-standalone-installer.ps1 does not parse: $($parseErrors[0].Message)" }
  $definition = $ast.Find({
    param($node)
    $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Invoke-MsiExec'
  }, $false)
  if ($null -eq $definition) { throw 'Invoke-MsiExec was not found in test-standalone-installer.ps1.' }
  $script:FunctionText = $definition.Extent.Text

  # Every process a test starts carries the marker of that test in its command line.
  function Get-MarkedProcess([string]$Marker) {
    @(Get-Process -Name 'msiexec*', 'cmd', 'PING', 'sh', 'sleep' -ErrorAction SilentlyContinue |
      Where-Object { "$($_.CommandLine)".Contains($Marker) })
  }

  # Calls Invoke-MsiExec and reports how it ended. GuardSeconds is the limit of the test itself.
  function Invoke-Guarded([hashtable]$Parameters, [string]$Marker, [int]$GuardSeconds) {
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    $job = Start-ThreadJob -ArgumentList $script:FunctionText, $Parameters -ScriptBlock {
      param($FunctionText, $Parameters)
      Set-StrictMode -Version Latest
      $ErrorActionPreference = 'Stop'
      . ([scriptblock]::Create($FunctionText))
      try {
        Invoke-MsiExec @Parameters 6>$null
        [pscustomobject]@{ Failed = $false; Message = '' }
      }
      catch {
        [pscustomobject]@{ Failed = $true; Message = $_.Exception.Message }
      }
    }
    try {
      $job | Wait-Job -Timeout $GuardSeconds | Out-Null
      $returned = $job.State -eq 'Completed'
      $seconds = $watch.Elapsed.TotalSeconds
      $left = @(Get-MarkedProcess $Marker)
      $outcome = if ($returned) { Receive-Job $job } else { $null }
      [pscustomobject]@{
        Returned  = $returned
        Failed    = $returned -and $outcome.Failed
        Message   = if ($returned) { $outcome.Message } else { "no return within $GuardSeconds seconds" }
        Seconds   = $seconds
        Remaining = $left.Count
      }
    }
    finally {
      # A failing implementation must not leave its processes, or their dialog, behind.
      Get-MarkedProcess $Marker | Stop-Process -Force -ErrorAction SilentlyContinue
      $job | Wait-Job -Timeout 15 | Out-Null
      $job | Remove-Job -Force
    }
  }
}

Describe 'Invoke-MsiExec with a stand-in that never exits' {
  BeforeAll {
    # The number is both the marker and the number of seconds the child process would run.
    $script:Marker = [string](Get-Random -Minimum 100000000 -Maximum 999999999)
    $folder = Join-Path $TestDrive "stand-in $($script:Marker)"
    New-Item -ItemType Directory -Path $folder | Out-Null
    if ($IsWindows) {
      $script:StandIn = Join-Path $folder 'msiexec-stub.cmd'
      Set-Content -LiteralPath $script:StandIn -Encoding Ascii -Value @(
        '@echo started>"%~dp0started.txt"'
        "@ping.exe -n $($script:Marker) 127.0.0.1 >nul"
      )
    }
    else {
      $script:StandIn = Join-Path $folder 'msiexec-stub'
      Set-Content -LiteralPath $script:StandIn -Encoding Ascii -NoNewline -Value "#!/bin/sh`necho started > `"`$(dirname `"`$0`")/started.txt`"`nsleep $($script:Marker) &`nwait`n"
      & chmod +x $script:StandIn
    }
    $script:MissingMsi = Join-Path $folder 'missing.msi'
    $script:LogPath = Join-Path $folder 'msiexec.log'
    # Written by the stand-in, so a test can tell that it ran without racing the time limit.
    $script:StartedFile = Join-Path $folder 'started.txt'
  }

  BeforeEach {
    Remove-Item -LiteralPath $script:StartedFile -ErrorAction SilentlyContinue
  }

  It 'is a process tree that the search for remaining processes can see' {
    $startInfo = [System.Diagnostics.ProcessStartInfo]::new($script:StandIn)
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    $process = [System.Diagnostics.Process]::Start($startInfo)
    try {
      $watch = [System.Diagnostics.Stopwatch]::StartNew()
      do {
        Start-Sleep -Milliseconds 200
        $seen = @(Get-MarkedProcess $script:Marker).Count
      } while ($seen -lt 2 -and $watch.Elapsed.TotalSeconds -lt 60)
      $seen | Should -BeGreaterOrEqual 2
      Test-Path -LiteralPath $script:StartedFile | Should -BeTrue
    }
    finally {
      $process.Kill($true)
      $process.WaitForExit(10000) | Out-Null
      $process.Dispose()
    }
  }

  It 'stops the process tree at the time limit and reports the command line and the log' {
    $result = Invoke-Guarded -Marker $script:Marker -GuardSeconds 90 -Parameters @{
      Description = 'Hanging install'
      Arguments = @('/i', $script:MissingMsi, '/qn', '/l*v', $script:LogPath)
      MsiExecPath = $script:StandIn
      TimeoutSeconds = 10
    }

    $result.Returned | Should -BeTrue -Because $result.Message
    $result.Failed | Should -BeTrue
    $result.Seconds | Should -BeGreaterOrEqual 10
    Test-Path -LiteralPath $script:StartedFile | Should -BeTrue -Because 'the stand-in must have been running'
    $result.Remaining | Should -Be 0
    $result.Message | Should -BeLike '*Hanging install*10 seconds*'
    $result.Message.Contains("/i `"$($script:MissingMsi)`" /qn") | Should -BeTrue -Because $result.Message
    $result.Message.Contains("Log: $($script:LogPath)") | Should -BeTrue -Because $result.Message
  }

  It 'starts nothing when the quiet switch is <Name>' -ForEach @(
    @{ Name = 'missing'; Switches = @() }
    @{ Name = '/qb, which shows a progress window'; Switches = @('/qb') }
    @{ Name = '/qn+, which ends with a dialog'; Switches = @('/qn+') }
  ) {
    $result = Invoke-Guarded -Marker $script:Marker -GuardSeconds 60 -Parameters @{
      Description = 'Loud install'
      Arguments = @('/i', $script:MissingMsi) + $Switches
      MsiExecPath = $script:StandIn
      TimeoutSeconds = 5
    }

    $result.Failed | Should -BeTrue -Because $result.Message
    $result.Message | Should -BeLike '*quiet switch*'
    Test-Path -LiteralPath $script:StartedFile | Should -BeFalse
  }
}

Describe 'Invoke-MsiExec with the real msiexec' -Tag 'RealMsiExec' -Skip:(-not $script:RunRealMsiExec) {
  It 'returns a failure for an invalid command line and leaves no msiexec behind' {
    $marker = [Guid]::NewGuid().ToString('N')
    $result = Invoke-Guarded -Marker $marker -GuardSeconds 45 -Parameters @{
      Description = 'Invalid command line'
      # An argument with a space is quoted as a whole, which msiexec rejects for a property.
      Arguments = @('/i', "missing-$marker.msi", '/qn', 'INSTALLFOLDER=C:\not a valid property')
      TimeoutSeconds = 20
    }

    Write-Host "Real msiexec: $([Math]::Round($result.Seconds, 1)) s, processes left $($result.Remaining): $($result.Message)"
    $result.Returned | Should -BeTrue -Because $result.Message
    $result.Failed | Should -BeTrue
    $result.Seconds | Should -BeLessThan 35
    $result.Remaining | Should -Be 0
  }
}
