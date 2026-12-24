// @vitest-environment node
// File: scripts/workflow-install-step.test.mjs
/**
 * Runs the real body of the dependency step in the release and CI workflows in Bash, with stand-ins
 * for node, npm, timeout, sleep and rm. A step that did not install anything must fail itself, with
 * the exit code of the command that failed.
 */

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Git for Windows' Bash: another bash.exe on PATH can be the one that starts WSL.
const shell = process.platform === 'win32'
  ? path.resolve(execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true }).trim(), '../../../bin/bash.exe')
  : 'bash';

/** The literal run block of the named step, without its YAML indentation. */
function readStep(workflow, name) {
  const lines = fs.readFileSync(path.join(repo, '.github', 'workflows', workflow), 'utf8').split(/\r?\n/);
  const start = lines.indexOf(`      - name: ${name}`);
  assert.ok(start >= 0, `${workflow} has no step "${name}"`);
  const run = lines.indexOf('        run: |', start);
  assert.ok(run >= 0, 'the step has no literal run block');
  const body = [];
  for (const line of lines.slice(run + 1)) {
    if (line.trim() && !line.startsWith('          ')) break;
    body.push(line.slice(10));
  }
  assert.match(body.join('\n'), /npm ci/);
  return body.join('\n');
}

const standIns = `
calls=0
timeout() {
  calls=$((calls + 1))
  echo "STAND-IN npm ci $calls"
  if [ "$calls" -ge "$SUCCEEDS_ON" ]; then return 0; fi
  return 124
}
node() { echo stand-in; }
npm() { echo stand-in; }
sleep() { :; }
rm() { :; }
`;

function runStep(succeedsOn, workflow = 'release.yml', name = 'Install deps (clean)') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-install-step-'));
  try {
    fs.writeFileSync(path.join(dir, 'step.sh'), `${standIns}\n${readStep(workflow, name)}\n`);
    const result = spawnSync(shell, ['step.sh'], {
      cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 30_000,
      env: { ...process.env, SUCCEEDS_ON: String(succeedsOn) },
    });
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    return { status: result.status, output, attempts: output.match(/STAND-IN npm ci/g)?.length ?? 0 };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('the dependency step fails with the exit code of npm ci when both attempts fail', () => {
  const { status, output, attempts } = runStep(3);
  assert.equal(status, 124, output);
  assert.equal(attempts, 2, output);
  assert.match(output, /attempt 2 failed with exit code 124/);
}, 60_000);

test('the dependency step succeeds when the second attempt does', () => {
  const { status, output, attempts } = runStep(2);
  assert.equal(status, 0, output);
  assert.equal(attempts, 2, output);
}, 60_000);

test('the CI dependency step fails with the exit code of npm ci when both attempts fail', () => {
  const { status, output, attempts } = runStep(3, 'ci.yml', 'Install deps');
  assert.equal(status, 124, output);
  assert.equal(attempts, 2, output);
  assert.match(output, /attempt 2 failed with exit code 124/);
}, 60_000);

test('the CI dependency step succeeds when the second attempt does', () => {
  const { status, output, attempts } = runStep(2, 'ci.yml', 'Install deps');
  assert.equal(status, 0, output);
  assert.equal(attempts, 2, output);
}, 60_000);
