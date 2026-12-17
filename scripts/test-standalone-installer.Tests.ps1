# File: scripts/test-standalone-installer.Tests.ps1
<#
.SYNOPSIS
Pester tests for Invoke-MsiExec and the cleanup in test-standalone-installer.ps1.

.DESCRIPTION
test-standalone-installer.ps1 is never run here. Its functions are read from the syntax tree
and called in a thread job, so an implementation that never returns fails the test instead of
hanging it. No test installs or uninstalls anything: the MSI path they pass does not exist, and
the cleanup tests replace both the product list and msiexec.

Most tests use a stand-in for msiexec. The one that hangs starts a child process and ends by
itself after two minutes, so nothing stays behind when this run is stopped from outside. The
cleanup tests need Windows, because other platforms cut exit codes such as 1618 to 8 bits.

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
  $script:FunctionText = foreach ($name in 'Invoke-MsiExec', 'Wait-InstallerIdle', 'Remove-AddedProducts') {
    $definition = $ast.Find({
      param($node)
      $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $name
    }, $false)
    if ($null -eq $definition) { throw "$name was not found in test-standalone-installer.ps1." }
    $definition.Extent.Text
  }
  $script:FunctionText = $script:FunctionText -join "`n"

  # Returns the ids of the processes a test started: all carry its marker in the command line.
  # One query, because Process.CommandLine makes one per process, which took seconds each on a
  # busy machine.
  function Get-MarkedProcess([string]$Marker) {
    if ($IsWindows) {
      $names = "Name = 'msiexec.exe' OR Name = 'cmd.exe' OR Name = 'PING.EXE'"
      Get-CimInstance Win32_Process -Property ProcessId -Filter "($names) AND CommandLine LIKE '%$Marker%'" |
        ForEach-Object { $_.ProcessId }
    }
    else {
      Get-Process -Name 'msiexec*', 'sh', 'sleep' -ErrorAction SilentlyContinue |
        Where-Object { "$($_.CommandLine)".Contains($Marker) } |
        ForEach-Object { $_.Id }
    }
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
    $left = @()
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
      foreach ($id in $left) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
      $job | Wait-Job -Timeout 15 | Out-Null
      $job | Remove-Job -Force
    }
  }
}

Describe 'Invoke-MsiExec with a stand-in that never exits' {
  BeforeAll {
    # Passed to the child process where it has no effect: as the reply timeout of ping, and as
    # decimals of the number of seconds to sleep. The child ends after about 120 seconds.
    $script:Marker = [string](Get-Random -Minimum 100000000 -Maximum 999999999)
    $folder = Join-Path $TestDrive "stand-in $($script:Marker)"
    New-Item -ItemType Directory -Path $folder | Out-Null
    if ($IsWindows) {
      $script:StandIn = Join-Path $folder 'msiexec-stub.cmd'
      Set-Content -LiteralPath $script:StandIn -Encoding Ascii -Value @(
        '@echo started>"%~dp0started.txt"'
        "@ping.exe -n 120 -w $($script:Marker) 127.0.0.1 >nul"
      )
    }
    else {
      $script:StandIn = Join-Path $folder 'msiexec-stub'
      Set-Content -LiteralPath $script:StandIn -Encoding Ascii -NoNewline -Value "#!/bin/sh`necho started > `"`$(dirname `"`$0`")/started.txt`"`nsleep 120.0$($script:Marker) &`nwait`n"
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

Describe 'Invoke-MsiExec with a stand-in that succeeds' {
  It 'accepts the quiet switch <_>' -ForEach '/qn', '/quiet', '/Q' {
    $standIn = Join-Path $TestDrive $(if ($IsWindows) { 'success.cmd' } else { 'success' })
    if ($IsWindows) {
      Set-Content -LiteralPath $standIn -Encoding Ascii -Value '@exit 0'
    }
    else {
      Set-Content -LiteralPath $standIn -Encoding Ascii -NoNewline -Value "#!/bin/sh`nexit 0`n"
      & chmod +x $standIn
    }
    $marker = [Guid]::NewGuid().ToString('N')
    $result = Invoke-Guarded -Marker $marker -GuardSeconds 60 -Parameters @{
      Description = 'Quiet install'
      Arguments = @('/i', "missing-$marker.msi", $_)
      MsiExecPath = $standIn
      TimeoutSeconds = 45
    }

    $result.Returned | Should -BeTrue -Because $result.Message
    $result.Failed | Should -BeFalse -Because $result.Message
  }
}

Describe 'Invoke-MsiExec with a value that ends in a backslash' -Skip:(-not $IsWindows) {
  It 'doubles the backslash, so that it does not escape the closing quote' {
    $standIn = Join-Path $TestDrive 'arguments.cmd'
    Set-Content -LiteralPath $standIn -Encoding Ascii -Value '@echo %*>"%~dp0arguments.txt"'
    $result = Invoke-Guarded -Marker ([Guid]::NewGuid().ToString('N')) -GuardSeconds 60 -Parameters @{
      Description = 'Trailing backslash'
      Arguments = @('/a', 'C:\with space\', '/qn')
      Properties = @{ TARGETDIR = 'C:\target dir\' }
      MsiExecPath = $standIn
      TimeoutSeconds = 45
    }

    $result.Failed | Should -BeFalse -Because $result.Message
    (Get-Content -LiteralPath (Join-Path $TestDrive 'arguments.txt') -Raw).Trim() |
      Should -Be '/a "C:\with space\\" /qn TARGETDIR="C:\target dir\\" /norestart'
  }
}

Describe 'Remove-AddedProducts' -Skip:(-not $IsWindows) {
  BeforeAll {
    $script:Existing = '{11111111-1111-1111-1111-111111111111}'
    $script:Added = '{22222222-2222-2222-2222-222222222222}'

    # Runs the cleanup against a stand-in that answers each call with the next exit code, and
    # returns the command lines it received. The product list is replaced, so the real one is
    # never read, and the codes do not belong to any product.
    function Invoke-Cleanup([string[]]$Registered, [int[]]$ExitCodes, [int]$MaxAttempts = 3, [string[]]$RegisteredAfterWait = $Registered, [switch]$InstallMayBeRunning) {
      $folder = Join-Path $TestDrive ([Guid]::NewGuid().ToString('N'))
      New-Item -ItemType Directory -Path $folder | Out-Null
      $standIn = Join-Path $folder 'msiexec-stub.cmd'
      $lines = @('@echo %*>>"%~dp0calls.txt"')
      for ($index = 0; $index -lt $ExitCodes.Count; $index++) {
        $lines += "@if not exist `"%~dp0$index.done`" (echo done>`"%~dp0$index.done`" & exit $($ExitCodes[$index]))"
      }
      Set-Content -LiteralPath $standIn -Encoding Ascii -Value ($lines + '@exit 99')

      $job = Start-ThreadJob -ArgumentList $script:FunctionText, $Registered, $script:Existing, $folder, $standIn, $MaxAttempts, $RegisteredAfterWait, $InstallMayBeRunning.IsPresent -ScriptBlock {
        param($FunctionText, $Registered, $Existing, $Folder, $StandIn, $MaxAttempts, $RegisteredAfterWait, $InstallMayBeRunning)
        Set-StrictMode -Version Latest
        $ErrorActionPreference = 'Stop'
        . ([scriptblock]::Create($FunctionText))
        $state = @{ Waits = 0 }
        function Wait-InstallerIdle { $state.Waits++ }
        function Get-RelatedProductCodes {
          param([string]$UpgradeCode)
          if ($state.Waits) { $RegisteredAfterWait } else { $Registered }
        }
        try {
          $removed = @(Remove-AddedProducts -UpgradeCode 'not used' -ProductsBefore @($Existing) -LogDirectory $Folder -MaxAttempts $MaxAttempts -RetryDelaySeconds 0 -InstallMayBeRunning:$InstallMayBeRunning -MsiExecPath $StandIn 6>$null)
          [pscustomobject]@{ Removed = $removed; Message = ''; Waits = $state.Waits }
        }
        catch {
          [pscustomobject]@{ Removed = @(); Message = $_.Exception.Message; Waits = $state.Waits }
        }
      }
      try {
        $job | Wait-Job -Timeout 60 | Out-Null
        $job.State | Should -Be 'Completed'
        $outcome = Receive-Job $job
        $callsFile = Join-Path $folder 'calls.txt'
        $calls = if (Test-Path -LiteralPath $callsFile) { @(Get-Content -LiteralPath $callsFile) } else { @() }
        [pscustomobject]@{ Removed = @($outcome.Removed); Message = $outcome.Message; Waits = $outcome.Waits; Calls = @($calls) }
      }
      finally {
        $job | Remove-Job -Force
      }
    }
  }

  It 'uninstalls only the product this run added, and tries again while the installer is busy' {
    $result = Invoke-Cleanup -Registered $script:Existing, $script:Added -ExitCodes 1618, 1618, 0

    $result.Message | Should -BeNullOrEmpty
    $result.Removed | Should -Be $script:Added
    $result.Calls.Count | Should -Be 3
    foreach ($call in $result.Calls) {
      $call | Should -BeLike "/x $($script:Added) /qn *"
    }
  }

  It 'neither waits nor starts anything when the only registered product was there before' {
    $result = Invoke-Cleanup -Registered $script:Existing -ExitCodes 0

    $result.Message | Should -BeNullOrEmpty
    $result.Waits | Should -Be 0
    $result.Calls.Count | Should -Be 0
  }

  It 'reads the product list again after the wait' {
    $result = Invoke-Cleanup -Registered $script:Existing, $script:Added -RegisteredAfterWait $script:Existing -ExitCodes 0

    $result.Message | Should -BeNullOrEmpty
    $result.Waits | Should -Be 1
    $result.Calls.Count | Should -Be 0
  }

  It 'removes a product that is registered during the wait after a failed run' {
    $result = Invoke-Cleanup -Registered $script:Existing -RegisteredAfterWait $script:Existing, $script:Added -InstallMayBeRunning -ExitCodes 0

    $result.Message | Should -BeNullOrEmpty
    $result.Removed | Should -Be $script:Added
    $result.Calls.Count | Should -Be 1
  }

  It 'gives up when the installer stays busy' {
    $result = Invoke-Cleanup -Registered $script:Added -ExitCodes 1618, 1618, 1618, 0

    $result.Message | Should -BeLike '*exit code 1618*'
    $result.Calls.Count | Should -Be 3
  }

  It 'does not try again after another error' {
    $result = Invoke-Cleanup -Registered $script:Added -ExitCodes 1603, 0

    $result.Message | Should -BeLike '*exit code 1603*'
    $result.Calls.Count | Should -Be 1
  }
}

Describe 'Wait-InstallerIdle' -Skip:(-not $IsWindows) {
  BeforeAll {
    . ([scriptblock]::Create($script:FunctionText))
  }

  It 'returns when no transaction mutex exists' {
    { Wait-InstallerIdle -TimeoutSeconds 1 -MutexName "Local\odv-test-$([Guid]::NewGuid().ToString('N'))" } | Should -Not -Throw
  }

  It 'lasts while the mutex is held and ends when it is released' {
    $name = "Local\odv-test-$([Guid]::NewGuid().ToString('N'))"
    $ready = [System.Threading.ManualResetEventSlim]::new($false)
    $released = [System.Threading.ManualResetEventSlim]::new($false)
    $holder = Start-ThreadJob -ArgumentList $name, $ready, $released -ScriptBlock {
      param($Name, $Ready, $Released)
      $mutex = [System.Threading.Mutex]::new($true, $Name)
      $Ready.Set()
      Start-Sleep -Seconds 3
      $Released.Set()
      $mutex.ReleaseMutex()
      $mutex.Dispose()
    }
    try {
      $ready.Wait(30000) | Should -BeTrue
      Wait-InstallerIdle -TimeoutSeconds 60 -MutexName $name
      $released.IsSet | Should -BeTrue -Because 'the wait must not end while the mutex is held'
    }
    finally {
      $holder | Wait-Job -Timeout 15 | Out-Null
      $holder | Remove-Job -Force
    }
  }

  It 'treats a mutex that it may not open as busy' {
    $name = "Local\odv-test-$([Guid]::NewGuid().ToString('N'))"
    $security = [System.Security.AccessControl.MutexSecurity]::new()
    $security.AddAccessRule([System.Security.AccessControl.MutexAccessRule]::new(
      [System.Security.Principal.WindowsIdentity]::GetCurrent().User, 'FullControl', 'Deny'))
    $createdNew = $false
    $mutex = [System.Threading.MutexAcl]::Create($false, $name, [ref]$createdNew, $security)
    try {
      { Wait-InstallerIdle -TimeoutSeconds 1 -MutexName $name } | Should -Throw '*still executing a transaction*'
    }
    finally {
      $mutex.Dispose()
    }
    { Wait-InstallerIdle -TimeoutSeconds 1 -MutexName $name } | Should -Not -Throw
  }

  It 'waits for a held mutex and fails at the limit' {
    $name = "Local\odv-test-$([Guid]::NewGuid().ToString('N'))"
    $ready = [System.Threading.ManualResetEventSlim]::new($false)
    $release = [System.Threading.ManualResetEventSlim]::new($false)
    $holder = Start-ThreadJob -ArgumentList $name, $ready, $release -ScriptBlock {
      param($Name, $Ready, $Release)
      $mutex = [System.Threading.Mutex]::new($true, $Name)
      $Ready.Set()
      $Release.Wait(60000) | Out-Null
      $mutex.ReleaseMutex()
      $mutex.Dispose()
    }
    try {
      $ready.Wait(30000) | Should -BeTrue
      { Wait-InstallerIdle -TimeoutSeconds 1 -MutexName $name } | Should -Throw '*still executing a transaction*'
    }
    finally {
      $release.Set()
      $holder | Wait-Job -Timeout 15 | Out-Null
      $holder | Remove-Job -Force
    }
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
    $result.Seconds | Should -BeGreaterOrEqual 20
    $result.Message | Should -BeLike '*did not finish within 20 seconds*'
    $result.Remaining | Should -Be 0
  }
}
