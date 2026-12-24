/** @vitest-environment node */
// The TIFF pages PageAssetRenderer draws on the main thread: each one is the requested page of its
// file, wherever the file stands in the session.
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('pdfjs-dist/legacy/build/pdf', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: '' }));
// A file of three pages, told apart by their widths.
vi.mock('utif2', () => ({
  decode: () => [10, 20, 30].map((width) => ({ width, height: 5 })),
  decodeImage: () => {},
  toRGBA8: ({ width, height }) => new Uint8Array(width * height * 4),
}));
vi.mock('../pageAssetWorkerPool.js', () => ({ createPageAssetWorkerPool: () => null }));
vi.mock('../pdfPageWorkerPool.js', () => ({ createPdfPageWorkerPool: () => null }));

import { PageAssetRenderer } from '../pageAssetRenderer.js';

/** The parts of a canvas that the TIFF path uses. */
const createCanvas = () => ({
  width: 0,
  height: 0,
  getContext: () => ({
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: () => {},
  }),
  toBlob: (callback, type) => callback(new Blob(['page'], { type })),
});

afterEach(() => { vi.unstubAllGlobals(); });

it('renders the requested page of a TIFF that is not the first file', async () => {
  const renderer = new PageAssetRenderer({
    tempStore: { getArrayBuffer: async () => new ArrayBuffer(8) },
    config: { backend: 'main-only' },
  });
  vi.stubGlobal('document', { createElement: createCanvas });

  const widths = [];
  for (const pageIndex of [0, 1, 2]) {
    const rendered = await renderer.renderPageAsset(
      { sourceKey: 'second-file', fileExtension: 'tiff', fileIndex: 1, pageIndex },
      { variant: 'full' }
    );
    widths.push(rendered.width);
  }
  expect(widths).toEqual([10, 20, 30]);
});
