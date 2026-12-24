/**
 * Shared pdf.js document-loading options.
 *
 * pdf.js loads optional codecs such as JBIG2 and OpenJPEG by appending fixed filenames to
 * `wasmUrl`. Keep these resources in a stable static folder instead of fingerprinted assets.
 */

const PDFJS_WASM_BASE_URL = (() => {
  try {
    const basePath = import.meta.env?.DEV ? '/pdfjs/wasm/' : '../pdfjs/wasm/';
    return new URL(basePath, import.meta.url).href;
  } catch {
    return '';
  }
})();

/** Waits before the second and the third attempt to fetch a pdf.js resource. */
const FETCH_RETRY_DELAYS_MS = Object.freeze([250, 1000]);

/**
 * A status that a later attempt can change. Others, such as 404 from a server that has no MIME type
 * for `.wasm`, are final: pdf.js then goes on to its script decoder at once.
 * @param {number} status
 * @returns {boolean}
 */
function isTransientStatus(status) {
  return status >= 500 || status === 408 || status === 429;
}

/**
 * @param {string} url
 * @returns {Promise<Uint8Array>}
 */
async function fetchBytesWithRetry(url) {
  for (let attempt = 0; ; attempt += 1) {
    const isLastAttempt = attempt >= FETCH_RETRY_DELAYS_MS.length;
    let status = 0;
    try {
      const response = await fetch(url);
      if (response.ok) return new Uint8Array(await response.arrayBuffer());
      status = response.status;
    } catch (error) {
      if (isLastAttempt) throw error;
    }
    if (status && (isLastAttempt || !isTransientStatus(status))) throw new Error(`HTTP status ${status}`);
    await new Promise((resolve) => { setTimeout(resolve, FETCH_RETRY_DELAYS_MS[attempt]); });
  }
}

/**
 * Fetches the resources pdf.js asks for (its `BinaryDataFactory` option). Two differences from the
 * factory in pdf.js: it needs no `document`, so the page worker can use it, and a short interruption
 * is retried, because pdf.js asks for a codec once and leaves out the images it cannot decode.
 */
class RetryingBinaryDataFactory {
  /** @param {Record<string, (string|null|undefined)>} baseUrls Folder URL of each kind of resource. */
  constructor(baseUrls) {
    this.baseUrls = baseUrls || {};
  }

  /**
   * @param {{ kind: string, filename: string }} request
   * @returns {Promise<Uint8Array>}
   */
  async fetch({ kind, filename }) {
    const baseUrl = this.baseUrls[kind];
    if (!baseUrl) throw new Error(`Ensure that the \`${kind}\` API parameter is provided.`);
    const url = `${baseUrl}${filename}`;
    try {
      return await fetchBytesWithRetry(url);
    } catch (error) {
      throw new Error(`Unable to load pdf.js data at: ${url}`, { cause: error });
    }
  }
}

/**
 * @param {Record<string, any>} options
 * @returns {Record<string, any>}
 */
export function withPdfJsDocumentOptions(options) {
  const next = { ...(options || {}) };
  if (!next.wasmUrl && PDFJS_WASM_BASE_URL) {
    next.wasmUrl = PDFJS_WASM_BASE_URL;
  }
  if (!next.BinaryDataFactory) next.BinaryDataFactory = RetryingBinaryDataFactory;
  return next;
}

export { PDFJS_WASM_BASE_URL };
