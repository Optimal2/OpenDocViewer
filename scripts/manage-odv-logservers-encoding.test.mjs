// File: scripts/manage-odv-logservers-encoding.test.mjs
/**
 * The log views of Manage-ODV-LogServers.ps1 in Windows PowerShell 5.1, which the script starts
 * when it needs elevation: the log files are UTF-8 without a byte order mark, and their text must
 * be shown as it was written. Only the two functions that show logs are loaded from the script.
 * On a system whose ANSI code page is UTF-8 the tests pass with and without -Encoding.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, 'Manage-ODV-LogServers.ps1');

const PRINT_LINE = '{"reason":"Återbesök","forWhom":"Avdelning Åäö"}';
const OUT_LINE = 'Log folder: D:\\Loggar\\Överföring';
const ERR_LINE = 'Cannot open D:\\Loggar\\Återställning';

// The result is written as character codes, so the code page of the console does not matter.
const harness = String.raw`
param([string]$ScriptPath, [string]$LogFolder, [string]$ResultPath)
$ErrorActionPreference = 'Stop'
$source = [System.IO.File]::ReadAllText($ScriptPath, [System.Text.Encoding]::UTF8)
$tokens = $null; $parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseInput($source, [ref]$tokens, [ref]$parseErrors)
foreach ($statement in $ast.EndBlock.Statements) {
  if ($statement -is [System.Management.Automation.Language.FunctionDefinitionAst] -and @('Tail-Logs', 'Show-ServiceLastLogs') -contains $statement.Name) {
    . ([scriptblock]::Create($statement.Extent.Text))
  }
}
$LOG_DIR = $LogFolder
$SVC_LOG_DIR = $LogFolder
$answers = New-Object System.Collections.Queue
$answers.Enqueue('2')
$answers.Enqueue('1')
function Read-Host { $answers.Dequeue() }
function Write-Header { }
function Get-Date { New-Object System.DateTime 2026, 1, 15, 12, 0, 0, ([System.DateTimeKind]::Utc) }
function Get-Codes($Text) { (([string]$Text).ToCharArray() | ForEach-Object { [int]$_ }) -join ' ' }
# Taking one line ends the wait for more.
$tail = Tail-Logs | Select-Object -First 1
$service = @(Show-ServiceLastLogs -ServiceName 'Test')
$result = @("CODEPAGE $([System.Text.Encoding]::Default.CodePage)", "TAIL $(Get-Codes $tail)")
$result += $service | ForEach-Object { "SERVICE $(Get-Codes $_)" }
[System.IO.File]::WriteAllLines($ResultPath, [string[]]$result, [System.Text.Encoding]::ASCII)
`;

/** Show the logs in Windows PowerShell. Returns the lines as text, and all results for messages. */
function showLogs() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-logservers-encoding-'));
  try {
    const harnessPath = path.join(dir, 'harness.ps1');
    const resultPath = path.join(dir, 'result.txt');
    fs.writeFileSync(harnessPath, harness, 'ascii');
    fs.writeFileSync(path.join(dir, 'print-2026-01-15.log'), `${PRINT_LINE}\n`, 'utf8');
    fs.writeFileSync(path.join(dir, 'Test.out.log'), `${OUT_LINE}\n`, 'utf8');
    fs.writeFileSync(path.join(dir, 'Test.err.log'), `${ERR_LINE}\n`, 'utf8');
    // An inherited PSModulePath would make Windows PowerShell load PowerShell 7's modules.
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toLowerCase() !== 'psmodulepath'));
    const run = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned',
      '-File', harnessPath, '-ScriptPath', script, '-LogFolder', dir, '-ResultPath', resultPath],
    { env, encoding: 'utf8', windowsHide: true, timeout: 90_000 });
    assert.equal(run.status, 0, `${run.stdout}${run.stderr}`);
    const result = fs.readFileSync(resultPath, 'ascii');
    const lines = (label) => result.split(/\r?\n/)
      .filter((line) => line.startsWith(`${label} `))
      .map((line) => String.fromCharCode(...line.slice(label.length + 1).split(' ').map(Number)));
    return { result, tail: lines('TAIL'), service: lines('SERVICE') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe.skipIf(process.platform !== 'win32')('the log views in Windows PowerShell', () => {
  test('following a log file shows its letters as they were written', () => {
    const { tail, result } = showLogs();
    assert.deepEqual(tail, [PRINT_LINE], result);
  }, 120_000);

  test('the last service output shows its letters as they were written', () => {
    const { service, result } = showLogs();
    assert.deepEqual(service, [OUT_LINE, ERR_LINE], result);
  }, 120_000);
});
