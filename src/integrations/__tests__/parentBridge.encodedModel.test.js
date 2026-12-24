// File: src/integrations/__tests__/parentBridge.encodedModel.test.js
// @vitest-environment node
/** A host page may expose its payload as base64 of UTF-8 JSON in `modelRaw`; the text is kept as it is. */
import { afterEach, expect, it, vi } from 'vitest';
import { ODV_BOOTSTRAP_MODES, bootstrapDetect } from '../bootstrapRuntime.js';

const ORIGIN = 'https://viewer.example';
const TITLE = 'Résumé – naïve ÅÄÖ 文書';

const payload = {
  session: { id: 'session' },
  documents: [{ documentId: '101', metadata: { title: TITLE }, files: [{ id: '101', url: '/files/résumé.pdf', ext: 'pdf' }] }],
};

const toBase64Utf8 = (value) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))));

afterEach(() => vi.unstubAllGlobals());

it('keeps letters outside ASCII in the metadata and file URLs of a base64 payload', async () => {
  vi.stubGlobal('window', {
    location: { href: `${ORIGIN}/viewer/`, origin: ORIGIN, search: '' },
    parent: { location: { href: `${ORIGIN}/host/` }, modelRaw: toBase64Utf8(payload) },
  });

  const result = await bootstrapDetect();

  expect(result.mode).toBe(ODV_BOOTSTRAP_MODES.PARENT_PAGE);
  const [entry] = result.bundle.documents;
  expect(entry.metadata).toEqual({ title: TITLE });
  expect(entry.files.map((file) => file.url)).toEqual([`${ORIGIN}/files/r%C3%A9sum%C3%A9.pdf`]);
});
