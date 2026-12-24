// File: scripts/odvproxy-template-routes.test.mjs
/**
 * The log proxy forwards the two addresses that the viewer posts to: `log` and `userlog/record`
 * below the proxy application (docs-src/log-servers.md). The template is read, not deployed; the
 * rules are evaluated the way IIS URL Rewrite does it, on the path without its leading slash.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));

test('the proxy template forwards posted log records to the server of each log', () => {
  const xml = fs.readFileSync(path.join(here, '..', 'IIS-ODVProxyApp', 'web.config.template'), 'utf8');
  const { document } = new JSDOM(xml, { contentType: 'text/xml' }).window;
  const rules = Array.from(document.getElementsByTagName('rule'));

  /** Where the first rule that takes a POST to this path sends it. */
  const targetOf = (requestPath) => rules.find((rule) => {
    const matches = (pattern, text) => new RegExp(pattern, 'i').test(text);
    const methods = Array.from(rule.querySelectorAll('conditions > add'))
      .filter((condition) => condition.getAttribute('input') === '{REQUEST_METHOD}');
    return matches(rule.querySelector('match').getAttribute('url'), requestPath)
      && methods.every((condition) => matches(condition.getAttribute('pattern'), 'POST'));
  })?.querySelector('action').getAttribute('url');

  expect({ log: targetOf('log'), 'userlog/record': targetOf('userlog/record') })
    .toEqual({ log: '__SYSTEM_LOG_URL__', 'userlog/record': '__USER_LOG_URL__' });
});
