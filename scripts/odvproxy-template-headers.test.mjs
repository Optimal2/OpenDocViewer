// File: scripts/odvproxy-template-headers.test.mjs
/**
 * The log proxy is an application below an IIS site and inherits the site's customHeaders. IIS
 * rejects a header name that is added twice (500.19), so the template must remove each name
 * before it adds it. The template is read, not deployed.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));

test('the proxy template removes every response header before it adds it', () => {
  const xml = fs.readFileSync(path.join(here, '..', 'IIS-ODVProxyApp', 'web.config.template'), 'utf8');
  const { document } = new JSDOM(xml, { contentType: 'text/xml' }).window;
  expect(Array.from(document.getElementsByTagName('parsererror')).map((node) => node.textContent)).toEqual([]);

  const added = [];
  const unprotected = [];
  for (const headers of Array.from(document.getElementsByTagName('customHeaders'))) {
    const removed = new Set();
    for (const entry of Array.from(headers.children)) {
      const name = entry.getAttribute('name');
      if (entry.tagName === 'remove') removed.add(name);
      if (entry.tagName === 'add') {
        added.push(name);
        if (!removed.has(name)) unprotected.push(name);
      }
    }
  }
  expect(added).toEqual(['X-Content-Type-Options', 'Referrer-Policy']);
  expect(unprotected).toEqual([]);
});
