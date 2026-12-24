// @vitest-environment node
// File: src/integrations/__tests__/sessionToken.test.js
/** A URL-safe session token in `?sessiondata=` opens its documents, however many "-" and "_" it has. */
import { afterEach, expect, it, vi } from 'vitest';
import { ODV_BOOTSTRAP_MODES, bootstrapDetect } from '../bootstrapRuntime.js';

const ORIGIN = 'https://viewer.example';

/** Base64 of three ">" ends with "+", and of three "?" with "/". */
const bundle = {
  session: { id: `${'>'.repeat(12)}${'?'.repeat(12)}` },
  documents: ['101', '102'].map((id) => ({ documentId: id, files: [{ id, url: `/files/${id}.pdf`, ext: 'pdf' }] })),
};

const toUrlSafeToken = (value) => btoa(JSON.stringify(value))
  .replaceAll('+', '-')
  .replaceAll('/', '_')
  .replace(/=+$/, '');

afterEach(() => vi.unstubAllGlobals());

it('opens the documents of a URL-safe token with several "-" and "_"', async () => {
  const token = toUrlSafeToken(bundle);
  expect(token.split('-').length - 1).toBeGreaterThan(1);
  expect(token.split('_').length - 1).toBeGreaterThan(1);

  const search = `?sessiondata=${token}`;
  const page = { location: { href: `${ORIGIN}/viewer/${search}`, origin: ORIGIN, search } };
  page.parent = page; // opened directly, not in a host page
  vi.stubGlobal('window', page);

  const result = await bootstrapDetect();

  expect(result.mode).toBe(ODV_BOOTSTRAP_MODES.SESSION_TOKEN);
  expect(result.bundle.documents.map((entry) => entry.documentId)).toEqual(['101', '102']);
});
