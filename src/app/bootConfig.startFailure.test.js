// @vitest-environment jsdom
// File: src/app/bootConfig.startFailure.test.js
/**
 * When a file the page needs cannot be fetched at startup, the page says so and offers a reload
 * instead of staying blank. The boot script runs in a context of its own, as in bootConfig.test.js,
 * with the page's real root element.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const source = readFileSync('src/app/bootConfig.js', 'utf8')
  .replace('(async function boot()', 'globalThis.bootResult = (async function boot()')
  .replace("import('/src/manual-page/main.jsx')", "globalThis.startEntry('manual')")
  .replace("import('/src/index.jsx')", "globalThis.startEntry('viewer')");

const PAGES = [
  ['viewer', {}],
  ['manual', { 'odv-app-base': '../', 'odv-page': 'manual' }],
];

let root;

beforeEach(() => {
  root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
});

afterEach(() => {
  root.remove();
});

/** Run the boot script on a page with these meta tags; `configOk` is the answer for odv.config.js. */
function boot({ meta, configOk, startEntry }) {
  const context = {
    URL,
    startEntry,
    console: { warn: vi.fn(), error: vi.fn() },
    window: {
      location: { href: 'https://host.example/viewer/manual/', pathname: '/viewer/manual/', reload: vi.fn() },
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    fetch: vi.fn(async (url) => ({
      ok: configOk && url.includes('/odv.config.js'),
      headers: { get: () => 'application/javascript' },
    })),
    document: {
      baseURI: 'https://host.example/viewer/manual/',
      querySelector: (selector) => {
        const name = /meta\[name="([^"]+)"\]/.exec(selector)?.[1];
        return name && meta[name] ? { getAttribute: () => meta[name] } : null;
      },
      getElementById: (id) => document.getElementById(id),
      createElement: (tag) => (tag === 'script' ? {} : document.createElement(tag)),
      head: { appendChild: (script) => script.onload() },
    },
  };
  runInNewContext(source, context);
  return context;
}

function expectMessageWithReload(context) {
  const message = root.querySelector('[role="alert"]');
  expect(message).not.toBeNull();
  expect(message.querySelector('[lang="en"]').textContent).toContain('could not start');
  expect(message.querySelector('[lang="sv"]').textContent).toContain('kunde inte starta');
  expect(context.window.location.reload).not.toHaveBeenCalled();
  message.querySelector('button').click();
  expect(context.window.location.reload).toHaveBeenCalledTimes(1);
  expect(context.console.error).toHaveBeenCalled();
}

it.each(PAGES)('says that the %s page could not start when odv.config.js cannot be fetched', async (_page, meta) => {
  const startEntry = vi.fn();
  const context = boot({ meta, configOk: false, startEntry });
  await context.bootResult;
  expect(startEntry).not.toHaveBeenCalled();
  expectMessageWithReload(context);
});

it.each(PAGES)('says that the %s page could not start when its script cannot be imported', async (page, meta) => {
  const startEntry = vi.fn(async () => { throw new Error('Failed to fetch dynamically imported module'); });
  const context = boot({ meta, configOk: true, startEntry });
  await expect(context.bootResult).resolves.toBeUndefined();
  expect(startEntry).toHaveBeenCalledWith(page);
  expectMessageWithReload(context);
});

it('writes nothing into the page when the application starts', async () => {
  const startEntry = vi.fn();
  await boot({ meta: {}, configOk: true, startEntry }).bootResult;
  expect(startEntry).toHaveBeenCalledTimes(1);
  expect(root.childNodes).toHaveLength(0);
});
