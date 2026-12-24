// @vitest-environment node
// File: server/__tests__/userLogStrictSetting.test.js
/**
 * ODV_STRICT_ORIGIN=true in the environment of the user log server: a print record needs an Origin,
 * Referer or Sec-Fetch-Site header. Runs the real server in-process on its default listen address
 * and a random port. Log files are kept in memory.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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
    app.listen = (...listenArgs) => {
      const server = listen(...listenArgs);
      state.servers.push(server);
      return server;
    };
    return app;
  };
  return { ...actual, default: Object.assign(createApp, actual.default) };
});

const record = { reason: 'r', forWhom: 'w' };
const send = (headers) => post(state.servers[0].address().port, '/userlog/record', record, headers);
const printLines = () => state.written.filter((entry) => /print-\d{4}-\d{2}-\d{2}\.log$/.test(entry.file));

beforeAll(async () => {
  for (const name of ['LOG_BIND_HOST', 'LOG_RETENTION_DAYS', 'PRINT_LOG_RETENTION_DAYS', 'TRUST_PROXY', 'USER_LOG_RATE_LIMIT_PER_MINUTE']) {
    vi.stubEnv(name, undefined);
  }
  vi.stubEnv('PORT', '0');
  vi.stubEnv('ODV_STRICT_ORIGIN', 'true');
  await import('../user-log-server.js');
  const server = state.servers[0];
  if (!server.listening) await new Promise((resolve) => server.once('listening', resolve));
});

afterAll(async () => {
  await Promise.all(state.servers.map((server) => new Promise((resolve) => server.close(resolve))));
  vi.unstubAllEnvs();
});

describe('user log server with ODV_STRICT_ORIGIN=true', () => {
  it('answers 403 and writes nothing for a record without any origin header', async () => {
    expect((await send({})).status).toBe(403);
    expect(printLines()).toEqual([]);
  });

  it('writes a record that the browser marks as same-origin', async () => {
    const before = printLines().length;
    expect((await send({ 'sec-fetch-site': 'same-origin' })).status).toBe(200);
    expect(printLines()).toHaveLength(before + 1);
  });
});
