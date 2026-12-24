// @vitest-environment jsdom
// File: src/app/bootConfig.siteRoot.test.js
/**
 * The odv.config.js at the site root may belong to another installation on the same host. A deployed
 * viewer in a subfolder does not start on it when its own file cannot be used; a development build
 * does. The boot script runs in a context of its own, as in bootConfig.startFailure.test.js.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const source = readFileSync('src/app/bootConfig.js', 'utf8')
  .replace('(async function boot()', 'globalThis.bootResult = (async function boot()')
  .replace("import('/src/manual-page/main.jsx')", "globalThis.startEntry('manual')")
  .replace("import('/src/index.jsx')", "globalThis.startEntry('viewer')");

const MISSING = { ok: false, type: 'text/html' };
const HTML_PAGE = { ok: true, type: 'text/html' };
const SCRIPT = { ok: true, type: 'application/javascript' };

let root;

beforeEach(() => {
  root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
});

afterEach(() => {
  root.remove();
});

/**
 * Run the boot script of a viewer in /viewer/ whose own odv.config.js gets `ownAnswer`, on a host
 * with a working odv.config.js at the site root.
 */
async function boot(mode, ownAnswer) {
  const loaded = [];
  const startEntry = vi.fn();
  const context = {
    URL,
    startEntry,
    process: { env: { NODE_ENV: mode } },
    console: { warn: vi.fn(), error: vi.fn() },
    window: {
      location: { href: 'https://host.example/viewer/', pathname: '/viewer/', reload: vi.fn() },
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    fetch: async (url) => {
      const path = url.split('?')[0];
      const answer = path === '/odv.config.js' ? SCRIPT : path === '/viewer/odv.config.js' ? ownAnswer : MISSING;
      return { ok: answer.ok, headers: { get: () => answer.type } };
    },
    document: {
      baseURI: 'https://host.example/viewer/',
      querySelector: () => null,
      getElementById: (id) => document.getElementById(id),
      createElement: (tag) => (tag === 'script' ? {} : document.createElement(tag)),
      head: { appendChild: (script) => { loaded.push(script.src.split('?')[0]); script.onload(); } },
    },
  };
  runInNewContext(source, context);
  await context.bootResult;
  return { loaded, startEntry };
}

it.each([
  ['is missing', MISSING],
  ['is answered with a web page', HTML_PAGE],
])('does not start a deployed viewer on the site root file when its own %s', async (_case, ownAnswer) => {
  const { loaded, startEntry } = await boot('production', ownAnswer);
  expect(loaded).toEqual([]);
  expect(startEntry).not.toHaveBeenCalled();
  expect(root.querySelector('[role="alert"] button')).not.toBeNull();
});

it('starts a development build on the site root file', async () => {
  const { loaded, startEntry } = await boot('development', MISSING);
  expect(loaded).toEqual(['/odv.config.js']);
  expect(startEntry).toHaveBeenCalledWith('viewer');
  expect(root.childNodes).toHaveLength(0);
});
