// File: scripts/omp-script-tests.test.mjs
/**
 * Runs the Pester tests under scripts/omp (the version validator's strict
 * System.Version bump checks, build-repository-objects.ps1 platform-root
 * publishing and Unix-absolute-path handling) as part of the Vitest suite, so
 * scripts/local-ci.ps1 runs them in its unit-test step. Needs Pester 5 or
 * later; a missing Pester fails the test instead of skipping it, so a gate
 * that cannot run never reads as passing.
 *
 * The platform-root publishing tests run on Windows only (the shared helper's
 * Get-OmpPlatformFullPath rejects Unix absolute paths); Pester reports them
 * as skipped on other platforms. The Unix-absolute-path tests cover the
 * Linux side instead and skip on Windows.
 */

import assert from 'node:assert/strict';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const runner = path.join(here, 'run-omp-script-tests.ps1');

// More than the sum of the Pester fixture timeouts, so a hung run is reported
// by the test that caused it.
const RUNNER_LIMIT_MS = 600_000;

// CompareVersionBump (8) + StrictBump (10) run everywhere; PlatformRoot (4)
// runs on Windows only; UnixPath runs 2 on Windows and 3 everywhere else
// (the Unix-absolute dot-source cases skip on Windows).
// Four mapping checks need no platform checkout. The full integration case
// can skip without one. The environment conflict check is portable too.
// The function tests (8) skip only the junction case outside Windows.
const MINIMUM_PASSED = process.platform === 'win32' ? 37 : 33;

// The tests spawn git in throwaway repositories; strip platform-root and git
// environment variables from the host process so they cannot redirect it.
const environment = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => !/^(omp_platform_root|openmoduleplatformroot|omp_allow_missing_platform|git_.*)$/i.test(name),
    ),
  ),
  NO_COLOR: '1',
  TERM: 'dumb',
};

test('the minimum includes four portable mapping tests and the environment conflict test', () => {
  const otherTests = process.platform === 'win32' ? 24 : 21;
  assert.ok(MINIMUM_PASSED >= otherTests + 5);
});

test('OMP script Pester tests pass', async () => {
  const result = await new Promise((resolve) => {
    execFile(
      'pwsh',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', runner],
      { encoding: 'utf8', timeout: RUNNER_LIMIT_MS, windowsHide: true, env: environment },
      (error, stdout, stderr) => {
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0, output: stdout + stderr });
      },
    );
  });
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /OMP-SCRIPT-TESTS passed=\d+ failed=0/, result.output);
  const passed = Number(/OMP-SCRIPT-TESTS passed=(\d+)/.exec(result.output)[1]);
  assert.ok(passed >= MINIMUM_PASSED, `only ${passed} Pester tests ran:\n${result.output}`);
}, RUNNER_LIMIT_MS + 60_000);
