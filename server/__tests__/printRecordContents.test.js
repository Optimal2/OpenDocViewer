// @vitest-environment node
// File: server/__tests__/printRecordContents.test.js
/**
 * What the print record keeps of the viewer's JSON envelope (src/logging/userLogger.js): the
 * reason and the recipient. The other details are deliberately not stored
 * (docs-src/log-servers.md, "User log server").
 */

import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { post } from './logServerHarness.js';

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

it('keeps the reason and the recipient, and stores no document, page or session details', async () => {
  const response = await post(port, '/userlog/record', {
    event: { name: 'print', ts: '2026-01-01T00:00:00.000Z' },
    doc: { id: 'fake-document-id', title: 'fake-title.pdf', pageCount: 2 },
    user: { id: 'fake-claimed-user', name: null },
    meta: { reason: 'Test', forWhom: 'Test ward', pages: '31,47', copies: 1 },
    session: { id: 'fake-session-id' },
  });
  expect(response).toEqual({ status: 200, text: 'true' });

  const lines = state.written.filter((entry) => /print-\d{4}-\d{2}-\d{2}\.log$/.test(entry.file));
  expect(lines).toHaveLength(1);
  const { line } = lines[0];
  // The body never decides who the user is.
  expect(JSON.parse(line)).toMatchObject({
    userId: 'anonymous', action: 'print', reason: 'Test', forWhom: 'Test ward',
  });
  for (const value of ['fake-document-id', 'fake-title.pdf', '31,47', 'fake-session-id', 'fake-claimed-user']) {
    expect(line).not.toContain(value);
  }
});
