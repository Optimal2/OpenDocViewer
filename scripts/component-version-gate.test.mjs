// File: scripts/component-version-gate.test.mjs
/**
 * The diff-based version checks in scripts/omp/validate-component-versions.ps1, run in a
 * throwaway git repository with one example module and one web component. Each case changes the
 * working tree and compares it with the committed baseline.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const BASELINE = { repository: '1.0.5', component: '1.0.5', definition: '2.0.5' };
const BUMPED = { repository: '1.0.6', component: '1.0.6', definition: '2.0.6' };
const LOWERED = { repository: '1.0.4', component: '1.0.4', definition: '2.0.4' };
// Files that decide what `npm run build` puts in dist/: a page entry, the generator of the
// standard manual, and the two modules vite.config.js imports.
const BUILD_INPUTS = ['manual/index.html', 'scripts/build-standard-manual.mjs', 'scripts/locale-resource-hash.mjs', 'scripts/ocr-assets.mjs'];

const tempRoots = [];

afterEach(() => {
  for (const dir of tempRoots.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

// No platform checkout is involved (Check 15 is reported as not verified), and git must not pick
// up a repository from the environment of the process that started the suite.
const environment = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(omp_platform_root|openmoduleplatformroot|git_.*)$/i.test(name))),
  OMP_ALLOW_MISSING_PLATFORM: '1',
  NO_COLOR: '1',
  TERM: 'dumb',
};

function createRepository() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-version-gate-'));
  tempRoots.push(root);
  const repo = path.join(root, 'repo');
  const write = (relativePath, content) => {
    const file = path.join(repo, relativePath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };
  const git = (...args) => {
    const result = spawnSync(
      'git',
      ['-c', 'user.name=ODV Test', '-c', 'user.email=odv-test@example.invalid', '-c', 'commit.gpgsign=false', '-C', repo, ...args],
      { encoding: 'utf8', windowsHide: true, env: environment },
    );
    assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`);
    return result.stdout.trim();
  };
  /** Write the version numbers consistently in the manifest and the module definition. */
  const setVersions = (versions, description = 'baseline') => {
    write('omp-components.json', JSON.stringify({
      repositoryKey: 'example',
      repositoryVersion: versions.repository,
      moduleDefinitions: [{ moduleKey: 'example_module', definitionVersion: versions.definition, path: 'example.module-definition.json' }],
      components: [{
        componentKey: 'example-web',
        moduleKey: 'example_module',
        appKey: 'example_app',
        packageType: 'web-app',
        targetName: 'example',
        version: versions.component,
        projectPath: '.',
        minModuleDefinitionVersion: '2.0.0',
      }],
    }, null, 2));
    write('example.module-definition.json', JSON.stringify({
      moduleKey: 'example_module',
      definitionVersion: versions.definition,
      description,
      compatibleArtifacts: [{ appKey: 'example_app', minVersion: '1.0.0', maxVersion: versions.component }],
    }, null, 2));
  };

  for (const name of ['validate-component-versions.ps1', 'validate-component-versions.helpers.ps1']) {
    write(`scripts/omp/${name}`, fs.readFileSync(path.join(here, 'omp', name)));
  }
  for (const name of ['package.json', 'README.md', 'src/app.js', 'scripts/local-tool.mjs', ...BUILD_INPUTS]) {
    write(name, name === 'package.json' ? '{"name":"example"}' : 'baseline\n');
  }
  setVersions(BASELINE);
  git('init', '--quiet');
  git('config', 'core.autocrlf', 'false');
  git('add', '-A');
  git('commit', '--quiet', '-m', 'Baseline');
  const baseCommit = git('rev-parse', 'HEAD');

  const validate = () => new Promise((resolve) => {
    execFile(
      'pwsh',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', path.join(repo, 'scripts', 'omp', 'validate-component-versions.ps1'), '-BaseCommit', baseCommit],
      { cwd: repo, encoding: 'utf8', timeout: 90_000, windowsHide: true, env: environment },
      (error, stdout, stderr) => {
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0, output: stdout + stderr });
      },
    );
  });
  return { write, setVersions, validate };
}

describe('changed build inputs', () => {
  test('files outside the build need no version bump, and a bumped source change passes', async () => {
    const repo = createRepository();
    repo.write('README.md', 'changed\n');
    repo.write('scripts/local-tool.mjs', 'changed\n');
    const unrelated = await repo.validate();
    assert.equal(unrelated.code, 0, unrelated.output);

    repo.write('src/app.js', 'changed\n');
    repo.setVersions(BUMPED);
    const bumped = await repo.validate();
    assert.equal(bumped.code, 0, bumped.output);
  }, 240_000);

  test.each(BUILD_INPUTS)('%s needs a version bump', async (file) => {
    const repo = createRepository();
    repo.write(file, 'changed\n');
    const result = await repo.validate();
    assert.equal(result.code, 1, `a changed build input passed without a version bump:\n${result.output}`);
    assert.match(result.output, /LOCKSTEP/);
  }, 120_000);
});

describe('lowered versions', () => {
  // One version is lowered at a time and the others are raised, so each check answers for itself.
  test.each([
    ['component', /component version \(current '1\.0\.4'/],
    ['repository', /repositoryVersion \(current '1\.0\.4'/],
  ])('a source change with a lowered %s version is rejected', async (lowered, message) => {
    const repo = createRepository();
    repo.write('src/app.js', 'changed\n');
    repo.setVersions({ ...BUMPED, [lowered]: LOWERED[lowered] });
    const result = await repo.validate();
    assert.equal(result.code, 1, `a ${lowered} version below the baseline was accepted as a bump:\n${result.output}`);
    assert.match(result.output, message);
  }, 120_000);

  test('a changed module definition with a lowered definition version is rejected', async () => {
    const repo = createRepository();
    repo.setVersions({ ...BASELINE, definition: LOWERED.definition }, 'changed');
    const result = await repo.validate();
    assert.equal(result.code, 1, `a definition version below the baseline was accepted as a bump:\n${result.output}`);
    assert.match(result.output, /2\.0\.4/);
  }, 120_000);
});
