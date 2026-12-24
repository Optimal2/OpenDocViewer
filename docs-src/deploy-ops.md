# Deployment and operations notes

This document collects operational notes that were previously spread across `README.md`, `public/web.config`, `IIS-ODVProxyApp/`, and the PowerShell scripts.

## When site overrides do not take effect

Keep `odv.site.config.js` beside `odv.config.js` at the application base, including virtual-directory
deployments. There is deliberately no site-root fallback for the optional override file.

Read `window.__ODV_SITE_CONFIG_STATUS__` in the browser console after loading the viewer:

- `ok`: the script loaded; check `window.__ODV_SITE_CONFIG_KEYS__` for the top-level keys merged.
- `not-found`: inspect the requested URL and HTTP result (including failed/blocked probes).
- `wrong-content-type`: check IIS `.js` MIME mapping for `application/javascript` or
  `text/javascript`. A rewrite to the SPA HTML shell can also produce this result with HTTP 200.
- `script-error-or-integrity`: inspect script errors, CSP and integrity failures. If the bootstrap
  carries `data-odv-site-config-integrity`, an edited site file needs its matching SRI hash updated
  through the packaging procedure. Refresh the shell and the script together after packaging.

The last two failures also issue a console warning. The HEAD/GET probes use `cache: 'no-store'`
and cache-busting URLs; serve the runtime configuration and shell with no-store as well so the
subsequent script request and an older packaged shell cannot retain mismatched content/hashes.
Do not disable integrity checking to hide a deployment mismatch. The support diagnostics export
contains the status and merged top-level keys, plus the effective PDF resolution policy.

For an operator-run acceptance check in the target test environment, open a mixed A5/A3 PDF,
select fit-width, compare text/line sharpness and try resolution boost. Export diagnostics and
check the latest scale, DPR and viewer CSS width. Repeat with a site-only `fullPageScale: 4` override;
confirm status `ok` and a normalized floor of 4, subject to documented safety caps. Resize the
viewer and confirm existing rasters stay stable until an explicit boost or a fresh session.

## Deployment shape

The recommended production topology is:

1. build the frontend with Vite
2. host the generated static files on IIS
3. run the optional log servers as separate Node processes or Windows services
4. expose the log servers through the dedicated IIS proxy app

This keeps the viewer itself static while still allowing same-origin logging endpoints.

## Browser targeting

The operational target for OpenDocViewer is Chromium-based desktop browsers:

- Microsoft Edge
- Google Chrome

Firefox may work for basic viewing, but it is not the primary support target. Expect some differences in browser console output, HTML input-validation warnings, and availability of non-standard diagnostics APIs such as `performance.memory`.

If a deployment must be validated formally, test Edge and Chrome first. Treat Firefox as best-effort unless the deployment explicitly chooses to support it.

## Static frontend on IIS

`public/web.config` is designed for the built SPA and encodes the intended hosting rules.

### Cache rules

- `index.html` and `manual/index.html` (the stand-alone manual page): `no-store, no-cache, must-revalidate`
- `odv.config.js`: `no-store, no-cache, must-revalidate`
- `odv.site.config.js`: `no-store, no-cache, must-revalidate`
- `help/` (site-managed manual fragments and their assets): `no-cache, must-revalidate`
- `locales/` (translation files): `no-cache, must-revalidate`
- `assets/watermarks/` (copy watermark images): `no-cache, must-revalidate`
- everything else, including hashed assets: `public, max-age=31536000, immutable`

The SPA fallback rewrite (missing file → `index.html`) excludes `help/`: a missing
`help/site/manual.<lng>.html` must answer 404 so the manual dialog falls back to the bundled
`help/default/` manual.

That split is important:

- the shell HTML and runtime config must reflect the newest deployment immediately
- site-managed help content is replaced in place without a new build, so browsers must revalidate it
- hashed JS/CSS assets are safe to long-cache
- locale files keep their names between builds; the viewer requests them with
  `?v=<build id>.<locale hash>` (see "Locale version token" in `runtime-configuration.md`), and the
  revalidation rule makes sure a pinned or stale token can never keep serving old translations
  after an upgrade. Unchanged files answer `304`, so the cost is one conditional request per
  language.
- watermark images keep their names when a site replaces them in place, so browsers must
  revalidate them. Two cases are not covered: a browser that fetched an image under the earlier
  one-year rule keeps it until that entry expires, and an installation that keeps its own
  `web.config` in an upgrade does not get the rule until it is merged in. A new file name,
  referenced from `print.format.watermark.assets`, avoids both.

Other hosts (an OMP portal, a reverse proxy or a CDN in front of the viewer) must apply the same
rule: send `Cache-Control: no-cache, must-revalidate` (or a short `max-age`) for
`locales/*/*.json`, never `immutable`. Symptom of a violation: after an upgrade the UI shows
English fallback texts (for example "Signed documents", "Details") although the deployed
`sv/common.json` contains the keys.

### CSP and runtime-config trust

OpenDocViewer now ships with a baseline Content Security Policy on `index.html` and the same policy
as a fallback `<meta>` tag in the shell. The baseline is intentionally focused on the browser
execution boundary:

- scripts are limited to same-origin files plus the hashed inline i18n bootstrap block
- plugin/object content is disabled
- workers and print iframes remain allowed from same-origin and `blob:`
- `connect-src` and `img-src` remain broad enough for existing host-owned document endpoints,
  proxy paths, and dev-server WebSockets

This baseline is not a substitute for deployment review. The viewer executes `index.html`,
`odv.config.js`, and optional `odv.site.config.js` as first-party code. Treat all three files as
the same trust boundary as the shipped bundle: same write controls, same deployment review, and no
secrets.

If a deployment platform can emit a stricter per-site CSP header, prefer doing that at the host
layer. Typical follow-ups are:

- narrow `connect-src` and `img-src` to the exact host domains used in that environment
- add per-request script nonces or hashes at the host layer
- pin runtime-config files with SRI hashes when packaging or site-deployment automation can refresh
  those hashes atomically with the config content

OMP package builds can now compute SRI hashes for `odv.config.js` and optional
`odv.site.config.js` and inject them into the deployed `index.html`. Treat `index.html`,
`odv.config.js`, and `odv.site.config.js` as the same trust boundary and deployment unit: if a site
override is changed after packaging without rebuilding the package or redeploying synchronized
markup, the browser will refuse to load that config file.

### Per-deployment CSP tightening

Keep the shipped baseline permissive enough for static hosting, host-owned document endpoints, and
existing embedded deployments. Tighten it per environment at the IIS or reverse-proxy header layer
once the real origins and paths are known.

For production tightening:

- replace `connect-src 'self' blob: http: https: ws: wss:` with `'self' blob:` plus the exact
  viewer, host, document, bundle, source-pack, and log-proxy origins used in that environment
- replace `img-src 'self' blob: data: http: https:` with `'self' blob: data:` plus only the image
  origins that remain necessary after deployment review
- remove `ws:` and `wss:` unless the deployment intentionally uses WebSockets outside local Vite
  development
- keep `worker-src 'self' blob:` and `frame-src 'self' blob:` because worker startup, rendered
  page blobs, and print flows depend on them
- do not remove `blob:` or `data:` from image/print-related directives while OpenDocViewer still
  renders pages and print output through object URLs and data URLs
- do not remove `blob:` from `connect-src`: the viewer fetches local-file and parent-page bundle
  sources through object URLs (`URL.createObjectURL`), and the source prefetch pipeline uses
  `fetch()` on those `blob:` URLs — without it every blob-sourced document fails with a
  "documents could not be shown" notice while remote URL documents keep working

`frame-ancestors` is now shipped as a default in `public/web.config` (`frame-ancestors 'self'`).
This prevents cross-origin embedding by default. If a deployment needs to allow embedding from a
specific host, override the CSP header in IIS or the reverse proxy with the additional allowed
origin, e.g. `frame-ancestors 'self' https://allowed-host.example;`. The
`<meta http-equiv="Content-Security-Policy">` tag in `index.html` cannot enforce `frame-ancestors`
— this must remain an HTTP response header.

Embedded deployments also need to review the parent page's own CSP. If a host page loads
OpenDocViewer in an `<iframe>`, the host CSP must allow:

- the viewer origin in `frame-src` or `child-src`
- the bundle, document, source-pack, and log endpoints in `connect-src`
- any direct image/document origins that the parent page itself loads in `img-src`
- any inline bootstrap script only when the host intentionally uses it and provides a matching
  nonce or hash

Example same-origin OMP host header:

```xml
<add
  name="Content-Security-Policy"
  value="default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self' 'wasm-unsafe-eval' 'sha256-VLp8cNctLQHS+quZb8UEJAQpLDhxTlAGTn8HeEru0Zs='; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://host.example; font-src 'self' data:; connect-src 'self' blob: https://host.example https://host.example/opendocviewer-demo/bundle https://host.example/ODVProxy/log https://host.example/ODVProxy/userlog/record; worker-src 'self' blob:; frame-src 'self' blob:; form-action 'self'; frame-ancestors 'self' https://host.example;" />
```

Treat that example as a template, not a default. Replace the sample host and endpoint values with
the exact deployment URLs before enabling it.

### SPA routing

The IIS rewrite rules:

- add a trailing slash for directory-like routes
- rewrite unknown paths to `index.html`

### Compression and MIME types

The IIS config also establishes:

- MIME types for `.mjs`, `.wasm`, `.svg`, `.json`, `.webmanifest`, `.woff`, `.woff2`
- static and dynamic compression for JS, CSS, JSON, and SVG

### PDF.js codec resources

OpenDocViewer's Vite build emits the optional PDF.js codec resources under
`dist/pdfjs/wasm/`. These files include JBIG2 and OpenJPEG WASM/fallback modules
used by scanned or image-heavy PDFs. Deploy this folder together with the rest
of `dist/`; otherwise affected PDFs may load as blank pages and the browser
console may show `JBig2 failed to initialize` or missing `wasmUrl` warnings.

### OCR engine resources

The build also emits the in-browser OCR engine under `dist/ocr/` (about 9 MB): the
tesseract.js worker script, one WebAssembly engine core and the Swedish and English
language models, copied from the pinned npm packages (`scripts/ocr-assets.mjs`). The
folder names carry the package versions and a content hash of the models
(`ocr/tesseract-<version>-core-<version>/`, `ocr/tessdata-<variant>-<hash>/`), so the
`immutable` cache header in `web.config` is safe: every upgrade changes the URLs.

Nothing in this folder is requested unless a site turns `ocr.enabled` on
(`docs-src/runtime-configuration.md`), so deploying it costs disk space only. Two ways
to keep it out of the application package:

- Build with the environment variable `ODV_OCR_ASSETS` set to `skip`; the folder is then
  absent and the post-build check `scripts/verify-ocr-lazy-chunk.mjs` expects it to be
  absent. In PowerShell: `$env:ODV_OCR_ASSETS = 'skip'; npm run build`; in cmd:
  `set ODV_OCR_ASSETS=skip && npm run build`; in a POSIX shell:
  `ODV_OCR_ASSETS=skip npm run build`.
- Host a copy of `dist/ocr/` elsewhere, with the same layout, and point
  `ocr.assetBaseUrl` at it. A cross-origin host must be allowed by the site CSP in
  `script-src` and send CORS headers for the models. The copy must be refreshed with
  every viewer upgrade: the viewer asks for the versioned folder names of its own build,
  and a stale copy answers 404, which the engine reports as a start-up failure.

`verify-ocr-lazy-chunk.mjs` runs as the second half of `npm run build`. It fails the
build when any chunk other than the lazy `ocr-<hash>.js` chunk mentions the engine,
when something imports that chunk statically, or when `dist/ocr/` differs from the
installed packages, and it prints the sizes of `dist/`, `dist/ocr/` and the chunk.

### Prefetch tuning for proxied source endpoints

If the upstream document endpoint sits behind IIS, ARR, smart-card SSO, SSL inspection, or another proxy/security layer, keep the shipped `documentLoading.fetch.strategy: 'sequential'`, which fetches one source at a time. `documentLoading.fetch.prefetchConcurrency` (shipped value `4`) limits source requests only with `strategy: 'parallel-limited'`; keep it conservative there unless you have measured headroom in that exact environment. The shipped defaults disable retries and abort individual prefetch requests after `10000` ms so one stalled upstream request does not hold the UI for long.

If an environment still shows intermittent `GetStream`-style timeouts with `parallel-limited`, lower the concurrency or go back to `sequential` first. With `sequential`, raise `documentLoading.fetch.prefetchRequestTimeoutMs` if the backend is slow but does answer. Only re-enable retries if you have measured that the backend usually recovers quickly and users prefer waiting over surfacing a failed page faster.

OpenDocViewer bypasses the browser HTTP cache for source-file fetches and validates that fetched
bytes look like a supported PDF/image before writing them to its temporary source store. If users see
many failed-page placeholders after a session has been open for a while, inspect the browser console
or system log for `Fetched source looked like text/HTML/JSON` or `could not be verified as a
supported PDF/image payload`. Those messages usually mean the upstream host session or preparation
endpoint is returning an error/login payload with HTTP 200 instead of the original document bytes.

If the console instead shows repeated `GetStream` failures with `status 404` and the IIS error page
says `FileTicket could not be resolved`, the upstream file tickets have expired or were generated
for a host session that can no longer resolve them. ODV cannot renew those tickets by itself. It will
stop early after `documentLoading.fetch.abortOnSourceUnavailableCount` initial unavailable sources
and show the configured problem notice so the user can start a fresh host session.

## IIS proxy app

The dedicated proxy app under `IIS-ODVProxyApp/` exists only to forward logging traffic.

Recommended public paths:

- `/ODVProxy/log`
- `/ODVProxy/userlog/record`

The setup script `scripts/Setup-IIS-ODVProxy.ps1` runs in Windows PowerShell 5.1 (`powershell.exe`) as
administrator; it refuses to start in PowerShell 7. It is the main entry point for:

- creating the IIS app
- generating `web.config` from the template
- enabling or disabling proxy rules
- pointing those rules at the correct localhost Node endpoints

## Windows service management

`scripts/Manage-ODV-LogServers.ps1` provides service-oriented helpers for the Node log servers.

Rate limits of the log servers (details in `log-servers.md`, "Rate limits"):

- `USER_LOG_RATE_LIMIT_PER_MINUTE`: the print log (`POST /userlog/record`) has no limit by
  default. Every line is an audit record that a document was printed, and a silently lost
  record is worse than the load a limit protects against.
- `SYSTEM_LOG_RATE_LIMIT_PER_MINUTE`: the system log allows `120` requests per minute per client
  address by default.
- A limit counts per client address. Users who share an address (terminal server, NAT, a load
  balancer in front of IIS) share one allowance, and a record over the limit is answered with
  `429` and lost. The server then writes a `rate-limit-rejected` line to `error-*.log`, at most
  once per client and minute (a client is one IPv4 address, or one `/56` block of IPv6 addresses).
- `0` or `off` means no limit. The service script installs the services with the values of its
  two constants of the same names.

Required for the log servers in a deployment (details in `log-servers.md`):

- **`ODV_STRICT_ORIGIN=true` is the standard.** A request to the user log server without
  `Origin`, `Referer` and `Sec-Fetch-Site` is then rejected. The service script installs the
  user log service with it. The default in the server code is still `false`, so an
  installation that starts the server in another way has to set the variable itself. Switch
  it off only for a caller that is not a browser and cannot send an `Origin` header.
- **Monitor the free space of the disk that holds `server/logs/`.** The print log has no limit
  per client address by default, every line is an audit record, and when the disk is full the
  servers answer `500` and the record is not written.
- **A record is answered as stored only when it was written.** Both endpoints answer `500`
  when the write fails, or is not confirmed within `LOG_WRITE_TIMEOUT_MS` (default 10 seconds),
  and leave a `log-write-failed` line in `error-*.log`. Do not let an outside tool rotate or
  remove the log files; the servers do that themselves.
- **Running `scripts/Manage-ODV-LogServers.ps1` again overwrites the environment of installed
  services and restarts them.** The new token, ports and limits apply at once, and records sent
  during the short restart fail. The user log service then runs with `ODV_STRICT_ORIGIN=true`,
  and an existing caller that sends none of `Origin`, `Referer` and `Sec-Fetch-Site` is rejected.
  Check for such callers first, or set `$Script:STRICT_ORIGIN` to `'false'` in the script.
  Log retention is the exception: when a service has a higher `LOG_RETENTION_DAYS` or
  `PRINT_LOG_RETENTION_DAYS` than the script, the script asks which value to use, and pressing
  Enter keeps the higher one. Choosing the lower one deletes the older log files, print records
  included, for good when the service restarts.
- **Uninstalling the services removes their retention settings but leaves the log files.** Note a
  raised retention before uninstalling. When the services are installed again and print records
  older than 30 days remain, the script asks how many days to keep them; pressing Enter deletes
  none of them at the start. Without such records nothing is asked, and the other logs are never
  asked about: change `$Script:RETENTION_DAYS` and `$Script:PRINT_RETENTION_DAYS` in the script
  before that installation to keep a raised retention.
- **The installation ends with `DONE` only when both services answer `GET /healthz` on their
  ports.** Otherwise it names the service that does not answer, for example because another
  process holds the port. The same port for both services is refused before any service is changed.

Main responsibilities of that script:

- locate or install NSSM
- run `npm ci` or fall back to `npm install` when the lock file is out of sync; when that fails, the
  earlier `node_modules` is put back so that installed services can still start
- install or update Windows services for the two Node servers
- set environment variables for the service definitions

## Recommended deployment checklist

### Frontend

- build output copied to the IIS app root
- `index.html`, `manual/index.html` and `odv.config.js` are not cached
- `odv.site.config.js` is not cached when site overrides are used
- runtime config values are deployment-local and correct
- CSP reviewed for the target environment; `connect-src` and `img-src` narrowed where possible
- `frame-ancestors 'self'` is now shipped by default in `public/web.config`; override it in IIS or the reverse proxy if cross-origin embedding is required
- URL Rewrite module is installed

### Proxy

- ARR proxying is enabled
- `POST /ODVProxy/log` reaches the system log server
- `POST /ODVProxy/userlog/record` reaches the user log server
- proxy targets point to the intended localhost ports

### Node services

- the service account can write to `server/logs/`
- `LOG_TOKEN` is present in production for the system log server
- retention days and proxy trust are configured intentionally

## Troubleshooting notes

### Logging works locally but not behind IIS

Check, in order:

1. browser runtime config endpoint
2. IIS proxy rewrite target
3. Node service health endpoint
4. service environment variables
5. write permissions on `server/logs/`

### New deploy still serves old config

Usually this means `odv.config.js` is cached somewhere despite the intended IIS headers.

### SPA routes 404 on refresh

Usually this means the IIS rewrite rule for SPA fallback is missing or disabled.
