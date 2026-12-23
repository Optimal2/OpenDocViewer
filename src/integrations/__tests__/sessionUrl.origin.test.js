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
});
