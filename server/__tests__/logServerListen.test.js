// @vitest-environment node
// File: server/__tests__/logServerListen.test.js
/**
 * How both log servers start to listen: a port that is already in use is reported as an error
 * and never as a successful start, and the default listen address is loopback. The real server
 * modules run in-process; the socket itself is always bound to loopback here.
 */

import net from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ listens: [], written: [] }));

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
    app.listen = (port, ...rest) => {
      // Loopback only, so running the suite can never raise a firewall prompt.
      const server = listen(port, '127.0.0.1', ...rest.filter((argument) => typeof argument === 'function'));
      // Registered after the server's own callback, so that callback has run when this settles.
      const settled = new Promise((resolve) => {
        server.once('listening', () => resolve('listening'));
        server.once('error', (error) => resolve(error.code));
      });
      state.listens.push({ server, settled, host: rest.find((argument) => typeof argument === 'string') });
      return server;
    };
    return app;
  };
  return { ...actual, default: Object.assign(createApp, actual.default) };
});

/** Import a fresh instance of a server module and wait until its listen call has settled. */
async function start(modulePath, port) {
  vi.resetModules();
  for (const name of ['HOST', 'LOG_BIND_HOST', 'LOG_RETENTION_DAYS', 'PRINT_LOG_RETENTION_DAYS', 'TRUST_PROXY', 'ALLOWED_ORIGINS', 'JSON_LIMIT']) {
    vi.stubEnv(name, undefined);
  }
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('LOG_TOKEN', 'test-token');
  vi.stubEnv('PORT', String(port));
  const before = state.listens.length;
  await import(modulePath);
  const entry = state.listens[before];
  return { ...entry, outcome: await entry.settled };
}

const close = (server) => new Promise((resolve) => server.close(resolve));
const textOf = (spy) => spy.mock.calls.flat().map((value) => `${value?.code ?? ''} ${String(value)}`).join('\n');

const originalExitCode = process.exitCode;

afterEach(() => {
  process.exitCode = originalExitCode;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe.each([
  ['user', '../user-log-server.js'],
  ['system', '../system-log-server.js'],
])('%s log server start', (_name, modulePath) => {
  it('reports a port that is already in use and ends with a failure code', async () => {
    const occupant = net.createServer();
    await new Promise((resolve) => occupant.listen(0, '127.0.0.1', resolve));
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined);
    try {
      const { outcome } = await start(modulePath, occupant.address().port);
      expect(outcome).toBe('EADDRINUSE');
      expect(textOf(log)).not.toMatch(/listening on/i);
      expect(textOf(error)).toContain('EADDRINUSE');
      expect(Number(exit.mock.calls[0]?.[0] ?? process.exitCode ?? 0)).toBeGreaterThan(0);
    } finally {
      await close(occupant);
    }
  });

  it('asks for a loopback address when no other address is configured', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const { host, outcome, server } = await start(modulePath, 0);
    try {
      expect(outcome).toBe('listening');
      expect(['127.0.0.1', '::1', 'localhost']).toContain(host);
    } finally {
      await close(server);
    }
  });
});
