// File: scripts/web-config-headers.test.mjs
/**
 * The viewer can be an application below an IIS site and then inherits the site's customHeaders.
 * IIS rejects a header name that is added twice (500.19), so public/web.config must remove each
 * name before it adds it. The file is read, not deployed.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));

test('public/web.config removes every response header before it adds it', () => {
  const xml = fs.readFileSync(path.join(here, '..', 'public', 'web.config'), 'utf8');
  const { document } = new JSDOM(xml, { contentType: 'text/xml' }).window;
  expect(Array.from(document.getElementsByTagName('parsererror')).map((node) => node.textContent)).toEqual([]);

  const added = new Set();
  const unprotected = [];
  for (const headers of Array.from(document.getElementsByTagName('customHeaders'))) {
    const removed = new Set();
    for (const entry of Array.from(headers.children)) {
      const name = entry.getAttribute('name');
      if (entry.tagName === 'remove') removed.add(name);
      if (entry.tagName === 'add') {
        added.add(name);
        if (!removed.has(name)) unprotected.push(name);
      }
    }
  }
  expect([...added].sort()).toEqual([
    'Cache-Control',
    'Content-Security-Policy',
    'Permissions-Policy',
    'Referrer-Policy',
    'X-Content-Type-Options',
    'X-Frame-Options',
  ]);
  expect(unprotected).toEqual([]);
});
