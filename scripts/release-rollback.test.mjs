// File: scripts/release-rollback.test.mjs
/**
 * What release.ps1 does with the checkout when the push fails. release.ps1 itself is never run:
 * its functions, the statement that saves the release commit and the push block are read from the
 * syntax tree and run in a temporary repository with a temporary bare origin. The repository's
 * pre-push hook stands for the local gate: it makes the parallel change and then fails.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, '..', 'release.ps1');
const TAG = 'v1.0.1';

const harness = String.raw`
param([string]$ScriptPath, [string]$RepoRoot, [string]$PrevHead, [string]$TagName)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$tokens = $null; $errors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($ScriptPath, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw "release.ps1 does not parse: $($errors[0].Message)" }
foreach ($definition in $ast.FindAll({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $false)) {
  . ([scriptblock]::Create($definition.Extent.Text))
}
$pushBlocks = @($ast.FindAll({ param($node)
  $node -is [System.Management.Automation.Language.TryStatementAst] -and $node.Body.Extent.Text -match 'Get-ReleasePushArguments' }, $false))
if ($pushBlocks.Count -ne 1) { throw "Expected one push block, found $($pushBlocks.Count)." }
$branch = 'main'
$preparedRelease = $false
foreach ($saved in $ast.FindAll({ param($node)
  $node -is [System.Management.Automation.Language.AssignmentStatementAst] -and $node.Left.Extent.Text -eq '$releaseCommit' }, $false)) {
  . ([scriptblock]::Create($saved.Extent.Text))
}
Write-Host 'HARNESS-READY'
. ([scriptblock]::Create($pushBlocks[0].Extent.Text))
Write-Host 'HARNESS-PUSHED'
`;

/** The environment without GIT_*: inside a git hook those would point at the outer repository. */
function cleanEnvironment() {
  const entries = Object.entries(process.env).filter(([name]) => !name.toUpperCase().startsWith('GIT_'));
  return { ...Object.fromEntries(entries), GIT_TERMINAL_PROMPT: '0', NO_COLOR: '1', TERM: 'dumb' };
}

/** Prepare a release, let the push fail after the hook has run duringPush, and return the outcome. */
function failPush(duringPush, scenario = '') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-release-rollback-'));
  try {
    const repo = path.join(dir, 'repo');
    const origin = path.join(dir, 'origin.git');
    const hooks = path.join(dir, 'hooks');
    const env = cleanEnvironment();
    const run = (cwd, args) => execFileSync('git', args, { cwd, env, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const git = (...args) => run(repo, args);

    fs.mkdirSync(repo);
    fs.mkdirSync(hooks);
    fs.writeFileSync(path.join(hooks, 'pre-push'), `#!/bin/sh\n${duringPush}\nexit 1\n`, { encoding: 'ascii', mode: 0o755 });
    run(dir, ['init', '--bare', origin]);
    git('init', '-b', 'main');
    for (const [key, value] of [['user.name', 'Release Test'], ['user.email', 'release-test@example.invalid'],
      ['commit.gpgsign', 'false'], ['tag.gpgsign', 'false'], ['core.autocrlf', 'false']]) git('config', key, value);
    git('remote', 'add', 'origin', origin);
    fs.writeFileSync(path.join(repo, 'tracked.txt'), 'original\n');
    fs.writeFileSync(path.join(repo, 'version.txt'), '1.0.0\n');
    git('add', '--all');
    git('commit', '-m', 'Before the release');
    const before = git('rev-parse', 'HEAD');
    fs.writeFileSync(path.join(repo, 'version.txt'), '1.0.1\n');
    git('commit', '-am', 'chore(release): 1.0.1');
    git('tag', '-a', TAG, '-m', 'chore(release): 1.0.1');
    const release = git('rev-parse', 'HEAD');
    if (scenario !== 'empty') run(origin, ['fetch', repo, before + ':refs/heads/main']);
    if (scenario === 'split') git('remote', 'set-url', '--push', 'origin', '../unreachable.git');
    if (scenario === 'published' || scenario === 'prepared') {
      run(origin, ['fetch', repo, 'refs/heads/main:refs/heads/main', 'refs/tags/' + TAG + ':refs/tags/' + TAG]);
    }
    if (scenario === 'staging') {
      for (const file of ['package.json', 'package-lock.json', 'omp-components.json', 'opendocviewer.module-definition.json', 'unexpected.txt']) {
        fs.writeFileSync(path.join(repo, file), '{}');
      }
      fs.mkdirSync(path.join(repo, 'docs-agent'));
      fs.writeFileSync(path.join(repo, 'docs-agent', 'map.json'), '{}');
    }
    git('config', 'core.hooksPath', hooks);

    const harnessPath = path.join(dir, 'harness.ps1');
    const staging = fs.readFileSync(script, 'utf8').split('Creating release commit and tag $tagName...')[1]
      .split('\n').slice(1).join('\n').split(/^\$null = Exec 'git' .*@\('commit'/m)[0];
    const program = scenario === 'prepared' ? harness.replace("Write-Host 'HARNESS-READY'", [
      '$preparedRelease = $true', '$localHead = $releaseCommit', '$remoteHead = $prevHead', "$prevHead = ''",
      'Remove-Variable releaseCommit', "Write-Host 'HARNESS-READY'",
    ].join('\n')) : harness;
    fs.writeFileSync(harnessPath, scenario === 'staging' ? harness.split('. ([scriptblock]::Create($pushBlocks')[0] + staging : program, 'ascii');
    const result = spawnSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', harnessPath,
      '-ScriptPath', script, '-RepoRoot', repo, '-PrevHead', before, '-TagName', TAG],
    { env, encoding: 'utf8', windowsHide: true, timeout: 90_000 });
    const output = `${result.stdout}${result.stderr}`;
    assert.match(output, /HARNESS-READY/, output);
    if (scenario !== 'published' && scenario !== 'prepared' && scenario !== 'staging') {
      assert.doesNotMatch(output, /HARNESS-PUSHED/, output);
      assert.notEqual(result.status, 0, output);
    }
    return {
      before,
      staged: git('diff', '--cached', '--name-only'),
      status: result.status,
      release,
      output,
      head: git('rev-parse', 'HEAD'),
      subject: git('log', '-1', '--format=%s'),
      tags: git('tag', '--list'),
      tracked: fs.readFileSync(path.join(repo, 'tracked.txt'), 'utf8'),
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('a failed push rolls the release back when the checkout is unchanged', () => {
  const after = failPush('');
  assert.equal(after.head, after.before, after.output);
  assert.equal(after.tags, '', after.output);
}, 120_000);

test('a failed push keeps an edit that was made during the push', () => {
  const after = failPush("printf 'edited meanwhile\\n' > tracked.txt");
  assert.equal(after.tracked, 'edited meanwhile\n', after.output);
  assert.equal(after.head, after.release, after.output);
  assert.equal(after.tags, TAG, after.output);
  assert.match(after.output, /tracked\.txt/);
  assert.match(after.output, /Nothing was rolled back/);
}, 120_000);

test('a failed push keeps a commit that was made during the push', () => {
  const after = failPush("git commit --allow-empty -m 'Made meanwhile'");
  assert.equal(after.subject, 'Made meanwhile', after.output);
  assert.equal(after.tags, TAG, after.output);
  assert.match(after.output, /Nothing was rolled back/);
}, 120_000);

test('the release commit is saved after it has been created', () => {
  const text = fs.readFileSync(script, 'utf8');
  const created = text.indexOf("@('commit', '-m',");
  const saved = text.indexOf('$releaseCommit = ');
  assert.ok(created > 0 && saved > created, `created at ${created}, saved at ${saved}`);
});

test('a concurrent file stops preparation without being staged', () => {
  const after = failPush('', 'staging');
  assert.doesNotMatch(after.staged, /unexpected/);
  assert.notEqual(after.status, 0);
  assert.match(after.output, /unexpected\.txt/);
}, 120_000);

test('a lost push result preserves the matching release on origin', () => {
  const after = failPush('', 'published');
  assert.equal(after.head, after.release, after.output);
  assert.equal(after.tags, TAG, after.output);
  assert.equal(after.status, 0, after.output);
}, 120_000);

test('an unreachable origin leaves publication undecided', () => {
  const after = failPush('git remote set-url origin ../missing.git');
  assert.equal(after.head, after.release, after.output);
  assert.equal(after.tags, TAG);
  assert.match(after.output, /unknown/i);
}, 120_000);

test.each(['empty', 'split'])('keeps the release when remote evidence is incomplete (%s)', (scenario) => {
  const after = failPush('', scenario);
  assert.equal(after.head, after.release, after.output);
  assert.equal(after.tags, TAG);
  assert.match(after.output, /unknown/i);
}, 120_000);

test('recognizes the matching remote refs for an earlier prepared release', () => {
  const after = failPush('', 'prepared');
  assert.equal(after.status, 0, after.output);
  assert.equal(after.head, after.release);
}, 120_000);
