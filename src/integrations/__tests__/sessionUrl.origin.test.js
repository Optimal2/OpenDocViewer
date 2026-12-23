// File: src/integrations/__tests__/sessionUrl.origin.test.js
/**
 * The session URL is a same-origin fetch, as documented in docs-src/architecture.md.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFromSessionUrl } from '../sessionUrl.js';

const ORIGIN = 'https://viewer.example';

function openWith(sessionUrl, finalUrl = sessionUrl) {
  const search = `?sessionurl=${encodeURIComponent(sessionUrl)}`;
  vi.stubGlobal('window', { location: { href: `${ORIGIN}/OpenDocViewer/${search}`, origin: ORIGIN, search } });
  const fetchMock = vi.fn(async () => ({
    ok: true, status: 200, statusText: 'OK', url: finalUrl, redirected: finalUrl !== sessionUrl, text: async () => '{"documents":[]}',
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('session URL origin', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('reads an absolute URL on the origin of the viewer', async () => {
    const fetchMock = openWith(`${ORIGIN}/host/bundle.json`);
    expect((await readFromSessionUrl())?.data).toEqual({ documents: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['host', 'https://other.example/bundle.json'],
    ['port', 'https://viewer.example:8443/bundle.json'],
    ['scheme', 'http://viewer.example/bundle.json'],
  ])('does not fetch a URL with another %s', async (_label, sessionUrl) => {
    const fetchMock = openWith(sessionUrl);
    expect(await readFromSessionUrl()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not use a response that was redirected to another origin', async () => {
    openWith(`${ORIGIN}/host/bundle.json`, 'https://other.example/bundle.json');
    expect(await readFromSessionUrl()).toBeNull();
  });

  describe('with integrations.sessionUrl.allowedOrigins', () => {
    function allow(allowedOrigins) {
      window.__ODV_GET_CONFIG__ = () => ({ integrations: { sessionUrl: { allowedOrigins } } });
    }

    it.each([
      ['the exact origin', 'https://host.example'],
      ['a trailing slash', 'https://host.example/'],
      ['other letter case', 'HTTPS://Host.Example'],
      ['the default port', 'https://host.example:443'],
    ])('reads a listed origin written with %s', async (_label, entry) => {
      const fetchMock = openWith('https://host.example/bundle.json');
      allow([entry]);
      expect((await readFromSessionUrl())?.data).toEqual({ documents: [] });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('sends no cookies to a listed origin', async () => {
      const fetchMock = openWith('https://host.example/bundle.json');
      allow(['https://host.example']);
      await readFromSessionUrl();
      expect(fetchMock.mock.calls[0][1].credentials).toBe('same-origin');
    });

    it.each([
      ['another host', ['https://host.example'], 'https://other.example/bundle.json'],
      ['a subdomain', ['https://host.example'], 'https://a.host.example/bundle.json'],
      ['a host that starts with the listed one', ['https://host.example'], 'https://host.example.evil.test/bundle.json'],
      ['the listed host as user info', ['https://host.example'], 'https://host.example@evil.test/bundle.json'],
      ['another scheme', ['https://host.example'], 'http://host.example/bundle.json'],
      ['another port', ['https://host.example'], 'https://host.example:8443/bundle.json'],
      ['a wildcard entry', ['*'], 'https://host.example/bundle.json'],
      ['a wildcard host entry', ['https://*.example'], 'https://host.example/bundle.json'],
      ['an entry with a path', ['https://host.example/app'], 'https://host.example/bundle.json'],
      ['a text instead of a list', 'https://host.example', 'https://host.example/bundle.json'],
      ['entries that are not text', [null, 1, {}], 'https://host.example/bundle.json'],
      ['a blob URL of a listed origin', ['https://host.example'], 'blob:https://host.example/1'],
    ])('does not fetch: %s', async (_label, allowedOrigins, sessionUrl) => {
      const fetchMock = openWith(sessionUrl);
      allow(allowedOrigins);
      expect(await readFromSessionUrl()).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('uses a response that was redirected to a listed origin', async () => {
      openWith(`${ORIGIN}/host/bundle.json`, 'https://host.example/bundle.json');
      allow(['https://host.example']);
      expect((await readFromSessionUrl())?.data).toEqual({ documents: [] });
    });

    it('does not use a listed origin that redirects to one that is not listed', async () => {
      openWith('https://host.example/bundle.json', 'https://other.example/bundle.json');
      allow(['https://host.example']);
      expect(await readFromSessionUrl()).toBeNull();
    });
  });
});
