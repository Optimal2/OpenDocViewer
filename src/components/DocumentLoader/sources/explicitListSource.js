// File: src/components/DocumentLoader/sources/explicitListSource.js

/**
 * OpenDocViewer — Explicit Source List Normalizer
 *
 * PURPOSE
 *   Convert a PortableDocumentBundle into a flat, ordered list of file entries
 *   that the loader can process deterministically. The resulting list preserves
 *   document order and file order as provided by the host.
 *
 * OUTPUT SHAPE (Closure-style)
 *   @typedef {Object} ExplicitSourceItem
 *   @property {string} url
 *   @property {(string|undefined)} ext
 *   @property {number} fileIndex
 *   @property {(string|undefined)} documentId
 *   @property {(string|undefined)} documentVersion
 *   @property {(number|undefined)} documentNumber
 *   @property {(number|undefined)} totalDocuments
 *   @property {(string|undefined)} fileId
 *   @property {(number|undefined)} documentFileNumber
 *   @property {(number|undefined)} documentFileCount
 *   @property {(string|undefined)} inlineBase64
 *   @property {(string|undefined)} inlineMimeType
 *   @property {(number|undefined)} inlineSizeBytes
 *   @property {(string|undefined)} sourcePackUrl
 *   @property {(string|undefined)} sourcePackFormat
 *   @property {(number|undefined)} pageCountHint
 *   @property {(string|undefined)} pageCountHintSource
 *   @property {(string|undefined)} sourceKind
 *   @property {(number|undefined)} sourceSizeBytes
 *   @property {(boolean|undefined)} missingSource  No URL and no inline bytes; shown as a failed page
 *
 *   @typedef {Object} ExplicitSourceList
 *   @property {number} total
 *   @property {Array.<ExplicitSourceItem>} items
 */

import logger from '../../../logging/systemLogger.js';

/**
 * A single file reference in a portable document.
 * @typedef {Object} PortableFile
 * @property {(string|undefined)} id
 * @property {string} url
 * @property {(string|undefined)} ext
 * @property {(string|undefined)} inlineBase64
 * @property {(string|undefined)} inlineMimeType
 * @property {(number|undefined)} inlineSizeBytes
 * @property {(number|undefined)} pageCountHint
 * @property {(string|undefined)} pageCountHintSource
 * @property {(string|undefined)} sourceKind
 * @property {(number|undefined)} sourceSizeBytes
 */

/**
 * Portable document containing a list of files.
 * @typedef {Object} PortableDoc
 * @property {(string|undefined)} documentId
 * @property {(string|undefined)} documentVersion
 * @property {(Object|undefined)} metadata
 * @property {(Object|undefined)} metadataDetails
 * @property {(Object|undefined)} metaById
 * @property {(Array|undefined)} meta
 * @property {(Array.<PortableFile>|undefined)} files
 */

/**
 * Bundle containing multiple portable documents.
 * @typedef {Object} PortableDocumentBundle
 * @property {(Array.<PortableDoc>|undefined)} documents
 */

/**
 * Infer a lowercase extension from a URL if present.
 * Query strings and hashes are ignored.
 * @param {string} url
 * @returns {(string|undefined)}
 */
function inferExtFromUrl(url) {
  try {
    const path = String(url).split(/[?#]/)[0];
    const m = path.match(/\.([a-z0-9]+)$/i);
    return m ? m[1].toLowerCase() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * @param {*} value
 * @returns {(string|undefined)}
 */
function optionalText(value) {
  if (value == null) return undefined;
  const text = String(value).trim();
  return text || undefined;
}

/**
 * @param {*} doc
 * @param {Array<string>} keys
 * @returns {(string|undefined)}
 */
function firstDocumentField(doc, keys) {
  for (const key of keys) {
    const value = optionalText(doc?.[key]);
    if (value) return value;
  }
  return undefined;
}

/**
 * @param {*} doc
 * @param {string} alias
 * @returns {(string|undefined)}
 */
function metadataAliasValue(doc, alias) {
  const fromTextMap = optionalText(doc?.metadata?.[alias]);
  if (fromTextMap) return fromTextMap;

  const details = doc?.metadataDetails?.[alias];
  return optionalText(details?.selectedValue)
    || optionalText(details?.value)
    || optionalText(details?.lookupValue);
}

/**
 * @param {*} doc
 * @param {Array<string>} fieldIds
 * @returns {(string|undefined)}
 */
function metadataFieldValue(doc, fieldIds) {
  const byId = doc?.metaById || {};
  for (const fieldId of fieldIds) {
    const record = byId?.[fieldId];
    const value = optionalText(record?.value) || optionalText(record?.Value);
    if (value) return value;
  }

  const list = Array.isArray(doc?.meta) ? doc.meta : [];
  for (const fieldId of fieldIds) {
    const record = list.find((entry) => String(entry?.id ?? entry?.DataId ?? entry?.dataId ?? '') === fieldId);
    const value = optionalText(record?.value) || optionalText(record?.Value);
    if (value) return value;
  }

  return undefined;
}

/**
 * @param {*} doc
 * @returns {(string|undefined)}
 */
function resolveDocumentVersion(doc) {
  const explicitVersion = firstDocumentField(doc, [
    'documentVersion',
    'version',
    'modifiedTimestamp',
    'modifiedAt',
    'lastModified',
    'updatedAt',
  ]);
  const modifiedTimestamp = explicitVersion
    || metadataAliasValue(doc, 'modifiedTimestamp')
    || metadataFieldValue(doc, ['502']);
  if (!modifiedTimestamp) return undefined;

  const pageCount = metadataAliasValue(doc, 'numberOfPages')
    || metadataFieldValue(doc, ['504']);
  return pageCount ? `${modifiedTimestamp}|pages:${pageCount}` : modifiedTimestamp;
}

/**
 * Convert a PortableDocumentBundle into a flat, ordered list of file URLs.
 * We preserve the document order and file order given, and assign a stable,
 * continuous `fileIndex` across the entire bundle.
 *
 * The source list also keeps just enough document context for the loader to rebuild document-aware
 * page numbering after multi-page TIFF/PDF analysis has completed.
 *
 * A file without a URL and without inline bytes stays in the list, marked `missingSource`, so the
 * loader can show a failed page in its position instead of leaving the file out unnoticed.
 *
 * @param {(PortableDocumentBundle|null|undefined)} bundle
 * @returns {ExplicitSourceList}
 */
export function makeExplicitSource(bundle) {
  const docs = Array.isArray(bundle?.documents) ? bundle.documents : [];
  if (docs.length === 0) return { total: 0, items: [] };

  /** @type {Array.<ExplicitSourceItem>} */
  const items = [];
  let idx = 0;
  let missingSourceCount = 0;
  const totalDocuments = docs.length;
  const sourcePackUrl = optionalText(bundle?.integration?.sourcePackUrl);
  const sourcePackFormat = optionalText(bundle?.integration?.sourcePackFormat);

  for (let docIndex = 0; docIndex < docs.length; docIndex += 1) {
    const doc = docs[docIndex];
    const files = Array.isArray(doc?.files) ? doc.files : [];
    const documentNumber = docIndex + 1;
    const documentVersion = resolveDocumentVersion(doc);

    for (let fileIndex = 0; fileIndex < files.length; fileIndex += 1) {
      const file = files[fileIndex];
      const url = typeof file?.url === 'string' && file.url.trim() ? file.url : '';
      const inlineBase64 = optionalText(file?.inlineBase64);
      const missingSource = !url && !inlineBase64;
      if (missingSource) missingSourceCount += 1;

      const ext = (typeof file?.ext === 'string' && file.ext.trim()) ? file.ext : inferExtFromUrl(url);
      items.push({
        url,
        ext,
        fileIndex: idx++,
        documentId: typeof doc?.documentId === 'string' && doc.documentId ? doc.documentId : undefined,
        documentVersion,
        documentNumber,
        totalDocuments,
        fileId: optionalText(file?.id),
        documentFileNumber: fileIndex + 1,
        documentFileCount: files.length,
        inlineBase64,
        inlineMimeType: optionalText(file?.inlineMimeType || file?.contentType),
        inlineSizeBytes: Number.isFinite(file?.inlineSizeBytes) ? Number(file.inlineSizeBytes) : undefined,
        sourcePackUrl,
        sourcePackFormat,
        pageCountHint: Number.isFinite(file?.pageCountHint) ? Number(file.pageCountHint) : undefined,
        pageCountHintSource: optionalText(file?.pageCountHintSource),
        sourceKind: optionalText(file?.sourceKind),
        sourceSizeBytes: Number.isFinite(file?.sourceSizeBytes) ? Number(file.sourceSizeBytes) : undefined,
        missingSource: missingSource || undefined,
      });
    }
  }

  if (missingSourceCount > 0) {
    logger.warn('Files without a URL are shown as pages that could not be loaded', {
      missingSourceCount,
      fileCount: items.length,
    });
  }

  return { total: items.length, items };
}
