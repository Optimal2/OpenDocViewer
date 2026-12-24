// @vitest-environment node
// File: server/__tests__/systemLogTextLimits.test.js
/**
 * How much of a long text the system log server stores. Runs the real server in-process on a
 * loopback port with log files, retention sweeps and the listening socket captured.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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

const TOKEN = 'test-token';
const ELLIPSIS = chars(0x2026);
let port = 0;

/** Posts a record and returns it as it was stored. */
async function store(body) {
  const ingestion = () => state.written.filter((entry) => /ingestion-\d{4}-\d{2}-\d{2}\.log$/.test(entry.file));
  const before = ingestion().length;
  const response = await post(port, '/log', body, { 'x-log-token': TOKEN });
  expect(response.status).toBe(204);
  const lines = ingestion().slice(before);
  expect(lines).toHaveLength(1);
  return JSON.parse(lines[0].line);
}

beforeAll(async () => {
  for (const name of ['LOG_RETENTION_DAYS', 'ALLOWED_ORIGINS', 'JSON_LIMIT', 'TRUST_PROXY']) vi.stubEnv(name, undefined);
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('LOG_TOKEN', TOKEN);
  vi.stubEnv('PORT', '0');
  await import('../system-log-server.js');
  const server = state.servers[0];
  if (!server.listening) await new Promise((resolve) => server.once('listening', resolve));
  port = server.address().port;
});

afterAll(async () => {
  await Promise.all(state.servers.map((server) => new Promise((resolve) => server.close(resolve))));
  vi.unstubAllEnvs();
});

describe('system log server text limits', () => {
  it('stores a long message and a long component stack whole', async () => {
    const message = `${'m'.repeat(2999)}E`;
    const componentStack = `${'s'.repeat(4999)}E`;
    const record = await store({ level: 'error', message, context: { componentStack } });

    expect(record.message).toBe(message);
    expect(record.context.componentStack).toBe(componentStack);
  });

  it('cuts a text above the limits and marks the cut with an ellipsis', async () => {
    const record = await store({ message: 'm'.repeat(4100), context: { stack: 's'.repeat(9000) } });

    expect(record.message).toBe('m'.repeat(4000) + ELLIPSIS);
    expect(record.context.stack).toBe('s'.repeat(8000) + ELLIPSIS);
  });
});
