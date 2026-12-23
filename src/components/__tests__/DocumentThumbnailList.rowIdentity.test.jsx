// @vitest-environment jsdom
// File: src/components/__tests__/DocumentThumbnailList.rowIdentity.test.jsx
/**
 * The strip shows exactly the pages it is given when the list changes while it stays mounted.
 * All pages of one file share a sourceKey (createPagePlaceholders in DocumentLoader.js).
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import ViewerContext from '../../contexts/viewerContext.js';
import DocumentThumbnailList from '../DocumentThumbnailList.jsx';

vi.mock('react-i18next', () => {
  const t = (key) => key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});
vi.mock('../../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error() {} } }));

const PAGES = ['a', 'b'].flatMap((file, fileIndex) => [0, 1, 2].map((pageIndex) => {
  const allPagesIndex = fileIndex * 3 + pageIndex;
  return {
    sourceKey: `file-${file}`,
    status: 1,
    fullSizeStatus: 1,
    thumbnailStatus: 1,
    thumbnailUrl: `blob:page-${allPagesIndex}`,
    fullSizeUrl: `blob:page-${allPagesIndex}`,
    fileExtension: 'pdf',
    fileIndex,
    pageIndex,
    allPagesIndex,
    documentId: `doc-${file}`,
    documentNumber: fileIndex + 1,
    totalDocuments: 2,
    documentPageNumber: pageIndex + 1,
    documentPageCount: 3,
  };
}));

const context = {
  bundle: null,
  ensurePageAsset: async () => {},
  touchPageAsset: () => {},
  documentLoadingConfig: null,
  memoryPressureStage: 'normal',
  loadingRunActive: false,
};
const containerRef = { current: null };
const setPageNumber = () => {};

let container;
let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function show(pages) {
  await act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: context },
      createElement(DocumentThumbnailList, {
        allPages: pages,
        pageNumber: pages[0].allPagesIndex + 1,
        setPageNumber,
        thumbnailsContainerRef: containerRef,
        width: 220,
      })));
  });
}

const shownImages = () => Array.from(container.querySelectorAll('[role="listitem"] img.thumbnail'))
  .map((image) => image.getAttribute('src'));
const imagesOf = (pages) => pages.map((page) => page.thumbnailUrl);

it.each([
  ['a whole document is hidden', PAGES.slice(3)],
  ['one page of a document is hidden', PAGES.slice(1)],
])('shows only the remaining pages when %s', async (_name, remaining) => {
  await show(PAGES);
  expect(shownImages()).toEqual(imagesOf(PAGES));

  await show(remaining);
  expect(shownImages()).toEqual(imagesOf(remaining));

  await show(PAGES);
  expect(shownImages()).toEqual(imagesOf(PAGES));
});
