// File: scripts/release-encoding.test.mjs
/**
 * How release.ps1 reads the output of the commands it starts when the console uses a legacy code
 * page. release.ps1 itself is never run: its functions and the statements that find the repository
 * are read from the syntax tree and run against a temporary repository.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, '..', 'release.ps1');
const MARKER = 'marker.txt';

// ASCII only. The results are written as True or False, because the output of the harness itself
// goes through the legacy code page.
const harness = String.raw`
param([string]$ScriptPath, [string]$StartFolder, [string]$NodePath, [string]$Part)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$tokens = $null; $errors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($ScriptPath, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw "release.ps1 does not parse: $($errors[0].Message)" }
foreach ($definition in $ast.FindAll({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $false)) {
  . ([scriptblock]::Create($definition.Extent.Text))
}

[Console]::OutputEncoding = [System.Text.Encoding]::GetEncoding(850)
$letters = [string]::new([char[]]@(0xE5, 0xE4, 0xF6))

# Shows that this console really decodes UTF-8 wrongly when no encoding is given.
$probeInfo = [System.Diagnostics.ProcessStartInfo]::new()
$probeInfo.FileName = $NodePath
$probeInfo.ArgumentList.Add('-e')
$probeInfo.ArgumentList.Add("process.stdout.write('\u00e5\u00e4\u00f6')")
$probeInfo.RedirectStandardOutput = $true
$probeInfo.UseShellExecute = $false
$probeInfo.CreateNoWindow = $true
$probe = [System.Diagnostics.Process]::Start($probeInfo)
$probeText = $probe.StandardOutput.ReadToEnd()
$probe.WaitForExit()
Write-Host "HARNESS-READY legacy=$($probeText.Length -gt 0 -and $probeText -cne $letters)"

try {
  if ($Part -eq 'stderr') {
    $result = Exec $NodePath @('-e', "process.stderr.write('\u00e5\u00e4\u00f6')") -Quiet
    Write-Host "HARNESS-FINISHED same=$($result.Err -ceq $letters)"
  } else {
    $all = @($ast.EndBlock.Statements)
    $first = -1; $last = -1
    for ($n = 0; $n -lt $all.Count; $n++) {
      $node = $all[$n]
      if ($first -lt 0 -and $node -is [System.Management.Automation.Language.TryStatementAst] -and $node.Body.Extent.Text -match '--show-toplevel') { $first = $n }
      if ($last -lt 0 -and $node -is [System.Management.Automation.Language.IfStatementAst] -and $node.Clauses[0].Item1.Extent.Text -eq '$inside -ne ''true''') { $last = $n }
    }
    if ($first -lt 0 -or $last -lt $first) { throw 'The statements that find the repository were not found.' }
    $scriptDir = $StartFolder
    foreach ($statement in $all[$first..$last]) { . ([scriptblock]::Create($statement.Extent.Text)) }
    Write-Host "HARNESS-FINISHED found=$(Test-Path -LiteralPath (Join-Path $repoRoot '${MARKER}') -PathType Leaf)"
  }
} catch {
  Write-Host "HARNESS-STOPPED $($_.Exception.Message)"
}
`;

/** The environment without GIT_*: inside a git hook those would point at the outer repository. */
function cleanEnvironment() {
  const entries = Object.entries(process.env).filter(([name]) => !name.toUpperCase().startsWith('GIT_'));
  return { ...Object.fromEntries(entries), GIT_TERMINAL_PROMPT: '0', NO_COLOR: '1', TERM: 'dumb' };
}

/** Run one part of the harness with a repository whose folder name has non-ASCII letters. */
function runPart(part) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-release-encoding-'));
  try {
    const env = cleanEnvironment();
    const repo = path.join(dir, 'repo-\u00e5\u00e4\u00f6');
    fs.mkdirSync(repo);
    fs.writeFileSync(path.join(repo, MARKER), 'marker\n');
    execFileSync('git', ['init', '-b', 'main'], { cwd: repo, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

    const harnessPath = path.join(dir, 'harness.ps1');
    fs.writeFileSync(harnessPath, harness, 'ascii');
    const result = spawnSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', harnessPath,
      '-ScriptPath', script, '-StartFolder', repo, '-NodePath', process.execPath, '-Part', part],
    { env, encoding: 'utf8', windowsHide: true, timeout: 90_000 });
    const output = `${result.stdout}${result.stderr}`;
    assert.match(output, /HARNESS-READY legacy=True/, output);
    return output;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Only Windows has a console code page that differs from the encoding git and npm write.
describe.skipIf(process.platform !== 'win32')('release.ps1 with a legacy console code page', () => {
  test('the repository is found when its path has non-ASCII letters', () => {
    const output = runPart('root');
    assert.match(output, /HARNESS-FINISHED found=True/, output);
  }, 120_000);

  test('the error text of a command keeps its non-ASCII letters', () => {
    const output = runPart('stderr');
    assert.match(output, /HARNESS-FINISHED same=True/, output);
  }, 120_000);
});
