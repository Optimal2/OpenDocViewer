// File: src/integrations/bootstrapRuntime.js
/**
 * File: src/integrations/bootstrapRuntime.js
 *
 * Startup mode detection and host-integration entry point.
 *
 * Responsibilities:
 * - expose a tiny `window.ODV.start(...)` host API
 * - probe all supported startup sources in priority order
 * - normalize host payloads into a single bundle shape when possible
 * - report the selected bootstrap mode back to `AppBootstrap`
 */

import { readFromRelatedWindow } from './parentBridge.js';
import { readFromSessionToken } from './sessionToken.js';
import { hasSessionUrlParameter, readFromSessionUrl } from './sessionUrl.js';
import { readFromUrlParams } from './urlParams.js';
import { normalizeToPortableBundle } from './normalizePortableBundle.js';

/**
 * Canonical bootstrap modes.
 * @readonly
 */
export const ODV_BOOTSTRAP_MODES = Object.freeze({
  PARENT_PAGE: 'parent-page',
  SESSION_URL: 'session-url',
  SESSION_TOKEN: 'session-token',
  URL_PARAMS: 'url-params',
  JS_API: 'js-api',
  DEMO: 'demo'
});

/**
 * Opaque information about how startup data reached the viewer.
 * Exposed only for diagnostics / support UI and kept transport-focused.
 *
 * @typedef {Object} BootstrapDebugInfo
 * @property {string} mode
 * @property {(string|undefined)} hostPayloadSource
 * @property {*=} hostPayload
 * @property {Object=} filterInfo
 */

/**
 * @typedef {{ mode: ('parent-page'|'session-url'|'session-token'|'js-api'), bundle: PortableDocumentBundle, debugInfo: BootstrapDebugInfo }} BootstrapFromHost
 * @typedef {{ mode: 'url-params', urlConfig: { folder: string, extension: string, endNumber: number }, debugInfo: BootstrapDebugInfo }} BootstrapFromUrlParams
 * @typedef {{ mode: 'demo', debugInfo: BootstrapDebugInfo }} BootstrapDemo
 * @typedef {(BootstrapFromHost|BootstrapFromUrlParams|BootstrapDemo)} BootstrapAny
 */

/**
 * Host API shape exposed on window.ODV.
 * @typedef {Object} ODVHostApi
 * @property {(function(*): void|undefined)} start
 * @property {(*|undefined)} __pending
 */

/**
 * Options controlling bootstrap diagnostics collection.
 *
 * @typedef {Object} BootstrapDetectOptions
 * @property {boolean=} diagnosticsEnabled
 */

/** Callbacks of the app shell, told that a payload has been queued. @type {Set<function(): void>} */
const hostStartListeners = new Set();

// Expose a tiny host API on window.ODV
(function exposeApi() {
  try {
    if (typeof window === 'undefined') return;
    if (window.ODV?.start) return;

    /** @type {ODVHostApi} */
    // @ts-ignore - allow assigning onto window
    // A payload the host queued in `__pending` before this module was loaded is kept.
    const api = (window.ODV = window.ODV || /** @type {*} */ ({}));

    /**
     * Queue a start payload. The startup detection consumes it, or the app shell does when the
     * detection has already finished (subscribeToHostStart).
     * @param {*} payload
     * @returns {void}
     */
    api.start = (payload = {}) => {
      api.__pending = payload;
      for (const listener of Array.from(hostStartListeners)) {
        try { listener(); } catch {}
      }
    };
  } catch {
    // ignore
  }
})();

/**
 * Try to normalize a candidate payload into a bundle with documents.
 * @param {*} candidate
 * @returns {(PortableDocumentBundle|null)}
 */
function tryNormalizeBundle(candidate) {
  try {
    const bundle = normalizeToPortableBundle(candidate);
    if (bundle && Array.isArray(bundle.documents) && bundle.documents.length > 0) {
      return bundle;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Build the debug envelope returned to the app shell.
 * Host payloads are only retained when diagnostics are enabled.
 *
 * @param {string} mode
 * @param {(string|undefined)} hostPayloadSource
 * @param {*} hostPayload
 * @param {boolean} diagnosticsEnabled
 * @param {Object=} extra
 * @returns {BootstrapDebugInfo}
 */
function makeDebugInfo(mode, hostPayloadSource, hostPayload, diagnosticsEnabled, extra = undefined) {
  const base = diagnosticsEnabled
    ? { mode, hostPayloadSource, hostPayload }
    : { mode, hostPayloadSource };
  return extra && typeof extra === 'object'
    ? { ...base, ...extra }
    : base;
}

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function normalizeCaseId(value) {
  const out = String(value ?? '').trim();
  return out || undefined;
}

function getSessionCaseIds(sessionData) {
  const raw = sessionData?.caseIds ?? sessionData?.CaseIds ?? sessionData?.caseIDs;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => normalizeCaseId(entry))
    .filter(Boolean);
}

function documentMatchesCaseIds(documentKey, documentValue, caseIdSet) {
  const candidates = [
    documentKey,
    documentValue?.DocumentId,
    documentValue?.documentId,
    documentValue?.Id,
    documentValue?.id,
  ];

  return candidates.some((entry) => {
    const normalized = normalizeCaseId(entry);
    return normalized ? caseIdSet.has(normalized) : false;
  });
}

function filterObjectDocumentModelByCaseIds(payload, caseIds) {
  if (!isPlainObject(payload?.PortableDocuments)) return null;

  const caseIdSet = new Set(caseIds);
  const nextPortableDocuments = {};
  if (Object.prototype.hasOwnProperty.call(payload.PortableDocuments, '$id')) {
    nextPortableDocuments.$id = payload.PortableDocuments.$id;
  }

  let originalCount = 0;
  let retainedCount = 0;
  for (const [docKey, docValue] of Object.entries(payload.PortableDocuments)) {
    if (docKey === '$id') continue;
    originalCount += 1;
    if (!documentMatchesCaseIds(docKey, isPlainObject(docValue) ? docValue : {}, caseIdSet)) continue;
    nextPortableDocuments[docKey] = docValue;
    retainedCount += 1;
  }

  return {
    payload: {
      ...payload,
      PortableDocuments: nextPortableDocuments,
    },
    originalCount,
    retainedCount,
  };
}

function filterNeutralBundleByCaseIds(payload, caseIds) {
  const hasNestedBundle = isPlainObject(payload?.bundle);
  const bundle = hasNestedBundle ? payload.bundle : payload;
  if (!Array.isArray(bundle?.documents)) return null;

  const caseIdSet = new Set(caseIds);
  const originalCount = bundle.documents.length;
  const documents = bundle.documents.filter((documentValue) => (
    documentMatchesCaseIds(undefined, isPlainObject(documentValue) ? documentValue : {}, caseIdSet)
  ));

  const nextBundle = {
    ...bundle,
    documents,
  };

  return {
    payload: hasNestedBundle ? { ...payload, bundle: nextBundle } : nextBundle,
    originalCount,
    retainedCount: documents.length,
  };
}

function filterParentPayloadBySessionCaseIds(parentPayload, sessionData) {
  const caseIds = getSessionCaseIds(sessionData);
  if (caseIds.length <= 0) return { payload: parentPayload, filterInfo: undefined };

  const filtered =
    filterObjectDocumentModelByCaseIds(parentPayload, caseIds) ||
    filterNeutralBundleByCaseIds(parentPayload, caseIds);

  if (!filtered) return { payload: parentPayload, filterInfo: undefined };

  return {
    payload: filtered.payload,
    filterInfo: {
      filterInfo: {
        source: 'sessiondata.caseIds',
        caseIdCount: caseIds.length,
        originalDocumentCount: filtered.originalCount,
        retainedDocumentCount: filtered.retainedCount,
      },
    },
  };
}

/**
 * Be told when the host calls `window.ODV.start(...)`. The payload is only queued: the subscriber
 * decides whether to read it with consumeHostStart(). Calls made while bootstrapDetect() is still
 * running are read by the detection itself.
 *
 * @param {function(): void} listener
 * @returns {function(): void} Unsubscribe.
 */
export function subscribeToHostStart(listener) {
  hostStartListeners.add(listener);
  return () => { hostStartListeners.delete(listener); };
}

/**
 * Read and clear the payload queued by `window.ODV.start(...)`.
 *
 * @param {BootstrapDetectOptions=} options
 * @returns {(BootstrapAny|null)} A result like the one from bootstrapDetect(), or null when nothing
 *   is queued or the payload is neither a bundle with documents nor the pattern form.
 */
export function consumeHostStart(options = {}) {
  const diagnosticsEnabled = !!options?.diagnosticsEnabled;
  try {
    if (typeof window === 'undefined' || !window.ODV?.__pending) return null;
    const pending = window.ODV.__pending;
    window.ODV.__pending = undefined; // consume once

    const debugInfo = makeDebugInfo(ODV_BOOTSTRAP_MODES.JS_API, 'js-api', pending, diagnosticsEnabled);

    // Try bundle first
    const bundle = tryNormalizeBundle(pending?.bundle ?? pending);
    if (bundle) return { mode: ODV_BOOTSTRAP_MODES.JS_API, bundle, debugInfo };

    // Else minimal pattern config
    if (pending.folder && pending.extension && pending.endNumber != null) {
      return {
        mode: ODV_BOOTSTRAP_MODES.JS_API,
        urlConfig: {
          folder: String(pending.folder),
          extension: String(pending.extension),
          endNumber: Number(pending.endNumber)
        },
        debugInfo,
      };
    }
  } catch {}
  return null;
}

/**
 * Detect the best available bootstrap mode.
 *
 * `debugInfo` is intentionally a shallow diagnostic envelope so optional tools such as the
 * performance overlay can show what the viewer actually received from the host transport.
 * The potentially large raw host payload is only retained when diagnostics are explicitly enabled.
 *
 * @param {BootstrapDetectOptions=} options
 * @returns {Promise.<BootstrapAny>}
 */
export async function bootstrapDetect(options = {}) {
  const diagnosticsEnabled = !!options?.diagnosticsEnabled;

  let parentProbed = false;
  let sessionUrlProbed = false;
  let sessionTokenProbed = false;
  let parent = null;
  let sessionUrl = null;
  let sessionTok = null;

  /**
   * @returns {*}
   */
  const probeParent = () => {
    if (parentProbed) return parent;
    parentProbed = true;
    try {
      parent = readFromRelatedWindow();
    } catch {
      parent = null;
    }
    return parent;
  };

  /**
   * @returns {Promise.<*>}
   */
  const probeSessionUrl = async () => {
    if (sessionUrlProbed) return sessionUrl;
    sessionUrlProbed = true;
    try {
      sessionUrl = await readFromSessionUrl();
    } catch {
      sessionUrl = null;
    }
    return sessionUrl;
  };

  /**
   * @returns {*}
   */
  const probeSessionToken = () => {
    if (sessionTokenProbed) return sessionTok;
    sessionTokenProbed = true;
    try {
      sessionTok = readFromSessionToken();
    } catch {
      sessionTok = null;
    }
    return sessionTok;
  };

  // When diagnostics are enabled we probe once up front so the optional overlay can still show the
  // original host payload even if another startup surface (for example pattern-mode URL params)
  // ultimately drives the viewer. Without diagnostics we stay minimal and only read each source when
  // it is needed for actual startup selection.
  if (diagnosticsEnabled) {
    probeParent();
    await probeSessionUrl();
    probeSessionToken();
  }

  // 1) Session URL (?sessionurl=… / ?bundleUrl=…)
  // Explicit URL payloads must win over the same-origin parent bridge. Gateway integrations can run
  // inside a host page that still exposes its original parent bootstrap data; choosing parent first
  // would silently bypass the prepared gateway bundle.
  const explicitSessionUrlRequested = hasSessionUrlParameter();
  try {
    const sessionUrlCandidate = await probeSessionUrl();
    if (sessionUrlCandidate?.data) {
      const bundle = tryNormalizeBundle(sessionUrlCandidate.data);
      if (bundle) {
        return {
          mode: ODV_BOOTSTRAP_MODES.SESSION_URL,
          bundle,
          debugInfo: makeDebugInfo(
            ODV_BOOTSTRAP_MODES.SESSION_URL,
            String(sessionUrlCandidate.source || 'sessionurl'),
            sessionUrlCandidate.data,
            diagnosticsEnabled,
            sessionUrlCandidate.timing ? { timing: sessionUrlCandidate.timing } : undefined
          ),
        };
      }
    }
  } catch {}
  if (explicitSessionUrlRequested) {
    return {
      mode: ODV_BOOTSTRAP_MODES.DEMO,
      debugInfo: makeDebugInfo(
        ODV_BOOTSTRAP_MODES.DEMO,
        'session-url-unavailable',
        undefined,
        diagnosticsEnabled
      ),
    };
  }

  // 2) Related window (same-origin parent frame or opener tab)
  try {
    const parentCandidate = probeParent();
    if (parentCandidate?.data) {
      const sessionCandidate = probeSessionToken();
      const parentPayload = filterParentPayloadBySessionCaseIds(
        parentCandidate.data,
        sessionCandidate?.data
      );
      const bundle = tryNormalizeBundle(parentPayload.payload);
      if (bundle) {
        return {
          mode: ODV_BOOTSTRAP_MODES.PARENT_PAGE,
          bundle,
          debugInfo: makeDebugInfo(
            ODV_BOOTSTRAP_MODES.PARENT_PAGE,
            String(parentCandidate.source || 'related-window'),
            parentPayload.payload,
            diagnosticsEnabled,
            parentPayload.filterInfo
          ),
        };
      }
    }
  } catch {}

  // 3) Session token (?sessiondata=…)
  try {
    const sessionCandidate = probeSessionToken();
    if (sessionCandidate?.data) {
      const bundle = tryNormalizeBundle(sessionCandidate.data);
      if (bundle) {
        return {
          mode: ODV_BOOTSTRAP_MODES.SESSION_TOKEN,
          bundle,
          debugInfo: makeDebugInfo(
            ODV_BOOTSTRAP_MODES.SESSION_TOKEN,
            String(sessionCandidate.source || 'sessiondata'),
            sessionCandidate.data,
            diagnosticsEnabled
          ),
        };
      }
    }
  } catch {}

  // 4) URL params (pattern mode)
  try {
    const urlp = readFromUrlParams();
    if (urlp?.data && urlp.data.folder && urlp.data.extension && urlp.data.endNumber) {
      const sessionCandidate = diagnosticsEnabled ? probeSessionToken() : null;
      return {
        mode: ODV_BOOTSTRAP_MODES.URL_PARAMS,
        urlConfig: urlp.data,
        debugInfo: makeDebugInfo(
          ODV_BOOTSTRAP_MODES.URL_PARAMS,
          sessionCandidate?.data ? String(sessionCandidate.source || 'sessiondata') : undefined,
          sessionCandidate?.data ?? undefined,
          diagnosticsEnabled
        ),
      };
    }
  } catch {}

  // 5) JS API (window.ODV.start)
  const hostStart = consumeHostStart({ diagnosticsEnabled });
  if (hostStart) return hostStart;

  // 6) Fallback: demo
  return {
    mode: ODV_BOOTSTRAP_MODES.DEMO,
    debugInfo: makeDebugInfo(
      ODV_BOOTSTRAP_MODES.DEMO,
      'demo',
      undefined,
      diagnosticsEnabled
    ),
  };
}
