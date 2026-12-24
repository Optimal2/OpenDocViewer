// File: scripts/omp-cmd-wrapper-timeout.test.mjs
/**
 * test-cmd-wrappers.ps1 must end the process tree of a command wrapper that exceeds the timeout
 * and report the repository as 'Timeout'. Runs the script in a throwaway workspace whose wrapper
 * starts a Node process that does not finish on its own within the test.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test, vi } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const TIMEOUT_SECONDS = 15;

// Calls the script the way another script does: the success stream is captured and stored as JSON,
// everything else goes to the console, and the exit code is passed on.
const caller = String.raw`
param([string]$ScriptPath, [string]$OutputRoot, [string]$LogRoot, [int]$TimeoutSeconds, [string]$ResultPath)
$captured = @(& $ScriptPath -RepositoryName 'hanging-repo' -OutputRoot $OutputRoot -LogRoot $LogRoot -PerRepositoryTimeoutSeconds $TimeoutSeconds)
$code = $LASTEXITCODE
$results = @($captured | Select-Object -Property Repository, Status, StdoutLog, Detail)
ConvertTo-Json -InputObject $results -Depth 3 | Set-Content -LiteralPath $ResultPath -Encoding utf8
exit $code
`;

function isRunning(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

// The script starts cmd.exe and taskkill.exe, so it runs on Windows only.
test.skipIf(process.platform !== 'win32')('a wrapper that exceeds the timeout is ended and reported', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-cmd-wrapper-'));
  const repo = path.join(root, 'workspace', 'hanging-repo');
  const scripts = path.join(repo, 'scripts', 'omp');
  const pidFile = path.join(root, 'child.pid');
  const outputFile = path.join(root, 'output.txt');
  const callerFile = path.join(root, 'caller.ps1');
  const resultFile = path.join(root, 'results.json');
  let pid = 0;
  try {
    fs.mkdirSync(scripts, { recursive: true });
    fs.writeFileSync(path.join(repo, 'omp-components.json'), '{"repositoryKey":"example","repositoryVersion":"1.0.0"}');

    // The shortest timeout the script accepts is 60 seconds. Only that limit is changed in the copy.
    const original = fs.readFileSync(path.join(here, 'omp', 'test-cmd-wrappers.ps1'), 'utf8');
    const shortened = original.replace('[ValidateRange(60, 3600)]', '[ValidateRange(1, 3600)]');
    assert.notEqual(shortened, original, 'the timeout range was not found in test-cmd-wrappers.ps1');
    fs.writeFileSync(path.join(scripts, 'test-cmd-wrappers.ps1'), shortened);

    fs.writeFileSync(path.join(scripts, 'build-universal-package.cmd'), '@echo off\r\n"%ODV_TEST_NODE%" "%~dp0hang.mjs"\r\n');
    // Ends by itself in the end, so that a failed test never leaves a process behind for good.
    fs.writeFileSync(path.join(scripts, 'hang.mjs'),
      "import fs from 'node:fs';\nfs.writeFileSync(process.env.ODV_TEST_PID_FILE, String(process.pid));\nsetTimeout(() => {}, 110_000);\n");

    fs.writeFileSync(callerFile, caller, 'ascii');

    // Output goes to a file: the child inherits the handles, and a pipe would stay open with it.
    const output = fs.openSync(outputFile, 'w');
    let result;
    try {
      result = spawnSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', callerFile,
        '-ScriptPath', path.join(scripts, 'test-cmd-wrappers.ps1'),
        '-OutputRoot', path.join(root, 'packages'), '-LogRoot', path.join(root, 'logs'),
        '-TimeoutSeconds', String(TIMEOUT_SECONDS), '-ResultPath', resultFile], {
        stdio: ['ignore', output, output],
        timeout: 90_000,
        windowsHide: true,
        env: { ...process.env, NO_COLOR: '1', TERM: 'dumb', ODV_TEST_NODE: process.execPath, ODV_TEST_PID_FILE: pidFile },
      });
    } finally {
      fs.closeSync(output);
    }
    const text = fs.readFileSync(outputFile, 'utf8');
    assert.ok(fs.existsSync(pidFile), `the wrapper never started its child process:\n${text}`);
    pid = Number(fs.readFileSync(pidFile, 'utf8'));

    assert.equal(result.error, undefined, text);
    assert.match(text, /^\[hanging-repo\] Timeout\s*$/m, `no 'Timeout' result was reported:\n${text}`);
    assert.equal(result.status, 1, text);

    // The caller gets the result object itself, and nothing else on the success stream.
    const results = JSON.parse(fs.readFileSync(resultFile, 'utf8'));
    assert.equal(results.length, 1, `expected one result object:\n${JSON.stringify(results)}`);
    assert.equal(results[0].Repository, 'hanging-repo');
    assert.equal(results[0].Status, 'Timeout');
    assert.ok(fs.existsSync(results[0].StdoutLog), `no standard output log at '${results[0].StdoutLog}'`);
    assert.ok(results[0].Detail, 'the result has no detail text');
    await vi.waitFor(() => assert.ok(!isRunning(pid), 'the child process of the wrapper is still running'), { timeout: 10_000, interval: 200 });
  } finally {
    if (pid > 0 && isRunning(pid)) process.kill(pid);
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  }
}, 150_000);
