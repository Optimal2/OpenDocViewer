# Integration Guide

This document defines how host applications should provide OpenDocViewer with files and document metadata. It is both the human integration guide and the Codex-facing contract for future host work, including manual-review integrations.

## Goals

OpenDocViewer should stay a generic viewer:

- Host applications own authentication, authorization, workflow state, review decisions, and audit rules.
- OpenDocViewer owns file loading, rendering, navigation, metadata display, printing, and viewer diagnostics.
- Host-specific data must cross the boundary as a documented payload, not as hardcoded viewer behavior.

## Main Modules

- `src/integrations/bootstrapRuntime.js`
  - chooses the startup source and exposes `window.ODV.start(...)`
- `src/integrations/parentBridge.js`
  - reads same-origin parent-window bootstrap data from `window.parent.ODV_BOOTSTRAP`
- `src/integrations/sessionToken.js`
  - decodes `?sessiondata=<base64-json>` payloads
- `src/integrations/sessionUrl.js`
  - fetches host-prepared JSON from `?sessionurl=<url>` or `?bundleUrl=<url>` (http, https or a
    `blob:` URL the host page created with `URL.createObjectURL`). The URL, and the address a
    redirect ends on, must have the viewer's own origin (scheme, host and port) or an http(s) origin
    listed in `integrations.sessionUrl.allowedOrigins`
- `src/integrations/urlParams.js`
  - supports legacy pattern mode from URL query parameters
- `src/integrations/normalizePortableBundle.js`
  - normalizes host payloads into the Portable Document Bundle shape
- `src/schemas/portableBundle.js`
  - defines the schema version and the bundle typedefs; the viewer does not validate a bundle
    against it, and the normalizer generates `session.id` and `documentId` when they are missing
- `src/components/DocumentLoader/sources/explicitListSource.js`
  - converts a normalized bundle into the ordered file URL list consumed by the loader
- `src/utils/documentMetadata.js`
  - builds UI-friendly metadata views from the normalized bundle

## Recommended Contract

Use Portable Document Bundle v1 for new integrations.

The bundle is JSON-serializable and should contain:

- `session`
  - `id`: stable viewer-session identifier
  - `userId`: optional display/audit context
  - `issuedAt`: optional ISO timestamp
- `documents`
  - ordered list of logical documents
  - each document has a stable `documentId`
  - each document has an ordered `files` list
  - each document may include raw and semantic metadata
- `integration`
  - optional transport and host context
  - optional `mediaConfiguration` describing metadata captions, ordering, and presentation hints

Minimal example:

```js
window.ODV.start({
  bundle: {
    session: {
      id: 'manual-review:review-item-123',
      userId: 'DOMAIN\\user',
      issuedAt: new Date().toISOString()
    },
    documents: [
      {
        documentId: 'review-item-123',
        files: [
          {
            id: 'file-1',
            url: '/example-module/manual-review/files/file-1',
            ext: 'pdf',
            displayName: 'Invoice 4711.pdf'
          }
        ],
        meta: [
          { id: 'jobId', key: 'jobId', value: 'job-456', label: 'Job ID' },
          { id: 'reviewItemId', key: 'reviewItemId', value: 'review-item-123', label: 'Review item ID' },
          { id: 'channelKey', key: 'channelKey', value: 'local_file_drop_test', label: 'Channel' }
        ],
        metadata: {
          jobId: 'job-456',
          reviewItemId: 'review-item-123',
          channelKey: 'local_file_drop_test'
        }
      }
    ],
    integration: {
      source: 'ManualReviewHost'
    }
  }
});
```

When to call `window.ODV.start(...)`:

- `window.ODV.start` exists once the viewer's script has loaded, so an ordinary inline script runs too
  early. Wait until the function exists, or put the payload in `window.ODV = { __pending: payload }`
  before the viewer's script loads.
- A call opens the viewer both before and after the startup detection has finished, as long as no
  document is open and the detection found no other startup source.
- A call while a document is open is ignored.

## File References

For hosted browser integrations, each file entry should provide a browser-reachable `url`.

```js
{
  id: 'file-1',
  url: '/example-module/manual-review/files/file-1',
  ext: 'pdf',
  displayName: 'Invoice 4711.pdf'
}
```

File reference rules:

- `url` should be an absolute URL or a same-origin relative URL. It resolves like any URL on the
  viewer page: `/example-module/...` starts at the site root, also when the viewer is hosted in a
  virtual directory, and `files/...` starts at the viewer's folder.
- In the object document model and in `id|ext|path` tickets, a path that starts with a slash is read
  relative to the viewer's folder.
- `ext` should be supplied when known: `pdf`, `tif`, `tiff`, `png`, `jpg`, `jpeg`, `jxl`, or `avif`.
- `id` should be stable for the physical file or file ticket.
- File order must be deterministic because the loader preserves document order and file order.
- Avoid raw Windows file paths in browser payloads.
- Use a controller, proxy, or file-ticket endpoint when the source file lives outside the web root.
- Short-lived URLs must remain valid long enough for lazy loading, thumbnails, printing, reloads, and retries.
- Prefer same-origin file URLs to avoid CORS and cookie/authentication issues.

`path` is preserved by normalization, but the explicit-list loader currently needs `url` for actual browser loading. Treat `path` as diagnostic or host-context data unless a deployment explicitly maps it to a URL before startup.

For gateway integrations that prepare many small raster files, a file entry may also include
`inlineBase64`, `inlineMimeType`, and `inlineSizeBytes`. OpenDocViewer uses these source bytes
directly and skips the network request for that file. Keep `url` populated as a fallback so the
viewer can recover if inline bytes are missing, malformed, too large for the host to include, or
rejected during validation. Inline bytes are intended for small source files; large PDFs and large
image files should continue to use normal URLs.

When a gateway supplies inline bytes, prefer `?bundleUrl=...`/`?sessionurl=...` over embedding the
full JSON bundle in the HTML document. This keeps the initial viewer HTML small, lets the browser
fetch the prepared bundle as one explicit JSON request, and still preserves the same Portable
Document Bundle contract once OpenDocViewer starts. An explicit `bundleUrl`/`sessionurl` startup
parameter takes precedence over the same-origin parent bridge so embedded gateways are not bypassed
by legacy parent-page bootstrap data.

For larger prepared sessions, prefer source-pack streaming over per-file inline bytes. A host can
set `bundle.integration.sourceTransport = 'source-pack-stream'`,
`bundle.integration.sourcePackFormat = 'odvsp1'`, and `bundle.integration.sourcePackUrl` to a
same-origin endpoint that returns an `ODVSP1` stream. Each file entry still needs a deterministic
`url`, extension, id, and optional page-count hints so the viewer can preserve document order,
diagnostics, and fallback behavior. The source-pack stream is treated as a transport optimization:
OpenDocViewer validates each frame before storing it in the temporary in-memory source cache, then
renders from that cache like any other explicit source list.

A file that the stream does not deliver (the request fails, the stream ends early or stays silent
for too long, a frame reports `ok: false`, is too large or fails validation) is requested from its
own `url`. That URL must therefore still work after a source-pack attempt. The silence limit is 60
seconds between received chunks, or `documentLoading.fetch.prefetchRequestTimeoutMs` when that is
longer. If any file entry in the bundle has no `url`, the source pack is not used at all, because
its frames are matched to the entries by position.

A file entry without `url` and without `inlineBase64` keeps its position in the session as a page
that could not be loaded.

## Host iframe preparation flow

Some legacy host applications open OpenDocViewer in an iframe and pass only compact session data in
`?sessiondata=...`. If a separate host-side preparation endpoint is used before navigation, that
preparation request must succeed before the iframe is redirected to OpenDocViewer.

Operational rules for that flow:

- OpenDocViewer itself does not implement a `/prep` API. It is a static SPA; on IIS, unknown paths
  such as `/OpenDocViewer/prep` normally fall back to `index.html` unless the host has added a
  separate handler. A successful `POST /OpenDocViewer/prep` is therefore not proof that ODV has
  received or stored the preparation payload.
- If the host uses a preparation endpoint, make it an explicit host-owned endpoint and
  point the viewer startup to the prepared bundle with `?sessionurl=...`, the same-origin parent
  bridge, or another documented bootstrap mode.
- In the legacy same-origin iframe flow, OpenDocViewer may read the full host model from the
  parent page. When the iframe URL also contains `sessiondata.caseIds`, those ids are treated as an
  allowlist so stale `PortableDocuments` retained by the host page/session are not traversed.
- Build any host preparation URL with a real path separator. If the endpoint is deployed under the
  viewer application path, it would be `/OpenDocViewer/prep`, not `/OpenDocViewerprep`.
- Prefer a normal same-origin `fetch` and check `response.ok`. Avoid `mode: 'no-cors'` for
  same-origin integrations because it hides response details and makes a failed preparation call look
  like an opaque success path.
- Only navigate the iframe after preparation has succeeded, or explicitly handle the failure with a
  support-visible message.
- Source endpoints must not return an HTML login page, JSON error payload, or other text response
  with HTTP 200 when the viewer expects document bytes. OpenDocViewer validates fetched source bytes
  before storing them in its temporary cache and will reject text-like payloads so a bad upstream
  session response is not persisted as a corrupt PDF/image.
- OpenDocViewer fetches source URLs with `cache: 'no-store'` so a previously bad HTTP-cache entry is
  not reused for a later reload of the same host session.
- If many source URLs return `404 FileTicket could not be resolved`, the host has issued tickets
  that its `GetStream` endpoint can no longer resolve. OpenDocViewer can detect this and stop early,
  but it cannot renew the tickets; the embedding host must provide a fresh session handoff.

### Host CSP requirements for embedded deployments

When a host page embeds OpenDocViewer in an `<iframe>`, the host page's CSP still applies to that
page and can block the integration even if the viewer's own CSP is correct.

Review the host policy for these cases:

- allow the viewer origin in `frame-src` or `child-src`
- allow bundle, document, source-pack, and log-proxy endpoints in `connect-src`
- allow any direct image/document origins that the host page itself fetches in `img-src`
- if the host uses inline `window.ODV_BOOTSTRAP` data, provide a matching nonce or hash in the host
  `script-src`; otherwise prefer `?sessionurl=` or `?bundleUrl=` startup

If the viewer deployment also needs embedding restrictions, emit `frame-ancestors` as an HTTP
response header from IIS or the reverse proxy that serves OpenDocViewer. Do not rely on the
viewer's `<meta http-equiv="Content-Security-Policy">` tag for that directive.

## Database-Backed Host Files

Some host applications intentionally keep the web tier away from worker-only file shares. In that topology, the worker can copy reviewable source bytes into a database table and the web application can expose a short, authenticated file endpoint.

For OpenDocViewer this still looks like a normal file URL:

```js
{
  id: '9f4c4d8e-3b64-4b0f-bce8-b8bd3fd90d83',
  url: 'https://host/example-module/ManualReview/File/9f4c4d8e-3b64-4b0f-bce8-b8bd3fd90d83',
  ext: 'pdf',
  displayName: 'invoice-4711.pdf'
}
```

Host responsibilities for this pattern:

- enforce authorization on the file endpoint
- return the correct content type and support ordinary browser range/retry behavior when possible
- avoid exposing worker-local paths as URLs
- keep database retention and cleanup rules in the host application
- keep the endpoint stable for the lifetime of the viewer session

## Metadata Contract

OpenDocViewer preserves metadata in parallel forms so hosts can keep their raw data while the viewer can display useful rows.

Preferred per-document metadata:

- `meta`
  - ordered rich raw records
  - best source for metadata dialogs and future print/header features
- `metaById`
  - optional lookup keyed by metadata field id
  - useful when host code already has a keyed dictionary
- `metadata`
  - optional semantic alias to selected display text
  - useful for common tokens such as `jobId`, `documentDate`, or `channelKey`
- `metadataDetails`
  - optional richer semantic alias map
  - useful when alias text needs source, field id, label, type, or context details

Raw metadata record example:

```js
{
  id: 'sourceFileName',
  key: 'sourceFileName',
  value: 'invoice-4711.pdf',
  lookupValue: undefined,
  label: 'Source file'
}
```

Metadata rules:

- Keep raw metadata in `meta` whenever possible.
- Use stable field ids; avoid UI captions as primary identifiers.
- Use `label` for display captions.
- Use `value` for stored/raw values and `lookupValue` for human-friendly lookup captions.
- Do not put secrets, connection strings, raw access tokens, or hidden authorization decisions in metadata.
- Treat metadata as display and audit context only. Authorization must be enforced by the host endpoints.

## Media Configuration

When a host has metadata presentation rules, pass them under `bundle.integration.mediaConfiguration`.

The normalizer preserves:

- large metadata field definitions
- metadata sort field definitions
- document description field lists
- short-description field lists
- print-reference field lists
- `metadataFieldsById` catalogs with known captions

OpenDocViewer does not blindly execute host formatter strings. The data is preserved so viewer features can use ordering, captions, and hints in controlled code paths.

## Metadata Alias Mapping

`normalizePortableBundle.js` can resolve selected metadata records into semantic aliases through runtime config. This keeps host field ids out of source code.

Supported runtime config forms per alias:

- string: one field id
- array: ordered fallback field ids
- object:
  - `fieldId` or `fieldIds`
  - `prefer`: `value`, `lookupValue`, `valueThenLookup`, or `lookupThenValue`
  - optional `label`, `type`, and `contexts`

Example:

```js
integrations: {
  portableBundle: {
    metadataAliases: {
      jobId: 'job-id',
      documentDate: ['document-date', 'created-at'],
      channelName: {
        fieldId: 'channel',
        prefer: 'lookupValue',
        label: 'Channel',
        type: 'string',
        contexts: ['screen', 'print']
      }
    }
  }
}
```

Resolved aliases are stored on `document.metadata` and `document.metadataDetails`. Raw records remain available on `document.meta` and `document.metaById`.

## Per-Integration Settings In The Bundle

One viewer installation can serve several host applications. Most of the site configuration is
the same for all of them, but a few values belong to the host that opened the session. A host may
carry those in the bundle, under `integration.settings`:

```json
{
  "integration": {
    "source": "host-app",
    "settings": {
      "userLog": { "enabled": true, "endpoint": "/host-app/log-print", "transport": "form" }
    }
  }
}
```

The feature is off by default. A site turns it on in its site configuration:

```js
integrations: {
  portableBundle: {
    settingsFromBundle: { enabled: true, allow: ['userLog'] }
  }
}
```

| Group | Fields | Effect |
|---|---|---|
| `userLog` | `enabled`, `endpoint`, `transport` (`form` or `json`) | Where the print log of this session is posted, and whether it is posted at all. |

Rules the viewer enforces:

- Only groups listed in `allow` are read, and only the fields in the table. Anything else under
  `integration.settings` is ignored.
- Settings are only taken from a bundle the viewer fetched from its own origin or an origin listed in
  `integrations.sessionUrl.allowedOrigins` (`?sessionurl=`), or received from a same-origin parent page. A bundle passed inside the page address
  (`?sessiondata=`) can be composed by anyone who can make a user follow a link, so its settings
  are ignored.
- `userLog.endpoint` must resolve to the viewer's own origin. If it does not, the whole `userLog`
  group of that bundle is dropped and the site configuration applies unchanged; the viewer never
  combines a host's flags with the site's default address.
- The print dialog options (`userLog.ui`) always come from the site configuration.
- What was refused is written to the system log by rule name, without the refused value.

The implementation is `src/integrations/integrationSettings.js`.

## Session URL on another origin

By default the viewer reads `?sessionurl=` and `?bundleUrl=` only from its own origin. If the host
application prepares the bundle on another scheme, host or port, list that origin:

```js
integrations: {
  sessionUrl: { allowedOrigins: ['https://host.example'] }
}
```

- An entry is an exact origin. Wildcards, paths and subdomains of a listed host are not accepted.
- The host must answer with an `Access-Control-Allow-Origin` header for the viewer's origin.
- `connect-src` in the Content Security Policy must allow the host.
- The viewer sends no cookies to the other origin, so the URL itself must carry any short-lived key.
- A redirect must also end on the viewer's origin or a listed one.

If the origin is not listed, the user gets the message that the document session could not be loaded,
and the browser console names the refused origin and this setting.

## Bootstrap Modes

`bootstrapRuntime.js` probes startup sources in this order:

1. Session URL (`session-url`)
2. Parent page bridge (`parent-page`)
3. Session token (`session-token`)
4. URL parameters (`url-params`)
5. JavaScript API (`js-api`)
6. Demo mode (`demo`)

Use this decision table for new integrations:

| Mode | Use When | Payload Location | Notes |
| --- | --- | --- | --- |
| JS API | ODV is mounted by host script on the same page | `window.ODV.start({ bundle })` | Easiest for controlled same-page integrations. |
| Parent bridge | ODV is embedded in a same-origin iframe | `window.parent.ODV_BOOTSTRAP` | Works only when iframe and parent are same-origin. |
| Session URL | Payload is large or prepared server-side | `?sessionurl=<encoded-url>` or `?bundleUrl=<encoded-url>` | Recommended for manual review because the viewer URL stays short and the host endpoint keeps authorization. |
| Session token | Payload is small and self-contained | `?sessiondata=<base64-json>` | Decodes the token locally; do not place secrets in it. Avoid this for large document bundles. |
| URL params | Host can derive a simple numbered source pattern | `?folder=...&ext=...&pages=...` | Legacy/simple mode; not recommended for manual review metadata. |
| Demo | No host data exists | bundled public sample assets | Development fallback. |

## Manual Review Host Guidance

For manual-review host integrations, prefer this boundary:

- The host application supplies one Portable Document Bundle for the active review item or review batch.
- The host application exposes file URLs through authenticated same-origin endpoints.
- The host application owns review commands such as approve, reject, retry, route, or save comment.
- OpenDocViewer displays files and metadata and may emit generic viewer events only if such a bridge is explicitly added later.

Recommended metadata for manual review:

- job id
- review item id
- package id or package name, when available
- channel key/name
- source file name/path as display context
- detected document type, when available
- validation or failure reason
- attempt count
- created/received timestamp
- last updated timestamp
- current manual-review status

Do not let ODV infer business meaning from host-specific field ids. Either display raw metadata generically or use runtime-configured aliases.

## Versioning

Portable Document Bundle schema version is currently `1` in `src/schemas/portableBundle.js`.

Versioning rules:

- Add optional fields without changing the version.
- Preserve existing field names and semantic types whenever possible.
- Increment the schema version only for breaking changes that a v1 reader could misinterpret.
- Keep `docs-src/integrations.md`, `src/schemas/portableBundle.js`, and `src/integrations/normalizePortableBundle.js` aligned.

## Validation Checklist For Hosts

Before wiring a host to OpenDocViewer, verify:

- The startup mode is intentional and documented.
- Every visible file has a browser-reachable `url`.
- File URLs work after reload and during lazy rendering/printing.
- File endpoint authorization is enforced server-side.
- CORS and cookies work for the chosen iframe/same-page deployment.
- `documentId` and file `id` values are stable across reloads.
- Metadata contains no secrets or raw bearer/session tokens.
- Raw metadata is available in `meta` when the host has it.
- Runtime-configured aliases are used instead of hardcoded viewer field ids.
- Large batches stay within the configured loading and cache profile.

## Normalization Boundary

`normalizePortableBundle.js` should remain focused on:

- structural cleanup
- tolerant field mapping
- runtime-configurable metadata alias mapping
- metadata preservation for later UI/print logic
- defaulting and compatibility shaping

It should not become a transport layer, permission system, workflow engine, or viewer state manager.

When adding a new host shape, prefer extending normalization rather than branching inside UI components. Viewer components should consume the normalized bundle model.

## Access Inside The App

The full normalized bundle is exposed through `ViewerContext` as `bundle`.

This gives components a stable access path for:

- document-level metadata panels
- metadata-based print headers
- document tooltips
- document-aware context menus
- document metadata overlay from page/thumbnail context menus
- diagnostics or support views

Avoid copying host-specific metadata onto every page entry unless the rendering pipeline genuinely needs page-level data.
