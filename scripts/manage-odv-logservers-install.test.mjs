// File: scripts/manage-odv-logservers-install.test.mjs
/**
 * Runs Install-Flow from Manage-ODV-LogServers.ps1 against stand-ins for the service cmdlets and
 * NSSM. Only the function definitions are loaded from the script, never its menu, and no real
 * service is read or changed.
 *
 * The stand-in behaves like NSSM: a service reads its configured environment only when its
 * process starts, so a running service keeps the environment it was started with.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, 'Manage-ODV-LogServers.ps1');

const harness = String.raw`
param([string]$ScriptPath, [string]$WorkDir, [string]$FailingSetting = '', [string]$FailingService = '', [string]$SilentPort = '', [string]$UserPort = '4102')
$ErrorActionPreference = 'Stop'

$tokens = $null; $parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($ScriptPath, [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count) { throw "The script does not parse: $($parseErrors[0].Message)" }
foreach ($statement in $ast.EndBlock.Statements) {
  if ($statement -is [System.Management.Automation.Language.FunctionDefinitionAst]) {
    . ([scriptblock]::Create($statement.Extent.Text))
  }
}

# The constants of the script, with every path below the temporary directory.
$REPO_ROOT = $WorkDir
$SERVER_DIR = Join-Path $WorkDir 'server'
$SYSTEM_JS = Join-Path $SERVER_DIR 'system-log-server.js'
$USER_JS = Join-Path $SERVER_DIR 'user-log-server.js'
$LOG_DIR = Join-Path $SERVER_DIR 'logs'
$SVC_LOG_DIR = Join-Path $LOG_DIR 'service'
$SERVICE_SYS = 'ODV-SystemLog'
$SERVICE_USR = 'ODV-UserLog'
$DEF_PORT_SYS = 3001
$DEF_PORT_USR = 3002
$RETENTION_DAYS = 14
$PRINT_RETENTION_DAYS = 30
$USER_LOG_RATE_LIMIT_PER_MINUTE = 0
$SYSTEM_LOG_RATE_LIMIT_PER_MINUTE = 120
$STRICT_ORIGIN = 'true'
$NODE_ENV = 'production'
$TRUST_PROXY = 1

$global:StandIn = @{
  Status = @{ $SERVICE_SYS = 'Running'; $SERVICE_USR = 'Running' }
  Configured = @{ $SERVICE_SYS = 'PORT=3001'; $SERVICE_USR = 'PORT=3002' }
  Active = @{ $SERVICE_SYS = 'PORT=3001'; $SERVICE_USR = 'PORT=3002' }
}
function Start-StandIn([string]$Service) {
  if ($Service -eq $FailingService) { return }
  if ($global:StandIn.Status[$Service] -ne 'Running') {
    $global:StandIn.Active[$Service] = $global:StandIn.Configured[$Service]
    $global:StandIn.Status[$Service] = 'Running'
  }
}
function Stop-StandIn([string]$Service) { $global:StandIn.Status[$Service] = 'Stopped' }

function Get-Service {
  param([Parameter(Position = 0)][string]$Name)
  if (-not $global:StandIn.Status.ContainsKey($Name)) { return }
  $service = [pscustomobject]@{ Name = $Name }
  $service | Add-Member -MemberType ScriptProperty -Name Status -Value { $global:StandIn.Status[$this.Name] }
  $service | Add-Member -MemberType ScriptMethod -Name Refresh -Value { }
  $service | Add-Member -MemberType ScriptMethod -Name WaitForStatus -Value { }
  return $service
}
function Start-Service { param([Parameter(Position = 0)][string]$Name) Start-StandIn $Name }
function Stop-Service { param([Parameter(Position = 0)][string]$Name, [switch]$Force) Stop-StandIn $Name }
function Restart-Service { param([Parameter(Position = 0)][string]$Name, [switch]$Force) Stop-StandIn $Name; Start-StandIn $Name }
function Invoke-StandInNssm {
  $verb = $args[0]; $service = $args[1]
  if ($verb -eq 'set' -and $FailingSetting -and $args[2] -eq $FailingSetting) { $global:LASTEXITCODE = 6; return }
  if ($verb -eq 'set' -and $args[2] -eq 'AppEnvironmentExtra') { $global:StandIn.Configured[$service] = $args[3] }
  elseif ($verb -eq 'start') { Start-StandIn $service }
  elseif ($verb -eq 'stop') { Stop-StandIn $service }
  elseif ($verb -eq 'restart') { Stop-StandIn $service; Start-StandIn $service }
  elseif ($verb -eq 'get') { 'stand-in' }
}

function Require-File { }
function Resolve-Node { 'stand-in-node' }
function Ensure-NodeDeps { param($RepoRoot) $true }
function Ensure-Nssm { param([switch]$Interactive) 'Invoke-StandInNssm' }
function Show-ServiceLastLogs { param($ServiceName, $Lines) }
function Start-Sleep { param($Milliseconds, $Seconds) }
# Every port but the silent one answers, also when the service on it is stopped: another process
# can hold the port.
function Test-LogServerAnswer { param([string]$Port) $Port -ne $SilentPort }
function Set-Clipboard { param($Value) }
function Read-Host {
  param([Parameter(Position = 0)][string]$Prompt, [switch]$AsSecureString)
  if ($Prompt -like 'System Log port*') { return '4101' }
  if ($Prompt -like 'User Log port*') { return $UserPort }
  if ($Prompt -like 'System Log token*') { return 'replacement-test-token' }
  if ($Prompt -like 'Run services under*') { return 'n' }
  return 'y'
}

Install-Flow | Out-Null
Write-Output ('RESULT ' + ($global:StandIn | ConvertTo-Json -Compress -Depth 5))
`;

function runInstallFlow(dir, extraArgs = []) {
  const harnessPath = path.join(dir, 'harness.ps1');
  fs.writeFileSync(harnessPath, harness, 'ascii');
  return new Promise((resolve) => {
    execFile(
      'pwsh',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', harnessPath, '-ScriptPath', script, '-WorkDir', dir, ...extraArgs],
      { encoding: 'utf8', timeout: 90_000, windowsHide: true, env: { ...process.env, NO_COLOR: '1', TERM: 'dumb' } },
      (error, stdout, stderr) => {
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0, output: stdout + stderr });
      },
    );
  });
}

test('installing over running services puts the new token and ports into effect', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-logservers-install-'));
  try {
    const { code, output } = await runInstallFlow(dir);
    assert.equal(code, 0, output);
    const state = JSON.parse(/^RESULT (.*)$/m.exec(output)?.[1] ?? 'null');
    assert.ok(state, output);

    // The settings were stored for both services.
    assert.match(state.Configured['ODV-SystemLog'], /^LOG_TOKEN=replacement-test-token\r?$/m);
    assert.match(state.Configured['ODV-UserLog'], /^PORT=4102\r?$/m);

    // The running processes use them.
    assert.deepEqual(state.Status, { 'ODV-SystemLog': 'Running', 'ODV-UserLog': 'Running' });
    assert.equal(state.Active['ODV-SystemLog'], state.Configured['ODV-SystemLog'], 'the system log service still runs with its old settings');
    assert.equal(state.Active['ODV-UserLog'], state.Configured['ODV-UserLog'], 'the user log service still runs with its old settings');
    assert.match(output, /DONE\./, output);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}, 120_000);

test.each([
  ['that did not start', ['-FailingService', 'ODV-UserLog'], 'Stopped'],
  ['that runs but does not answer', ['-SilentPort', '4102'], 'Running'],
])('a service %s is named and the installation is not reported as done', async (_case, extraArgs, status) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-logservers-install-'));
  try {
    const { code, output } = await runInstallFlow(dir, extraArgs);
    assert.equal(code, 0, output);
    // The console may break a long warning into several lines.
    const text = output.replace(/\s+/g, ' ');
    assert.ok(text.includes(`Service 'ODV-UserLog' does not answer on port 4102 (status: ${status})`), output);
    assert.doesNotMatch(text, /Service 'ODV-SystemLog' does not answer/, output);
    assert.doesNotMatch(text, /DONE\./, output);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}, 120_000);

test('the same port for both services is refused before a service is changed', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-logservers-install-'));
  try {
    const { code, output } = await runInstallFlow(dir, ['-UserPort', '4101']);
    assert.equal(code, 0, output);
    const state = JSON.parse(/^RESULT (.*)$/m.exec(output)?.[1] ?? 'null');
    assert.ok(state, output);
    const before = { 'ODV-SystemLog': 'PORT=3001', 'ODV-UserLog': 'PORT=3002' };
    assert.deepEqual(state.Status, { 'ODV-SystemLog': 'Running', 'ODV-UserLog': 'Running' });
    assert.deepEqual(state.Configured, before, output);
    assert.deepEqual(state.Active, before, output);
    assert.match(output.replace(/\s+/g, ' '), /same port \(4101\)/, output);
    assert.doesNotMatch(output, /DONE\./, output);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}, 120_000);

test('an environment that NSSM could not store is not reported as installed', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-logservers-install-'));
  try {
    const { code, output } = await runInstallFlow(dir, ['-FailingSetting', 'AppEnvironmentExtra']);
    assert.notEqual(code, 0, output);
    assert.match(output, /could not store the environment/, output);
    assert.doesNotMatch(output, /DONE\./, output);
    assert.doesNotMatch(output, /replacement-test-token/, 'the message names the service and the exit code only');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}, 120_000);
