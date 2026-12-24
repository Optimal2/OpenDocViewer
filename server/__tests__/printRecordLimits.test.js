// @vitest-environment node
// File: server/__tests__/printRecordLimits.test.js
/**
 * The longest reason and recipient that the print record keeps. The limits are documented in
 * docs-src/log-servers.md ("User log server"), because a site configuration can allow more.
 */

import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { chars, post } from './logServerHarness.js';

const state = vi.hoisted(() => ({ servers: [], written: [] }));

// Log files are kept in memory: see fakeLogFileSystem in logServerHarness.js.
vi.mock('node:fs', async (importOriginal) => (await import('./logServerHarness.js')).fakeLogFileSystem(await importOriginal(), state));

vi.mock('dotenv', () => ({ default: { config: () => ({}) } }));

vi.mock('../logRetention.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, pruneRotatedLogs: async () => {}, scheduleLogRetention: () => null };
});

vi.mock('express', async (importOriginal) => {
  const actual = await importOriginal();
  const createApp = (...args) => {
    const app = actual.default(...args);
    const listen = app.listen.bind(app);
    // Loopback only, so running the suite can never raise a firewall prompt.
    app.listen = (port, ...rest) => {
      const server = listen(port, '127.0.0.1', ...rest.filter((argument) => typeof argument === 'function'));
      state.servers.push(server);
      return server;
    };
    return app;
  };
  return { ...actual, default: Object.assign(createApp, actual.default) };
});

let port = 0;

beforeAll(async () => {
  for (const name of ['LOG_RETENTION_DAYS', 'PRINT_LOG_RETENTION_DAYS', 'ODV_STRICT_ORIGIN', 'TRUST_PROXY', 'USER_LOG_RATE_LIMIT_PER_MINUTE']) {
    vi.stubEnv(name, undefined);
  }
  vi.stubEnv('PORT', '0');
  await import('../user-log-server.js');
  const server = state.servers[0];
  if (!server.listening) await new Promise((resolve) => server.once('listening', resolve));
  port = server.address().port;
});

afterAll(async () => {
  await Promise.all(state.servers.map((server) => new Promise((resolve) => server.close(resolve))));
  vi.unstubAllEnvs();
});

const ELLIPSIS = chars(0x2026);

async function record(body) {
  const before = state.written.length;
  const response = await post(port, '/userlog/record', body);
  expect(response).toEqual({ status: 200, text: 'true' });
  const lines = state.written.slice(before).filter((entry) => /print-\d{4}-\d{2}-\d{2}\.log$/.test(entry.file));
  expect(lines).toHaveLength(1);
  return JSON.parse(lines[0].line);
}

it('stores a reason of 500 characters whole and marks a longer one as cut', async () => {
  expect((await record({ reason: 'r'.repeat(500), forWhom: 'w' })).reason).toBe('r'.repeat(500));
  expect((await record({ reason: 'r'.repeat(600), forWhom: 'w' })).reason).toBe('r'.repeat(500) + ELLIPSIS);
});

it('stores a recipient of 200 characters whole and marks a longer one as cut', async () => {
  expect((await record({ reason: 'r', forWhom: 'w'.repeat(200) })).forWhom).toBe('w'.repeat(200));
  expect((await record({ reason: 'r', forWhom: 'w'.repeat(250) })).forWhom).toBe('w'.repeat(200) + ELLIPSIS);
});
