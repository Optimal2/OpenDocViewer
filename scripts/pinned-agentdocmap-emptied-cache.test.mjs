import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterEach, test } from 'vitest';
import { isCleanCheckoutAt, resolvePinnedAgentDocMap } from './pinned-agentdocmap.mjs';

const tempRoots = [];

afterEach(() => {
  for (const dir of tempRoots.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function git(cwd, ...args) {
  const result = spawnSync(
    'git',
    ['-c', 'user.name=ODV Test', '-c', 'user.email=odv-test@example.invalid', '-c', 'commit.gpgsign=false', '-C', cwd, ...args],
    { encoding: 'utf8', windowsHide: true },
  );
  assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`);
  return String(result.stdout).trim();
}

function commitCli(repo, marker) {
  fs.writeFileSync(path.join(repo, 'src', 'cli.js'), `// ${marker}\n`);
  git(repo, 'add', '-A');
  git(repo, 'commit', '--quiet', '-m', marker);
  return git(repo, 'rev-parse', 'HEAD');
}

// A minimal AgentDocMap stand-in whose HEAD is one commit after the pinned one.
function fakeAgentDocMap() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-pinned-agentdocmap-'));
  tempRoots.push(root);
  const repo = path.join(root, 'AgentDocMap');
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  git(repo, 'init', '--quiet');
  git(repo, 'config', 'core.autocrlf', 'false');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules/\n');
  fs.writeFileSync(path.join(repo, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: { '': { name: 'agentdocmap' } } }));
  const pinned = commitCli(repo, 'pinned');
  commitCli(repo, 'newer');
  return { repo, pinned, cacheRoot: path.join(root, 'cache') };
}

function fakeInstall(dir) {
  fs.mkdirSync(path.join(dir, 'node_modules'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'node_modules', '.package-lock.json'), JSON.stringify({ packages: {} }));
}

function worktreeCount(repo) {
  return git(repo, 'worktree', 'list', '--porcelain').split('\n').filter((line) => line.startsWith('worktree ')).length;
}

test('a worktree deleted from the cache is created again by the next run', () => {
  const fake = fakeAgentDocMap();
  const options = { cacheRoot: fake.cacheRoot, install: fakeInstall };
  const target = path.join(fake.cacheRoot, fake.pinned);
  assert.deepEqual(resolvePinnedAgentDocMap(fake.repo, fake.pinned, options), { root: target, source: 'created' });

  // Emptying the temp directory removes the files but not the registration.
  fs.rmSync(target, { recursive: true, force: true });
  assert.equal(worktreeCount(fake.repo), 2, 'the deleted worktree is still registered');

  let resolved;
  assert.doesNotThrow(() => {
    resolved = resolvePinnedAgentDocMap(fake.repo, fake.pinned, options);
  });

  assert.deepEqual(resolved, { root: target, source: 'created' });
  assert.ok(isCleanCheckoutAt(target, fake.pinned));
  assert.deepEqual(fs.readdirSync(fake.cacheRoot), [fake.pinned]);
  assert.equal(worktreeCount(fake.repo), 2, 'the old registration is replaced, not kept beside the new one');
});
