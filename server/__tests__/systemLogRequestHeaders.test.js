// @vitest-environment node
// File: server/__tests__/systemLogRequestHeaders.test.js
/**
 * How the system log server treats the token header and the Origin header, with ALLOWED_ORIGINS set.
 * Runs the real server in-process on its default listen address and a random port. Log files are
 * kept in memory.
 */

import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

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

const TOKEN = 'test-token';
const ALLOWED_ORIGIN = 'https://app.example.com';

/** POST one log record with these headers. */
function send(headers) {
  const { address, port } = state.servers[0].address();
  const payload = JSON.stringify({ level: 'info', message: 'm' });
  return new Promise((resolve, reject) => {
    const request = http.request({
      host: address,
      port,
      path: '/log',
      method: 'POST',
      agent: false,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload), ...headers },
    }, (response) => {
      response.resume();
      response.on('end', () => resolve({
        status: response.statusCode,
        allowedOrigin: response.headers['access-control-allow-origin'],
      }));
    });
    request.on('error', reject);
    request.end(payload);
  });
}

const ingestionLines = () => state.written.filter((entry) => /ingestion-\d{4}-\d{2}-\d{2}\.log$/.test(entry.file));

beforeAll(async () => {
  for (const name of ['LOG_BIND_HOST', 'LOG_RETENTION_DAYS', 'JSON_LIMIT', 'TRUST_PROXY', 'SYSTEM_LOG_RATE_LIMIT_PER_MINUTE']) {
    vi.stubEnv(name, undefined);
  }
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('LOG_TOKEN', TOKEN);
  vi.stubEnv('ALLOWED_ORIGINS', `${ALLOWED_ORIGIN}, https://admin.example.com`);
  vi.stubEnv('PORT', '0');
  await import('../system-log-server.js');
  const server = state.servers[0];
  if (!server.listening) await new Promise((resolve) => server.once('listening', resolve));
});

afterAll(async () => {
  await Promise.all(state.servers.map((server) => new Promise((resolve) => server.close(resolve))));
  vi.unstubAllEnvs();
});

describe('system log server request headers', () => {
  it.each([
    ['without a token', {}],
    ['with another token', { 'x-log-token': 'other-token' }],
  ])('answers 401 and writes nothing for a record %s', async (_label, headers) => {
    const before = ingestionLines().length;
    expect((await send(headers)).status).toBe(401);
    expect(ingestionLines()).toHaveLength(before);
  });

  it('writes a record that has the configured token', async () => {
    const before = ingestionLines().length;
    expect((await send({ 'x-log-token': TOKEN })).status).toBe(204);
    expect(ingestionLines()).toHaveLength(before + 1);
  });

  it.each([
    ['a configured origin', ALLOWED_ORIGIN, ALLOWED_ORIGIN],
    ['a longer host name that begins with a configured origin', `${ALLOWED_ORIGIN}.other.example`, undefined],
    ['an origin that is not configured', 'https://other.example', undefined],
  ])('answers %s with the matching cross-origin header', async (_label, origin, expected) => {
    const response = await send({ 'x-log-token': TOKEN, origin });
    expect(response).toEqual({ status: 204, allowedOrigin: expected });
  });
});
