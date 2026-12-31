# Security Policy

## Supported Versions

**OpenDocViewer v2.14.0** is the current release and the recommended production target. The v2.13 and v2.12 lines are maintained with security patches until v2.14.0 has been delivered to a customer; from then on v2.14 and v2.13 are the two maintained lines, because at most two lines are maintained at a time. This is described under "Versioning and Maintained Lines" in `docs-src/CODEX_DEVELOPMENT.md`.

OpenDocViewer v2.11.0 and earlier are no longer supported for production deployments. v2.14.0 keeps the complete v2.13.0 security baseline and the same shipped Content-Security-Policy. No vulnerability in the viewer bundle or the optional log servers is fixed in this release. A session URL is now read only from the viewer's own origin, where v2.13.0 fetched it from any http(s) address; the one new configuration key, `integrations.sessionUrl.allowedOrigins`, is an empty list by default and names the other exact origins that a site allows, so a host system that serves the session from another origin must be listed there when upgrading. The optional log servers now listen on `127.0.0.1` unless `LOG_BIND_HOST` names another address; before, they listened on every address of the machine. Token syntax inside a value is printed as text in print headers and footers and is never expanded. A page that could not be loaded keeps its place in a print as a sheet that says so. Page adjustments are still kept in memory for the session only. `npm audit` reports no advisories for v2.14.0, with and without the development dependencies. A security fix for a maintained line is released as a v2.13.x or v2.12.x patch that requires no action at the customer. The v2.13 line receives security patches for six months after v2.14.0 has been delivered to a customer. The v2.12 line receives them until v2.14.0 has been delivered to a customer, and at the longest for six months after v2.13.0 was delivered. Operators should upgrade to v2.14.0, or to the latest patch of a maintained line, before opening new support or security issues.

Earlier releases are retained for historical reference only and are **not supported** for current production deployments, even if they were previously marked as safe.

| Version | Security support | Notes |
| ------- | ---------------- | ----- |
| 2.14.0  | :white_check_mark: | Current recommended release. It counts as a maintained line once it has been delivered to a customer |
| 2.13.x  | :white_check_mark: | Maintained line: security patches only, for six months after v2.14.0 has been delivered to a customer |
| 2.12.x  | :white_check_mark: | Maintained line: security patches only, until v2.14.0 has been delivered to a customer (at most two lines are maintained at a time), and at the longest for six months after v2.13.0 was delivered |
| 2.11.0  | :x: | Superseded by v2.12.0 (self-contained signature inspection with timestamp checks and hardened revision analysis, OCR off by default with a `wasm-unsafe-eval` CSP, follow-redirects and minimatch advisory fixes); upgrade required |
| 2.10.0  | :x: | Superseded by v2.11.0 (PDF signature reading with bounded worker inspection, origin-restricted gateway trust, validated shared theme preference with an opt-in origin-restricted bridge, body-parser fix for CVE-2026-111181 in the optional log servers, DOMPurify, follow-redirects and ip-address advisory fixes); upgrade required |
| 2.9.0   | :x: | Superseded by v2.10.0 (help-dialog search on the v2.9.0 baseline); upgrade required |
| 2.8.0   | :x: | Superseded by v2.9.0 rate-limit, print-fallback and dependency fixes; upgrade required |
| 2.7.1   | :x: | Superseded by v2.8.0 advisory fixes and dependency baseline; upgrade required |
| 2.7.0   | :x: | Superseded by v2.7.1 advisory fixes and the CSP `connect-src` correction; upgrade required |
| <= 2.6.6 | :x: | Superseded by v2.7.0 framing, log-token, dependency, and CI/OMP-build hardening; upgrade required |

## Recent release context

The most recent releases are listed below for operational context. Historical entries are kept to explain upgrade impact, but only v2.14.0 and the v2.13 and v2.12 lines are supported.

### OpenDocViewer v2.14.0
Changes since v2.13.0:

- No vulnerability in the viewer bundle or the optional log servers is fixed in this release. The shipped HTML meta and IIS Content-Security-Policy are unchanged from v2.13.0. The bundled `web.config` and the log proxy's `web.config.template` remove each security header before adding it, so a parent site that sets the same header no longer causes a `500.19` error; the header values are unchanged.
- A session URL (`?sessionurl=`, `?bundleUrl=`) is read only from the viewer's own origin, or from an origin that a site lists in `integrations.sessionUrl.allowedOrigins` (an empty list by default). This is a behaviour change: v2.13.0 fetched a session URL from any http(s) address, so a link could point the viewer at a session on any host. A host system that serves the session from another origin must be listed before the upgrade, otherwise no documents are opened. An entry is an exact http(s) origin; an entry with a wildcard, a path, a query or user info is ignored, and a subdomain of a listed host is not accepted. A redirect must end on the viewer's origin or a listed one, a `blob:` URL is read only from the viewer's own origin, and no cookies are sent to another origin. The restriction is enforced in the viewer's code. The shipped Content-Security-Policy does not enforce it: its `connect-src` allows `http:` and `https:` in `index.html` and in the active blocks of `public/web.config`, and only the stricter policy that `web.config` carries as a commented-out alternative limits requests to named hosts. An operator who enables that stricter policy, or one of their own, must also name a listed origin there. The other host must answer with CORS headers for the viewer's origin. List only hosts that are trusted to choose which documents a user sees. A refused address is reported in the browser console; for a direct address the warning names the origin.
- Where `integrations.portableBundle.settingsFromBundle` is enabled (off by default), settings are also accepted from a bundle fetched from an origin in that list. They are still never read from a bundle passed in the page address, and the print-log endpoint must still resolve to the viewer's own origin.
- A session URL that fails no longer shows the demo launcher: the user is told that the document session could not be loaded. A start that cannot load `odv.config.js` or the application shows a message with a reload button. `odv.config.js` at the site root is tried by development builds only, because that file may belong to another installation on the same host.
- A file `url` in a bundle that starts with a slash resolves from the site root, like any URL on the page; before, the slash was dropped and the address was read relative to the viewer's folder. A `path` and an `id|ext|path` ticket are still read relative to the viewer's folder. A file that a source-pack stream does not deliver is requested from its own `url`.
- Print headers and footers: token syntax inside a value is printed as text. Before, where a template used the older `${…}` form, text typed in the reason or recipient field could contain `{{…}}` and have it replaced by a value from the session; the output was HTML-escaped, and the shipped templates use `{{…}}` and were not affected. `{{now}}` is written as `yyyy-MM-dd HH:mm` whatever the browser's language. The copy header marker is drawn only when `print.format.headerMarker.enabled` is the boolean `true`, and now in generated PDFs as well; before, the HTML print drew it for every value other than `false` and generated PDFs never drew it.
- A page that could not be loaded keeps its position in direct print and in generated PDFs as a sheet that names the page, with a notice to the user; no other page takes its place, and a generated PDF with such a sheet is not kept for reuse. A kept PDF is reused only while its date and time text is the one a new print would show. Pages the user has rotated or adjusted are printed with their edits in every print scope unless the user unticks **Adjusted pages** in the print dialog; the box is ticked each time the dialog opens, so such a print can differ from the archived original.
- Print traceability: the user print log entry of a direct (HTML) print is sent when the print has been handed to the browser without an error, so a direct print that fails leaves no entry; before, the entry was sent when the dialog was confirmed. Generated PDFs are logged as before. A `regex` on the reason or recipient field is tested only against entered text; a site where the pattern was the only thing that made the field mandatory must set `required: true`.
- Page adjustments (rotation, zoom, position and image values) and the overlay and curtain alignment are still kept per page in memory for the session only; nothing is sent to a server or written to browser storage. The one new stored value is the collapsed state of the opt-in performance overlay (`localStorage` key `ODV_PERF_OVERLAY_COLLAPSED`). In every compare mode the pages' text layer, search and read-aloud are off.
- Encrypted temporary storage: with the default `protection: 'aes-gcm-session'`, v2.13.0 wrote source files and page images unencrypted whenever it used IndexedDB in a browser that offered no Web Crypto, which is the case without a secure context (plain http from another host than localhost). v2.14.0 writes nothing to IndexedDB in that case and keeps the data in memory; a missing session key gives an error, never unencrypted data. Data also stays in memory when the database cannot be opened or written. Cleanup of stale sessions skips a session that another open viewer still holds, where the browser has Web Locks.
- Optional log servers: both listen on `127.0.0.1` unless `LOG_BIND_HOST` names another address; before, they listened on every address of the machine. An installation whose reverse proxy runs on another machine must set it and let the firewall admit only that proxy. A server that cannot listen ends with exit code 1 instead of appearing to run. The system log stores a text value in `context` with up to 8000 characters (before 1000); `JSON_LIMIT` still bounds the request. `Manage-ODV-LogServers.ps1` keeps the system-log token on a blank answer, asks before it lowers a raised log retention (a lower value deletes older log files, print records included), and ends with `DONE` only when both services answer `GET /healthz`. `Setup-IIS-ODVProxy.ps1` uses `127.0.0.1` in its default upstream addresses.
- An optional standalone MSI can be built from the dist archive with WiX Toolset 5.0.2, pinned exactly. WiX v5 no longer receives community security fixes; the version was chosen deliberately and includes the fixes for the WiX advisories CVE-2024-24810, CVE-2024-29187 and CVE-2024-29188 (`docs-src/STANDALONE-INSTALLER.md`). The MSI installs static files only, keeps `web.config`, the watermark images and administrator-created files through upgrade and uninstall, and does not configure IIS. An upgrade therefore does not refresh an existing `web.config`; its security headers must be compared with the new release by the administrator. Signing happens on the maintainer's machine, never in GitHub Actions.
- axios 1.23.0, DOMPurify 3.5.2, @noble/hashes 2.5.0 (pinned exactly), helmet 8.3.1 and express-rate-limit 8.7.6 are routine updates; pdfjs-dist stays at 6.5.438, jxl-oxide-wasm at 0.12.6 and tesseract.js at 7.0.0, pinned exactly. No runtime dependency is added. `npm audit` reports no advisories, with and without the development dependencies; the development dependency minimatch is at 11.0.31.

### OpenDocViewer v2.13.0
Changes since v2.12.0:

- No vulnerability in the viewer bundle is fixed in this release. The shipped HTML meta and IIS Content-Security-Policy are unchanged from v2.12.0.
- JPEG XL and AVIF documents are accepted. The format is authorized by the bytes (the JPEG XL codestream or container signature, the AVIF `ftyp` brand); a file name or MIME hint alone never is. JPEG XL is decoded by `jxl-oxide-wasm` 0.12.6, pinned exactly and self-hosted, in the image worker or its main-thread fallback; it is never handed to an HTML image or `createImageBitmap`. The decoder and its WebAssembly are requested only when a JPEG XL file is met and run under the `'wasm-unsafe-eval'` permission introduced in v2.12.0. AVIF uses the browser's decoder. Both are converted to PNG, and the JPEG XL conversion records SHA-256 digests of the source and the result.
- `pdfTextLayer.enabled` (off by default) shows a PDF page's own text as a text layer while OCR is off. It recognises nothing, downloads no OCR engine file and needs no Content-Security-Policy change.
- OCR still runs entirely in the browser with self-hosted files. The worker count is chosen automatically within a memory budget and a ceiling of eight; the opt-in OCR boost (`ocr.boost`, off by default) may start more workers only while the user is idle and gives them back on the first input. A worker that rejects a page is replaced, and recognition stops when no engine can be started.
- Per-integration print-log settings can be carried in the Portable Document Bundle (`integrations.portableBundle.settingsFromBundle`, off by default). They are read only from a bundle the viewer fetched from its own origin or received from a same-origin parent page, never from one passed in the page address, and the endpoint must resolve to the viewer's own origin; otherwise the whole group is dropped rather than combined with the site's default.
- The session URL's 180-second time limit now covers reading the response body, so a response that stalls after its headers cannot hold startup. The print-log envelope carries the bundle's `session.id` and `session.userId`.
- The site configuration is read defensively: reserved prototype keys (`__proto__`, `constructor`, `prototype`) are rejected, a cyclic file or a host configuration that throws no longer stops startup, and an older key name never wins over the documented key when both are set. Older names still in use produce a console warning.
- Optional log servers: a record is acknowledged only when the line has reached the log file, and a failed write answers `500`; before, success was answered either way. Header values are decoded as UTF-8 before sanitising and line breaks, including Unicode ones, are escaped, so a logged value cannot start a new line. Rate limits count the client address without its port. The print log has no rate limit by default (`USER_LOG_RATE_LIMIT_PER_MINUTE` sets one), because every line is an audit record and many users share an address; the same-origin check still restricts who can post, and the free space of the log disk must be monitored. `Setup-IIS-ODVProxy.ps1` no longer changes ARR's `preserveHostHeader` server-wide: the public host is forwarded in `X-Forwarded-Host` for the proxy application only, and the user-log server trusts it only over loopback.
- The settings dialog keeps the same preferences in the browser as the buttons it replaces; nothing new is stored or sent. The thumbnail strip and the page selection expose correct roles to assistive technology.
- cross-spawn moves to 7.1.2 in the lockfile for GHSA-ghv9-86vm-4v8m (command injection on Windows when a batch file is spawned). It is reached only through the development tools `cross-env` and `eslint`; the viewer bundle and the optional log servers do not contain it. DOMPurify 3.5.0, axios 1.21.1 and asn1js 4.1.0 are routine updates; pdfjs-dist stays at 6.5.438, pinned exactly. `npm audit` reports no advisories.
- Releases follow documented version levels and maintained lines from this release on; `SECURITY.md` on `main` is the one that applies to every line.

### OpenDocViewer v2.12.0
Changes since v2.11.0:

- PDF signature inspection is self-contained: it uses only the bytes the viewer already holds, makes no network request and no longer requests a trust verdict from ODVGateway. Signing times and RFC 3161 signature and document timestamps are verified. Hidden or out-of-range linearization dictionaries, shadowed signed objects and structural streams that fill signed references are treated as changes after signing, cross-checked against pdf.js in a differential test suite. What the viewer cannot check is reported as "not checked in the viewer" (information, or a warning with `pdfSignatures.uncheckedSeverity: 'warning'`); an unknown ECDSA curve is no longer guessed and an unreadable source no longer falls back to "no signatures".
- OCR of scanned pages runs in the browser with a self-hosted Tesseract engine and language files served from the viewer's own `ocr/` folder; no page image leaves the browser. It is off by default (`ocr.enabled`). The shipped HTML meta and IIS Content-Security-Policy allow `'wasm-unsafe-eval'` in `script-src`, which OCR and pdf.js WebAssembly decoders need; it does not enable JavaScript `eval` or `new Function` and adds no script origin. Custom server or gateway policies may keep prohibiting WebAssembly where OCR stays off. Read-aloud uses only voices installed on the computer, never an online voice.
- The stand-alone manual page (`manual/index.html`) is served with its own Content-Security-Policy (the viewer's, without an inline-script hash because the page has no inline script), the same security headers and a no-cache rule; the runtime-config SRI is injected into it. The manual HTML is sanitized as before, and `help.manual.enabled: false` hides the page's content as well as the Manual entry.
- `?sessionurl=` and `?bundleUrl=` accept same-origin `blob:` URLs; only the protocol allow-list changed, and blob URLs go through the same fetch path, 180-second timeout and 256 MB size cap as http(s).
- follow-redirects 1.16.3 resolves CVE-2026-116689 (axios's Node.js adapter, not used by the viewer bundle); the development-only minimatch override moves to `^11.0.4` for CVE-2026-118764. pdfjs-dist moves from 6.4.299 to 6.5.438, pinned exactly, with annotation and signature rendering still locked by Vitest and Chromium regression tests; pkijs 4.0.1 encodes signed CMS attributes as a sorted DER SET OF, and the viewer still uses the first `signingTime` in the signer's own order. Every dependency behind by a patch or minor release moved to the latest on its line and the transitive `overrides` floors were raised. `npm audit` reports no advisories. Default checkout line endings are pinned so the dist archive and the OMP artifact are reproducible; the CycloneDX SBOM is still attached to each release.

### OpenDocViewer v2.11.0
Changes since v2.10.0:

- PDF signatures are read in a worker from bytes the viewer already holds and shown as a document symbol, discreet page symbols and a toolbar overview; integrity (digest and signature over the ByteRange bytes, strict coverage of appended bytes) is verified in the browser; certification signatures are labelled, but whether a later change is permitted is judged only by the optional ODVGateway v0.1.44, whose trust verdict is accepted only from the viewer's origin with validated source-pack documents. Inspection never delays the first page (starts after the first page, one PDF at a time, bounded queue and worker recovery) and can be turned off with `pdfSignatures.enabled: false` or deferred with `pdfSignatures.inspectAfter: 'allPages'`. New runtime dependencies pkijs and asn1js (BSD-3-Clause) and, through them, @noble/hashes and @peculiar/utils (MIT) and bytestreamjs (BSD-3-Clause) are recorded in the third-party notices.
- The OMP light/dark theme is shared with the host through the shared preference (a new host-wide `OMP_THEME_PREFERENCE` cookie with a localStorage mirror) with validated revisions; the cross-origin postMessage bridge is opt-in, limited to the exact origins in `theme.bridge.allowedOrigins` (empty, off by default); focus visibility, print surfaces and selection contrast are preserved across themes. Localization files carry a content hash and are served `no-cache`.
- pdfjs-dist moves from 6.3.289 to 6.4.299 and is pinned exactly. [Vitest contract tests](src/utils/__tests__/pdfjsAnnotationRendering.test.js) assert that version and the fixture annotation metadata/operators; [Chromium pixel tests](tests/ui/signature-appearance.spec.mjs) cover visible/invisible signature appearances, text/checkbox widgets and annotation visibility in main-thread and worker rendering, including thumbnails and the widget compare view. These fixture checks do not establish correctness for every PDF or certificate trust. The signature overview has no nested interactive controls and makes the underlying dialog inert, covered by [component tests](src/components/__tests__/signatureOverview.test.jsx) and [browser tests](tests/ui/signature-symbols.spec.mjs). A site default theme (`theme.defaultMode`) applies only while no choice is stored (a System choice saved by v2.10.0 counts as none); `npm audit` reports no advisories. Disabled-control borders use the theme-defined border token in every theme.
- The optional system-log and user-log servers resolve body-parser 2.4.0 through the npm override `^2.4.0`, fixing CVE-2026-111181 / GHSA-27r3-jxmh-p828 (high; denial of service through trailing bytes after a compressed request body). v2.10.0 resolved body-parser 2.3.0. The viewer bundle does not contain body-parser; sites that run the log servers update their dependencies from the v2.11.0 lockfile. The new pkijs and asn1js dependencies ship together at 4.0.0 (asn1js is a peer dependency of pkijs), so the bundle carries one asn1js copy. The same lockfile resolves DOMPurify 3.4.17 (GHSA-cg2g-xh64-v4q7 critical, GHSA-mrv2-3pqr-j5jr high, GHSA-c6gr-qvv4-5v3f low; the viewer's sanitizer calls use none of the affected options), follow-redirects 1.16.1 (CVE-2026-111755, CVE-2026-111756; only axios's Node.js adapter, which neither the viewer bundle nor the log servers use) and ip-address 10.7.4 (CVE-2026-111997; the log servers' rate limiter passes it only addresses that Node.js has validated).
- v2.11.0 is the first release that carries `OpenDocViewer-sbom-vX.Y.Z.cdx.json`, a CycloneDX SBOM of the runtime dependencies generated from the release lockfile, next to the dist archive; this policy gained the EU Cyber Resilience Act section below.
- Page fine tuning (zoom, position, rotation, brightness, contrast, grayscale, invert) and the overlay and curtain compare views keep their adjustments per page in memory for the session only; nothing is sent to a server or written to browser storage. `fineTune.enabled: false` removes the controls, both views and their print paths at availability, open, render and print time, and `compare.overlay.*` / `compare.curtain.*` switch individual views and Print buttons; only a literal boolean `false` turns a switch off. Active-page and two-page printing print fine-tuned pages as adjusted; range and all-pages printing print the unedited source pages.
- Page image URLs handed to print and PDF jobs are leased until the job ends and released on completion, cancellation, PDF prebuild, benchmark and session end, so a resolution boost cannot revoke an image a job still uses and finished jobs do not keep page images alive. Custom page ranges with more than two endpoints (for example `1-2-3`) are rejected instead of being truncated.
- Packaging only: the OMP component `opendocviewer-web` was bumped for OpenModulePlatform's deterministic artifact packer, CI enforces component-version lockstep, and the component-version validator helpers were synced; no runtime behavior changed.

### OpenDocViewer v2.10.0
Changes since v2.9.0:

- The help dialog has a search field in its header: matches in the rendered manual are highlighted, a counter shows "N of M", Enter / Shift+Enter and the previous/next buttons move between matches, Escape clears the search, and collapsed `<details>` sections open when the current match is inside them. Matching is case-insensitive per the UI language. The manual HTML is sanitized exactly as before (same DOMPurify configuration, `script`/`form`/`input`/`button` still forbidden); the search lives in the dialog's React code and never injects markup into the sanitized manual beyond temporary `<mark>` elements in browsers without the CSS Custom Highlight API, which are removed again.

### OpenDocViewer v2.9.0
Changes since v2.8.0:

- The optional system-log and user-log servers key their rate limiters through `ipKeyGenerator`, so IPv6 clients are grouped by subnet instead of each address getting its own bucket (express-rate-limit 8 rejects the old raw-IP key at startup).
- Printing no longer hangs when the hosting Content-Security-Policy blocks `blob:` in `frame-src`: the readiness probe on the hidden print frame now sits inside the error handling, so a cross-origin frame falls back to the window path and a blocked fallback reports an error instead of leaving the progress dialog open.
- The help menu skips a response that is the application shell; with an SPA fallback a missing site manual was answered with `index.html` and status 200. `public/web.config` excludes `help/` from the fallback so missing help files answer 404. A customer-neutral default manual (English and Swedish) ships in `help/default/`; `help/site/` keeps precedence and sample files are never used.
- Dependency baseline: jsdom 30.1.1, dotenv 18.0.4, Babel 8.0.6, DOMPurify 3.4.16, file-type 22.1.1, Vite 8.3.1, Vitest 5.0.2, raised override floors for path-to-regexp and picomatch; Node.js engines `^22.22.2 || >=24.15.0`, CI on 22.23.3. `npm audit` reports no advisories.

### OpenDocViewer v2.8.0
Changes since v2.7.1:

- Resolved the four open Dependabot advisories (browserslist, qs, @humanfs/node, fflate) and refreshed the dependency baseline: React 19.3, Vite 8.3, rolldown 1.2.8, Vitest 5, pdf.js 6.3.289, express-rate-limit 8.7, morgan 1.12; `npm audit` reports no advisories.
- PDF pages rasterize at a print target (300 dpi) by default, bounded by per-page pixel and render-surface caps that are halved on the low memory tier, so larger rasters cannot exhaust the browser; the one-shot boost honours the same caps and reports a capped page instead of pretending.
- The viewer reports when `odv.site.config.js` was found but not loaded (`window.__ODV_SITE_CONFIG_STATUS__`, console warning, support diagnostics), so a site override that carries security-relevant settings can no longer be skipped silently.
- The module seed SQL no longer registers artifacts or seeds platform-owned artifact pointers; the component-version validator and pre-push local CI gate guard lockstep, payload tooling and shared-script drift.

### OpenDocViewer v2.7.1
Changes since v2.7.0:

- Allowed `blob:` in the CSP `connect-src` directive so documents opened from a blob URL load; the v2.7.0 policy blocked them.
- Resolved all six open Dependabot advisories and continued routine patch/minor dependency upkeep.
- Documented and test-covered the configuration coercion contract in `documentLoadingConfig`, where integer-only settings floor and the float sibling does not.
- Added a build guard that fails OMP package builds when an artifact payload contains runtime configuration files.
- Removed test paths that could not fail and corrected one that asserted nothing.
- Documented `npm test` and refreshed the committed agent documentation packet.

### OpenDocViewer v2.7.0
Changes since v2.6.6:

- Added a default frame-embedding policy (X-Frame-Options and CSP frame-ancestors) so the viewer ships with clickjacking/framing protection enabled by default.
- Hardened the optional system-log token handling to fail closed and keep placeholder tokens disabled.
- Updated the dependency baseline and resolved security advisories, including brace-expansion CVE-2026-13149, and moved the test runner to Vitest 4.
- Ran the Vitest suite in CI and release workflows and added component-version and local-CI validation plus tracked pre-commit and pre-push Git hooks.
- Hardened the OMP seed SQL and repository-object build so artifact-pointer writes are guarded and runtime site configuration is stripped from artifact payloads.
- Refreshed source and regenerated agent documentation for CI validation currency.

### OpenDocViewer v2.6.6
Changes since v2.6.5:

- Hardened runtime configuration normalization for null/empty fallback values, integer clamping, and reset-session target resolution.
- Added unit-test coverage for runtime configuration normalization with Vitest.
- Clarified JSDoc for print utilities, runtime configuration helpers, and several toolbar components.
- Regenerated the agent context files for AI-assisted tooling so CI validation sees the committed documentation mapping files as current for v2.6.6.
- Updated ESLint configuration to support the new test files and kept JSDoc generation from scanning tests.
- Updated the OMP component manifest so artifact packages carry the post-release source baseline.

### OpenDocViewer v2.6.5
Changes since v2.6.4:

- Hardened runtime configuration normalization for booleans, numeric bounds, default zoom modes, reset-session targets, and custom zoom factor aliases.
- Clarified JSDoc for runtime configuration helpers and regenerated the AI-agent documentation packet so CI validation sees the committed source-map documentation as current.
- Refined neutral public configuration samples and OMP artifact metadata without tying the public OpenDocViewer release version to the OMP component artifact version.
- Kept the v2.6.4 document-loading, source-size, source-pack, TIFF/OJPEG, print, and cleanup hardening baseline intact.

### OpenDocViewer v2.6.4
Changes since v2.6.3:

- Added configurable source-fetch size limits and streamed download caps so unusually large document sources can be rejected before they exhaust browser memory.
- Added source-pack frame payload bounds to reject unexpectedly large frames from gateway-style source streams.
- Hardened TIFF/OJPEG parsing with offset, length, and scan-size checks for both worker and main-thread rendering paths.
- Improved canvas, PDF, TIFF, and object URL cleanup to reduce memory retention during long sessions, repeated document reloads, and selection workspace use.
- Hardened generated-PDF printing and download flows, including safer iframe cleanup timing, fallback preview handling, and clearer error reporting when the browser blocks preview creation.
- Sanitized print header/footer overlay markup with DOMPurify while preserving the supported rich-text subset for configured print templates.
- Updated DOMPurify from 3.4.10 to 3.4.11.
- Fixed selection-workspace sequence handling so saved custom page order and included-page masks remain aligned after edits.
- Hardened selection-workspace image rendering so preview and thumbnail images fall back safely when source URLs are invalid or unsafe.
- Improved custom zoom limit fallback handling and viewer page/selection validation helpers.
- Split viewer keyboard and zoom effects into narrower modules without changing the public viewer behavior.
- Added generated AI-agent documentation and CI validation so source-map documentation stays current for future maintenance.
- Updated CI and release workflows to build and package the generated agent documentation alongside the standard distribution and JSDoc output.

### OpenDocViewer v2.6.3
Changes since v2.6.2:

- Updated the dependency baseline and lockfile to resolve GitHub Dependabot security alerts, including the Vite Windows alternate-path `server.fs.deny` bypass advisory fixed by Vite 8.0.16.
- Raised the development, CI, and release baseline to Node.js 22.18.0 and updated CI/release workflows accordingly.
- Updated key runtime dependencies, including React 19.2.7, pdf.js 6.0.227, DOMPurify 3.4.10, axios 1.18.0, i18next 26.3.1, react-i18next 17.0.8, Express 5.2.1, Helmet 8.2.0, express-rate-limit 8.5.2, and Morgan 1.11.0.
- Updated development tooling to current stable lines, including Vite 8.0.16, `@vitejs/plugin-react` 6.0.2, ESLint 10.5.0, Babel 8, Rolldown 1.1.1, concurrently 10.0.3, and Prettier 3.8.4.
- Removed unused direct dependencies and development tools so the dependency graph is smaller and easier to audit.
- Removed the unused SVGR build plugin and the legacy React ESLint plugin after confirming the project no longer needs them.
- Replaced Google Fonts runtime icon loading with the self-hosted `material-icons` npm package so toolbar icons are packaged with the viewer and no longer require network access to Google font endpoints.
- Removed the unused Vite starter SVG from public assets.
- Hardened lint compatibility for ESLint 10 by attaching error causes where failures are wrapped and by removing stale initialization patterns.
- Addressed selection-workspace review feedback around default order sorting, modifier-key handling, lightbox keyboard handling, and small badge text readability.

### OpenDocViewer v2.6.2
Changes since v2.6.1:

- Improved selection-workspace multi-select behavior so Ctrl toggles individual pages and Shift selects page ranges in a more familiar desktop-style pattern.
- Added Ctrl-additive rectangle selection so marquee selection can extend an existing page selection instead of replacing it.
- Tightened document-mode drag rules so selected pages can be moved within their document while page mode remains available for free page placement.
- Added left-panel double-click toggling for pages that are already included in the active selection when all source pages are visible.
- Added document-header double-click removal when all pages in that source document are already included in the active selection.
- Fixed the thumbnail preview eye button so it no longer remains visible on the last clicked thumbnail after the pointer leaves the tile.
- Made the selection-workspace print-order badge visually distinct from the source document/page badge.
- Added same-origin opener bootstrap support so host pages can open OpenDocViewer in a new tab while preserving prepared session payloads such as local-file demo bundles.
- Updated the OMP component manifest during artifact-only delivery testing. OMP artifact versions remain independent from this public OpenDocViewer release version.

### OpenDocViewer v2.6.1
Changes since v2.6.0:

- Added template value filters for selection-workspace metadata so date-like values can be rendered in compact display formats.
- Fixed metadata alias fallback handling for datetime fields so later configured fields can be used when earlier fallback fields are empty or not date-like.
- Fixed document mode availability for single-document sessions that still include reliable document metadata.
- Fixed Escape handling in the selection workspace so the workspace can be left even when toolbar controls currently have focus.
- Hardened document-loader diagnostics and source-pack extension normalization.
- Normalized default zoom mode fallbacks more consistently when runtime configuration values use different casing or whitespace.
- Updated the public site configuration sample to use neutral metadata examples.

### OpenDocViewer v2.6.0
Changes since v2.5.1:

- Added a dedicated selection workspace for managing which pages are included in the active viewer session and print output.
- Added document-aware and page-based workspace modes, including document boundary handling when reliable document metadata is available.
- Added drag-and-drop page and document ordering, rectangle selection, undo/redo, reset-to-saved behavior, save/leave controls, and full-screen page previews.
- Made saved selections drive the normal thumbnail pane, page navigation, and print behavior.
- Added reusable split toolbar buttons for print and custom zoom defaults.
- Added print default selection between active page and all pages, persisted per user.
- Added a custom size zoom mode with user-configurable caps for window width, window height, and actual size.
- Added a persisted default zoom/size preference for new sessions.
- Improved custom zoom labels, Swedish and English localization, preview keyboard actions, selection status feedback, and zoom-control visual consistency.
- Fixed unintended add-all actions from modifier keys, fixed preview list routing, and hardened zoom utility validation and JSDoc generation.

### OpenDocViewer v2.5.1
Changes since v2.5.0:

- Pinned `concurrently` to the Node 20 compatible `9.2.0` line so the transitive `shell-quote` development dependency resolves to `1.8.4`, addressing GHSA-w7jw-789q-3m8p / CVE-2026-9277 in local, CI, and release tooling.
- Fixed PDF resolution boost state handling so pages are only marked as boosted after the rendered asset URL has actually changed.
- Improved fitted-page transitions after PDF resolution boosts by treating a changed page URL as a real asset transition.
- Improved print/progress dialog button contrast and focus styling.
- Made Vite build identifiers deterministic by default, with explicit environment-variable overrides for release and diagnostics workflows.
- Added and hardened OMP universal-package helper scripts and command-wrapper validation tooling.

### OpenDocViewer v2.5.0
Changes since v2.4.0:

- Added source-pack stream loading for host-prepared sessions so many small source files can be transferred through one ordered stream instead of many browser-managed source fetches.
- Added explicit bundle URL bootstrap diagnostics, bootstrap timing, source-pack counters, route summaries, trusted page-count hints, and richer copied performance snapshots for large-session support.
- Improved large raster-session behavior by keeping performance-mode memory caching viable for higher page counts and avoiding unnecessary thumbnail-only fallback during first load.
- Tuned browser-aware worker allocation so Chromium-family browsers can use the available CPU more aggressively for raster sources while Firefox keeps a lower worker cap.
- Added worker queue/run timing, source-pack frame processing decoupling, and progress feedback while host-prepared bundles are loading.
- Hardened document-loading utilities, JSDoc, timer portability, focus visibility, memory-pressure threshold validation, worker task ids, and gateway-style bootstrap precedence.

### OpenDocViewer v2.4.0
Changes since v2.3.3:

- Added automatic PDF page-image worker routing with a page-count policy that starts small, scales for larger PDF sessions, and remains capped by the runtime hardware recommendation.
- Added focused render/decode benchmark scenarios for main-thread PDF rendering, PDF worker counts, page-count-derived worker counts, and partitioned PDF worker batches.
- Added an opt-in partitioned PDF warm-up path for very large PDF sessions, with pending-asset coordination, stale-result checks, duplicate-commit protection, and fallback to normal per-page rendering for failed or missing batch items.
- Parallelized source page-count analysis during prefetch so large mixed sessions can discover PDF/TIFF page counts while source fetching is still in progress.
- Added loader phase timings, PDF routing counters, throughput metrics, copyable performance-overlay snapshots, and page-list integrity diagnostics for support work.
- Improved first-load isolation diagnostics by exposing source-store and asset-store cache behavior, including cache-restore and background-persist timings.
- Fixed one-shot PDF resolution boosting so forced high-resolution re-renders can use the main-thread path correctly.
- Updated runtime configuration documentation, site configuration samples, support diagnostics, and the OMP component manifest for the new loading and benchmark controls.

### OpenDocViewer v2.3.3
Changes since v2.3.2:

- Bundled the optional PDF.js codec resources under `pdfjs/wasm/` and supplied a shared `wasmUrl` for PDF document loading, fixing blank pages for PDFs that use JBIG2/OpenJPEG images and avoiding `JBig2 failed to initialize` or missing `wasmUrl` console warnings.
- Documented deployment of the PDF.js codec resources so IIS/static hosting copies `dist/pdfjs/wasm/` together with the viewer bundle.
- Improved large PDF and multi-page TIFF loading progress by yielding render queues between page jobs so the main thread can update page readiness during long runs instead of only after the queue drains.
- Added a compact page-loading progress badge in the toolbar navigation area while page selection or printing still waits for all rendered page assets.
- Updated the OMP component manifest to advertise the latest artifact-only component version used during OMP delivery testing.

### OpenDocViewer v2.3.2
Changes since v2.3.1:

- Fixed edge-scroll page turning on fitted pages that do not have a vertical scrollbar while keeping the deliberate progress-threshold behavior before changing pages.
- Fixed a stale loading-overlay race during scroll-wheel page turns where a cache-fast hidden image load could be missed and leave the pane showing the loading message.
- Fixed refreshed page-asset reuse so one-shot PDF resolution boosts prefer the newly rendered object URL over an older cached URL.
- Improved keyboard focus visibility for toolbar, mode, thumbnail-selection, context-menu, empty-state, and problem-notice controls.
- Kept the loading message surface aligned with the active theme instead of using a hardcoded light background.
- Hardened render/decode benchmark timing, abort handling, result summarization, worker-safe delay handling, and PDF worker-count resolution.
- Hardened PDF page-worker document caching, LRU eviction, in-flight loading-task cleanup, and lease-aware disposal so concurrent worker renders can reuse cached documents without leaking or destroying active documents.
- Updated the OMP component manifest to advertise the current artifact-only component version used for OMP delivery testing.

### OpenDocViewer v2.3.1
Changes since v2.3.0:

- Fixed edge-scroll page turning so the wheel handler uses a non-passive native listener and can cancel wheel scrolling at a page edge without browser console warnings.
- Suppressed expected pdf.js in-worker loopback warnings from the PDF page-image worker while keeping worker-side render errors available through the existing fallback diagnostics.

### OpenDocViewer v2.3.0
Changes since v2.2.0:

- Added drag-to-pan support on large rendered pages when the pane is scrollable.
- Added Page Up and Page Down keyboard navigation for page stepping while leaving browser-reserved Ctrl+Page Up and Ctrl+Page Down shortcuts untouched.
- Added optional PDF page-image worker rendering through `documentLoading.render.pdfToImageMode`, with configurable worker-count limits and diagnostics.
- Improved PDF worker rendering so pdf.js worker setup and font handling work reliably inside the page-image worker.
- Added PDF page-worker fallback diagnostics and exposed worker/fallback counters in diagnostics and the performance overlay.
- Hardened render/decode benchmarking with per-page timeouts, clearer stalled-page handling, and better PDF worker measurement.
- Improved source and rendered-asset cache stability by hardening queued writes, reload-cache cleanup, and buffer-cache behavior.
- Added a per-page PDF resolution boost action that re-renders a selected PDF page at higher resolution for the current session.
- Added accelerated press-and-hold behavior for toolbar page navigation and zoom buttons.
- Fixed toolbar page navigation so button actions use the same compare-aware navigation path as keyboard shortcuts.
- Fixed thumbnail activation in compare mode so Shift targets the opposite pane without moving the persistent primary/compare pane selector.
- Fixed Shift-click on a thumbnail when compare mode is closed so it opens compare mode with the clicked page on the right while keeping the primary pane selected.
- Fixed double-click fit-mode toggling so it continues to work when drag-to-pan is available.
- Smoothed page swaps across different raster resolutions by preloading the next rendered page before showing it, applying sticky fit zoom before the swap, and removing animated page-surface transforms.
- Added safer support for importing OpenDocViewer artifact packages whose public application version and OMP artifact version differ.
- Updated runtime configuration documentation, bundled help text, and the OMP component manifest for the new viewer navigation, PDF worker, diagnostics, and artifact-package behavior.

### OpenDocViewer v2.2.0
Changes since v2.1.1:

- Added a configurable `viewer.defaultZoomMode` setting for deployments that need a different initial page zoom.
- Changed the default initial zoom mode to `fit-width` in both the built-in runtime config and the site-config sample.
- Added double-click zoom toggling on the main page surface between `fit-width` and `fit-page`.
- Added an optional edge-scroll page-turn gesture at the top and bottom page edges, now enabled by default in the built-in runtime config and the site-config sample.
- Added explicit compare-view pane targeting so keyboard navigation can choose the primary or compare pane directly.
- Changed Left/Right keyboard handling to target compare panes by default, while keeping rotation available through Ctrl+Left/Ctrl+Right.
- Increased the default PDF full-page render scale to `2.0` for sharper rendered PDF pages.
- Updated the OMP component manifest to advertise the current OpenDocViewer artifact package version for artifact-only delivery workflows.

### OpenDocViewer v2.1.1
Changes since v2.1.0:

- Clarified runtime-configuration documentation: `odv.site.config.js` is fetched before the default config, but its values are applied as overrides on top of the defaults defined in `odv.config.js`.
- Updated the OMP component manifest to advertise the current OpenDocViewer artifact package version for artifact-only delivery workflows.
- Updated the OMP component-version helper to write JSON as UTF-8 without BOM, serialize deeper manifest structures, and make dry-run output explicit.
- Simplified reset-session event dispatch to use the standard browser `CustomEvent` constructor directly.

### OpenDocViewer v2.1.0
Changes since v2.0.3:

- Added OMP-compatible repository object wrappers for building module definitions and artifact packages from `omp-components.json`.
- Added a universal-package exporter so OpenDocViewer can be transported through the same package format as other OMP-compatible modules.
- Made the OpenDocViewer module definition portable by embedding its SQL initialization and repair scripts.
- Added a host-profile segment convention for repository-owned package generation.
- Added defense-in-depth sanitization for site-local manual HTML before displaying it in the manual overlay.
- Added a viewer-level reset-session recovery action for expired host document tickets.
- The reset action emits `odv:session-reset-requested`, can notify an embedding host, reloads a same-origin parent page by default, and falls back to a cache-busted viewer reload.
- Documented `showResetSessionButton` and `resetSessionTarget` for deployments where reloading only the viewer iframe can reuse stale host payloads.

### OpenDocViewer v2.0.3
Changes since v2.0.2:

- Improved diagnostics JSON downloads with timestamped default filenames.
- Added console diagnostics when a diagnostics download cannot be created.
- Hardened temporary download URL cleanup after successful and failed diagnostics downloads.
- Added build-id fallback support for diagnostics.
- Made diagnostics fields clearer by naming render-worker counts separately and documenting device-memory units.
- Kept diagnostics own-property checks compatible with older browser shells.
- Replaced several diagnostics list-size literals with named limits.
- Reduced duplicate benchmark-result loading logic.
- Replaced packed compare-rotation dependency math with an explicit primary/compare rotation key.
- Added an OMP component manifest and version-bump helper for artifact-based deployment tooling.

### OpenDocViewer v2.0.2
Changes since v2.0.1:

- Added `print.pdf.cacheLanguageMode`.
- Kept the default `strict` mode, where localized print text remains part of the generated-PDF cache key.
- Added opt-in `ignore` mode for installations where generated print output is intentionally identical across UI languages.
- Fixed reuse of fixed-language all-pages PDF prebuild variants when the active UI language differs from the configured prebuild language.
- Stopped UI language changes from invalidating fixed-language prebuild runs.
- Applied the same language-mode cache policy to user-generated session PDFs and background-prebuilt PDFs.
- Documented the cache language mode and exposed it in diagnostics.

### OpenDocViewer v2.0.1
Changes since v2.0.0:

- Added an optional short-lived reload cache for original source blobs and rendered page assets.
- Keyed reload-cache entries from stable document identity and version metadata instead of temporary source URLs.
- Kept the reload cache disabled by default, with bounded TTL validation and performance-overlay hit/miss diagnostics.
- Rejected invalid document payloads before caching.
- Improved handling and diagnostics for expired source links and serious source/session failures.
- Added a configurable viewer-level problem notice for serious loading failures.
- Preserved zero brightness and contrast values correctly.
- Changed the Selection tab cancel action so it is always available, discards unsaved selection edits, and returns to the thumbnail view.
- Aligned Swedish and English help text with the Selection tab behavior.
- Cleaned up source temporary storage, reload-cache TTL normalization, queued writes, cache constants, and benchmark helper signatures.

### OpenDocViewer v2.0.0
Changes since v1.9.1:

- Added a dedicated generated-PDF worker pipeline.
- Added worker-batch dispatch planning, partial PDF generation, and final PDF merge support.
- Changed generated-PDF progress reporting to deterministic work units.
- Added optional background preparation for common all-pages print variants.
- Paused background PDF preparation while a user-initiated print or download job is active.
- Kept completed prebuilt variants in the session cache.
- Added session-scoped generated-PDF cache reuse for compatible print settings.
- Excluded active-page PDF output from cache-key reuse because transient page edits can change the output.
- Added a configurable automatic-orientation checkbox for generated-PDF output.
- Added configurable print/export action labels and tooltips.
- Moved the runtime status indicator to the help-menu status LED.
- Kept diagnostics JSON download available independently of benchmark execution.
- Added opt-in PDF and render/decode benchmark tooling.
- Removed the old HTML print prewarm path.
- Documented generated-PDF prebuild and benchmark configuration.
- Added configuration for hiding user-facing metadata dialogs while preserving metadata internally.
- Added a manual reload control for site-local manual HTML updates.

### OpenDocViewer v1.9.1
Changes since v1.9.0:

- Promoted `dompurify` to a direct dependency.
- Added defense-in-depth sanitization for trusted header/footer template HTML before generated-PDF rendering.
- Tightened generated-PDF template parsing.
- Improved image-source diagnostics, printable surface extraction, cancellation handling, and jsPDF initialization errors.
- Improved generated-PDF rich text handling for header/footer templates.
- Added support for bold/italic detection, block/inline flow handling, simple alignment, two-column flex rows, text fitting, ellipsis behavior, and image format fallbacks.
- Kept generated-PDF cleanup delays conservative so browser print previews do not lose their backing PDF blob too early.
- Extracted constants and helper functions around PDF timing, quality, image handling, text fitting, and jsPDF compatibility.

### OpenDocViewer v1.9.0
Changes since v1.8.0:

- Refreshed runtime and development dependencies, including `axios` 1.16.0, `express-rate-limit` 8.5.1, resolved `ip-address` 10.2.0, React 19.2.6, pdf.js 5.7.284, and Vite 8.0.11.
- Updated lint/build tooling and release validation guidance.
- Added prepared transparent COPY and KOPIA watermark image assets.
- Added watermark modes: `auto`, `copy`, `kopia`, and `custom`.
- Kept custom text watermarking available.
- Made generated-PDF watermarks more subtle.
- Added configurable and localizable print action labels and tooltips.
- Improved generated-PDF header and footer rendering for the supported print-template subset.
- Preserved common inline styling such as bold and italic in generated-PDF output.
- Added simple left/right/center alignment and two-column flex-row handling for generated-PDF headers and footers.
- Documented the limited CSS parsing model for generated-PDF templates.
- Added cancellation for generated-PDF output while pages are being prepared.
- Added Escape as a cancel shortcut with confirmation.
- Replaced "secure print" terminology in progress UI with neutral wording.
- Kept print pre-warming configurable and disabled by default.
- Added a session-URL integration helper and related error handling.
- Updated runtime configuration documentation for expanded print options.
- Documented non-interactive release-script usage.

### OpenDocViewer v1.8.0
Changes since v1.7.0:

- Added a PDF-based print path alongside the existing browser HTML print path.
- Added optional PDF download from the print dialog.
- Added progress feedback while PDF output is generated.
- Simplified the print dialog to explicit actions for HTML print, PDF print, and PDF download.
- Added a reusable `StatusLed` component and initial print-readiness integration.
- Improved visual alignment between HTML print and generated-PDF output.
- Improved copy-marker handling in headers and watermark rendering.
- Expanded the bundled Swedish and English manuals.
- Hardened generated-PDF fallback handling, sanitization, quality normalization, and resource cleanup.
- Updated release documentation and release-script handling.

### OpenDocViewer v1.7.0
Changes since v1.6.0:

- Added a configurable copy-marker workflow for physical print output.
- Added configuration for exposing, defaulting, hiding, or forcing the copy watermark control.
- Added separate display labels and physical print values for print dialog options.
- Added metadata-aware header and footer templates with `{{...}}` tokens.
- Added conditional print-template blocks, page-specific document metadata, session-level tokens, structured reason/format tokens, metadata alias tokens, newline support, and a dedicated print footer.
- Escaped token values before insertion while preserving trusted administrator-authored template markup.
- Changed the default header/footer layout to reserve page space instead of drawing over the original page image.
- Adjusted copy watermark size, opacity, and visibility.
- Fixed JSDoc parser issues in print modules.
- Documented the print token and layout model.
- Tightened i18n path/default handling.
- Improved robustness around `import.meta` and `window` access.
- Added safer i18n path segment handling.
- Updated print-related logging payloads.
- Refreshed selected dependencies, including `i18next-http-backend` and `postcss`.

v1.7.0 is superseded by later releases and is not recommended for current deployments.

## Reporting a Vulnerability

Please report security vulnerabilities by email to **dev@optimal2.se**.

Use a subject such as:

`Security vulnerability report: <short description>`

Include at least:

- a clear description of the issue and its potential impact
- steps to reproduce, including sample input, configuration, or test data where relevant
- the exact OpenDocViewer version you tested
- relevant logs, stack traces, screenshots, or proof-of-concept material

Do **not** open a public issue for suspected security vulnerabilities.

## Response expectations

We aim to:

- acknowledge valid reports within **3 business days**
- provide status updates at least every **7 days** while investigation or remediation is ongoing
- coordinate fixes and release notes before public disclosure when appropriate

## EU Cyber Resilience Act

The maintainer is Optimal2 AB, Sweden. These practices support the obligations of
Regulation (EU) 2024/2847 (Cyber Resilience Act) where they apply:

- **Coordinated vulnerability disclosure.** Report vulnerabilities privately by e-mail (see above) or through
  GitHub private vulnerability reporting (the repository's Security tab, "Report a
  vulnerability"). It is enabled for this repository. Fixed vulnerabilities are
  published as GitHub security advisories.
- **Software bill of materials.** From the first release after this policy update, each GitHub release carries `OpenDocViewer-sbom-vX.Y.Z.cdx.json`, a CycloneDX SBOM of the runtime dependencies (development dependencies excluded), generated from the release's own lockfile.
- **Actively exploited vulnerabilities and severe incidents** affecting a supported
  release are handled under the CRA reporting obligations, which apply from
  11 September 2026.
