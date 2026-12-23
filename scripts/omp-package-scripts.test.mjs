// File: scripts/omp-package-scripts.test.mjs
/**
 * Runs the OMP packaging scripts in a throwaway repository with one example module. The packaging
 * script that normally comes from the OpenModulePlatform checkout is a stand-in inside that
 * repository, and npm is only ever a stand-in, so nothing is installed or built for real.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_NAME = 'example_module__example_app__web-app__example__1.0.0.zip';
// An empty zip archive: the end-of-central-directory record and nothing else.
const EMPTY_ZIP = Buffer.concat([Buffer.from([0x50, 0x4b, 0x05, 0x06]), Buffer.alloc(18)]);

const packagerStandIn = String.raw`
param([string]$ModuleKey, [string]$AppKey, [string]$PackageType, [string]$TargetName, [string]$Version,
  [string]$PayloadPath, [string]$OutputPath, [string[]]$ConfigurationFile, [string]$MinModuleDefinitionVersion)
$name = '{0}__{1}__{2}__{3}__{4}.zip' -f $ModuleKey, $AppKey, $PackageType, $TargetName, $Version
[byte[]]$emptyZip = @(80, 75, 5, 6) + (@(0) * 18)
[System.IO.File]::WriteAllBytes((Join-Path $OutputPath $name), $emptyZip)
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

/** A repository with the real packaging scripts and one web component. */
function createRepository() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-omp-package-'));
  tempRoots.push(root);
  const repo = path.join(root, 'repo');
  for (const name of ['build-universal-package.ps1', 'export-universal-package.ps1', 'build-repository-objects.ps1',
    'runtime-configuration-files.ps1']) {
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
  return { root, repo };
}

/**
 * Environment for a PowerShell child, without PSModulePath: a value inherited from PowerShell 7
 * makes Windows PowerShell load the wrong modules. `firstOnPath` is put first on the search path.
 */
function childEnvironment(firstOnPath) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toLowerCase() !== 'psmodulepath'));
  if (firstOnPath) {
    const key = Object.keys(env).find((name) => name.toLowerCase() === 'path') ?? 'PATH';
    env[key] = `${firstOnPath}${path.delimiter}${env[key] ?? ''}`;
  }
  return { ...env, NO_COLOR: '1', TERM: 'dumb' };
}

function runScript(repo, name, args, { shell = 'pwsh', firstOnPath } = {}) {
  // The same process-scope policy as scripts/setup-iis-odvproxy.test.mjs uses for Windows PowerShell.
  const policy = shell === 'powershell.exe' ? ['-ExecutionPolicy', 'RemoteSigned'] : [];
  return new Promise((resolve) => {
    execFile(
      shell,
      ['-NoLogo', '-NoProfile', '-NonInteractive', ...policy, '-File', path.join(repo, 'scripts', 'omp', name), ...args],
      { cwd: repo, encoding: 'utf8', timeout: 90_000, windowsHide: true, env: childEnvironment(firstOnPath) },
      (error, stdout, stderr) => {
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0, output: stdout + stderr });
      },
    );
  });
}

describe('artifact configuration files', () => {
  test('a supplied file is not silently left out when an existing package is reused', async () => {
    const { root, repo } = createRepository();
    write(repo, `artifacts/${PACKAGE_NAME}`, EMPTY_ZIP);
    const siteConfig = write(root, 'odv.site.config.js', 'window.__ODV_SITE_CONFIG__ = {};\n');

    const result = await runScript(repo, 'build-repository-objects.ps1',
      ['-AllComponents', '-OutputRoot', path.join(root, 'objects'), '-ArtifactConfigurationFile', `example-web:odv.site.config.js=${siteConfig}`]);

    assert.notEqual(result.code, 0, `the package was reused without the supplied configuration:\n${result.output}`);
    assert.match(result.output, /example-web/);
  }, 120_000);

  test('a file for an unknown component is an error', async () => {
    const { root, repo } = createRepository();
    write(repo, `artifacts/${PACKAGE_NAME}`, EMPTY_ZIP);
    const siteConfig = write(root, 'odv.site.config.js', 'window.__ODV_SITE_CONFIG__ = {};\n');

    const result = await runScript(repo, 'build-repository-objects.ps1',
      ['-AllComponents', '-OutputRoot', path.join(root, 'objects'), '-ArtifactConfigurationFile', `exmaple-web:odv.site.config.js=${siteConfig}`]);

    assert.notEqual(result.code, 0, `the unknown component key was ignored:\n${result.output}`);
    assert.match(result.output, /exmaple-web/);
  }, 120_000);
});

test('an unknown component key is an error', async () => {
  const { root, repo } = createRepository();
  write(repo, `artifacts/${PACKAGE_NAME}`, EMPTY_ZIP);

  const result = await runScript(repo, 'build-repository-objects.ps1',
    ['-ComponentKey', 'exmaple-web', '-OutputRoot', path.join(root, 'objects')]);

  assert.notEqual(result.code, 0, `the unknown component key was ignored:\n${result.output}`);
  assert.match(result.output, /exmaple-web/);
}, 120_000);

test('a package that is already in the output folder can be reused there', async () => {
  const { root, repo } = createRepository();
  const objects = path.join(root, 'objects');
  const existing = write(objects, `artifacts/${PACKAGE_NAME}`, EMPTY_ZIP);

  const result = await runScript(repo, 'build-repository-objects.ps1', ['-ComponentKey', 'example-web', '-OutputRoot', objects]);

  assert.equal(result.code, 0, result.output);
  assert.deepEqual(fs.readFileSync(existing), EMPTY_ZIP);
}, 120_000);

test('a package for the host named in the profile file does not take the global package name', async () => {
  const { root, repo } = createRepository();
  write(repo, `artifacts/${PACKAGE_NAME}`, EMPTY_ZIP);
  const profile = write(root, 'example-host.package-profile.json', JSON.stringify({ targetHostProfile: 'example-host' }));
  const output = path.join(root, 'packages');
  const globalPackage = write(output, 'example__global__1.0.0.zip', 'the existing global package');

  const result = await runScript(repo, 'build-universal-package.ps1',
    ['-UseExistingArtifacts', '-OutputDirectory', output, '-HostProfilePath', profile]);

  assert.equal(result.code, 0, result.output);
  assert.equal(fs.readFileSync(globalPackage, 'latin1'), 'the existing global package', 'the global package was replaced by the host package');
  assert.deepEqual(fs.readdirSync(output).sort(), ['example__example-host__1.0.0.zip', 'example__global__1.0.0.zip']);
}, 120_000);

// build-universal-package.cmd starts Windows PowerShell 5.1, which exists on Windows only.
test.skipIf(process.platform !== 'win32')('an npm warning does not stop the build in Windows PowerShell', async () => {
  const { root, repo } = createRepository();
  write(repo, 'package.json', '{"name":"example","version":"1.0.0"}');
  write(repo, 'package-lock.json', '{"name":"example","lockfileVersion":3,"packages":{}}');
  const npm = write(root, 'bin/npm.cmd', [
    '@echo off',
    'if "%~1"=="ci" echo npm warn deprecated example@1.0.0: stand-in warning 1>&2',
    'if "%~1"=="run" mkdir dist',
    'if "%~1"=="run" echo built> dist\\index.html',
    'exit /b 0',
    '',
  ].join('\r\n'));
  const objects = path.join(root, 'objects');

  const result = await runScript(repo, 'build-repository-objects.ps1',
    ['-AllComponents', '-BuildArtifacts', '-OutputRoot', objects], { shell: 'powershell.exe', firstOnPath: path.dirname(npm) });

  assert.match(result.output, /npm warn deprecated/, `the stand-in npm did not run:\n${result.output}`);
  assert.equal(result.code, 0, `npm exited 0 but the build stopped:\n${result.output}`);
  assert.ok(fs.existsSync(path.join(objects, 'artifacts', PACKAGE_NAME)), result.output);
}, 120_000);
