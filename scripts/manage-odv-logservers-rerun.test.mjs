// File: scripts/manage-odv-logservers-rerun.test.mjs
/**
 * Running the installation in Manage-ODV-LogServers.ps1 again over installed services: what is
 * kept, what is asked and what is replaced. Only the function definitions are loaded from the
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

const loadFunctions = String.raw`
$tokens = $null; $parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($ScriptPath, [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count) { throw "The script does not parse: $($parseErrors[0].Message)" }
foreach ($statement in $ast.EndBlock.Statements) {
  if ($statement -is [System.Management.Automation.Language.FunctionDefinitionAst]) {
    . ([scriptblock]::Create($statement.Extent.Text))
  }
}
`;

const installHarness = String.raw`
param([string]$ScriptPath, [string]$WorkDir, [string]$UserEnv, [string]$SystemEnv = 'PORT=3001', [string]$TokenAnswer = 'replacement-test-token', [switch]$WideOutput, [switch]$Unreadable)
$ErrorActionPreference = 'Stop'
${loadFunctions}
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
  Configured = @{ $SERVICE_SYS = ($SystemEnv -replace ';', [Environment]::NewLine); $SERVICE_USR = ($UserEnv -replace ';', [Environment]::NewLine) }
  Application = @{ $SERVICE_SYS = 'earlier-node'; $SERVICE_USR = 'earlier-node' }
  Changes = 0
  Questions = @()
  ChangesBeforeQuestion = 0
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
    if ($setting -eq 'Application') { $global:StandIn.Application[$service] = $args[3] }
  }
  if ($verb -eq 'get') {
    if ($setting -eq 'AppEnvironmentExtra') {
      if ($Unreadable) { $global:LASTEXITCODE = 3; return }
      foreach ($line in ($global:StandIn.Configured[$service] -split '\r?\n')) {
        # UTF-16 output that is read as single bytes has a NUL after every character.
        if ($WideOutput) { -join ($line.ToCharArray() | ForEach-Object { [string]$_ + [char]0 }) } else { $line }
      }
    }
    elseif ($setting -eq 'Application') { $global:StandIn.Application[$service] }
  }
  $global:LASTEXITCODE = 0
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
  if ($Prompt -like 'System Log token*') { if ($TokenAnswer -eq 'blank') { return '' }; return $TokenAnswer }
  if ($Prompt -like 'Run services under*') { return 'n' }
  if ($Prompt -like 'Days to keep*') {
    $global:StandIn.Questions += $Prompt
    $global:StandIn.ChangesBeforeQuestion += $global:StandIn.Changes
  }
  # Every other question gets its default answer.
  return ''
}

Install-Flow | Out-Null
Write-Output ('RESULT ' + ($global:StandIn | ConvertTo-Json -Compress -Depth 5))
`;

const dependencyHarness = String.raw`
param([string]$ScriptPath, [string]$WorkDir, [int]$NpmExitCode)
${loadFunctions}
function Resolve-NpmPath { 'Invoke-StandInNpm' }
# Like npm ci: the earlier folder is removed before anything is installed.
function Invoke-StandInNpm {
  $modules = Join-Path $WorkDir 'node_modules'
  if (Test-Path -LiteralPath $modules) { Remove-Item -LiteralPath $modules -Recurse -Force }
  New-Item -ItemType Directory -Path $modules | Out-Null
  Set-Content -LiteralPath (Join-Path $modules 'new.txt') -Value 'new'
  $global:LASTEXITCODE = $NpmExitCode
}
$ok = Ensure-NodeDeps -RepoRoot $WorkDir
Write-Output ('RESULT ' + (@{ Ok = $ok } | ConvertTo-Json -Compress))
`;

const tempDirs = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

function createWorkDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-logservers-rerun-'));
  tempDirs.push(dir);
  return dir;
}

async function run(harness, dir, args) {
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

test('a longer print record retention is asked about first and kept by the default answer', async () => {
  const { state, output } = await run(installHarness, createWorkDir(),
    ['-UserEnv', 'PORT=3002;LOG_RETENTION_DAYS=14;PRINT_LOG_RETENTION_DAYS=365']);

  assert.match(state.Configured['ODV-UserLog'], /^PRINT_LOG_RETENTION_DAYS=365\r?$/m);
  assert.match(state.Configured['ODV-UserLog'], /^LOG_RETENTION_DAYS=14\r?$/m);
  assert.equal(state.Questions.length, 1, output);
  assert.equal(state.ChangesBeforeQuestion, 0, 'a service was changed before the question');
  assert.match(output.replace(/\s+/g, ' '), /deletes the older files for good/, output);
}, 120_000);

test('print records that follow a longer general retention keep it', async () => {
  const { state } = await run(installHarness, createWorkDir(), ['-UserEnv', 'PORT=3002;LOG_RETENTION_DAYS=400']);

  assert.match(state.Configured['ODV-UserLog'], /^PRINT_LOG_RETENTION_DAYS=400\r?$/m);
  assert.match(state.Configured['ODV-UserLog'], /^LOG_RETENTION_DAYS=400\r?$/m);
}, 120_000);

test('a longer retention is found in UTF-16 output from NSSM', async () => {
  const { state } = await run(installHarness, createWorkDir(),
    ['-UserEnv', 'PORT=3002;LOG_RETENTION_DAYS=14;PRINT_LOG_RETENTION_DAYS=365', '-WideOutput']);

  assert.match(state.Configured['ODV-UserLog'], /^PRINT_LOG_RETENTION_DAYS=365\r?$/m);
}, 120_000);

test('services whose settings cannot be read are not changed by the default answer', async () => {
  const { state, output } = await run(installHarness, createWorkDir(),
    ['-UserEnv', 'PORT=3002;PRINT_LOG_RETENTION_DAYS=365', '-Unreadable']);

  assert.equal(state.Changes, 0, output);
  assert.deepEqual(state.Status, { 'ODV-SystemLog': 'Running', 'ODV-UserLog': 'Running' });
  assert.match(output.replace(/\s+/g, ' '), /could not be read/, output);
}, 120_000);

test('services with the standard retention are installed again without a question', async () => {
  const { state } = await run(installHarness, createWorkDir(),
    ['-UserEnv', 'PORT=3002;LOG_RETENTION_DAYS=14;PRINT_LOG_RETENTION_DAYS=30']);

  assert.deepEqual(state.Questions, []);
  assert.match(state.Configured['ODV-UserLog'], /^PRINT_LOG_RETENTION_DAYS=30\r?$/m);
  assert.match(state.Configured['ODV-SystemLog'], /^LOG_RETENTION_DAYS=14\r?$/m);
}, 120_000);

test('a blank token answer keeps the token that the proxy already has', async () => {
  const { state } = await run(installHarness, createWorkDir(),
    ['-UserEnv', 'PORT=3002', '-SystemEnv', 'PORT=3001;LOG_TOKEN=present-test-token', '-TokenAnswer', 'blank']);

  assert.match(state.Configured['ODV-SystemLog'], /^LOG_TOKEN=present-test-token\r?$/m);
}, 120_000);

test('installed services get the current path of node.exe', async () => {
  const { state } = await run(installHarness, createWorkDir(), ['-UserEnv', 'PORT=3002']);

  assert.deepEqual(state.Application, { 'ODV-SystemLog': 'stand-in-node', 'ODV-UserLog': 'stand-in-node' });
}, 120_000);

function createDependencies(dir) {
  fs.writeFileSync(path.join(dir, 'package-lock.json'), '{}');
  fs.mkdirSync(path.join(dir, 'node_modules'));
  fs.writeFileSync(path.join(dir, 'node_modules', 'earlier.txt'), 'earlier');
}

const moduleFolders = (dir) => fs.readdirSync(dir).filter((name) => name.startsWith('node_modules'));

test('a failed npm installation leaves the earlier dependencies in place', async () => {
  const dir = createWorkDir();
  createDependencies(dir);
  const { state } = await run(dependencyHarness, dir, ['-NpmExitCode', '1']);

  assert.equal(state.Ok, false);
  assert.deepEqual(moduleFolders(dir), ['node_modules']);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'node_modules')), ['earlier.txt']);
}, 120_000);

test('a successful npm installation leaves no copy of the earlier dependencies', async () => {
  const dir = createWorkDir();
  createDependencies(dir);
  const { state } = await run(dependencyHarness, dir, ['-NpmExitCode', '0']);

  assert.equal(state.Ok, true);
  assert.deepEqual(moduleFolders(dir), ['node_modules']);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'node_modules')), ['new.txt']);
}, 120_000);
