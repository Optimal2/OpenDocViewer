// File: scripts/manage-odv-logservers-reinstall.test.mjs
/**
 * Uninstalling the log services with Manage-ODV-LogServers.ps1 and installing them again: the log
 * files outlive the services, but the retention settings do not. Only the function definitions are
 * loaded from the script, never its menu. NSSM and the service cmdlets are stand-ins, so no real
 * service is read or changed.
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
param([string]$ScriptPath, [string]$WorkDir, [string]$DaysAnswer = '')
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
  Configured = @{ $SERVICE_SYS = 'PORT=3001'; $SERVICE_USR = 'PRINT_LOG_RETENTION_DAYS=365' }
  RegisteredAfterUninstall = -1
  Changes = 0
  Questions = @()
  ChangesBeforeQuestion = 0
}
function Get-Service {
  param([Parameter(Position = 0)][string]$Name)
  if (-not $global:StandIn.Status.ContainsKey($Name)) { return }
  $service = [pscustomobject]@{ Name = $Name }
  $service | Add-Member -MemberType ScriptProperty -Name Status -Value { $global:StandIn.Status[$this.Name] }
  $service | Add-Member -MemberType ScriptMethod -Name Refresh -Value { }
  return $service
}
function Start-Service { param([Parameter(Position = 0)][string]$Name) $global:StandIn.Status[$Name] = 'Running' }
function Stop-Service { param([Parameter(Position = 0)][string]$Name) $global:StandIn.Status[$Name] = 'Stopped' }
function Invoke-StandInNssm {
  $verb = $args[0]; $service = $args[1]; $setting = $args[2]
  $global:LASTEXITCODE = 0
  if ($verb -eq 'get') {
    if ($setting -eq 'AppEnvironmentExtra') { $global:StandIn.Configured[$service] -split '\r?\n' }
    return
  }
  $global:StandIn.Changes++
  if ($verb -eq 'install') { $global:StandIn.Status[$service] = 'Stopped' }
  elseif ($verb -eq 'stop') { $global:StandIn.Status[$service] = 'Stopped' }
  # NSSM removes the stored environment together with the service.
  elseif ($verb -eq 'remove') { $global:StandIn.Status.Remove($service); $global:StandIn.Configured.Remove($service) }
  elseif ($verb -eq 'set' -and $setting -eq 'AppEnvironmentExtra') { $global:StandIn.Configured[$service] = $args[3] }
}

function Require-File { }
function Resolve-Node { 'stand-in-node' }
function Ensure-NodeDeps { param($RepoRoot) $true }
function Ensure-Nssm { param([switch]$Interactive) 'Invoke-StandInNssm' }
function Show-ServiceLastLogs { param($ServiceName, $Lines) }
function Start-Sleep { param($Milliseconds, $Seconds) }
function Test-LogServerAnswer { param([string]$Port) $true }
function Read-Host {
  param([Parameter(Position = 0)][string]$Prompt, [switch]$AsSecureString)
  if ($Prompt -like 'System Log token*') { return 'replacement-test-token' }
  if ($Prompt -like 'Run services under*') { return 'n' }
  if ($Prompt -like 'Days to keep*') {
    $global:StandIn.Questions += $Prompt
    $global:StandIn.ChangesBeforeQuestion += $global:StandIn.Changes
    return $DaysAnswer
  }
  # Every other question gets its default answer.
  return ''
}

Uninstall-Flow | Out-Null
$global:StandIn.RegisteredAfterUninstall = $global:StandIn.Status.Count
$global:StandIn.Changes = 0
Write-Output 'UNINSTALLED'
Install-Flow | Out-Null
Write-Output ('RESULT ' + ($global:StandIn | ConvertTo-Json -Compress -Depth 5))
`;

const tempDirs = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

/** Uninstalls and installs with the given log files, each as [name, age in days]. */
async function reinstall(logFiles, args = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-logservers-reinstall-'));
  tempDirs.push(dir);
  const logDir = path.join(dir, 'server', 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  for (const [name, ageDays] of logFiles) {
    const file = path.join(logDir, name);
    fs.writeFileSync(file, '{}\n');
    const modified = new Date(Date.now() - ageDays * 24 * 60 * 60 * 1000);
    fs.utimesSync(file, modified, modified);
  }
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
  assert.equal(state.RegisteredAfterUninstall, 0, output);
  const stored = /^PRINT_LOG_RETENTION_DAYS=(.*?)\r?$/m.exec(state.Configured['ODV-UserLog'] ?? '');
  assert.ok(stored, output);
  return { state, output, printDays: stored[1] };
}

const olderPrintRecords = [['print-2020-01-01.log', 100], ['print-2020-01-02.log', 60], ['print-2020-01-03.log', 5]];

test('print records left by an uninstalled service are asked about and kept by the default answer', async () => {
  const { state, output, printDays } = await reinstall(olderPrintRecords);

  assert.ok(Number(printDays) > 100, `stored ${printDays} days\n${output}`);
  assert.equal(state.Questions.length, 1, output);
  assert.equal(state.ChangesBeforeQuestion, 0, 'a service was changed before the question');
  assert.match(output.replace(/\s+/g, ' '), /has 2 print record files older than 30 days/, output);
}, 120_000);

test('the number of days entered for the remaining print records is installed', async () => {
  const { printDays, output } = await reinstall(olderPrintRecords, ['-DaysAnswer', '365']);

  assert.equal(printDays, '365', output);
}, 120_000);

test('an answer that is not a usable number of days keeps the remaining print records', async () => {
  const { printDays, output } = await reinstall(olderPrintRecords, ['-DaysAnswer', '0']);

  assert.ok(Number(printDays) > 100, `stored ${printDays} days\n${output}`);
}, 120_000);

test('without print records beyond the standard retention there is no question', async () => {
  const { state, printDays, output } = await reinstall([['print-2020-01-03.log', 5], ['access-2020-01-01.log', 100]]);

  assert.deepEqual(state.Questions, [], output);
  assert.equal(printDays, '30');
}, 120_000);

test('the uninstallation says that the log files stay and the retention settings do not', async () => {
  const { output } = await reinstall([]);

  const text = output.slice(0, output.indexOf('UNINSTALLED')).replace(/\s+/g, ' ');
  assert.match(text, /The log files stay in .*The retention settings are removed with the services/, output);
  // Without older print records the next installation asks nothing, so the text must not promise it.
  assert.match(text, /only when print records older than 30 days remain, and otherwise uses the standard values/, output);
}, 120_000);
