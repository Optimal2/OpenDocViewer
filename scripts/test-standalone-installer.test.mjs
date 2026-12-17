// File: scripts/test-standalone-installer.test.mjs
/**
 * Runs the Pester tests for Invoke-MsiExec and the installer cleanup
 * (scripts/test-standalone-installer.Tests.ps1) as part of the Vitest suite. Nothing is installed, and the test that starts the real msiexec is left
 * out here because it opens a dialog; the installer-tests-windows job in CI runs it. A missing
 * Pester fails the test instead of skipping it, so a gate that cannot run never reads as passing.
 */

import assert from 'node:assert/strict';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const runner = path.join(here, 'run-standalone-installer-tests.ps1');

// More than the sum of the limits inside the Pester file (about 15 minutes), so a hanging
// implementation is reported by the test that found it and not by this wrapper.
const RUNNER_LIMIT_MS = 1_200_000;

// The cleanup and quoting tests run on Windows only.
const EXPECTED_PASSED = process.platform === 'win32' ? 19 : 8;

test('Invoke-MsiExec passes its Pester tests', async () => {
  const result = await new Promise((resolve) => {
    execFile(
      'pwsh',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', runner],
      {
        encoding: 'utf8',
        timeout: RUNNER_LIMIT_MS,
        windowsHide: true,
        env: { ...process.env, NO_COLOR: '1', TERM: 'dumb', ODV_TEST_REAL_MSIEXEC: '' },
      },
      (error, stdout, stderr) => {
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0, output: stdout + stderr });
      },
    );
  });
  assert.equal(result.code, 0, result.output);
  assert.ok(result.output.includes(`INSTALLER-TESTS passed=${EXPECTED_PASSED} failed=0`), result.output);
}, RUNNER_LIMIT_MS + 60_000);
