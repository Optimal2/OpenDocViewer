// File: src/utils/pdfjsWorkerScript.js
/**
 * Fetches the pdf.js worker script before pdf.js asks for it. Shared by everything that opens a PDF
 * with the pdf.js instance of the page itself: page count, main-thread rendering and text layer.
 */

import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

/** Waits before the second and the third attempt to fetch the pdf.js worker script. */
const PDF_WORKER_SCRIPT_RETRY_DELAYS_MS = Object.freeze([250, 1000]);

/** The fetch of the pdf.js worker script: running or successful, never a failed one. */
let pdfWorkerScriptReady = null;

/**
 * @param {string} url
 * @returns {Promise<void>}
 */
async function fetchPdfWorkerScript(url) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP status ${response.status}`);
      const contentType = String(response.headers.get('content-type') || '');
      if (!/script/i.test(contentType)) throw new Error(`Unexpected content type "${contentType}"`);
      // Read to the end: the browser caches only a complete answer.
      await response.arrayBuffer();
      return;
    } catch (error) {
      if (attempt >= PDF_WORKER_SCRIPT_RETRY_DELAYS_MS.length) {
        throw new Error('Unable to load the pdf.js worker script', { cause: error });
      }
    }
    await new Promise((resolve) => { setTimeout(resolve, PDF_WORKER_SCRIPT_RETRY_DELAYS_MS[attempt]); });
  }
}

/**
 * Make sure that the pdf.js worker script can be fetched before pdf.js asks for it. pdf.js remembers
 * a failed fetch until the page is reloaded and then rejects every later document, so it must not
 * meet one. The script is left in the browser's cache; a failure here is tried again next time.
 *
 * @returns {Promise<void>}
 */
export function ensurePdfWorkerScript() {
  if (!pdfWorkerUrl) return Promise.resolve();
  if (!pdfWorkerScriptReady) {
    const pending = fetchPdfWorkerScript(pdfWorkerUrl);
    pdfWorkerScriptReady = pending;
    pending.catch(() => { pdfWorkerScriptReady = null; });
  }
  return pdfWorkerScriptReady;
}
