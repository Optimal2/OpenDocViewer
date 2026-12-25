// File: src/utils/__tests__/softMemoryPressure.test.js
/**
 * The soft memory-pressure stage only lowers: render limits, cache limits and the thumbnail loading
 * strategy that a site has set lower are kept.
 */
import { expect, it } from 'vitest';
import { applyMemoryPressureStage, getDocumentLoadingConfig } from '../documentLoadingConfig.js';

const SITE_RENDER = {
  thumbnailSourceStrategy: 'dedicated',
  thumbnailLoadingStrategy: 'viewport',
  fullPageCacheLimit: 40,
  thumbnailCacheLimit: 128,
  maxConcurrentMainThreadRenders: 1,
  maxConcurrentAssetRenders: 1,
};

const softRenderConfig = (render) => applyMemoryPressureStage(
  getDocumentLoadingConfig({ documentLoading: { mode: 'auto', render } }), 'soft'
).render;

it.each([
  'maxConcurrentMainThreadRenders',
  'maxConcurrentAssetRenders',
  'fullPageCacheLimit',
  'thumbnailCacheLimit',
  'thumbnailLoadingStrategy',
])('keeps the lower %s of a site under soft pressure', (field) => {
  expect(softRenderConfig(SITE_RENDER)[field]).toBe(SITE_RENDER[field]);
});

it('lowers the shipped render values under soft pressure', () => {
  expect(softRenderConfig({
    thumbnailSourceStrategy: 'prefer-full-images',
    thumbnailLoadingStrategy: 'eager',
    fullPageCacheLimit: 500,
    thumbnailCacheLimit: 8192,
    maxConcurrentMainThreadRenders: 3,
    maxConcurrentAssetRenders: 3,
  })).toMatchObject({
    thumbnailSourceStrategy: 'dedicated',
    thumbnailLoadingStrategy: 'eager',
    fullPageCacheLimit: 500,
    thumbnailCacheLimit: 4096,
    maxConcurrentMainThreadRenders: 2,
    maxConcurrentAssetRenders: 2,
  });
});
