// File: scripts/omp-package-output-folder.test.mjs
/**
 * The universal package exporter refuses an output path that is an existing folder. Runs in a
 * throwaway repository; the object builder is a stand-in.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));

const builderStandIn = String.raw`
param([string]$RepositoryRoot, [string]$OutputRoot, [string]$Configuration)
$definitions = Join-Path $OutputRoot 'module-definitions'
$null = New-Item -ItemType Directory -Path $definitions -Force
[System.IO.File]::WriteAllText((Join-Path $definitions 'example.json'), '{"definitionVersion":"1.0.0"}')
`;

const tempRoots = [];

afterEach(() => {
  for (const dir of tempRoots.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

function runExporter(root, scripts, output) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath'));
  // The exporter works below the temporary folder of the user; keep that inside the test root too.
  const temp = path.join(root, 'temp');
  fs.mkdirSync(temp);
  return new Promise((resolve) => {
    execFile(
      'pwsh',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', path.join(scripts, 'export-universal-package.ps1'), '-OutputPath', output],
      {
        cwd: root, encoding: 'utf8', timeout: 90_000, windowsHide: true,
        env: { ...env, TEMP: temp, TMP: temp, TMPDIR: temp, NO_COLOR: '1', TERM: 'dumb' },
      },
      (error, stdout, stderr) => {
        // PowerShell breaks a long message into lines that start with a bar.
        resolve({ failed: Boolean(error), text: (stdout + stderr).replace(/[\s|]+/g, ' ') });
      },
    );
  });
}

test('an output path that is a folder is refused and the folder is left as it was', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-omp-folder-'));
  tempRoots.push(root);
  const repo = path.join(root, 'repo');
  const scripts = path.join(repo, 'scripts', 'omp');
  fs.mkdirSync(scripts, { recursive: true });
  for (const name of ['export-universal-package.ps1', 'runtime-configuration-files.ps1']) {
    fs.copyFileSync(path.join(here, 'omp', name), path.join(scripts, name));
  }
  fs.writeFileSync(path.join(scripts, 'build-repository-objects.ps1'), builderStandIn);
  fs.writeFileSync(path.join(repo, 'omp-components.json'), JSON.stringify({
    repositoryKey: 'example', repositoryVersion: '1.0.0', moduleDefinitions: [], components: [],
  }));
  const output = path.join(root, 'packages');
  fs.mkdirSync(output);

  const result = await runExporter(root, scripts, output);

  expect(fs.readdirSync(output), result.text).toEqual([]);
  assert.ok(result.failed, result.text);
  assert.match(result.text, /The output path is a folder/);
}, 120_000);
