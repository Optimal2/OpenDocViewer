// File: scripts/manage-odv-logservers-shared-retention.test.mjs
/**
 * The retention questions of Manage-ODV-LogServers.ps1 for the access and error logs, which both
 * services write and delete in the same folder. Only the function definitions are loaded from the
 * script, never its menu. NSSM, npm and the service cmdlets are stand-ins, so no real service or
 * package folder is read or changed.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, 'Manage-ODV-LogServers.ps1');

const harness = String.raw`
param([string]$ScriptPath, [string]$WorkDir, [string]$FirstAnswer = '')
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
  Configured = @{
    $SERVICE_SYS = (@('PORT=3001', 'LOG_RETENTION_DAYS=60') -join [Environment]::NewLine)
    $SERVICE_USR = (@('PORT=3002', 'LOG_RETENTION_DAYS=60', 'PRINT_LOG_RETENTION_DAYS=30') -join [Environment]::NewLine)
  }
  Changes = 0
  Questions = @()
  Warnings = @()
}
function Get-Service {
  param([Parameter(Position = 0)][string]$Name)
  if (-not $global:StandIn.Status.ContainsKey($Name)) { return }
  $service = [pscustomobject]@{ Name = $Name }
  $service | Add-Member -MemberType ScriptProperty -Name Status -Value { $global:StandIn.Status[$this.Name] }
  return $service
}
function Start-Service { param([Parameter(Position = 0)][string]$Name) $global:StandIn.Status[$Name] = 'Running' }
function Stop-Service { param([Parameter(Position = 0)][string]$Name) $global:StandIn.Changes++; $global:StandIn.Status[$Name] = 'Stopped' }
function Invoke-StandInNssm {
  $verb = $args[0]; $service = $args[1]; $setting = $args[2]
  # NSSM refuses to install a service that exists.
  if ($verb -eq 'install') { $global:LASTEXITCODE = 5; return }
  if ($verb -eq 'set') {
    $global:StandIn.Changes++
    if ($setting -eq 'AppEnvironmentExtra') { $global:StandIn.Configured[$service] = $args[3] }
  }
  if ($verb -eq 'get' -and $setting -eq 'AppEnvironmentExtra') { $global:StandIn.Configured[$service] -split '\r?\n' }
  $global:LASTEXITCODE = 0
}

function Require-File { }
function Resolve-Node { 'stand-in-node' }
function Ensure-NodeDeps { param($RepoRoot) $true }
function Ensure-Nssm { param([switch]$Interactive) 'Invoke-StandInNssm' }
function Show-ServiceLastLogs { param($ServiceName, $Lines) }
function Start-Sleep { param($Milliseconds, $Seconds) }
function Test-LogServerAnswer { param([string]$Port) $true }
function Write-Warning {
  param([Parameter(Position = 0)][string]$Message)
  $global:StandIn.Warnings += @{ Text = $Message; ChangesBefore = $global:StandIn.Changes }
}
function Read-Host {
  param([Parameter(Position = 0)][string]$Prompt, [switch]$AsSecureString)
  if ($Prompt -like 'System Log token*') { return 'replacement-test-token' }
  if ($Prompt -like 'Run services under*') { return 'n' }
  if ($Prompt -like 'Days to keep*') {
    $global:StandIn.Questions += $Prompt
    if ($global:StandIn.Questions.Count -eq 1) { return $FirstAnswer }
  }
  # Every other question gets its default answer.
  return ''
}

Install-Flow | Out-Null
Write-Output ('RESULT ' + ($global:StandIn | ConvertTo-Json -Compress -Depth 5))
`;

const tempDirs = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

/** Installs again over two services that both keep their logs for 60 days. */
async function installAgain(args = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-logservers-shared-'));
  tempDirs.push(dir);
  const harnessPath = path.join(dir, 'harness.ps1');
  fs.writeFileSync(harnessPath, harness, 'ascii');
  const { code, output } = await new Promise((resolve) => {
    execFile(
      'pwsh',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', harnessPath, '-ScriptPath', script, '-WorkDir', dir, ...args],
      { encoding: 'utf8', timeout: 90_000, windowsHide: true, env: { ...process.env, NO_COLOR: '1', TERM: 'dumb' } },
      (error, stdout, stderr) => {
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0, output: stdout + stderr });
      },
    );
  });
  assert.equal(code, 0, output);
  const state = JSON.parse(/^RESULT (.*)$/m.exec(output)?.[1] ?? 'null');
  assert.ok(state, output);
  return { state, output };
}

const sharedLogWarnings = (state) => state.Warnings.filter(({ Text }) => /lower value applies/i.test(Text));

test('different retentions are reported with the days that apply to the shared logs', async () => {
  const { state, output } = await installAgain(['-FirstAnswer', '14']);

  assert.match(state.Configured['ODV-SystemLog'], /^LOG_RETENTION_DAYS=14\r?$/m);
  assert.match(state.Configured['ODV-UserLog'], /^LOG_RETENTION_DAYS=60\r?$/m);
  const warnings = sharedLogWarnings(state);
  assert.equal(warnings.length, 1, output);
  assert.match(warnings[0].Text, /access and error logs.*kept for 14 days/);
  assert.equal(warnings[0].ChangesBefore, 0, 'a service was changed before the message');
}, 120_000);

test('equal retentions give no message about the shared logs', async () => {
  const { state, output } = await installAgain();

  assert.match(state.Configured['ODV-SystemLog'], /^LOG_RETENTION_DAYS=60\r?$/m);
  assert.match(state.Configured['ODV-UserLog'], /^LOG_RETENTION_DAYS=60\r?$/m);
  assert.deepEqual(sharedLogWarnings(state), [], output);
}, 120_000);

test('the retention question of the system log service names the shared logs', async () => {
  const { state, output } = await installAgain();

  assert.equal(state.Questions.length, 2, output);
  assert.match(state.Questions[0], /access and error logs that both services share/);
}, 120_000);
