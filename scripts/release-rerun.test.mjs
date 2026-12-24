// File: scripts/release-rerun.test.mjs
/**
 * What release.ps1 does after a successful push when origin cannot be read, and when the same
 * command is run again. release.ps1 itself is never run: its functions and the statements under
 * test are read from the syntax tree and run in a temporary repository with a temporary bare
 * origin. No version is bumped.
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
param([string]$ScriptPath, [string]$RepoRoot, [string]$Part, [switch]$Publish)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$tokens = $null; $errors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($ScriptPath, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw "release.ps1 does not parse: $($errors[0].Message)" }
foreach ($definition in $ast.FindAll({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $false)) {
  . ([scriptblock]::Create($definition.Extent.Text))
}
# The retries for the remote tag need no real pause here.
function Start-Sleep { param([int]$Seconds) }

$all = @($ast.EndBlock.Statements)
$first = -1; $last = -1
for ($n = 0; $n -lt $all.Count; $n++) {
  $node = $all[$n]
  if ($Part -eq 'state') {
    # From reading HEAD to the last statement before a new version is made.
    if ($first -lt 0 -and $node -is [System.Management.Automation.Language.AssignmentStatementAst] -and $node.Left.Extent.Text -eq '$localHead') { $first = $n }
    if ($last -lt 0 -and $node -is [System.Management.Automation.Language.IfStatementAst] -and $node.Clauses[0].Item1.Extent.Text -eq '-not $preparedRelease') { $last = $n - 1 }
  } elseif ($node -is [System.Management.Automation.Language.TryStatementAst] -and $node.Body.Extent.Text -match 'Get-ReleasePushArguments') {
    # From the push to the end of the script.
    $first = $n; $last = $all.Count - 1
  }
}
if ($first -lt 0 -or $last -lt $first) { throw "The statements for '$Part' were not found." }

$branch = 'main'
$tagName = '${TAG}'
$preparedRelease = $false
$prevHead = ''
Write-Host 'HARNESS-READY'
try {
  foreach ($statement in $all[$first..$last]) { . ([scriptblock]::Create($statement.Extent.Text)) }
  Write-Host "HARNESS-FINISHED prepared=$preparedRelease"
} catch {
  Write-Host "HARNESS-STOPPED $($_.Exception.Message)"
}
`;

/** The environment without GIT_*: inside a git hook those would point at the outer repository. */
function cleanEnvironment() {
  const entries = Object.entries(process.env).filter(([name]) => !name.toUpperCase().startsWith('GIT_'));
  return { ...Object.fromEntries(entries), GIT_TERMINAL_PROMPT: '0', NO_COLOR: '1', TERM: 'dumb' };
}

/**
 * Create a repository with a local release commit and tag on top of origin, let arrange change
 * that state, run one part of release.ps1 and return its output and the tags on origin.
 */
function runPart(part, arrange, { publish = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-release-rerun-'));
  try {
    const repo = path.join(dir, 'repo');
    const origin = path.join(dir, 'origin.git');
    const hooks = path.join(dir, 'hooks');
    const env = cleanEnvironment();
    const run = (cwd, args) => execFileSync('git', args, { cwd, env, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const git = (...args) => run(repo, args);
    const setVersion = (version) => fs.writeFileSync(path.join(repo, 'package.json'), `${JSON.stringify({ version })}\n`);

    fs.mkdirSync(repo);
    fs.mkdirSync(hooks);
    run(dir, ['init', '--bare', origin]);
    git('init', '-b', 'main');
    for (const [key, value] of [['user.name', 'Release Test'], ['user.email', 'release-test@example.invalid'],
      ['commit.gpgsign', 'false'], ['tag.gpgsign', 'false'], ['core.autocrlf', 'false'], ['core.hooksPath', hooks]]) git('config', key, value);
    git('remote', 'add', 'origin', origin);
    setVersion('1.0.0');
    git('add', '--all');
    git('commit', '-m', 'Before the release');
    git('push', 'origin', 'main');
    setVersion('1.0.1');
    git('commit', '-am', 'chore(release): 1.0.1');
    git('tag', '-a', TAG, '-m', 'chore(release): 1.0.1');
    arrange({ git, origin, missing: path.join(dir, 'missing.git') });

    const harnessPath = path.join(dir, 'harness.ps1');
    fs.writeFileSync(harnessPath, harness, 'ascii');
    const result = spawnSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', harnessPath,
      '-ScriptPath', script, '-RepoRoot', repo, '-Part', part, ...(publish ? ['-Publish'] : [])],
    { env, encoding: 'utf8', windowsHide: true, timeout: 90_000 });
    assert.match(`${result.stdout}`, /HARNESS-READY/, `${result.stdout}${result.stderr}`);
    // PowerShell may wrap a long warning, so the texts are compared with single spaces.
    return { output: result.stdout.replace(/\s+/g, ' '), originTags: run(origin, ['tag', '--list']) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Pushing works, but every read from origin fails, as when the connection drops after the push. */
function breakReadsFromOrigin({ git, origin, missing }) {
  git('config', 'remote.origin.pushurl', origin);
  git('config', 'remote.origin.url', missing);
}

const publishRelease = ({ git }) => git('push', '--atomic', 'origin', 'main', `refs/tags/${TAG}`);

test('a failed read from origin after the push does not end the release with an error', () => {
  const { output, originTags } = runPart('push', breakReadsFromOrigin);
  assert.equal(originTags, TAG, output);
  assert.match(output, /HARNESS-FINISHED/, output);
  assert.match(output, /origin could not be read after the push\. Do not run the release again/, output);
}, 120_000);

test('the release says that the push succeeded before it reads origin again', () => {
  const { output, originTags } = runPart('push', breakReadsFromOrigin);
  assert.equal(originTags, TAG, output);
  const pushed = output.indexOf(`the tag ${TAG} have been pushed to origin`);
  const warned = output.indexOf('Push verification:');
  assert.ok(pushed >= 0 && warned > pushed, output);
}, 120_000);

test('running the release again after it was pushed stops before a new version', () => {
  for (const publish of [true, false]) {
    const { output } = runPart('state', publishRelease, { publish });
    assert.match(output, /HARNESS-STOPPED HEAD is already the release commit of v1\.0\.1/, output);
  }
}, 240_000);

test('a new commit after a published release can be released', () => {
  const { output } = runPart('state', (state) => {
    publishRelease(state);
    state.git('commit', '--allow-empty', '-m', 'Next change');
    state.git('push', 'origin', 'main');
  });
  assert.match(output, /HARNESS-FINISHED prepared=False/, output);
}, 120_000);

test('a prepared release that is not pushed yet is still recognized', () => {
  const { output } = runPart('state', () => {});
  assert.match(output, /HARNESS-FINISHED prepared=True/, output);
}, 120_000);
