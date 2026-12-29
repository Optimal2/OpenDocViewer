// File: scripts/omp-package-output.test.mjs
/**
 * What the OMP packaging scripts leave behind when something goes wrong: an earlier package stays
 * as it was, and an incomplete build output never becomes a package. Runs in a throwaway
 * repository; the packaging script of the OpenModulePlatform checkout and npm are stand-ins.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE = 'example__global__1.0.0.zip';

const packagerStandIn = String.raw`
param([string]$ModuleKey, [string]$AppKey, [string]$PackageType, [string]$TargetName, [string]$Version,
  [string]$PayloadPath, [string]$OutputPath, [string[]]$ConfigurationFile, [string]$MinModuleDefinitionVersion)
$name = '{0}__{1}__{2}__{3}__{4}.zip' -f $ModuleKey, $AppKey, $PackageType, $TargetName, $Version
[byte[]]$emptyZip = @(80, 75, 5, 6) + (@(0) * 18)
[System.IO.File]::WriteAllBytes((Join-Path $OutputPath $name), $emptyZip)
$global:LASTEXITCODE = 0
`;

// The exporter runs this hook in its own process, after the objects are built and before the
// package is written. The file it holds open cannot be read into the package.
const holdingHook = String.raw`
param($RepositoryRoot, $OutputRoot, $HostProfilePath, $ModuleKey, $TargetHostProfile, $Configuration)
$file = Join-Path $OutputRoot 'config-overlays/held.json'
[System.IO.File]::WriteAllText($file, '{}')
$global:HeldFile = [System.IO.File]::Open($file, 'Open', 'ReadWrite', 'None')
[System.IO.File]::WriteAllText((Join-Path (Split-Path -Parent $HostProfilePath) 'hook-ran.txt'), 'yes')
`;

const tempRoots = [];

afterEach(() => {
  for (const dir of tempRoots.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

function write(root, relativePath, content) {
  const file = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
}

function createRepository() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-omp-output-'));
  tempRoots.push(root);
  const repo = path.join(root, 'repo');
  for (const name of ['export-universal-package.ps1', 'build-repository-objects.ps1', 'runtime-configuration-files.ps1']) {
    write(repo, `scripts/omp/${name}`, fs.readFileSync(path.join(here, 'omp', name)));
  }
  write(repo, 'scripts/deployment/new-omp-artifact-package.ps1', packagerStandIn);
  write(repo, 'example.module-definition.json', JSON.stringify({ moduleKey: 'example_module', definitionVersion: '1.0.0' }));
  write(repo, 'omp-components.json', JSON.stringify({
    repositoryKey: 'example',
    repositoryVersion: '1.0.0',
    moduleDefinitions: [{ moduleKey: 'example_module', definitionVersion: '1.0.0', path: 'example.module-definition.json' }],
    components: [{
      componentKey: 'example-web',
      moduleKey: 'example_module',
      appKey: 'example_app',
      packageType: 'web-app',
      targetName: 'example',
      version: '1.0.0',
      projectPath: '.',
    }],
  }));
  // The scripts work below the temporary folder of the user; keep that inside the test root too.
  fs.mkdirSync(path.join(root, 'temp'));
  return { root, repo };
}

function runScript({ root, repo }, name, args, firstOnPath) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'psmodulepath'));
  if (firstOnPath) {
    const key = Object.keys(env).find((candidate) => candidate.toLowerCase() === 'path') ?? 'PATH';
    env[key] = `${firstOnPath}${path.delimiter}${env[key] ?? ''}`;
  }
  const temp = path.join(root, 'temp');
  return new Promise((resolve) => {
    execFile(
      'pwsh',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', path.join(repo, 'scripts', 'omp', name), ...args],
      {
        cwd: repo, encoding: 'utf8', timeout: 90_000, windowsHide: true,
        env: { ...env, TEMP: temp, TMP: temp, TMPDIR: temp, NO_COLOR: '1', TERM: 'dumb' },
      },
      (error, stdout, stderr) => {
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0, output: stdout + stderr });
      },
    );
  });
}

describe('universal package export', () => {
  test('a failed export leaves the earlier package as it was and no partial file', async () => {
    const repository = createRepository();
    write(repository.repo, 'scripts/omp/build-host-profile-objects.ps1', holdingHook);
    const profile = write(repository.root, 'example-host.package-profile.json', '{"targetHostProfile":"example-host"}');
    const output = path.join(repository.root, 'packages');
    const earlier = write(output, PACKAGE, 'the earlier package');

    const result = await runScript(repository, 'export-universal-package.ps1', ['-OutputPath', earlier, '-HostProfilePath', profile]);

    assert.ok(fs.existsSync(path.join(repository.root, 'hook-ran.txt')), `the export did not reach the package:\n${result.output}`);
    assert.notEqual(result.code, 0, result.output);
    assert.deepEqual(fs.readdirSync(output), [PACKAGE]);
    assert.equal(fs.readFileSync(earlier, 'latin1'), 'the earlier package');
  }, 120_000);

  test.skipIf(process.platform !== 'win32')('a blocked replacement preserves the previous read-only file', async () => {
    const repository = createRepository();
    const earlier = write(repository.repo, PACKAGE, 'earlier');
    write(repository.repo, 'scripts/omp/build-host-profile-objects.ps1', String.raw`
param($RepositoryRoot, $OutputRoot, $HostProfilePath, $ModuleKey, $TargetHostProfile, $Configuration)
$global:lock = [IO.File]::Open((Join-Path $RepositoryRoot '${PACKAGE}'), 'Open', 'Read', 'Read')
`);
    const profile = write(repository.root, 'example-host.package-profile.json', '{"targetHostProfile":"example-host"}');
    fs.chmodSync(earlier, 0o444);
    try {
      const result = await runScript(repository, 'export-universal-package.ps1', ['-OutputPath', earlier, '-HostProfilePath', profile]);
      assert.notEqual(result.code, 0, result.output);
      assert.equal(fs.readFileSync(earlier, 'utf8'), 'earlier');
      assert.equal(fs.statSync(earlier).mode & 0o200, 0);
    } finally {
      fs.chmodSync(earlier, 0o644);
    }
  }, 120_000);

  test('a successful export replaces the earlier package and leaves no partial file', async () => {
    const repository = createRepository();
    const output = path.join(repository.root, 'packages');
    const earlier = write(output, PACKAGE, 'the earlier package');

    const result = await runScript(repository, 'export-universal-package.ps1', ['-OutputPath', earlier]);

    assert.equal(result.code, 0, result.output);
    assert.deepEqual(fs.readdirSync(output), [PACKAGE]);
    const content = fs.readFileSync(earlier, 'latin1');
    assert.equal(content.slice(0, 2), 'PK', 'the earlier package was not replaced');
    assert.ok(content.includes('omp-universal-package.json'));
  }, 120_000);
});

// The stand-in for npm is a command file.
describe.skipIf(process.platform !== 'win32')('build output of a web component', () => {
  async function buildWith(repository, builtFile) {
    write(repository.repo, 'package.json', '{"name":"example","version":"1.0.0"}');
    const npm = write(repository.root, 'bin/npm.cmd', [
      '@echo off',
      'mkdir dist',
      `echo built> dist\\${builtFile}`,
      'exit /b 0',
      '',
    ].join('\r\n'));
    const objects = path.join(repository.root, 'objects');
    const result = await runScript(repository, 'build-repository-objects.ps1',
      ['-AllComponents', '-BuildArtifacts', '-OutputRoot', objects], path.dirname(npm));
    assert.ok(fs.existsSync(path.join(repository.repo, 'dist', builtFile)), `the stand-in npm did not run:\n${result.output}`);
    // PowerShell breaks a long message into lines that start with a bar.
    return { ...result, text: result.output.replace(/[\s|]+/g, ' '), packages: fs.readdirSync(path.join(objects, 'artifacts')) };
  }

  test('an output without index.html is an error and gives no package', async () => {
    const result = await buildWith(createRepository(), 'other.js');

    assert.notEqual(result.code, 0, result.output);
    assert.match(result.text, /has no index\.html/);
    assert.deepEqual(result.packages, []);
  }, 120_000);

  test('an output that lost the runtime configuration of the project is an error', async () => {
    const repository = createRepository();
    write(repository.repo, 'public/odv.config.js', 'window.__ODV_CONFIG__ = {};\n');
    const result = await buildWith(repository, 'index.html');

    assert.notEqual(result.code, 0, result.output);
    assert.match(result.text, /has no odv\.config\.js/);
    assert.deepEqual(result.packages, []);
  }, 120_000);
});
