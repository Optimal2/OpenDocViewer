// @vitest-environment node
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'vitest';

// Use Git for Windows' shell even when sh is absent from PATH.
const shell = process.platform === 'win32'
  ? path.resolve(execFileSync('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true }).trim(),
      '../../../bin/sh.exe')
  : 'sh';
const zero = '0'.repeat(40);
const sha = 'a'.repeat(40);
const deletion = `(delete) ${zero} refs/heads/old ${sha}\n`;
const commit = `refs/heads/topic ${sha} refs/heads/topic ${zero}\n`;

test.each([
  { name: 'multiple deletions', input: deletion + deletion.replace('old', 'other'), skipGate: true },
  { name: 'deletion with cache disabled', input: deletion, noCache: true, skipGate: true },
  { name: 'SHA-256 deletion', input: `(delete)\t${'0'.repeat(64)} refs/heads/old ${'a'.repeat(64)}\r\n`, skipGate: true },
  { name: 'deletion and commit', input: deletion + commit },
  { name: 'commit', input: commit },
  { name: 'tag push', input: commit.replaceAll('heads/', 'tags/') },
  { name: 'empty input', input: '' },
  { name: 'malformed line after deletion', input: deletion + 'bad ref\n' },
  { name: 'extra field', input: deletion.trimEnd() + ' extra\n' },
  { name: 'nonzero local SHA with a zero prefix', input: deletion.replace(zero, '0'.repeat(39) + '1') },
  { name: 'wrong zero length', input: deletion.replace(zero, zero + '0') },
  { name: 'failing gate', input: commit, exitCode: 7 },
])('pre-push: $name', ({ input, skipGate = false, noCache = false, exitCode = 0 }) => {
  const root = mkdtempSync(path.join(process.env.AO_JOB_SCRATCH || tmpdir(), 'pre-push-'));
  try {
    mkdirSync(path.join(root, '.githooks'));
    mkdirSync(path.join(root, 'scripts'));
    copyFileSync(new URL('../.githooks/pre-push', import.meta.url), path.join(root, '.githooks/pre-push'));
    writeFileSync(path.join(root, 'scripts/local-ci.ps1'),
      `Set-Content -LiteralPath (Join-Path $PSScriptRoot 'ran') -Value 'yes'\nexit ${exitCode}\n`);

    const result = spawnSync(shell, ['.githooks/pre-push'], {
      cwd: root, input, encoding: 'utf8', windowsHide: true, timeout: 30_000,
      env: { ...process.env, OMP_GATE_NOCACHE: noCache ? '1' : '' },
    });
    assert.ifError(result.error);
    assert.equal(result.status, skipGate ? 0 : exitCode, result.stdout + result.stderr);
    assert.equal(existsSync(path.join(root, 'scripts/ran')), !skipGate);
    if (skipGate) assert.match(result.stdout.trim(), /^pre-push: .*deletes remote refs only.*$/);
    if (exitCode) assert.match(result.stdout, /PRE-PUSH GATE FAILED/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 35_000);
