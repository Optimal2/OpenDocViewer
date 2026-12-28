# Symbol Index

| Symbol | Kind | File | Summary |
| --- | --- | --- | --- |
| <code>createAccessLogger</code> | function | <code>server/accessLog.js:26</code> |  |
| <code>normalizeClientAddress</code> | function | <code>server/clientAddress.js:23</code> | A reverse proxy may add the client&#39;s source port to the address it forwards \(IIS ARR does by default: &amp;quot;203.0.113.5:49152&amp;quot;, &amp;quot;\[2001:db8::1\]:49152&amp;quot;\). |
| <code>decodeHeaderValue</code> | function | <code>server/headerText.js:20</code> | Node hands header values over decoded as latin1, one character per byte. |
| <code>strictUtf8</code> | constant | <code>server/headerText.js:4</code> | Text of an HTTP header value as the sender wrote it. |
| <code>PRINT_LOG_RETENTION_DEFAULT_DAYS</code> | constant | <code>server/logRetention.js:13</code> | Print records \( print-*.log \) are the audit trail of when a print was made, by which user as far as the proxy names one, why and for whom. |
| <code>pruneRotatedLogs</code> | function | <code>server/logRetention.js:39</code> | Delete rotated log files whose modification time is beyond the retention period. |
| <code>resolvePrintLogRetentionDays</code> | function | <code>server/logRetention.js:23</code> | Retention for the print records of the user log server. |
| <code>scheduleLogRetention</code> | function | <code>server/logRetention.js:62</code> | Repeat retention while a long-running service stays up. |
| <code>createRejectionReporter</code> | function | <code>server/rateLimitConfig.js:43</code> | Report a rejected client at most once per window, so that records lost to the rate limit are visible in the error log without one line per rejected request. |
| <code>resolveRateLimitPerMinute</code> | function | <code>server/rateLimitConfig.js:19</code> | Read a requests-per-minute limit from an environment value. |
| <code>createRollingLog~appendConfirmed</code> | function | <code>server/rollingLog.js:147</code> | Write one line and confirm that it is in the file at the log file&#39;s path. |
| <code>createRollingLog~closeAll</code> | function | <code>server/rollingLog.js:249</code> | Close every open file \(for a clean shutdown and for tests\). |
| <code>createRollingLog</code> | function | <code>server/rollingLog.js:63</code> |  |
| <code>describeWriteError</code> | function | <code>server/rollingLog.js:262</code> | What to put in the error log about a failed write: the error code and message, never the record that could not be written. |
| <code>createRollingLog~drop</code> | function | <code>server/rollingLog.js:75</code> | Stop using an open file. |
| <code>createRollingLog~entryFor</code> | function | <code>server/rollingLog.js:91</code> | The open file for the prefix, opening it when needed. |
| <code>createRollingLog~givenUp</code> | function | <code>server/rollingLog.js:84</code> | Thrown inside a write that was given up; its caller has been answered already. |
| <code>createRollingLog~isAtPath</code> | function | <code>server/rollingLog.js:137</code> | Whether the file at the path is still the open file. |
| <code>resolveLogWriteTimeoutMs</code> | function | <code>server/rollingLog.js:48</code> | Read the write timeout from an environment value: a whole number of milliseconds from 100 to 600000. |
| <code>createRollingLog~tails</code> | constant | <code>server/rollingLog.js:70</code> | One chain of writes per file, so that lines keep the order of the calls. |
| <code>createRollingLog~toStderr</code> | function | <code>server/rollingLog.js:211</code> | Last resort when a log line cannot be written to its file. |
| <code>createRollingLog~write</code> | function | <code>server/rollingLog.js:178</code> | Append one line to today&#39;s file for the prefix. |
| <code>createRollingLog~writeBestEffort</code> | function | <code>server/rollingLog.js:239</code> | Write a line whose loss is tolerable \(an access-log line\). |
| <code>createRollingLog~writeOrStderr</code> | function | <code>server/rollingLog.js:223</code> | Write a line that must not be lost quietly \(an error-log line\). |
| <code>ALLOWED_ORIGINS</code> | constant | <code>server/system-log-server.js:162</code> | Optional CORS for /log |
| <code>LOG_TOKEN</code> | constant | <code>server/system-log-server.js:156</code> | Token gate for /log |
| <code>rateLimitSetting</code> | constant | <code>server/system-log-server.js:189</code> | Rate limit for ingestion |
| <code>reportWriteFailure</code> | function | <code>server/system-log-server.js:89</code> | Error-log line for a record that could not be written: which log and why, never the record. |
| <code>requireLogToken</code> | function | <code>server/system-log-server.js:229</code> | Token auth middleware |
| <code>TRUST_PROXY_RAW</code> | constant | <code>server/system-log-server.js:149</code> | Trust proxy for accurate req.ip |
| <code>writeRolling</code> | function | <code>server/system-log-server.js:83</code> | Write a line that must not be lost quietly \(an error-log line\). |
| <code>reportWriteFailure</code> | function | <code>server/user-log-server.js:105</code> | Error-log line for a record that could not be written: which log and why, never the record. |
| <code>resolveUser</code> | function | <code>server/user-log-server.js:151</code> | Resolve user identity without cookies. |
| <code>sameOriginGuard</code> | function | <code>server/user-log-server.js:170</code> | Blocks cross-site requests using Origin/Referer/Sec-Fetch-Site signals. |
| <code>writeRolling</code> | function | <code>server/user-log-server.js:99</code> | Write a line that must not be lost quietly \(an error-log line\). |
| <code>LOOPBACK_ADDRESSES</code> | constant | <code>server/userLogOrigin.js:4</code> | Evaluate the browser origin signals used by the user print-log endpoint. |
| <code>resolveUserLogHosts</code> | function | <code>server/userLogOrigin.js:15</code> | The hosts the browser may have addressed: the request&#39;s own Host header and, only when the request arrives over loopback, the X-Forwarded-Host that the reverse proxy on the same m... |
| <code>neutralizeForWhom</code> | function | <code>server/userLogPayload.js:17</code> | The print log has never carried &amp;quot;$&amp;quot; or &amp;quot;#&amp;quot; in the recipient. |
| <code>readPrintLogFields</code> | function | <code>server/userLogPayload.js:4</code> | Compatibility reader for form posts and the viewer&#39;s JSON print envelope. |
| <code>BootstrapDebugInfo</code> | typedef | <code>src/app/AppBootstrap.jsx:69</code> | Diagnostics-only bootstrap metadata. |
| <code>buildDemoSourceList</code> | function | <code>src/app/AppBootstrap.jsx:234</code> | Build a demo source list from the /public sample files. |
| <code>DemoBuildOptions</code> | typedef | <code>src/app/AppBootstrap.jsx:78</code> | Options for building a demo source list. |
| <code>DemoSourceItem</code> | typedef | <code>src/app/AppBootstrap.jsx:86</code> | One entry in the demo source list. |
| <code>ExplicitItem</code> | typedef | <code>src/app/AppBootstrap.jsx:45</code> | Explicit item \(URL list\). |
| <code>module.exports</code> | function | <code>src/app/AppBootstrap.jsx:256</code> | Top-level bootstrapper component. |
| <code>makeReloadCacheSeedFromBundle</code> | function | <code>src/app/AppBootstrap.jsx:216</code> | Build a stable reload-cache scope from host/user identity without including short-lived source URLs/tickets, session ids, or the current document selection. |
| <code>PortableDocumentBundle</code> | typedef | <code>src/app/AppBootstrap.jsx:54</code> | Portable document bundle shape. |
| <code>SessionShape</code> | typedef | <code>src/app/AppBootstrap.jsx:37</code> | Session metadata for a bundle. |
| <code>UrlConfig</code> | typedef | <code>src/app/AppBootstrap.jsx:61</code> | URL parameter config \(pattern mode\). |
| <code>getAppBase</code> | function | <code>src/app/bootConfig.js:35</code> | Return the application base path \(always with a trailing slash\) derived from the current page URL. |
| <code>getPageMeta</code> | function | <code>src/app/bootConfig.js:21</code> | Read a &amp;lt;meta name=&amp;quot;...&amp;quot; content=&amp;quot;...&amp;quot;&amp;gt; value from the page. |
| <code>isDevelopmentBuild</code> | function | <code>src/app/bootConfig.js:207</code> | True only in a development build. |
| <code>isJsContentType</code> | function | <code>src/app/bootConfig.js:55</code> | Heuristic: does a content-type look like JavaScript? |
| <code>loadClassicScript</code> | function | <code>src/app/bootConfig.js:84</code> | Load a classic script and resolve when it executes \(or errors\). |
| <code>loadFromCandidates</code> | function | <code>src/app/bootConfig.js:135</code> | Try multiple candidate URLs \(in order\) until one probes as JS, then load it. |
| <code>probeScriptUrl</code> | function | <code>src/app/bootConfig.js:68</code> | Probe a candidate script URL and only accept it when the response looks like JavaScript. |
| <code>showStartFailure</code> | function | <code>src/app/bootConfig.js:221</code> | Tell the user that the page could not start, with a button that reloads it. |
| <code>BootstrapDebugInfo</code> | typedef | <code>src/app/OpenDocViewer.jsx:33</code> | Diagnostics-only startup details surfaced through the performance overlay. |
| <code>OpenDocViewer</code> | function | <code>src/app/OpenDocViewer.jsx:67</code> | OpenDocViewer — Top-level component. |
| <code>OpenDocViewer~resizeRaf</code> | constant | <code>src/app/OpenDocViewer.jsx:93</code> | rAF-throttled resize handler: Avoids re-render spam during window drags. |
| <code>OpenDocViewer~showPerf</code> | constant | <code>src/app/OpenDocViewer.jsx:134</code> | Decide if the Performance HUD should render: Runtime flag \(config/env/meta\) OR explicit URL opt-in: ?perf=1 \(handy during support sessions\) |
| <code>SourceItem</code> | typedef | <code>src/app/OpenDocViewer.jsx:25</code> | Item in the explicit source list mode. |
| <code>CanvasRenderer</code> | constant | <code>src/components/CanvasRenderer.jsx:47</code> | CanvasRenderer component. |
| <code>module.exports</code> | function | <code>src/components/common/StatusLed.jsx:17</code> |  |
| <code>DocumentConsumerWrapper</code> | function | <code>src/components/DocumentConsumerWrapper.jsx:98</code> | DocumentConsumerWrapper Wraps DocumentLoader + DocumentViewer and switches between full viewer and a thumbnail-only presentation on small/mobile layouts. |
| <code>lazyPart</code> | function | <code>src/components/DocumentConsumerWrapper.jsx:58</code> | A lazily loaded part of the viewer that says so when its script cannot be loaded. |
| <code>PartLoadFailed</code> | function | <code>src/components/DocumentConsumerWrapper.jsx:40</code> | Shown in place of a part whose script could not be loaded. |
| <code>SourceItem</code> | typedef | <code>src/components/DocumentConsumerWrapper.jsx:68</code> | An item for explicit-list mode. |
| <code>Batch</code> | typedef | <code>src/components/DocumentLoader/batchHandler.js:44</code> | A batch groups one or more jobs of the same file type. |
| <code>batchHandler</code> | constant | <code>src/components/DocumentLoader/batchHandler.js:201</code> | Batch scheduler entry point. |
| <code>InsertPageAtIndex</code> | typedef | <code>src/components/DocumentLoader/batchHandler.js:51</code> | Signature for the function that inserts a page record at a specific index. |
| <code>pump</code> | function | <code>src/components/DocumentLoader/batchHandler.js:85</code> | Schedule a short, fair distribution pass: Assigns at most one batch per idle worker. |
| <code>PUMP_DELAY_MS</code> | constant | <code>src/components/DocumentLoader/batchHandler.js:70</code> | Small delay so the event loop can breathe between pumps \(ms\). |
| <code>WorkerJob</code> | typedef | <code>src/components/DocumentLoader/batchHandler.js:31</code> | A single decoding/rendering unit handed to a worker. |
| <code>WorkerMessageHandler</code> | typedef | <code>src/components/DocumentLoader/batchHandler.js:59</code> | Handle a worker&#39;s message and insert results. |
| <code>module.exports</code> | function | <code>src/components/DocumentLoader/DemoControls.jsx:35</code> | DemoControls — wraps DocumentLoader with demo-mode props and a small control UI. |
| <code>&lt;anonymous&gt;~anySourceLoaded</code> | member | <code>src/components/DocumentLoader/DocumentLoader.js:1332</code> | Whether any file has loaded, also one whose turn in the list has not come yet. |
| <code>asciiHead</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:259</code> |  |
| <code>buildInlineSourceBlob</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:887</code> | Decode host-provided Base64 source bytes without routing through fetch\(data:...\) . |
| <code>createFailedPlaceholder</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1110</code> |  |
| <code>createInvalidSourcePayloadError</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:775</code> | Build a source-validation error. |
| <code>createLimiter</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:164</code> |  |
| <code>createPagePlaceholders</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1068</code> |  |
| <code>createPrefetchHttpError</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:715</code> | Build a consistent HTTP error so the retry classifier can inspect the status code. |
| <code>createPrefetchTimeoutError</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:759</code> | Build a timeout-flavoured prefetch error so the loader can fail fast without waiting for the browser/network stack to decide when a stuck request should finally die. |
| <code>createSourceUnavailableSessionError</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:743</code> |  |
| <code>describeErrorForLog</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:587</code> | Error text for a log record, with the URL in its short form. |
| <code>DocumentLoader</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1221</code> |  |
| <code>DocumentLoaderProps</code> | typedef | <code>src/components/DocumentLoader/DocumentLoader.js:60</code> |  |
| <code>DocumentSourceItem</code> | typedef | <code>src/components/DocumentLoader/DocumentLoader.js:36</code> |  |
| <code>estimateTotalPagesConservatively</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:678</code> | Estimate the final page count conservatively. |
| <code>FailedPlaceholderInput</code> | typedef | <code>src/components/DocumentLoader/DocumentLoader.js:93</code> |  |
| <code>finalizeDocumentPages</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1044</code> | Patch the final page-count and boundary flags onto every page in a document once the loader knows where that document ends. |
| <code>getDocumentProgressKey</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1028</code> |  |
| <code>getEstimatedEntryExtension</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:637</code> | Resolve the best-effort extension we can use for page-count estimation before every source has been fetched. |
| <code>getInitialTempStoreMode</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:624</code> |  |
| <code>inferUrlExtension</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:209</code> |  |
| <code>isReloadCacheEnabled</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:615</code> |  |
| <code>isSourceUnavailableError</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:730</code> | Host integrations often expose short-lived file tickets. |
| <code>isSupportedSourceExtension</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:243</code> |  |
| <code>isTextLikeSourceMime</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:251</code> |  |
| <code>isTransientPrefetchError</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:859</code> | Retry only errors that are likely to be transient in real deployments: browser/network fetch failures and gateway-style HTTP responses. |
| <code>&lt;anonymous&gt;~createSourcePackPrefetchTasks~loadedOrEnded</code> | constant | <code>src/components/DocumentLoader/DocumentLoader.js:1689</code> | Settles when the first file has loaded, or when the source pack has nothing more to give. |
| <code>LoadPressureSummary</code> | typedef | <code>src/components/DocumentLoader/DocumentLoader.js:124</code> |  |
| <code>looksLikeTextPayload</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:274</code> |  |
| <code>matchesKnownSourceSignature</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:303</code> |  |
| <code>&lt;anonymous&gt;~maybePrompt</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1347</code> |  |
| <code>mimeForExtension</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:972</code> |  |
| <code>mimeToExtension</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:597</code> |  |
| <code>needsPageCountAnalysis</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:469</code> |  |
| <code>normalizeExtension</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:218</code> |  |
| <code>&lt;anonymous&gt;~noteLoadedSource</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1338</code> |  |
| <code>PageEstimateStats</code> | typedef | <code>src/components/DocumentLoader/DocumentLoader.js:137</code> |  |
| <code>PagePlaceholderInput</code> | typedef | <code>src/components/DocumentLoader/DocumentLoader.js:75</code> |  |
| <code>PrefetchResult</code> | typedef | <code>src/components/DocumentLoader/DocumentLoader.js:143</code> |  |
| <code>&lt;anonymous&gt;~prefetchSource</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1369</code> | Fetch and persist one source blob with conservative retry behavior. |
| <code>DocumentLoader~promptForPressure</code> | constant | <code>src/components/DocumentLoader/DocumentLoader.js:1265</code> |  |
| <code>readBlobHeadBytes</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:342</code> |  |
| <code>readUint32LittleEndian</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:937</code> |  |
| <code>redactUrlForLog</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:566</code> |  |
| <code>&lt;anonymous&gt;~resolve</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1681</code> |  |
| <code>ResolvedEntry</code> | typedef | <code>src/components/DocumentLoader/DocumentLoader.js:104</code> |  |
| <code>resolveDocumentSourceContext</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1002</code> | Extract multi-document source context from an entry or placeholder input. |
| <code>resolveEntries</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1152</code> |  |
| <code>resolveExactPlannedPageCount</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:494</code> |  |
| <code>resolveFetchedSourcePayload</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:360</code> | Resolve source type information with a cheap signature-first path. |
| <code>&lt;anonymous&gt;~createSourcePackPrefetchTasks~resolveLoadedOrEnded</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1687</code> |  |
| <code>resolvePrefetchedPageCountHint</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:535</code> | Resolve multi-page source page counts inside the prefetch worker queue so many small PDF/TIFF files do not create a second sequential analysis phase after all sources have been fe... |
| <code>DocumentLoader~resolvePressurePrompt</code> | constant | <code>src/components/DocumentLoader/DocumentLoader.js:1274</code> |  |
| <code>resolveTrustedEntryPageCountHint</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:479</code> |  |
| <code>resolveTrustedSourcePackPayload</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:425</code> | Gateway source packs already carry verified file metadata from the prepared server-side session. |
| <code>safeMessage</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1213</code> |  |
| <code>&lt;anonymous&gt;~createSourcePackPrefetchTasks~settleFromUrl</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1709</code> | Fetch a file that the source pack did not deliver from its own URL. |
| <code>shouldDeferSourceWarmup</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:516</code> | Large multi-page PDFs should not start their background render warm-up while the loader is still discovering more sources. |
| <code>&lt;anonymous&gt;~shouldStopRun</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1329</code> | Whether this load run is no longer allowed to mutate React state. |
| <code>sleep</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:700</code> |  |
| <code>SOURCE_PACK_STALL_LIMIT_MS</code> | constant | <code>src/components/DocumentLoader/DocumentLoader.js:918</code> | Longest silence accepted from a source pack. |
| <code>startsWithAscii</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:289</code> |  |
| <code>toPositiveIntOrUndefined</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:991</code> |  |
| <code>updatePageEstimateStats</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:652</code> | Update per-extension page-count statistics used by the conservative warning estimator. |
| <code>&lt;anonymous&gt;~createSourcePackPrefetchTasks~urlFallbacks</code> | constant | <code>src/components/DocumentLoader/DocumentLoader.js:1700</code> | Positions that are being fetched from their own URL. |
| <code>validateFetchedSourceBlob</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:797</code> | Validate that a fetched source looks like a renderable document before it is saved to ODV&#39;s session temp store. |
| <code>&lt;anonymous&gt;~createSourcePackPrefetchTasks~runSourcePack~withStallLimit</code> | function | <code>src/components/DocumentLoader/DocumentLoader.js:1851</code> | Wait for the next sign of life from the stream, but not longer than the stall limit. |
| <code>fetchAndArrayBuffer</code> | constant | <code>src/components/DocumentLoader/documentLoaderUtils.js:181</code> | Fetch a resource and return its ArrayBuffer. |
| <code>FetchOptions</code> | typedef | <code>src/components/DocumentLoader/documentLoaderUtils.js:106</code> | Options for fetchAndArrayBuffer. |
| <code>generateDemoList</code> | constant | <code>src/components/DocumentLoader/documentLoaderUtils.js:81</code> | Generate a list of demo document URLs by repeating or mixing sample files. |
| <code>generateDocumentList</code> | constant | <code>src/components/DocumentLoader/documentLoaderUtils.js:53</code> | Generate a list of document URLs using a simple pattern: 001..NNN + extension. |
| <code>generateThumbnail</code> | constant | <code>src/components/DocumentLoader/documentLoaderUtils.js:353</code> | Create a small thumbnail data URL for a given image URL. |
| <code>getTiffMetadata</code> | constant | <code>src/components/DocumentLoader/documentLoaderUtils.js:323</code> | Extract light-weight metadata from a TIFF buffer \(best-effort\). |
| <code>getTotalPages</code> | constant | <code>src/components/DocumentLoader/documentLoaderUtils.js:288</code> | Determine total pages for a given document by inspecting its buffer and type. |
| <code>TRANSPARENT_1x1</code> | constant | <code>src/components/DocumentLoader/documentLoaderUtils.js:38</code> | Tiny transparent PNG as a safe fallback when thumbnails cannot be produced. |
| <code>urlForLog</code> | function | <code>src/components/DocumentLoader/documentLoaderUtils.js:169</code> | Short form of a URL for a log record: without query string and fragment. |
| <code>module.exports</code> | function | <code>src/components/DocumentLoader/LoadPressureDialog.jsx:35</code> | Large-load warning dialog shown before / during very heavy loading runs. |
| <code>LoadPressureDialogProps</code> | typedef | <code>src/components/DocumentLoader/LoadPressureDialog.jsx:21</code> |  |
| <code>LoadPressureDialogSummary</code> | typedef | <code>src/components/DocumentLoader/LoadPressureDialog.jsx:8</code> |  |
| <code>LoadPressureDialog~tr</code> | function | <code>src/components/DocumentLoader/LoadPressureDialog.jsx:44</code> |  |
| <code>__pdfWorkerInitialized</code> | member | <code>src/components/DocumentLoader/mainThreadRenderer.js:74</code> | One-time init of pdf.js classic worker script URL \(dev == build\). |
| <code>buildOjpegJpeg</code> | function | <code>src/components/DocumentLoader/mainThreadRenderer.js:256</code> | Build a standard JPEG Blob from an OJPEG \(old-style JPEG-in-TIFF\) IFD by concatenating the tables \( JPEGInterchangeFormat / Length : t513/t514\) with the entropy-coded scan strips... |
| <code>ensurePdfWorker</code> | function | <code>src/components/DocumentLoader/mainThreadRenderer.js:81</code> | Ensure a pdf.js worker is ready for this runtime. |
| <code>getTagArray</code> | function | <code>src/components/DocumentLoader/mainThreadRenderer.js:240</code> | Safely read a TIFF tag array from a utif2 IFD object. |
| <code>InsertPageAtIndex</code> | typedef | <code>src/components/DocumentLoader/mainThreadRenderer.js:64</code> | Signature for inserting a page structure into the page list at an index. |
| <code>MAX_OJPEG_SCAN_SIZE_BYTES</code> | constant | <code>src/components/DocumentLoader/mainThreadRenderer.js:36</code> | Upper bound for reconstructed OJPEG entropy-coded scan data. |
| <code>RenderJob</code> | typedef | <code>src/components/DocumentLoader/mainThreadRenderer.js:50</code> | Render job passed to the main-thread renderer. |
| <code>renderPDFInMainThread</code> | constant | <code>src/components/DocumentLoader/mainThreadRenderer.js:105</code> | Render PDF pages on the main thread and INSERT THEM DIRECTLY. |
| <code>renderTIFFInMainThread</code> | constant | <code>src/components/DocumentLoader/mainThreadRenderer.js:326</code> | Render TIFF pages on the main thread with an ultra-light OJPEG fast path: If Compression=6 \(old-style JPEG-in-TIFF\), reconstruct a standard JPEG stream by concatenating the JFIF/t... |
| <code>ExplicitSourceList</code> | typedef | <code>src/components/DocumentLoader/sources/explicitListSource.js:3</code> | OpenDocViewer — Explicit Source List Normalizer PURPOSE Convert a PortableDocumentBundle into a flat, ordered list of file entries that the loader can process deterministically. |
| <code>firstDocumentField</code> | function | <code>src/components/DocumentLoader/sources/explicitListSource.js:105</code> |  |
| <code>inferExtFromUrl</code> | function | <code>src/components/DocumentLoader/sources/explicitListSource.js:80</code> | Infer a lowercase extension from a URL if present. |
| <code>makeExplicitSource</code> | function | <code>src/components/DocumentLoader/sources/explicitListSource.js:188</code> | Convert a PortableDocumentBundle into a flat, ordered list of file URLs. |
| <code>metadataAliasValue</code> | function | <code>src/components/DocumentLoader/sources/explicitListSource.js:118</code> |  |
| <code>metadataFieldValue</code> | function | <code>src/components/DocumentLoader/sources/explicitListSource.js:133</code> |  |
| <code>optionalText</code> | function | <code>src/components/DocumentLoader/sources/explicitListSource.js:94</code> |  |
| <code>PortableDoc</code> | typedef | <code>src/components/DocumentLoader/sources/explicitListSource.js:56</code> | Portable document containing a list of files. |
| <code>PortableDocumentBundle</code> | typedef | <code>src/components/DocumentLoader/sources/explicitListSource.js:68</code> | Bundle containing multiple portable documents. |
| <code>PortableFile</code> | typedef | <code>src/components/DocumentLoader/sources/explicitListSource.js:41</code> | A single file reference in a portable document. |
| <code>resolveDocumentVersion</code> | function | <code>src/components/DocumentLoader/sources/explicitListSource.js:155</code> |  |
| <code>createWorker</code> | function | <code>src/components/DocumentLoader/workerHandler.js:95</code> | Create a new image worker instance. |
| <code>getNumberOfWorkers</code> | function | <code>src/components/DocumentLoader/workerHandler.js:110</code> | Decide how many workers to spawn, leaving one logical core for the UI when possible. |
| <code>HandleOpts</code> | typedef | <code>src/components/DocumentLoader/workerHandler.js:76</code> | Options passed to the handler to coordinate main-thread rendering. |
| <code>handleWorkerMessage</code> | constant | <code>src/components/DocumentLoader/workerHandler.js:174</code> | Handle a message payload from an image worker and insert resulting page\(s\). |
| <code>InsertPageAtIndex</code> | typedef | <code>src/components/DocumentLoader/workerHandler.js:68</code> | Signature for inserting a page structure into the viewer at a specific index. |
| <code>scheduleMainThread</code> | function | <code>src/components/DocumentLoader/workerHandler.js:138</code> | Decide how to schedule/execute a main-thread render job based on options: If a queue ref is provided → push the job to the queue \(deferred execution\). |
| <code>WorkerJob</code> | typedef | <code>src/components/DocumentLoader/workerHandler.js:42</code> | A single job/result entry communicated between worker and main thread. |
| <code>WorkerMessage</code> | typedef | <code>src/components/DocumentLoader/workerHandler.js:58</code> | Worker → main message envelope. |
| <code>module.exports</code> | function | <code>src/components/DocumentMetadataMatrixOverlayDialog.jsx:17</code> |  |
| <code>&lt;anonymous&gt;~handleEscape</code> | function | <code>src/components/DocumentMetadataMatrixOverlayDialog.jsx:30</code> |  |
| <code>module.exports</code> | function | <code>src/components/DocumentMetadataOverlayDialog.jsx:21</code> |  |
| <code>&lt;anonymous&gt;~handleEscape</code> | function | <code>src/components/DocumentMetadataOverlayDialog.jsx:38</code> |  |
| <code>&lt;anonymous&gt;~applyFitZoomForKnownSize</code> | constant | <code>src/components/DocumentRender.jsx:586</code> | Apply sticky fit modes before a newly loaded page becomes visible. |
| <code>&lt;anonymous&gt;~applyInitialZoomMode</code> | constant | <code>src/components/DocumentRender.jsx:612</code> | A free zoom \(CUSTOM\) is the user&#39;s own and is kept when a page is mounted again. |
| <code>&lt;anonymous&gt;~claimAssetRetry</code> | constant | <code>src/components/DocumentRender.jsx:307</code> |  |
| <code>&lt;anonymous&gt;~clearLoadingOverlayTimer</code> | constant | <code>src/components/DocumentRender.jsx:295</code> |  |
| <code>DisplayedAsset</code> | typedef | <code>src/components/DocumentRender.jsx:143</code> |  |
| <code>DocumentRender</code> | constant | <code>src/components/DocumentRender.jsx:181</code> |  |
| <code>&lt;anonymous&gt;~drawImageOnCanvas</code> | constant | <code>src/components/DocumentRender.jsx:515</code> |  |
| <code>&lt;anonymous&gt;~finalizeDisplayedAsset</code> | constant | <code>src/components/DocumentRender.jsx:837</code> |  |
| <code>&lt;anonymous&gt;~fitToCustomWidth</code> | constant | <code>src/components/DocumentRender.jsx:573</code> |  |
| <code>&lt;anonymous&gt;~fitToScreen</code> | constant | <code>src/components/DocumentRender.jsx:554</code> |  |
| <code>&lt;anonymous&gt;~fitToWidth</code> | constant | <code>src/components/DocumentRender.jsx:563</code> |  |
| <code>&lt;anonymous&gt;~getActiveRenderSurface</code> | constant | <code>src/components/DocumentRender.jsx:541</code> | Returns the surface whose intrinsic size should drive fit calculations. |
| <code>getCurrentPage</code> | function | <code>src/components/DocumentRender.jsx:61</code> |  |
| <code>&lt;anonymous&gt;~handlePendingImageError</code> | constant | <code>src/components/DocumentRender.jsx:1054</code> |  |
| <code>&lt;anonymous&gt;~handlePendingImageLoad</code> | constant | <code>src/components/DocumentRender.jsx:987</code> |  |
| <code>&lt;anonymous&gt;~handleViewportDoubleClick</code> | constant | <code>src/components/DocumentRender.jsx:638</code> |  |
| <code>&lt;anonymous&gt;~handleVisibleImageError</code> | constant | <code>src/components/DocumentRender.jsx:1082</code> |  |
| <code>&lt;anonymous&gt;~handleVisibleImageLoad</code> | constant | <code>src/components/DocumentRender.jsx:930</code> |  |
| <code>hasUsableSize</code> | function | <code>src/components/DocumentRender.jsx:81</code> |  |
| <code>isBlobAssetUrl</code> | function | <code>src/components/DocumentRender.jsx:89</code> |  |
| <code>isPageUnavailable</code> | function | <code>src/components/DocumentRender.jsx:1139</code> | True when the requested page failed to load and is not on screen: print gives a stand-in sheet. |
| <code>&lt;anonymous&gt;~lastNaturalSizeRef</code> | constant | <code>src/components/DocumentRender.jsx:233</code> | Natural size of the last finalized asset, per page index, for boost zoom compensation. |
| <code>NOOP</code> | function | <code>src/components/DocumentRender.jsx:54</code> | Shared default for the optional callbacks. |
| <code>normalizeSize</code> | function | <code>src/components/DocumentRender.jsx:70</code> |  |
| <code>&lt;anonymous&gt;~recoverPageAsset</code> | constant | <code>src/components/DocumentRender.jsx:1013</code> |  |
| <code>rememberZoomBaseWidth</code> | function | <code>src/components/DocumentRender.jsx:122</code> | Keep the first width seen for a page: the other pane may report the same replaced raster. |
| <code>rescaleZoomBaseWidth</code> | function | <code>src/components/DocumentRender.jsx:137</code> | The overlay and curtain views correct a replaced raster in the shared zoom itself. |
| <code>&lt;anonymous&gt;~resetAssetRetry</code> | constant | <code>src/components/DocumentRender.jsx:288</code> | Reset the per-page blob-URL retry tracker after a successful load or when the target page changes. |
| <code>&lt;anonymous&gt;~resolveCustomFitOptions</code> | constant | <code>src/components/DocumentRender.jsx:347</code> |  |
| <code>zoomBaseKeyOf</code> | function | <code>src/components/DocumentRender.jsx:109</code> |  |
| <code>zoomBaseWidths</code> | constant | <code>src/components/DocumentRender.jsx:102</code> | Raster width the free \(CUSTOM\) zoom refers to, for the pages shown in it so far: a page&#39;s raster can be replaced by one of another resolution, also while another page is shown. |
| <code>module.exports</code> | function | <code>src/components/DocumentSelectionPanel.jsx:89</code> |  |
| <code>SelectionCheckboxRow</code> | function | <code>src/components/DocumentSelectionPanel.jsx:30</code> |  |
| <code>buildCenterOutQueue</code> | function | <code>src/components/DocumentThumbnailList.jsx:165</code> | Build a center-out thumbnail warm-up order so the pane feels responsive around the user&#39;s current scroll target instead of always starting from page 1. |
| <code>clamp</code> | function | <code>src/components/DocumentThumbnailList.jsx:78</code> |  |
| <code>DocumentBoundaryHeader</code> | function | <code>src/components/DocumentThumbnailList.jsx:371</code> | The &amp;quot;DOK n&amp;quot; document header with the document signature symbol. |
| <code>DocumentThumbnailList</code> | constant | <code>src/components/DocumentThumbnailList.jsx:686</code> |  |
| <code>formatMetricFraction</code> | function | <code>src/components/DocumentThumbnailList.jsx:122</code> |  |
| <code>formatMetricValue</code> | function | <code>src/components/DocumentThumbnailList.jsx:132</code> |  |
| <code>getDocumentBoundaryLabel</code> | function | <code>src/components/DocumentThumbnailList.jsx:330</code> |  |
| <code>getDocumentBoundaryTitle</code> | function | <code>src/components/DocumentThumbnailList.jsx:344</code> |  |
| <code>getMetricBadges</code> | function | <code>src/components/DocumentThumbnailList.jsx:276</code> |  |
| <code>getMetricTitles</code> | function | <code>src/components/DocumentThumbnailList.jsx:227</code> |  |
| <code>getPageDocumentContext</code> | function | <code>src/components/DocumentThumbnailList.jsx:199</code> |  |
| <code>getPageDocumentKey</code> | function | <code>src/components/DocumentThumbnailList.jsx:186</code> |  |
| <code>getSessionPageIndex</code> | function | <code>src/components/DocumentThumbnailList.jsx:141</code> |  |
| <code>getThumbnailLayout</code> | function | <code>src/components/DocumentThumbnailList.jsx:101</code> |  |
| <code>&lt;anonymous&gt;~handleActivate</code> | constant | <code>src/components/DocumentThumbnailList.jsx:1286</code> |  |
| <code>&lt;anonymous&gt;~handleImageLoad</code> | constant | <code>src/components/DocumentThumbnailList.jsx:1379</code> |  |
| <code>&lt;anonymous&gt;~handleKeyActivate</code> | constant | <code>src/components/DocumentThumbnailList.jsx:1312</code> |  |
| <code>&lt;anonymous&gt;~handleKeyDown</code> | function | <code>src/components/DocumentThumbnailList.jsx:1138</code> |  |
| <code>&lt;anonymous&gt;~handleOpenContextMenu</code> | constant | <code>src/components/DocumentThumbnailList.jsx:1325</code> |  |
| <code>&lt;anonymous&gt;~handlePointerDown</code> | function | <code>src/components/DocumentThumbnailList.jsx:1129</code> |  |
| <code>&lt;anonymous&gt;~handleScroll</code> | constant | <code>src/components/DocumentThumbnailList.jsx:1216</code> |  |
| <code>isIndexInRange</code> | function | <code>src/components/DocumentThumbnailList.jsx:152</code> |  |
| <code>resolveRowHeaderAndShell</code> | function | <code>src/components/DocumentThumbnailList.jsx:653</code> | Locate a row&#39;s inline document-boundary header and its row shell for the sticky-header measurement. |
| <code>&lt;anonymous&gt;~resolveStickyHeaderRowIndex</code> | constant | <code>src/components/DocumentThumbnailList.jsx:779</code> | The sticky header shows the current document only once that document&#39;s inline header has scrolled out of view, so the two are never visible together. |
| <code>&lt;anonymous&gt;~setContainerRef</code> | constant | <code>src/components/DocumentThumbnailList.jsx:900</code> |  |
| <code>shouldWarmAllThumbnails</code> | function | <code>src/components/DocumentThumbnailList.jsx:87</code> |  |
| <code>ThumbnailRow</code> | constant | <code>src/components/DocumentThumbnailList.jsx:419</code> |  |
| <code>ThumbnailRowProps</code> | typedef | <code>src/components/DocumentThumbnailList.jsx:40</code> |  |
| <code>AboutOverlayDialog~benchmarkControllerRef</code> | constant | <code>src/components/DocumentToolbar/AboutOverlayDialog.jsx:94</code> | The benchmark that runs now; the buttons allow one at a time. |
| <code>currentLanguageOf</code> | function | <code>src/components/DocumentToolbar/AboutOverlayDialog.jsx:49</code> | The language in use, or the one i18next is changing to while its texts are being fetched. |
| <code>module.exports</code> | function | <code>src/components/DocumentToolbar/AboutOverlayDialog.jsx:68</code> |  |
| <code>&lt;anonymous&gt;~handleEscape</code> | function | <code>src/components/DocumentToolbar/AboutOverlayDialog.jsx:113</code> |  |
| <code>resolveAboutInfo</code> | function | <code>src/components/DocumentToolbar/AboutOverlayDialog.jsx:24</code> |  |
| <code>BASIC_CUSTOM_SIZE_FIELDS</code> | constant | <code>src/components/DocumentToolbar/CustomFitSizeFields.jsx:49</code> | Fields shown by default \(window width\) vs. |
| <code>CustomFitSizeFields</code> | function | <code>src/components/DocumentToolbar/CustomFitSizeFields.jsx:85</code> |  |
| <code>AnyRef</code> | typedef | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:49</code> | Mutable ref-like object used by the toolbar. |
| <code>DocumentToolbar</code> | function | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:212</code> | Toolbar shell for page navigation, zoom, comparison, image adjustments, help, language, and print entry. |
| <code>DocumentToolbarProps</code> | typedef | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:77</code> | Props for {@link DocumentToolbar}. |
| <code>DocumentToolbar~handleBrightnessSliderChange</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:619</code> | Handle brightness slider changes with neutral snapping at 100. |
| <code>DocumentToolbar~handleContrastSliderChange</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:631</code> | Handle contrast slider changes with neutral snapping at 100. |
| <code>DocumentToolbar~handleEnhancePdfResolutionClick</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:651</code> |  |
| <code>&lt;anonymous&gt;~handleEscape</code> | function | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:326</code> |  |
| <code>&lt;anonymous&gt;~handlePointerDown</code> | function | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:318</code> |  |
| <code>DocumentToolbar~handleResetAdjustmentsClick</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:664</code> |  |
| <code>DocumentToolbar~handleRotationButtonClick</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:643</code> |  |
| <code>ImageProperties</code> | typedef | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:55</code> | Editable image state shown by the toolbar. |
| <code>liveOcrPauses</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:159</code> | Benchmarks that hold the live OCR queue paused, per setter of the viewer&#39;s pause flag. |
| <code>OCR_BENCHMARK_KEEP_AROUND_SHOWN_PAGE</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:153</code> | Pages on either side of the shown page whose renders the OCR benchmark leaves to the viewer. |
| <code>ONE_TO_ONE_EPS</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:180</code> | Epsilon for considering zoom ≈ 100% \(0.5%\). |
| <code>PageNumberSetter</code> | typedef | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:63</code> | React-like numeric page setter used by the toolbar. |
| <code>pauseLiveOcr</code> | function | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:168</code> | Pause the live OCR queue until the returned function is called; it goes on when the last benchmark that paused it has ended. |
| <code>DocumentToolbar~readSliderValue</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:606</code> |  |
| <code>DocumentToolbar~toggleAdjustmentMenu</code> | constant | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:673</code> |  |
| <code>ZoomState</code> | typedef | <code>src/components/DocumentToolbar/DocumentToolbar.jsx:70</code> | Zoom display state used by the newer toolbar UX paths. |
| <code>&lt;anonymous&gt;~handleKeyDown</code> | function | <code>src/components/DocumentToolbar/HelpMenuButton.jsx:36</code> |  |
| <code>&lt;anonymous&gt;~handlePointerDown</code> | function | <code>src/components/DocumentToolbar/HelpMenuButton.jsx:28</code> |  |
| <code>module.exports</code> | function | <code>src/components/DocumentToolbar/HelpOverlayDialog.jsx:19</code> |  |
| <code>&lt;anonymous&gt;~handleEscape</code> | function | <code>src/components/DocumentToolbar/HelpOverlayDialog.jsx:29</code> |  |
| <code>module:usePrintRangeConfig</code> | module | <code>src/components/DocumentToolbar/hooks/usePrintRangeConfig.js:2</code> | Runtime-configuration derivation for PrintRangeDialog. |
| <code>module:usePrintRangeConfig.usePrintRangeConfig</code> | function | <code>src/components/DocumentToolbar/hooks/usePrintRangeConfig.js:31</code> |  |
| <code>LanguageMenuButton~closeMenu</code> | function | <code>src/components/DocumentToolbar/LanguageMenuButton.jsx:100</code> | Close the menu and give the focus back to the button \(a choice unmounts the focused item\). |
| <code>&lt;anonymous&gt;~handleKeyDown</code> | function | <code>src/components/DocumentToolbar/LanguageMenuButton.jsx:63</code> |  |
| <code>&lt;anonymous&gt;~handlePointerDown</code> | function | <code>src/components/DocumentToolbar/LanguageMenuButton.jsx:55</code> |  |
| <code>LanguageMenuButton~handleSelectLanguage</code> | function | <code>src/components/DocumentToolbar/LanguageMenuButton.jsx:82</code> |  |
| <code>resolveLanguageLabel</code> | function | <code>src/components/DocumentToolbar/LanguageMenuButton.jsx:20</code> |  |
| <code>module.exports</code> | function | <code>src/components/DocumentToolbar/ManualOverlayDialog.jsx:40</code> |  |
| <code>ManualOverlayDialog~handleManualTabTrap</code> | function | <code>src/components/DocumentToolbar/ManualOverlayDialog.jsx:72</code> | Keep forward and reverse Tab navigation inside the open modal dialog. |
| <code>MANUAL_DIALOG_IDS</code> | constant | <code>src/components/DocumentToolbar/ManualOverlayDialog.jsx:30</code> | Ids the dialog renders around the manual view. |
| <code>MANUAL_TITLE_ID</code> | constant | <code>src/components/DocumentToolbar/ManualOverlayDialog.jsx:24</code> | Id of the dialog title. |
| <code>module.exports</code> | function | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:124</code> |  |
| <code>OcrSearchBar~goToMatch</code> | constant | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:510</code> |  |
| <code>OcrSearchBar~handleInputKeyDown</code> | function | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:547</code> |  |
| <code>OcrSearchBar~handlePanelKeyDown</code> | function | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:555</code> | Escape closes the field from any of its controls. |
| <code>matchIdOf</code> | function | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:107</code> | The bar&#39;s own name of a match. |
| <code>OCR_ACTIVE_STATUSES</code> | constant | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:93</code> | Statuses of a page being worked on right now: one for each of the queue&#39;s pages in flight. |
| <code>OCR_FINAL_STATUSES</code> | constant | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:95</code> | Statuses of a page whose outcome is final: nothing more will be done about it. |
| <code>OCR_PENDING_STATUSES</code> | constant | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:91</code> | Statuses \(src/ocr/queue.js OCR_PAGE_STATUS\) of a page still waiting for OCR. |
| <code>OCR_TOOLTIP_STATUS_KEYS</code> | constant | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:100</code> | Status keys \(utils/ocrStatus.js\) of a displayed page without text to search, for a reason that stands still: said in the search button&#39;s tooltip, which otherwise only names the bu... |
| <code>OcrSearchBar~step</code> | constant | <code>src/components/DocumentToolbar/OcrSearchBar.jsx:531</code> | Enter / the arrows: a current match on another page is shown first \(the position does not move\), unless its page was already asked for \(a hidden page lands on the nearest shown on... |
| <code>module.exports</code> | function | <code>src/components/DocumentToolbar/OcrToolbarActions.jsx:56</code> |  |
| <code>clampPage</code> | function | <code>src/components/DocumentToolbar/PageNavigationButtons.jsx:52</code> | Page navigation button group. |
| <code>resolvePrintFieldLabel</code> | function | <code>src/components/DocumentToolbar/printFieldLabels.js:17</code> |  |
| <code>module.exports</code> | function | <code>src/components/DocumentToolbar/PrintPipelineDialogs.jsx:53</code> |  |
| <code>formatPdfProgressBody</code> | function | <code>src/components/DocumentToolbar/PrintPipelineDialogs.jsx:24</code> |  |
| <code>getPdfProgressPercent</code> | function | <code>src/components/DocumentToolbar/PrintPipelineDialogs.jsx:41</code> |  |
| <code>PrintSubmitDetail</code> | typedef | <code>src/components/DocumentToolbar/PrintRangeDialog.jsx:15</code> | Structured payload returned to the caller on submit. |
| <code>resolveExtraHint</code> | function | <code>src/components/DocumentToolbar/PrintRangeDialog.jsx:45</code> | Hint under the extra text of a reason option. |
| <code>module:printRangeDialogHelpers.buildSelectedOptionDetails</code> | function | <code>src/components/DocumentToolbar/printRangeDialogHelpers.js:101</code> | Build token-friendly details for the selected option without forcing templates to use list indexes. |
| <code>module:printRangeDialogHelpers.ensureODVPrintCSS</code> | function | <code>src/components/DocumentToolbar/printRangeDialogHelpers.js:140</code> | Ensure base print CSS is injected once per document. |
| <code>module:printRangeDialogHelpers.getCfg</code> | function | <code>src/components/DocumentToolbar/printRangeDialogHelpers.js:14</code> | Read the runtime configuration \(merged defaults + site overrides\). |
| <code>module:printRangeDialogHelpers.hasTextValue</code> | function | <code>src/components/DocumentToolbar/printRangeDialogHelpers.js:34</code> |  |
| <code>module:printRangeDialogHelpers.normalizePdfOrientationMode</code> | function | <code>src/components/DocumentToolbar/printRangeDialogHelpers.js:87</code> |  |
| <code>module:printRangeDialogHelpers</code> | module | <code>src/components/DocumentToolbar/printRangeDialogHelpers.js:2</code> | Pure helpers and shared constants for the print-range dialog. |
| <code>module:printRangeDialogHelpers.resolveOptionPrintText</code> | function | <code>src/components/DocumentToolbar/printRangeDialogHelpers.js:50</code> | Resolve the string that should be used on physical print/log output for an option. |
| <code>module:printRangeDialogHelpers.resolvePrintAction</code> | function | <code>src/components/DocumentToolbar/printRangeDialogHelpers.js:73</code> | Resolve a configurable print dialog action. |
| <code>module:printRangeDialogHelpers.safeRegex</code> | function | <code>src/components/DocumentToolbar/printRangeDialogHelpers.js:25</code> | Build a safe RegExp from optional pattern/flags. |
| <code>module.exports</code> | function | <code>src/components/DocumentToolbar/SettingsOverlayDialog.jsx:151</code> |  |
| <code>SettingsOverlayDialog~handleTabListKeyDown</code> | function | <code>src/components/DocumentToolbar/SettingsOverlayDialog.jsx:243</code> | Arrow keys, Home and End move between the categories, as in any tab list. |
| <code>SettingsOverlayDialog~handleTabTrap</code> | function | <code>src/components/DocumentToolbar/SettingsOverlayDialog.jsx:213</code> | Keep Tab and Shift+Tab inside the open modal dialog. |
| <code>languageLabel</code> | function | <code>src/components/DocumentToolbar/SettingsOverlayDialog.jsx:46</code> |  |
| <code>printModeLabel</code> | function | <code>src/components/DocumentToolbar/SettingsOverlayDialog.jsx:69</code> |  |
| <code>SegmentedChoice</code> | function | <code>src/components/DocumentToolbar/SettingsOverlayDialog.jsx:99</code> | A row of mutually exclusive choices drawn as one segmented control. |
| <code>themeLabel</code> | function | <code>src/components/DocumentToolbar/SettingsOverlayDialog.jsx:57</code> |  |
| <code>zoomModeLabel</code> | function | <code>src/components/DocumentToolbar/SettingsOverlayDialog.jsx:80</code> |  |
| <code>&lt;anonymous&gt;~handleKeyDown</code> | function | <code>src/components/DocumentToolbar/ThemeMenuButton.jsx:97</code> |  |
| <code>&lt;anonymous&gt;~handlePointerDown</code> | function | <code>src/components/DocumentToolbar/ThemeMenuButton.jsx:89</code> |  |
| <code>ThemeMenuButton~handleSelect</code> | function | <code>src/components/DocumentToolbar/ThemeMenuButton.jsx:113</code> |  |
| <code>resolveSelectedMode</code> | function | <code>src/components/DocumentToolbar/ThemeMenuButton.jsx:51</code> |  |
| <code>resolveThemeModeIcon</code> | function | <code>src/components/DocumentToolbar/ThemeMenuButton.jsx:39</code> |  |
| <code>resolveThemeModeLabel</code> | function | <code>src/components/DocumentToolbar/ThemeMenuButton.jsx:28</code> |  |
| <code>module.exports</code> | member | <code>src/components/DocumentToolbar/ThemeToggleButton.jsx:60</code> | Exported ThemeToggleButton component. |
| <code>ToolbarEndActions</code> | function | <code>src/components/DocumentToolbar/ToolbarEndActions.jsx:53</code> |  |
| <code>createSessionPageNumbers</code> | function | <code>src/components/DocumentToolbar/usePdfPrebuildAllPages.js:126</code> |  |
| <code>createVariantDetail</code> | function | <code>src/components/DocumentToolbar/usePdfPrebuildAllPages.js:79</code> |  |
| <code>module.exports</code> | function | <code>src/components/DocumentToolbar/usePdfPrebuildAllPages.js:149</code> |  |
| <code>isAbortError</code> | function | <code>src/components/DocumentToolbar/usePdfPrebuildAllPages.js:44</code> |  |
| <code>isCacheableAllPagesRequest</code> | function | <code>src/components/DocumentToolbar/usePdfPrebuildAllPages.js:64</code> |  |
| <code>normalizePdfOrientation</code> | function | <code>src/components/DocumentToolbar/usePdfPrebuildAllPages.js:52</code> |  |
| <code>runLimited</code> | function | <code>src/components/DocumentToolbar/usePdfPrebuildAllPages.js:104</code> | Run async work with bounded concurrency. |
| <code>throwIfAborted</code> | function | <code>src/components/DocumentToolbar/usePdfPrebuildAllPages.js:33</code> |  |
| <code>module:usePrintPipeline~canPrintComposedView</code> | function | <code>src/components/DocumentToolbar/usePrintPipeline.js:53</code> | Read capability at use time, including delayed submits from a stale dialog. |
| <code>module:usePrintPipeline~COMPOSED_VIEW_PRINTERS</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:47</code> | Compare views that print as one composed page, with their print helpers. |
| <code>module:usePrintPipeline~ComposedPrintTarget</code> | typedef | <code>src/components/DocumentToolbar/usePrintPipeline.js:149</code> | A compare view asking the shared dialog to print it as one page. |
| <code>module:usePrintPipeline~usePrintPipeline~dispatchPrintRequest</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:715</code> | Execute the actual print helper after the dialog has resolved the user&#39;s choices. |
| <code>module:usePrintPipeline~getPdfErrorText</code> | function | <code>src/components/DocumentToolbar/usePrintPipeline.js:73</code> | The text a failed PDF shows. |
| <code>module:usePrintPipeline~getSessionPdfCacheKey</code> | function | <code>src/components/DocumentToolbar/usePrintPipeline.js:98</code> | Key of a kept PDF. |
| <code>module:usePrintPipeline~usePrintPipeline~handlePrintSubmit</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:974</code> | Handle the dialog submit event and dispatch the correct print action. |
| <code>module:usePrintPipeline.isComposedCompareDetail</code> | function | <code>src/components/DocumentToolbar/usePrintPipeline.js:109</code> | True for the dialog detail of a compare-view print \( activeScope compare-overlay / compare-curtain \): both compared pages composed onto one page. |
| <code>module:usePrintPipeline~isPdfAbortError</code> | function | <code>src/components/DocumentToolbar/usePrintPipeline.js:62</code> |  |
| <code>module:usePrintPipeline~usePrintPipeline~listAdjustedPages</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:421</code> | The pages of a print scope that carry session edits \(utils/pageEdits.js\), ascending. |
| <code>module:usePrintPipeline~usePrintPipeline~makePrintOptions</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:361</code> |  |
| <code>module:usePrintPipeline</code> | function | <code>src/components/DocumentToolbar/usePrintPipeline.js:196</code> | The single print pipeline shared by the toolbar and the compare views. |
| <code>module:usePrintPipeline.normalizeToolbarPageNumber</code> | function | <code>src/components/DocumentToolbar/usePrintPipeline.js:121</code> | Clamp a page number to the visible page range. |
| <code>module:usePrintPipeline~usePrintPipeline~openComposedPrintDialog</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:1008</code> | Compare-view entry: the same dialog, printing the view as one composed page. |
| <code>module:usePrintPipeline~usePrintPipeline~openToolbarPrintDialog</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:998</code> | Toolbar entry: the dialog for the viewer&#39;s own pages. |
| <code>module:usePrintPipeline~PrintPipelineParams</code> | typedef | <code>src/components/DocumentToolbar/usePrintPipeline.js:158</code> |  |
| <code>module:usePrintPipeline~PrintSubmitDetail</code> | typedef | <code>src/components/DocumentToolbar/usePrintPipeline.js:129</code> | Detail payload emitted by the print dialog. |
| <code>module:usePrintPipeline~usePrintPipeline~reportUnavailablePages</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:570</code> | Set the pages one print job reports, and show those of every job that has reported. |
| <code>module:usePrintPipeline~usePrintPipeline~resolvePrintPageContexts</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:311</code> | Resolve page metadata objects aligned with the printed page sequence. |
| <code>module:usePrintPipeline~usePrintPipeline~resolvePrintPageCount</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:289</code> | Estimate the number of pages the user is about to print. |
| <code>module:usePrintPipeline~usePrintPipeline~resolvePrintPageNumbers</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:325</code> |  |
| <code>module:usePrintPipeline~sortPageNumbers</code> | function | <code>src/components/DocumentToolbar/usePrintPipeline.js:86</code> |  |
| <code>module:usePrintPipeline~usePrintPipeline~submitUserPrintLog</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:392</code> | Fire-and-forget user print log. |
| <code>module:usePrintPipeline~usePrintPipeline~toPagesString</code> | constant | <code>src/components/DocumentToolbar/usePrintPipeline.js:268</code> | Build a compact &amp;quot;pages&amp;quot; descriptor for logging. |
| <code>module:usePrintPipeline</code> | module | <code>src/components/DocumentToolbar/usePrintPipeline.js:2</code> | File: src/components/DocumentToolbar/usePrintPipeline.js The ONE print pipeline of the viewer: print dialog target, print options, user print log, the direct-versus-generated-PDF... |
| <code>usePrintRangeController~composePrintFormat</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:380</code> |  |
| <code>usePrintRangeController~composeReason</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:399</code> |  |
| <code>usePrintRangeController~composeSubmitDetail</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:469</code> | Compose and validate the print payload for the current dialog state. |
| <code>usePrintRangeController~extras</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:422</code> |  |
| <code>usePrintRangeController~makeDescendingSequence</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:291</code> |  |
| <code>NO_ADJUSTED_PAGES</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:22</code> | No adjusted pages; one array so that the dialog&#39;s memo keeps its identity. |
| <code>usePrintRangeController~onDialogKeyDown</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:279</code> |  |
| <code>PrintSubmitDetail</code> | typedef | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:30</code> | Structured payload returned to the caller on submit. |
| <code>usePrintRangeController~restoreFromDetail</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:582</code> | Restore the dialog state from the latest successfully prepared print. |
| <code>usePrintRangeController~submitPdfDownload</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:571</code> |  |
| <code>usePrintRangeController~submitPrintDirect</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:563</code> |  |
| <code>usePrintRangeController~submitPrintPdf</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:566</code> |  |
| <code>usePrintRangeController~submitWithBackend</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:550</code> |  |
| <code>usePrintRangeController</code> | function | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:69</code> | Hook that encapsulates state, derived values, effects and handlers for PrintRangeDialog. |
| <code>usePrintRangeController~validateRange</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:300</code> |  |
| <code>usePrintRangeController~validateUserFields</code> | constant | <code>src/components/DocumentToolbar/usePrintRangeDialog.js:314</code> | Check the reason and recipient fields. |
| <code>parsePercentInput</code> | function | <code>src/components/DocumentToolbar/ZoomButtons.jsx:54</code> | Parse a percent-like string safely. |
| <code>module.exports</code> | function | <code>src/components/DocumentViewer/AdjustSlider.jsx:45</code> |  |
| <code>CompareCurtainButton</code> | function | <code>src/components/DocumentViewer/CompareCurtainButton.jsx:25</code> |  |
| <code>applyCurtainStyles</code> | function | <code>src/components/DocumentViewer/CompareCurtainView.jsx:92</code> | Write the clip and the grab bar position straight to the DOM \(drag path, no React render\). |
| <code>CompareCurtainView</code> | function | <code>src/components/DocumentViewer/CompareCurtainView.jsx:143</code> |  |
| <code>CurtainMode</code> | typedef | <code>src/components/DocumentViewer/CompareCurtainView.jsx:78</code> |  |
| <code>LayerTarget</code> | typedef | <code>src/components/DocumentViewer/CompareCurtainView.jsx:79</code> |  |
| <code>measureStage</code> | function | <code>src/components/DocumentViewer/CompareCurtainView.jsx:107</code> | The stage&#39;s visible size in CSS px, so the printed page shows the same window as the screen. |
| <code>CompareLayerPanel</code> | function | <code>src/components/DocumentViewer/CompareLayerPanel.jsx:75</code> |  |
| <code>LAYER_ZOOM_BUTTON_STEP</code> | constant | <code>src/components/DocumentViewer/CompareLayerPanel.jsx:57</code> | One press of a zoom button of a layer row, in percent of the page&#39;s size. |
| <code>CompareLayerPanel~rowReset</code> | function | <code>src/components/DocumentViewer/CompareLayerPanel.jsx:195</code> | A row&#39;s own reset, last in the row: greyed where it stands while there is nothing to clear. |
| <code>CompareLayerPanel~setImage</code> | function | <code>src/components/DocumentViewer/CompareLayerPanel.jsx:154</code> |  |
| <code>CompareLayerPanel~setRotation</code> | function | <code>src/components/DocumentViewer/CompareLayerPanel.jsx:128</code> | Set the rotation to a signed value. |
| <code>CompareLayerPanel~stepRotation</code> | function | <code>src/components/DocumentViewer/CompareLayerPanel.jsx:139</code> | A step that stops at the ends of the scale. |
| <code>CompareLayerPanel~stepZoom</code> | function | <code>src/components/DocumentViewer/CompareLayerPanel.jsx:149</code> |  |
| <code>CompareLayerSidePanel</code> | function | <code>src/components/DocumentViewer/CompareLayerSidePanel.jsx:77</code> |  |
| <code>CompareSurfaceView</code> | typedef | <code>src/components/DocumentViewer/CompareLayerSidePanel.jsx:47</code> |  |
| <code>LayerTarget</code> | typedef | <code>src/components/DocumentViewer/CompareLayerSidePanel.jsx:46</code> |  |
| <code>CompareOverlayView</code> | function | <code>src/components/DocumentViewer/CompareOverlayView.jsx:134</code> |  |
| <code>measureStage</code> | function | <code>src/components/DocumentViewer/CompareOverlayView.jsx:95</code> | The stage&#39;s visible size in CSS px, so the printed page shows the same window as the screen. |
| <code>OverlayTarget</code> | typedef | <code>src/components/DocumentViewer/CompareOverlayView.jsx:83</code> |  |
| <code>TOP</code> | constant | <code>src/components/DocumentViewer/CompareOverlayView.jsx:87</code> | The layer drawn above the other one, and the one the opacity is set for. |
| <code>module:compareViewKeys</code> | module | <code>src/components/DocumentViewer/compareViewKeys.js:2</code> | File: src/components/DocumentViewer/compareViewKeys.js Keyboard targets shared by the full-surface compare views \(CompareOverlayView.jsx, CompareCurtainView.jsx\): which focused el... |
| <code>module:compareViewKeys.hasActiveModalDialog</code> | function | <code>src/components/DocumentViewer/compareViewKeys.js:45</code> |  |
| <code>module:compareViewKeys.isOwnKeyTarget</code> | function | <code>src/components/DocumentViewer/compareViewKeys.js:21</code> | Keys typed into fields \(and controls that handle their own arrows\) must not reach the view. |
| <code>module:compareViewKeys.shouldEscapeCloseView</code> | function | <code>src/components/DocumentViewer/compareViewKeys.js:38</code> | Escape closes the view unless a text field has focus \(Escape undoes its typed value there\). |
| <code>COLLAPSE_DELAY_MS</code> | constant | <code>src/components/DocumentViewer/CompareZoomOverlay.jsx:78</code> | Delay before the zone collapses after the pointer/focus has left, so it does not flicker. |
| <code>CompareZoomOverlay</code> | function | <code>src/components/DocumentViewer/CompareZoomOverlay.jsx:111</code> | CompareZoomOverlay Parent owns the page&#39;s transform and clamping; this component only owns the expanded/collapsed state. |
| <code>formatPercent</code> | function | <code>src/components/DocumentViewer/CompareZoomOverlay.jsx:98</code> | A whole percent written the way the language writes it \( 120% , 120 % \). |
| <code>isKeyboardFocus</code> | function | <code>src/components/DocumentViewer/CompareZoomOverlay.jsx:84</code> |  |
| <code>&lt;anonymous&gt;~allowNativeContextMenu</code> | function | <code>src/components/DocumentViewer/DocumentViewer.jsx:554</code> |  |
| <code>&lt;anonymous&gt;~hasActiveModalDialog</code> | function | <code>src/components/DocumentViewer/DocumentViewer.jsx:411</code> |  |
| <code>&lt;anonymous&gt;~isEditableTarget</code> | function | <code>src/components/DocumentViewer/DocumentViewer.jsx:404</code> |  |
| <code>DocumentViewer~navigateToSignatureDocument</code> | constant | <code>src/components/DocumentViewer/DocumentViewer.jsx:382</code> | Overview row activation: show the document&#39;s first page and keep the overview open. |
| <code>&lt;anonymous&gt;~onKeyDown</code> | function | <code>src/components/DocumentViewer/DocumentViewer.jsx:415</code> |  |
| <code>DocumentViewer~openSignatureDialog</code> | constant | <code>src/components/DocumentViewer/DocumentViewer.jsx:313</code> | Open the signature details dialog for the document that contains a file \(sourceKey\), with that file&#39;s tab preselected. |
| <code>&lt;anonymous&gt;~anchor</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:430</code> | The scroll position that keeps the page point in the middle of the pane, on one axis. |
| <code>DocumentViewerRender~contextMenuItems</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:734</code> | The menu&#39;s entries in order; greyed ones included, so their reason can be reached. |
| <code>DocumentViewerRender</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:240</code> | DocumentViewerRender Renders the main document pane and, if enabled, a comparison pane. |
| <code>EdgeScrollTurn</code> | typedef | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:77</code> | A page turn made at the scroll edge: where the page turned to is placed, and which page that is \(null until the pane&#39;s page number has changed\). |
| <code>getPageSelectionContext</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:90</code> |  |
| <code>getWheelDeltaYPx</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:162</code> |  |
| <code>DocumentViewerRender~handleContextMenuKeyDown</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:742</code> |  |
| <code>&lt;anonymous&gt;~handleKeyDown</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:872</code> |  |
| <code>DocumentViewerRender~handlePaneContextMenu</code> | constant | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:900</code> |  |
| <code>DocumentViewerRender~handlePaneWheelCapture</code> | constant | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:554</code> |  |
| <code>&lt;anonymous&gt;~handlePointerDown</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:866</code> |  |
| <code>isAtScrollBottom</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:182</code> |  |
| <code>isAtScrollTop</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:174</code> |  |
| <code>isPaneInteractiveTarget</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:111</code> |  |
| <code>isPannableViewport</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:124</code> |  |
| <code>isPointerOnViewportScrollbar</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:135</code> |  |
| <code>&lt;anonymous&gt;~onKeyDown</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:944</code> |  |
| <code>DocumentViewerRender~paneZoneActions</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:1155</code> | The last two controls of a pane&#39;s zone: the resolution control of the page the pane shows \(a PDF page only\) and the reset of what the pane shows of that page: its rotation and ima... |
| <code>preventDefaultIfCancelable</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:193</code> |  |
| <code>DocumentViewerRender~renderEdgeScrollIndicator</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:1045</code> |  |
| <code>DocumentViewerRender~renderImageButton</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:1107</code> |  |
| <code>DocumentViewerRender~toggleImagePanel</code> | function | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:1075</code> | The pane&#39;s image button was pressed: open the panel beside it, point the open panel at this pane, or close it when it already adjusts this pane. |
| <code>ViewerContextMenuState</code> | typedef | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:66</code> |  |
| <code>ViewerPaneKey</code> | typedef | <code>src/components/DocumentViewer/DocumentViewerRender.jsx:62</code> |  |
| <code>DocumentViewerThumbnails</code> | function | <code>src/components/DocumentViewer/DocumentViewerThumbnails.jsx:36</code> |  |
| <code>DocumentViewerToolbar</code> | function | <code>src/components/DocumentViewer/DocumentViewerToolbar.jsx:122</code> | Renders the toolbar for the document viewer by delegating to . |
| <code>DocumentViewerToolbarProps</code> | typedef | <code>src/components/DocumentViewer/DocumentViewerToolbar.jsx:36</code> | Props consumed by DocumentViewerToolbar. |
| <code>PageNumberSetter</code> | typedef | <code>src/components/DocumentViewer/DocumentViewerToolbar.jsx:26</code> | React-like numeric/original page setter used by the toolbar adapter. |
| <code>RefLike</code> | typedef | <code>src/components/DocumentViewer/DocumentViewerToolbar.jsx:13</code> | Ref-like shape used for imperative handles. |
| <code>SetBooleanState</code> | typedef | <code>src/components/DocumentViewer/DocumentViewerToolbar.jsx:19</code> | State setter that accepts a boolean or an updater callback. |
| <code>module:useCompareLayerGestures~LayerTarget</code> | typedef | <code>src/components/DocumentViewer/hooks/useCompareLayerGestures.js:33</code> |  |
| <code>&lt;anonymous&gt;~onKeyDown</code> | function | <code>src/components/DocumentViewer/hooks/useCompareLayerGestures.js:77</code> |  |
| <code>&lt;anonymous&gt;~onWheel</code> | function | <code>src/components/DocumentViewer/hooks/useCompareLayerGestures.js:107</code> |  |
| <code>module:useCompareLayerGestures</code> | module | <code>src/components/DocumentViewer/hooks/useCompareLayerGestures.js:2</code> | File: src/components/DocumentViewer/hooks/useCompareLayerGestures.js What the stage of a full-surface compare view does with the selected layer, shared by the overlay view and the... |
| <code>module:useCompareLayerGestures.useCompareLayerGestures</code> | function | <code>src/components/DocumentViewer/hooks/useCompareLayerGestures.js:53</code> |  |
| <code>module:useCompareOverlay.resolveShownCompareViews</code> | function | <code>src/components/DocumentViewer/hooks/useCompareOverlay.js:52</code> | Render gate for the compare views: a view is shown only while it is open AND enabled in the runtime config, so a stale open flag can never surface a disabled view. |
| <code>module:useCompareOverlay</code> | module | <code>src/components/DocumentViewer/hooks/useCompareOverlay.js:2</code> | File: src/components/DocumentViewer/hooks/useCompareOverlay.js Open/close state of the compare overlay view \(CompareOverlayView.jsx\). |
| <code>module:useCompareOverlay.useCompareOverlay</code> | function | <code>src/components/DocumentViewer/hooks/useCompareOverlay.js:80</code> |  |
| <code>module:useCompareTransforms.useCompareTransforms~bumpPostZoomLeft</code> | constant | <code>src/components/DocumentViewer/hooks/useCompareTransforms.js:210</code> |  |
| <code>module:useCompareTransforms.useCompareTransforms~bumpPostZoomRight</code> | constant | <code>src/components/DocumentViewer/hooks/useCompareTransforms.js:215</code> |  |
| <code>module:useCompareTransforms~EMPTY_PAGE_TRANSFORMS</code> | constant | <code>src/components/DocumentViewer/hooks/useCompareTransforms.js:40</code> | The page-transform map of a session without transformed pages. |
| <code>module:useCompareTransforms.useCompareTransforms~resetPostZoom</code> | constant | <code>src/components/DocumentViewer/hooks/useCompareTransforms.js:220</code> | Pane zoom 1 on both pages \(fit and actual-size presets\). |
| <code>module:useCompareTransforms~sameTransform</code> | function | <code>src/components/DocumentViewer/hooks/useCompareTransforms.js:47</code> |  |
| <code>module:useCompareTransforms~sameTransformMap</code> | function | <code>src/components/DocumentViewer/hooks/useCompareTransforms.js:60</code> |  |
| <code>module:useCompareTransforms</code> | module | <code>src/components/DocumentViewer/hooks/useCompareTransforms.js:2</code> | File: src/components/DocumentViewer/hooks/useCompareTransforms.js Viewer-side access to the free per-page compare transform kept in the viewer context \(utils/compareTransform.js,... |
| <code>module:useCompareTransforms.useCompareTransforms</code> | function | <code>src/components/DocumentViewer/hooks/useCompareTransforms.js:89</code> |  |
| <code>module:useLayerMouseMove~LayerMouseMove</code> | typedef | <code>src/components/DocumentViewer/hooks/useLayerMouseMove.js:25</code> |  |
| <code>module:useLayerMouseMove~LayerTarget</code> | typedef | <code>src/components/DocumentViewer/hooks/useLayerMouseMove.js:23</code> |  |
| <code>module:useLayerMouseMove</code> | module | <code>src/components/DocumentViewer/hooks/useLayerMouseMove.js:2</code> | File: src/components/DocumentViewer/hooks/useLayerMouseMove.js Whether dragging the stage of a full-surface compare view \(CompareOverlayView.jsx, CompareCurtainView.jsx\) moves a l... |
| <code>module:useLayerMouseMove.useLayerMouseMove</code> | function | <code>src/components/DocumentViewer/hooks/useLayerMouseMove.js:34</code> |  |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments~clearImageAdjustments</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:175</code> | Image only; the transform is kept. |
| <code>module:usePaneImageAdjustments.DEFAULT_IMAGE_ADJUSTMENTS</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:53</code> | Neutral per-page image adjustment state. |
| <code>module:usePaneImageAdjustments~EMPTY_PAGE_ADJUSTMENTS</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:62</code> | The stored pages of a session without any. |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments~handleBrightnessChange</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:149</code> |  |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments~handleContrastChange</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:154</code> |  |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments~handleGrayscaleChange</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:159</code> |  |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments~handleInvertChange</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:167</code> | Accepts a checkbox event \( target.checked \), a { target: { value } } event or a plain value. |
| <code>module:usePaneImageAdjustments~normalizeTarget</code> | function | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:68</code> |  |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments~patchPane</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:143</code> |  |
| <code>module:usePaneImageAdjustments~readPercent200</code> | function | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:76</code> |  |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments~resetImageProperties</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:198</code> | The main toolbar reset: resetPane in compare mode, its earlier scope otherwise. |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments~resetPane</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:191</code> | Everything for one pane: identity transform \(no quarter turn either\) and neutral image. |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments~restoreImageAdjustments</code> | constant | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:184</code> | Restore both panes&#39; stored image fields \(brightness, contrast, grayscale, invert\) from a saved { primary, compare } ; the transform, and with it the quarter turn, is not touched. |
| <code>module:usePaneImageAdjustments</code> | module | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:2</code> | File: src/components/DocumentViewer/hooks/usePaneImageAdjustments.js Per-page image adjustments \(brightness, contrast, grayscale, invert\) and the resets that combine them with the... |
| <code>module:usePaneImageAdjustments.usePaneImageAdjustments</code> | function | <code>src/components/DocumentViewer/hooks/usePaneImageAdjustments.js:91</code> |  |
| <code>PaneEdgeActions</code> | typedef | <code>src/components/DocumentViewer/hooks/usePaneWidth.js:23</code> |  |
| <code>usePaneWidth</code> | function | <code>src/components/DocumentViewer/hooks/usePaneWidth.js:45</code> |  |
| <code>ThumbnailPaneEdgeActions</code> | typedef | <code>src/components/DocumentViewer/hooks/useThumbnailPaneWidth.js:14</code> |  |
| <code>useThumbnailPaneWidth</code> | function | <code>src/components/DocumentViewer/hooks/useThumbnailPaneWidth.js:37</code> |  |
| <code>module:useViewerEffects.hasActiveModalDialog</code> | function | <code>src/components/DocumentViewer/hooks/useViewerEffects.js:89</code> | Determine whether a modal dialog is currently open. |
| <code>module:useViewerEffects.isEditableTarget</code> | function | <code>src/components/DocumentViewer/hooks/useViewerEffects.js:74</code> | Determine whether the event target is an editable or form control where viewer shortcuts must stay inactive. |
| <code>module:useViewerEffects~KeyboardPrintShortcutBehavior</code> | typedef | <code>src/components/DocumentViewer/hooks/useViewerEffects.js:22</code> |  |
| <code>module:useViewerEffects.shouldIgnoreViewerShortcut</code> | function | <code>src/components/DocumentViewer/hooks/useViewerEffects.js:100</code> | Decide whether a keyboard shortcut should be ignored for the viewer. |
| <code>module:useViewerEffects</code> | module | <code>src/components/DocumentViewer/hooks/useViewerEffects.js:2</code> | File: src/components/DocumentViewer/hooks/useViewerEffects.js Cross-cutting viewer effects. |
| <code>module:useViewerEffects.useViewerEffects</code> | function | <code>src/components/DocumentViewer/hooks/useViewerEffects.js:112</code> |  |
| <code>module:useViewerEffects~UseViewerEffectsArgs</code> | typedef | <code>src/components/DocumentViewer/hooks/useViewerEffects.js:24</code> | Arguments for useViewerEffects. |
| <code>module:useViewerEffects~ZoomMode</code> | typedef | <code>src/components/DocumentViewer/hooks/useViewerEffects.js:17</code> | Sticky zoom modes used by the viewer. |
| <code>&lt;anonymous&gt;~getScope</code> | function | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:151</code> |  |
| <code>&lt;anonymous&gt;~getTarget</code> | function | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:140</code> |  |
| <code>&lt;anonymous&gt;~isNextRepeatKey</code> | function | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:163</code> |  |
| <code>&lt;anonymous&gt;~isPreviousRepeatKey</code> | function | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:170</code> |  |
| <code>&lt;anonymous&gt;~onKeyDown</code> | function | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:174</code> |  |
| <code>&lt;anonymous&gt;~onKeyUp</code> | function | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:294</code> |  |
| <code>&lt;anonymous&gt;~onVisibilityChange</code> | function | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:306</code> |  |
| <code>&lt;anonymous&gt;~onWindowBlur</code> | function | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:301</code> |  |
| <code>module:useViewerKeyboardNavigation</code> | module | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:2</code> | Global keyboard navigation, zoom, rotation, and selection shortcuts for DocumentViewer. |
| <code>module:useViewerKeyboardNavigation.useViewerKeyboardNavigation</code> | function | <code>src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js:15</code> |  |
| <code>module:useViewerZoomEffects~ContainerWatch</code> | typedef | <code>src/components/DocumentViewer/hooks/useViewerZoomEffects.js:11</code> | The container element watched for size changes, its observer and the current resize handler. |
| <code>&lt;anonymous&gt;~onKeyDown</code> | function | <code>src/components/DocumentViewer/hooks/useViewerZoomEffects.js:147</code> |  |
| <code>&lt;anonymous&gt;~onWheelGlobal</code> | function | <code>src/components/DocumentViewer/hooks/useViewerZoomEffects.js:130</code> |  |
| <code>module:useViewerZoomEffects</code> | module | <code>src/components/DocumentViewer/hooks/useViewerZoomEffects.js:2</code> | Zoom, resize, wheel, print-shortcut, and initial-fit effects for DocumentViewer. |
| <code>module:useViewerZoomEffects.useViewerZoomEffects</code> | function | <code>src/components/DocumentViewer/hooks/useViewerZoomEffects.js:23</code> |  |
| <code>clampToWindow</code> | function | <code>src/components/DocumentViewer/ImageAdjustPanel.jsx:45</code> |  |
| <code>ImageAdjustPanel</code> | function | <code>src/components/DocumentViewer/ImageAdjustPanel.jsx:76</code> |  |
| <code>KEY_STEP</code> | constant | <code>src/components/DocumentViewer/ImageAdjustPanel.jsx:37</code> | Arrow-key step on the handle \(CSS px\), and the step with Shift. |
| <code>ImageAdjustPanel~setImage</code> | function | <code>src/components/DocumentViewer/ImageAdjustPanel.jsx:163</code> |  |
| <code>WINDOW_MARGIN</code> | constant | <code>src/components/DocumentViewer/ImageAdjustPanel.jsx:35</code> | Room kept between the panel and the window&#39;s edges \(CSS px\). |
| <code>DRAG_SLOP</code> | constant | <code>src/components/DocumentViewer/ThumbnailPaneEdge.jsx:31</code> | A press must move this far \(CSS px\) before it is a drag. |
| <code>ThumbnailPaneEdge</code> | function | <code>src/components/DocumentViewer/ThumbnailPaneEdge.jsx:48</code> |  |
| <code>ResetButton</code> | function | <code>src/components/DocumentViewer/TransformNumberField.jsx:163</code> | Icon-only reset, named by its tooltip and accessible name. |
| <code>TransformNumberField</code> | function | <code>src/components/DocumentViewer/TransformNumberField.jsx:48</code> | Numeric text field with locale-aware parsing; keeps a draft while it is being typed in. |
| <code>useDocumentViewer~activateComparePane</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1602</code> | Open compare mode when needed and make the right pane the default target. |
| <code>useDocumentViewer~activatePrimaryPane</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1594</code> |  |
| <code>buildDocumentSelectionModel</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:381</code> |  |
| <code>buildImageRotationDependencyKey</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:144</code> |  |
| <code>buildSelectionMaskFromPrintPageSequence</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:267</code> | Build an inclusion mask from a print-page sequence. |
| <code>buildVisibleDocumentNavigationModel</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:459</code> | Build the visible-document grouping used by document-level navigation. |
| <code>clampPage</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:51</code> | Clamp a 1-based page number into \[1, total\]. |
| <code>useDocumentViewer~closeCompare</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1630</code> | Close compare mode without affecting the left page. |
| <code>CustomFitSizeLimits</code> | typedef | <code>src/components/DocumentViewer/useDocumentViewer.js:72</code> | Optional maximum percentage limits for the custom fit-to-size zoom mode. |
| <code>findNearestVisiblePageNumber</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:320</code> | Resolve the nearest visible page number for a requested original page index. |
| <code>useDocumentViewer~getDocumentNavigationState</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:753</code> | Resolve document-navigation state for the requested pane. |
| <code>getPageDocumentNavigationMeta</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:433</code> |  |
| <code>useDocumentViewer~goToFirstDocument</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1358</code> | Jump to the first page of the first visible document. |
| <code>useDocumentViewer~goToFirstPage</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1314</code> | Jump to the first visible page in the requested target pane. |
| <code>useDocumentViewer~goToLastDocument</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1370</code> | Jump to the first page of the last visible document. |
| <code>useDocumentViewer~goToLastPage</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1323</code> | Jump to the last visible page in the requested target pane. |
| <code>useDocumentViewer~goToNextDocument</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1346</code> | Jump to the first page of the next visible document. |
| <code>useDocumentViewer~goToNextPage</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1305</code> | Move one page forward in the requested target pane. |
| <code>useDocumentViewer~goToPreviousDocument</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1334</code> | Jump to the first page of the previous visible document \(or to the current document start when the active pane already points inside the first visible document\). |
| <code>useDocumentViewer~goToPreviousPage</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1296</code> | Move one page backward in the requested target pane. |
| <code>useDocumentViewer~handleCompare</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1612</code> | Toggle compare mode. |
| <code>useDocumentViewer~handlePageNumberChange</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1212</code> | Change the primary page using an original page number \(or a visible-page updater function when called from navigation helpers\). |
| <code>useDocumentViewer~handlePrimaryDisplayStateChange</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1260</code> | Keep requested-page state and the actually displayed page synchronized for diagnostics. |
| <code>useDocumentViewer~handleVisiblePageNumberChange</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1221</code> | Change the primary page by a visible page number from the thumbnail strip. |
| <code>hasExcludedPages</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:177</code> | Return true when the normalized mask excludes at least one page from the current session. |
| <code>useDocumentViewer~hideDocumentFromSelection</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1089</code> | Immediately exclude every page that belongs to the same document as the provided original page index. |
| <code>useDocumentViewer~hidePageFromSelection</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1053</code> | Immediately exclude a page from the active selection and apply the filtered session. |
| <code>ImageProperties</code> | typedef | <code>src/components/DocumentViewer/useDocumentViewer.js:84</code> | Image adjustment properties for canvas edit mode. |
| <code>isNaturalPrintPageSequence</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:286</code> |  |
| <code>masksEqual</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:194</code> | Compare two selection masks over the active page count. |
| <code>normalizeCustomPrintSelectionState</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:304</code> | Normalize a custom selection while preserving an explicitly empty selection. |
| <code>normalizeOriginalPageIndex</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:225</code> | Normalize a zero-based original page index and reject invalid/out-of-range values. |
| <code>normalizePrintPageSequence</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:239</code> |  |
| <code>normalizeRotationDegrees</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:67</code> | Normalize a rotation angle into the canonical 0..359 range used by the canvas renderer. |
| <code>normalizeSelectionMask</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:157</code> | Normalize a persisted/host-provided page-selection mask to the current page count. |
| <code>normalizeViewerPaneTarget</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:519</code> | Normalize any pane key into the viewer&#39;s two supported navigation targets. |
| <code>PrintPageSequence</code> | typedef | <code>src/components/DocumentViewer/useDocumentViewer.js:82</code> |  |
| <code>resolveDocumentSelectionPageNumber</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:364</code> | Resolve a page&#39;s 1-based page number within the current document-selection group. |
| <code>resolveEffectiveCustomFitSizeLimits</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:117</code> | Resolve effective custom-fit limits from a preferred value set and runtime config. |
| <code>useDocumentViewer~resolveNearestVisibleOriginalPageNumber</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:831</code> |  |
| <code>resolveOriginalIndexFromPrintPageNumber</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:209</code> | Convert a 1-based print/session page number to a zero-based original page index. |
| <code>resolveProposedVisiblePageNumber</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:348</code> | Resolve either a direct visible-page value or a React setState-style updater function. |
| <code>useDocumentViewer~resolveTargetOriginalPageNumber</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1164</code> | Resolve the next original 1-based page number from a visible-page update. |
| <code>useDocumentViewer~selectForCompare</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1645</code> | Select a page for the right-hand compare pane. |
| <code>SelectionMask</code> | typedef | <code>src/components/DocumentViewer/useDocumentViewer.js:81</code> |  |
| <code>useDocumentViewer~setActivePane</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1587</code> | Set the default pane for compare-aware navigation and editing actions. |
| <code>useDocumentViewer~setComparePageNumber</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1248</code> | Change the compare page using an original page number \(or a visible-page updater function when called from compare navigation helpers\). |
| <code>useDocumentViewer~setIsExpanded</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1575</code> | Setter for the editing controls visibility. |
| <code>useDocumentViewer~setVisibleComparePageNumber</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1234</code> | Change the compare page by a visible page number from the toolbar page field. |
| <code>useDocumentViewer~setZoomMode</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1482</code> | Set zoom mode directly \(&#39;FIT_PAGE&#39;\|&#39;FIT_WIDTH&#39;\|&#39;FIT_CUSTOM&#39;\|&#39;ACTUAL_SIZE&#39;\|&#39;CUSTOM&#39;\). |
| <code>useDocumentViewer~thumbnailSelectionPageNumber</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1288</code> | The thumbnail pane should react immediately when the user changes page. |
| <code>useDocumentViewer~toggleFitZoomMode</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1559</code> | Toggle between the two fit modes from the page surface. |
| <code>useDocumentViewer~updatePageTarget</code> | constant | <code>src/components/DocumentViewer/useDocumentViewer.js:1187</code> | Generic primary/compare page setter that accepts either a visible-page updater function or a concrete original page number. |
| <code>useDocumentViewer</code> | function | <code>src/components/DocumentViewer/useDocumentViewer.js:540</code> | Hook that centralizes viewer UI state and event handlers. |
| <code>ViewerPageTarget</code> | typedef | <code>src/components/DocumentViewer/useDocumentViewer.js:83</code> |  |
| <code>ZoomMode</code> | typedef | <code>src/components/DocumentViewer/useDocumentViewer.js:501</code> | Sticky zoom modes used by the viewer \(subset is used here\). |
| <code>ZoomState</code> | typedef | <code>src/components/DocumentViewer/useDocumentViewer.js:506</code> | Zoom state \(mode + current numeric scale\). |
| <code>ImageRenderer</code> | constant | <code>src/components/ImageRenderer.jsx:51</code> | ImageRenderer component. |
| <code>ImgEventHandler</code> | typedef | <code>src/components/ImageRenderer.jsx:28</code> | Image load/error handler. |
| <code>BUTTON_SELECTOR</code> | constant | <code>src/components/KeyTips.jsx:25</code> | Buttons the tips name: every button in a toolbar. |
| <code>buttonName</code> | function | <code>src/components/KeyTips.jsx:32</code> | The accessible name of a button, as the tip shows it. |
| <code>module.exports</code> | function | <code>src/components/KeyTips.jsx:99</code> |  |
| <code>KeyTipLayer</code> | function | <code>src/components/KeyTips.jsx:70</code> | The overlay with one label per toolbar button; mounted only while the key is held. |
| <code>measureKeyTips</code> | function | <code>src/components/KeyTips.jsx:41</code> | Measure the visible toolbar buttons and lay their tips out. |
| <code>LoadingMessage</code> | function | <code>src/components/LoadingMessage.jsx:43</code> | LoadingMessage component. |
| <code>LoadingSpinner.propTypes.className</code> | member | <code>src/components/LoadingSpinner.jsx:87</code> | Extra classes to append to the root element. |
| <code>LoadingSpinner.propTypes.label</code> | member | <code>src/components/LoadingSpinner.jsx:85</code> | Accessible label announced by assistive technologies. |
| <code>LoadingSpinner</code> | function | <code>src/components/LoadingSpinner.jsx:55</code> | LoadingSpinner component. |
| <code>LoadingSpinner.propTypes.size</code> | member | <code>src/components/LoadingSpinner.jsx:83</code> | Optional width/height; if omitted, CSS controls dimensions. |
| <code>srOnlyStyle</code> | constant | <code>src/components/LoadingSpinner.jsx:33</code> | Inline “visually hidden” style for screen-reader-only text \(no CSS dependency\). |
| <code>absoluteManualUrl</code> | function | <code>src/components/Manual/manualDocument.js:98</code> |  |
| <code>appendManualRefreshToken</code> | function | <code>src/components/Manual/manualDocument.js:348</code> |  |
| <code>candidateFromOdvBase</code> | function | <code>src/components/Manual/manualDocument.js:115</code> | A relative candidate path \(a default template, or a relative configured one\) is fetched from the ODV base. |
| <code>copyManualConfig</code> | function | <code>src/components/Manual/manualDocument.js:132</code> | Copy only settings used by the selected source. |
| <code>isRewritableRelativeUrl</code> | function | <code>src/components/Manual/manualDocument.js:220</code> |  |
| <code>loadAutoManual</code> | function | <code>src/components/Manual/manualDocument.js:195</code> | Resolve auto mode per language: site HTML first, then generated standard content or its emergency HTML fallback. |
| <code>loadManualDocument</code> | function | <code>src/components/Manual/manualDocument.js:392</code> | Load the manual for one UI language exactly as the configured source mode prescribes, apply feature filtering to standard content and return sanitised HTML ready for rendering. |
| <code>loadStandardManual</code> | function | <code>src/components/Manual/manualDocument.js:158</code> | Load the preferred generated standard manual. |
| <code>MANUAL_PAGE_PATH</code> | constant | <code>src/components/Manual/manualDocument.js:22</code> | The stand-alone manual page, relative to the ODV base. |
| <code>removeManualRefreshToken</code> | function | <code>src/components/Manual/manualDocument.js:364</code> |  |
| <code>resolveManualPageUrl</code> | function | <code>src/components/Manual/manualDocument.js:83</code> | Absolute URL of the stand-alone manual page \( &amp;lt;ODV base&amp;gt;/manual/index.html \), optionally opened at a section. |
| <code>resolveOdvBaseUrl</code> | function | <code>src/components/Manual/manualDocument.js:51</code> | The ODV base URL relative manual paths \(and the stand-alone manual page\) belong to: runtime config baseHref \(set by odv.config.js from its own location\), else the base src/app/boo... |
| <code>rewriteManualHtml</code> | function | <code>src/components/Manual/manualDocument.js:302</code> |  |
| <code>rewriteManualSrcset</code> | function | <code>src/components/Manual/manualDocument.js:239</code> | Rewrite the URL in each srcset candidate while retaining its width or density descriptor. |
| <code>sanitizeManualHtml</code> | function | <code>src/components/Manual/manualDocument.js:288</code> |  |
| <code>captureScrollPositions</code> | function | <code>src/components/Manual/manualNavigation.js:136</code> | Record the scroll positions of the page and of every ancestor of from , so a fragment navigation \(which the browser may scroll for\) can be undone. |
| <code>findManualElementById</code> | function | <code>src/components/Manual/manualNavigation.js:51</code> |  |
| <code>findManualSectionAtLine</code> | function | <code>src/components/Manual/manualNavigation.js:115</code> | The section being read: the last rendered heading at or above the active line of the content pane. |
| <code>isHiddenInManual</code> | function | <code>src/components/Manual/manualNavigation.js:74</code> | True when the element or one of its ancestors inside the manual is not rendered \( display: none \). |
| <code>isManualElementRendered</code> | function | <code>src/components/Manual/manualNavigation.js:97</code> | False for an element the browser does not render: one with display: none , or one inside content the browser skips \( content-visibility: hidden \). |
| <code>MANUAL_SECTION_ACTIVE_LINE</code> | constant | <code>src/components/Manual/manualNavigation.js:10</code> | Share of the content pane height, measured from its top, inside which a heading counts as the start of the section being read. |
| <code>MANUAL_SECTION_SCROLL_GAP</code> | constant | <code>src/components/Manual/manualNavigation.js:13</code> | Gap in pixels kept above a heading when the content pane scrolls to it. |
| <code>openDetailsAncestors</code> | function | <code>src/components/Manual/manualNavigation.js:21</code> | Open collapsed &amp;lt;details&amp;gt; ancestors so a target inside them can be shown. |
| <code>replaceUrlFragment</code> | function | <code>src/components/Manual/manualNavigation.js:164</code> | Replace the URL fragment without adding a history entry. |
| <code>scrollPaneToTarget</code> | function | <code>src/components/Manual/manualNavigation.js:38</code> | Scroll only the given pane so the target sits at its top. |
| <code>applyCustomHighlight</code> | function | <code>src/components/Manual/manualSearch.js:177</code> | Highlight every match through the CSS Custom Highlight API without touching the manual DOM at all. |
| <code>applyMarkFallback</code> | function | <code>src/components/Manual/manualSearch.js:231</code> | Fallback highlighter for browsers without the CSS Custom Highlight API: wrap every match in a &amp;lt;mark&amp;gt; carrying its hit index. |
| <code>canUseCustomHighlight</code> | function | <code>src/components/Manual/manualSearch.js:157</code> |  |
| <code>collectManualTextMatches</code> | function | <code>src/components/Manual/manualSearch.js:114</code> | Find every non-overlapping occurrence of the query in the rendered manual text. |
| <code>createManualSearchFolder</code> | function | <code>src/components/Manual/manualSearch.js:44</code> | Build a case-folding function that lowers one character through the UI locale, so Swedish characters such as å/ä/ö fold correctly instead of by raw code units. |
| <code>foldManualSearchText</code> | function | <code>src/components/Manual/manualSearch.js:83</code> | Case-fold text one code point at a time and keep, for every folded code unit, the original code-unit range of the character it came from. |
| <code>MANUAL_SEARCH_CURRENT_HIGHLIGHT_NAME</code> | constant | <code>src/components/Manual/manualSearch.js:26</code> | Name of the CSS Custom Highlight covering only the current manual search hit. |
| <code>MANUAL_SEARCH_DEBOUNCE_MS</code> | constant | <code>src/components/Manual/manualSearch.js:16</code> | Debounce delay before a typed query is applied to the rendered manual text. |
| <code>MANUAL_SEARCH_HIGHLIGHT_NAME</code> | constant | <code>src/components/Manual/manualSearch.js:21</code> | Name of the shared CSS Custom Highlight covering every manual search hit. |
| <code>MANUAL_SEARCH_MARK_ATTRIBUTE</code> | constant | <code>src/components/Manual/manualSearch.js:33</code> | Attribute marking fallback &amp;lt;mark&amp;gt; wrappers with their hit index. |
| <code>MANUAL_SEARCH_MIN_LENGTH</code> | constant | <code>src/components/Manual/manualSearch.js:11</code> | Minimum query length before the manual search runs. |
| <code>removeMarkFallback</code> | function | <code>src/components/Manual/manualSearch.js:292</code> | Unwrap fallback marks and merge the split text nodes back together. |
| <code>revealManualMatch</code> | function | <code>src/components/Manual/manualSearch.js:314</code> | Open collapsed &amp;lt;details&amp;gt; ancestors of the hit and scroll it into the dialog scroll container. |
| <code>setCurrentMark</code> | function | <code>src/components/Manual/manualSearch.js:273</code> |  |
| <code>module.exports</code> | function | <code>src/components/Manual/ManualView.jsx:103</code> |  |
| <code>&lt;anonymous&gt;~handleEscape</code> | function | <code>src/components/Manual/ManualView.jsx:345</code> |  |
| <code>MANUAL_CONTENTS_ID</code> | constant | <code>src/components/Manual/ManualView.jsx:52</code> | Id of the contents tree; the narrow-window toggle points at it with aria-controls. |
| <code>MANUAL_SEARCH_INPUT_ID</code> | constant | <code>src/components/Manual/ManualView.jsx:55</code> | Id of the manual search field. |
| <code>ManualDocumentState</code> | typedef | <code>src/components/Manual/ManualView.jsx:57</code> | State of the loaded manual document as reported to the host. |
| <code>ManualView~navigateToManualTarget</code> | constant | <code>src/components/Manual/ManualView.jsx:230</code> | Scroll the content pane \(never the tree\) to an element in the manual and focus it. |
| <code>normalizeSectionId</code> | function | <code>src/components/Manual/ManualView.jsx:71</code> |  |
| <code>ManualView~openFragmentTarget</code> | constant | <code>src/components/Manual/ManualView.jsx:259</code> | Show a manual element that is hidden until it is the URL fragment target \(the bundled manuals&#39; :target image lightbox\) by making it the fragment target. |
| <code>ManualView~pinSectionFor</code> | constant | <code>src/components/Manual/ManualView.jsx:182</code> | Make the section holding target current and keep it current until the reader scrolls. |
| <code>ManualView~renderContentsLink</code> | function | <code>src/components/Manual/ManualView.jsx:704</code> |  |
| <code>ManualView~restoreViewerFragment</code> | constant | <code>src/components/Manual/ManualView.jsx:208</code> | Put back the URL fragment the page had before the manual set one. |
| <code>ManualView~revalidateFragmentTarget</code> | constant | <code>src/components/Manual/ManualView.jsx:278</code> | After new manual content has been rendered: a fragment the manual set is kept only while it still opens a lightbox in the new content; otherwise the page&#39;s own fragment is put bac... |
| <code>ManualView~setManualFragment</code> | constant | <code>src/components/Manual/ManualView.jsx:197</code> | Set the URL fragment for a manual link whose target is styled through :target \(the bundled manuals&#39; image lightbox\), without moving the content pane, the host or the page behind i... |
| <code>OCR_WORD_CURRENT_MATCH_CLASS</code> | constant | <code>src/components/OcrTextLayer.jsx:44</code> | Class of a word inside the current match of the toolbar&#39;s OCR search. |
| <code>OCR_WORD_MATCH_CLASS</code> | constant | <code>src/components/OcrTextLayer.jsx:42</code> | Class of a word inside a match of the toolbar&#39;s OCR search. |
| <code>OCR_WORD_SELECTED_CLASS</code> | constant | <code>src/components/OcrTextLayer.jsx:40</code> | Class of a word that the current selection touches. |
| <code>OcrTextLayer</code> | function | <code>src/components/OcrTextLayer.jsx:65</code> |  |
| <code>getBestIncreasingDocumentEntryIndexes</code> | function | <code>src/components/PrintSelectionWorkspace.jsx:535</code> | Find the document-run entries that best preserve natural page order. |
| <code>&lt;anonymous&gt;~handleDone</code> | function | <code>src/components/PrintSelectionWorkspace.jsx:1888</code> |  |
| <code>&lt;anonymous&gt;~handleKeyDown</code> | function | <code>src/components/PrintSelectionWorkspace.jsx:1821</code> |  |
| <code>&lt;anonymous&gt;~handleKeyDown</code> | function | <code>src/components/PrintSelectionWorkspace.jsx:1859</code> |  |
| <code>&lt;anonymous&gt;~handleMove</code> | function | <code>src/components/PrintSelectionWorkspace.jsx:1881</code> |  |
| <code>isLightboxActionKey</code> | function | <code>src/components/PrintSelectionWorkspace.jsx:784</code> | Whether the key adds or removes the page in the page preview: Space anywhere, Enter on one of the two buttons. |
| <code>mergeAdditionsIntoDocumentBlocks</code> | function | <code>src/components/PrintSelectionWorkspace.jsx:623</code> | Add pages to the documents they belong to. |
| <code>module.exports</code> | function | <code>src/components/ReadAloudMenuItem.jsx:20</code> |  |
| <code>module.exports</code> | function | <code>src/components/ReadAloudProvider.jsx:22</code> |  |
| <code>module.exports</code> | function | <code>src/components/SignatureDetailsDialog.jsx:234</code> |  |
| <code>getInformationLines</code> | function | <code>src/components/SignatureDetailsDialog.jsx:129</code> | Information lines after the always-on line: the integrity code of an intact or not-checked signature \(problems are explained next to the status instead\) and a signing-time check t... |
| <code>getKindLabel</code> | function | <code>src/components/SignatureDetailsDialog.jsx:51</code> |  |
| <code>getPassedChecks</code> | function | <code>src/components/SignatureDetailsDialog.jsx:109</code> | What was checked and passed for one signature, in display order. |
| <code>getProblemLines</code> | function | <code>src/components/SignatureDetailsDialog.jsx:159</code> | Problem explanation shown next to the status: the integrity code of a warning or error, then a signing-time warning. |
| <code>getSignerSourceNote</code> | function | <code>src/components/SignatureDetailsDialog.jsx:90</code> | Note for a signer name that is not backed by a verified signature: a name from the self-declared PDF /Name, or a certificate name on a signature that did not verify. |
| <code>getSigningTimeSourceLabel</code> | function | <code>src/components/SignatureDetailsDialog.jsx:68</code> |  |
| <code>&lt;anonymous&gt;~handleEscape</code> | function | <code>src/components/SignatureDetailsDialog.jsx:277</code> |  |
| <code>SignatureDetailsDialog~handleTabKeyDown</code> | function | <code>src/components/SignatureDetailsDialog.jsx:349</code> | Arrow keys, Home and End move between file tabs \(automatic activation\). |
| <code>SignatureDetailsDialog~handleTabTrap</code> | function | <code>src/components/SignatureDetailsDialog.jsx:365</code> | Keep Tab navigation inside the dialog while it is open. |
| <code>ICON_BY_SEVERITY</code> | constant | <code>src/components/SignatureDetailsDialog.jsx:175</code> | Material Icons ligature per severity \(same as SignatureStatusBadge\). |
| <code>measureCommonDialogHeight</code> | function | <code>src/components/SignatureDetailsDialog.jsx:193</code> | The dialog height that suits every file tab: the natural height of the tallest file group that fits under the dialog&#39;s CSS max-height. |
| <code>SignatureDetailsDialog~orEmpty</code> | function | <code>src/components/SignatureDetailsDialog.jsx:405</code> |  |
| <code>SignatureDetailsDialog~renderFileGroup</code> | function | <code>src/components/SignatureDetailsDialog.jsx:416</code> | The content of one file&#39;s group: its heading \(with file tabs\) and its signatures. |
| <code>module.exports</code> | function | <code>src/components/SignatureOverviewButton.jsx:32</code> |  |
| <code>ICON_BY_SEVERITY</code> | constant | <code>src/components/SignatureOverviewButton.jsx:19</code> | Material Icons ligature per severity \(same as SignatureStatusBadge\). |
| <code>module.exports</code> | function | <code>src/components/SignatureOverviewDialog.jsx:57</code> |  |
| <code>&lt;anonymous&gt;~handleEscape</code> | function | <code>src/components/SignatureOverviewDialog.jsx:99</code> |  |
| <code>SignatureOverviewDialog~handleKeyDown</code> | function | <code>src/components/SignatureOverviewDialog.jsx:115</code> | Keep Tab navigation inside the dialog while it is open. |
| <code>module.exports</code> | function | <code>src/components/SignatureStatusBadge.jsx:51</code> |  |
| <code>ICON_BY_SEVERITY</code> | constant | <code>src/components/SignatureStatusBadge.jsx:33</code> | Material Icons ligature per severity. |
| <code>module.exports</code> | function | <code>src/components/SignatureTime.jsx:18</code> |  |
| <code>module.exports</code> | function | <code>src/components/ViewerProblemNotice.jsx:199</code> |  |
| <code>ProblemNoticeTrigger</code> | typedef | <code>src/components/ViewerProblemNotice.jsx:26</code> |  |
| <code>resolveProblemTrigger</code> | function | <code>src/components/ViewerProblemNotice.jsx:44</code> |  |
| <code>toCount</code> | function | <code>src/components/ViewerProblemNotice.jsx:21</code> |  |
| <code>ReadAloudState</code> | typedef | <code>src/contexts/readAloudContext.js:2</code> | The read-aloud state shared by the page&#39;s context menu \(&amp;quot;Read the selection aloud&amp;quot; / &amp;quot;Stop reading aloud&amp;quot;, components/ReadAloudMenuItem.jsx\) and the settings d... |
| <code>ThemeContext</code> | constant | <code>src/contexts/themeContext.js:28</code> | Create the Theme context with a safe default to avoid undefined access if a consumer is mounted outside the provider by mistake. |
| <code>ThemeContextValue</code> | typedef | <code>src/contexts/themeContext.js:10</code> | Context value shape for the theme. |
| <code>ThemeMode</code> | typedef | <code>src/contexts/themeContext.js:4</code> | Theme identifier. |
| <code>ThemeProvider~applyExternalThemeMode</code> | constant | <code>src/contexts/ThemeProvider.jsx:242</code> | Apply a mode that arrived from outside this component \(another tab, the host page, or the cross-origin bridge\). |
| <code>applyThemeToDocument</code> | function | <code>src/contexts/ThemeProvider.jsx:83</code> | Apply the resolved theme to the DOM \(SSR-safe\). |
| <code>detectSystemTheme</code> | function | <code>src/contexts/ThemeProvider.jsx:52</code> | Detect system preferred color scheme \(SSR-safe; defaults to light\). |
| <code>&lt;anonymous&gt;~onChange</code> | function | <code>src/contexts/ThemeProvider.jsx:204</code> |  |
| <code>&lt;anonymous&gt;~onStorage</code> | function | <code>src/contexts/ThemeProvider.jsx:261</code> |  |
| <code>resolveInitialThemeMode</code> | function | <code>src/contexts/ThemeProvider.jsx:101</code> | Resolve the initial theme mode once during provider initialization. |
| <code>resolveThemeForMode</code> | function | <code>src/contexts/ThemeProvider.jsx:69</code> | Resolve the concrete theme for a theme mode. |
| <code>ThemeProvider~setThemeExplicit</code> | constant | <code>src/contexts/ThemeProvider.jsx:181</code> | Apply an explicit concrete theme. |
| <code>ThemeProvider~setThemeMode</code> | constant | <code>src/contexts/ThemeProvider.jsx:149</code> | Persist and apply a theme mode. |
| <code>ThemeProvider~setToolbarLargeButtons</code> | constant | <code>src/contexts/ThemeProvider.jsx:136</code> | Persist and apply the &amp;quot;Larger toolbar buttons&amp;quot; choice. |
| <code>ThemeMode</code> | typedef | <code>src/contexts/ThemeProvider.jsx:41</code> | Theme mode identifier. |
| <code>ThemeName</code> | typedef | <code>src/contexts/ThemeProvider.jsx:36</code> | Theme identifier. |
| <code>ThemeProvider</code> | constant | <code>src/contexts/ThemeProvider.jsx:115</code> | ThemeProvider component to manage and provide theme-related state and functions. |
| <code>ThemeProvider~toggleTheme</code> | constant | <code>src/contexts/ThemeProvider.jsx:191</code> | Toggle between the two highest-contrast explicit themes. |
| <code>CompareOverlayState</code> | typedef | <code>src/contexts/viewerContext.js:269</code> |  |
| <code>CompareTransform</code> | typedef | <code>src/contexts/viewerContext.js:254</code> | Per-page transform \(utils/compareTransform.js\): scale multiplies the base zoom \(1 = 100 %\), dx / dy are CSS px at transform scale 1, rotation is degrees in \[0, 360\). |
| <code>CompareTransformState</code> | typedef | <code>src/contexts/viewerContext.js:275</code> |  |
| <code>DisposeDocumentSessionOptions</code> | typedef | <code>src/contexts/viewerContext.js:42</code> |  |
| <code>DocumentSessionInitOptions</code> | typedef | <code>src/contexts/viewerContext.js:34</code> |  |
| <code>EnsurePageAssetOptions</code> | typedef | <code>src/contexts/viewerContext.js:57</code> |  |
| <code>StoreSourceBlobInput</code> | typedef | <code>src/contexts/viewerContext.js:47</code> |  |
| <code>ViewerContextValue</code> | typedef | <code>src/contexts/viewerContext.js:167</code> |  |
| <code>ViewerPageEntry</code> | typedef | <code>src/contexts/viewerContext.js:4</code> |  |
| <code>ViewerPageLoadState</code> | typedef | <code>src/contexts/viewerContext.js:157</code> |  |
| <code>ViewerRuntimeDiagnostics</code> | typedef | <code>src/contexts/viewerContext.js:80</code> |  |
| <code>ViewerSourceDescriptor</code> | typedef | <code>src/contexts/viewerContext.js:67</code> |  |
| <code>ViewerProvider~addMessage</code> | constant | <code>src/contexts/ViewerProvider.jsx:1101</code> |  |
| <code>ViewerProvider~announceIndexedDbAssetMode</code> | constant | <code>src/contexts/ViewerProvider.jsx:1434</code> |  |
| <code>ViewerProvider~applySessionConfig</code> | constant | <code>src/contexts/ViewerProvider.jsx:1116</code> |  |
| <code>ViewerProvider~clearPageAssetReference</code> | constant | <code>src/contexts/ViewerProvider.jsx:1585</code> | Drop a page&#39;s current object URL reference from React state and the in-memory cache. |
| <code>ViewerProvider~clearWarmupQueue</code> | constant | <code>src/contexts/ViewerProvider.jsx:1144</code> |  |
| <code>ViewerProvider~collectRuntimeDiagnostics</code> | constant | <code>src/contexts/ViewerProvider.jsx:614</code> | Collect a stable snapshot of runtime counters for the optional diagnostics overlay. |
| <code>createLimiter</code> | function | <code>src/contexts/ViewerProvider.jsx:221</code> |  |
| <code>ViewerProvider~dispatchCompareOverlay</code> | constant | <code>src/contexts/ViewerProvider.jsx:2965</code> |  |
| <code>ViewerProvider~dispatchCompareTransform</code> | constant | <code>src/contexts/ViewerProvider.jsx:2948</code> |  |
| <code>ViewerProvider~disposeDocumentSession</code> | constant | <code>src/contexts/ViewerProvider.jsx:1221</code> |  |
| <code>DisposeDocumentSessionOptions</code> | typedef | <code>src/contexts/ViewerProvider.jsx:65</code> |  |
| <code>DocumentSessionInitOptions</code> | typedef | <code>src/contexts/ViewerProvider.jsx:59</code> |  |
| <code>ViewerProvider~enforceCacheLimit</code> | constant | <code>src/contexts/ViewerProvider.jsx:1683</code> |  |
| <code>ViewerProvider~enhancePdfPageResolution</code> | constant | <code>src/contexts/ViewerProvider.jsx:2124</code> | Render one PDF page again at twice its effective PDF scale. |
| <code>ViewerProvider~ensurePageAsset</code> | constant | <code>src/contexts/ViewerProvider.jsx:1913</code> |  |
| <code>EnsurePageAssetOptions</code> | typedef | <code>src/contexts/ViewerProvider.jsx:80</code> |  |
| <code>ViewerProvider~getCompareTransform</code> | constant | <code>src/contexts/ViewerProvider.jsx:2970</code> |  |
| <code>getPageAt</code> | function | <code>src/contexts/ViewerProvider.jsx:145</code> |  |
| <code>ViewerProvider~getPrintablePageUrls</code> | constant | <code>src/contexts/ViewerProvider.jsx:2541</code> | Collect one leased image URL per requested page. |
| <code>ViewerProvider~getVariantCache</code> | constant | <code>src/contexts/ViewerProvider.jsx:1563</code> |  |
| <code>ViewerProvider~getVariantCacheLimit</code> | constant | <code>src/contexts/ViewerProvider.jsx:1659</code> |  |
| <code>ViewerProvider~initializeDocumentSession</code> | constant | <code>src/contexts/ViewerProvider.jsx:1153</code> |  |
| <code>ViewerProvider~insertPageAtIndex</code> | constant | <code>src/contexts/ViewerProvider.jsx:935</code> |  |
| <code>ViewerProvider~insertPagesAtIndex</code> | constant | <code>src/contexts/ViewerProvider.jsx:952</code> |  |
| <code>isBlobObjectUrl</code> | function | <code>src/contexts/ViewerProvider.jsx:179</code> |  |
| <code>ViewerProvider~isPageAssetUrlReferenced</code> | constant | <code>src/contexts/ViewerProvider.jsx:1002</code> |  |
| <code>isPageFailedForSession</code> | function | <code>src/contexts/ViewerProvider.jsx:213</code> |  |
| <code>isPageReadyForSession</code> | function | <code>src/contexts/ViewerProvider.jsx:200</code> | Rendered at full size at least once in this session, or failed. |
| <code>isPdfPageEntry</code> | function | <code>src/contexts/ViewerProvider.jsx:116</code> |  |
| <code>ViewerProvider~isPrintablePageUrlLeased</code> | constant | <code>src/contexts/ViewerProvider.jsx:982</code> |  |
| <code>isReusableAssetUrl</code> | function | <code>src/contexts/ViewerProvider.jsx:187</code> |  |
| <code>isSameOcrSearch</code> | function | <code>src/contexts/ViewerProvider.jsx:365</code> |  |
| <code>ViewerProvider~leasePrintablePageUrl</code> | constant | <code>src/contexts/ViewerProvider.jsx:991</code> |  |
| <code>makeAssetKey</code> | function | <code>src/contexts/ViewerProvider.jsx:95</code> |  |
| <code>makePendingAssetKey</code> | function | <code>src/contexts/ViewerProvider.jsx:105</code> |  |
| <code>makePersistedAssetKey</code> | function | <code>src/contexts/ViewerProvider.jsx:127</code> |  |
| <code>ViewerProvider~maybeReleaseSinglePageRasterSource</code> | constant | <code>src/contexts/ViewerProvider.jsx:1446</code> |  |
| <code>createLimiter~normalizePriority</code> | function | <code>src/contexts/ViewerProvider.jsx:232</code> |  |
| <code>ViewerProvider~noteFullAssetReady</code> | constant | <code>src/contexts/ViewerProvider.jsx:591</code> | Record that a page now has a reusable full-size asset available. |
| <code>ViewerProvider~noteThumbnailAssetReady</code> | constant | <code>src/contexts/ViewerProvider.jsx:601</code> | Record that a page now has a reusable thumbnail asset available. |
| <code>ViewerProvider~patchPageAtIndex</code> | constant | <code>src/contexts/ViewerProvider.jsx:1051</code> |  |
| <code>ViewerProvider~persistRenderedAsset</code> | constant | <code>src/contexts/ViewerProvider.jsx:1493</code> |  |
| <code>ViewerProvider~pinPageAsset</code> | constant | <code>src/contexts/ViewerProvider.jsx:1637</code> |  |
| <code>ViewerProvider~pumpWarmupQueue</code> | constant | <code>src/contexts/ViewerProvider.jsx:2388</code> | Drain background eager-render work without blocking the UI thread. |
| <code>ViewerProvider~readSourceArrayBuffer</code> | constant | <code>src/contexts/ViewerProvider.jsx:1417</code> |  |
| <code>ViewerProvider~readSourceBlob</code> | constant | <code>src/contexts/ViewerProvider.jsx:1426</code> |  |
| <code>ViewerProvider~recordLoaderPhaseTiming</code> | constant | <code>src/contexts/ViewerProvider.jsx:2206</code> |  |
| <code>ViewerProvider~registerSourceDescriptor</code> | constant | <code>src/contexts/ViewerProvider.jsx:1374</code> |  |
| <code>ViewerProvider~releaseOcrPageAsset</code> | constant | <code>src/contexts/ViewerProvider.jsx:2879</code> | Drop a page render made only for OCR \(the whole document asked for\) once its bytes are read. |
| <code>ViewerProvider~releasePrintablePageUrls</code> | constant | <code>src/contexts/ViewerProvider.jsx:1026</code> | Release print leases previously acquired through getPrintablePageUrls . |
| <code>removeStalePageAssets</code> | function | <code>src/contexts/ViewerProvider.jsx:331</code> | Remove old page images from the browser database while the page-asset store is turned off: they were written before that, and no store of this session would remove them. |
| <code>ViewerProvider~renderPageBlob</code> | constant | <code>src/contexts/ViewerProvider.jsx:1818</code> |  |
| <code>ViewerProvider~resetViewerState</code> | constant | <code>src/contexts/ViewerProvider.jsx:773</code> |  |
| <code>resolvePatch</code> | function | <code>src/contexts/ViewerProvider.jsx:155</code> |  |
| <code>ViewerProvider~restorePersistedAsset</code> | constant | <code>src/contexts/ViewerProvider.jsx:1743</code> |  |
| <code>ViewerProvider~revokeSessionUrls</code> | constant | <code>src/contexts/ViewerProvider.jsx:745</code> |  |
| <code>ViewerProvider~scheduleSourceWarmup</code> | constant | <code>src/contexts/ViewerProvider.jsx:2487</code> | Enqueue eager page rendering for a newly discovered source range. |
| <code>ViewerProvider~setCompareTransform</code> | constant | <code>src/contexts/ViewerProvider.jsx:2960</code> | Write one page&#39;s transform: a partial transform or current =&amp;gt; partial . |
| <code>ViewerProvider~setOcrFocusPageIndexes</code> | constant | <code>src/contexts/ViewerProvider.jsx:2912</code> |  |
| <code>ViewerProvider~setOcrSearch</code> | constant | <code>src/contexts/ViewerProvider.jsx:2926</code> |  |
| <code>ViewerProvider~setOcrSuspended</code> | constant | <code>src/contexts/ViewerProvider.jsx:2935</code> |  |
| <code>ViewerProvider~shouldReuseFullAssetForThumbnail</code> | constant | <code>src/contexts/ViewerProvider.jsx:1730</code> |  |
| <code>ViewerProvider~storeSourceBlob</code> | constant | <code>src/contexts/ViewerProvider.jsx:1393</code> |  |
| <code>StoreSourceBlobInput</code> | typedef | <code>src/contexts/ViewerProvider.jsx:70</code> |  |
| <code>ViewerProvider~syncPrintActivity</code> | constant | <code>src/contexts/ViewerProvider.jsx:973</code> | Recompute the OCR pause signal from outstanding leases and print PDF assemblies. |
| <code>touchCacheEntry</code> | function | <code>src/contexts/ViewerProvider.jsx:168</code> |  |
| <code>ViewerProvider~touchPageAsset</code> | constant | <code>src/contexts/ViewerProvider.jsx:1572</code> |  |
| <code>ViewerProvider~tryRenderPdfWarmupBatch</code> | constant | <code>src/contexts/ViewerProvider.jsx:2228</code> | Try to render a full-page PDF warm-up batch through the partitioned worker path. |
| <code>ViewerProvider~unpinPageAsset</code> | constant | <code>src/contexts/ViewerProvider.jsx:1648</code> |  |
| <code>ViewerProvider~updateAllPages</code> | constant | <code>src/contexts/ViewerProvider.jsx:567</code> |  |
| <code>ViewerProvider</code> | constant | <code>src/contexts/ViewerProvider.jsx:381</code> |  |
| <code>ViewerProviderProps</code> | typedef | <code>src/contexts/ViewerProvider.jsx:352</code> |  |
| <code>&lt;anonymous&gt;~withPageEdit</code> | function | <code>src/contexts/ViewerProvider.jsx:2554</code> | Swap a leased source URL for a leased raster of the edited page. |
| <code>componentDidCatch</code> | function | <code>src/ErrorBoundary.jsx:152</code> | Log error details for diagnostics. |
| <code>module.exports#copyDetails</code> | member | <code>src/ErrorBoundary.jsx:189</code> | Copy a concise diagnostic bundle to the clipboard \(best effort\). |
| <code>ErrorBoundaryProps</code> | typedef | <code>src/ErrorBoundary.jsx:103</code> | Props for the ErrorBoundary component. |
| <code>ErrorBoundaryState</code> | typedef | <code>src/ErrorBoundary.jsx:115</code> | Internal state for the ErrorBoundary. |
| <code>module.exports</code> | class | <code>src/ErrorBoundary.jsx:130</code> | React Error Boundary implementation with: runtime-controlled stack visibility copy-to-clipboard helper for diagnostics reset handler to re-render child tree |
| <code>getDerivedStateFromError</code> | function | <code>src/ErrorBoundary.jsx:139</code> |  |
| <code>IS_DEV</code> | constant | <code>src/ErrorBoundary.jsx:34</code> | Determine whether we are in development mode. |
| <code>readConfigFlag</code> | function | <code>src/ErrorBoundary.jsx:80</code> | Read a runtime configuration flag \(SSR-safe\). |
| <code>render</code> | function | <code>src/ErrorBoundary.jsx:208</code> |  |
| <code>module.exports#reset</code> | member | <code>src/ErrorBoundary.jsx:166</code> | Reset the boundary and optionally call the external onReset handler. |
| <code>toBool</code> | function | <code>src/ErrorBoundary.jsx:59</code> | Coerce unknown values to boolean using common string/number forms. |
| <code>tr</code> | function | <code>src/ErrorBoundary.jsx:45</code> | Tiny helper to translate with safe fallback \(NS: &#39;common&#39;\). |
| <code>module.exports</code> | function | <code>src/hooks/useAcceleratingHoldRepeat.js:57</code> |  |
| <code>DOCUMENT_LOAD_STALL_MS</code> | constant | <code>src/hooks/useDocumentLoadSettled.js:30</code> | After the run, how long without a newly rendered page before the load counts as settled anyway. |
| <code>module.exports</code> | function | <code>src/hooks/useDocumentLoadSettled.js:54</code> |  |
| <code>hasBeenShown</code> | function | <code>src/hooks/useDocumentLoadSettled.js:42</code> | Rendered at full size, or failed: either way nothing more is coming for this page. |
| <code>pageKeyOf</code> | function | <code>src/hooks/useDocumentLoadSettled.js:33</code> |  |
| <code>useDocumentLoadSettled~seenRef</code> | constant | <code>src/hooks/useDocumentLoadSettled.js:57</code> | Keys of the pages rendered \(or failed\) at least once since the last run began. |
| <code>useDocumentLoadSettled~stalledRef</code> | constant | <code>src/hooks/useDocumentLoadSettled.js:60</code> | True after the stall time ran out: the pages still missing are waited for no longer. |
| <code>&lt;anonymous&gt;~heldCode</code> | member | <code>src/hooks/useKeyTipsHeld.js:28</code> | The physical key that was pressed, so its release ends the hold whatever key it reports then. |
| <code>KEY_TIPS_KEY</code> | constant | <code>src/hooks/useKeyTipsHeld.js:18</code> | The key that shows the tips while held. |
| <code>useKeyTipsHeld</code> | function | <code>src/hooks/useKeyTipsHeld.js:23</code> |  |
| <code>currentRatio</code> | function | <code>src/hooks/useMinimumFontSize.js:20</code> |  |
| <code>module.exports</code> | function | <code>src/hooks/useMinimumFontSize.js:44</code> |  |
| <code>getMinimumFontSize</code> | function | <code>src/hooks/useMinimumFontSize.js:30</code> | The minimum font size for the current device pixel ratio, measured at most once per ratio. |
| <code>resetMinimumFontSizeCache</code> | function | <code>src/hooks/useMinimumFontSize.js:37</code> | Forget the measured value \(tests\). |
| <code>&lt;anonymous&gt;~applyState</code> | function | <code>src/hooks/useNavigationModifierState.js:59</code> |  |
| <code>&lt;anonymous&gt;~clearState</code> | function | <code>src/hooks/useNavigationModifierState.js:71</code> |  |
| <code>&lt;anonymous&gt;~handleVisibilityChange</code> | function | <code>src/hooks/useNavigationModifierState.js:88</code> |  |
| <code>hasActiveModalDialog</code> | function | <code>src/hooks/useNavigationModifierState.js:25</code> |  |
| <code>NavigationModifierState</code> | typedef | <code>src/hooks/useNavigationModifierState.js:16</code> |  |
| <code>resolveModifierState</code> | function | <code>src/hooks/useNavigationModifierState.js:34</code> |  |
| <code>&lt;anonymous&gt;~syncModifierState</code> | function | <code>src/hooks/useNavigationModifierState.js:79</code> |  |
| <code>useNavigationModifierState</code> | function | <code>src/hooks/useNavigationModifierState.js:44</code> |  |
| <code>module.exports</code> | function | <code>src/hooks/useOcrModule.js:24</code> |  |
| <code>useOcrModuleLoad</code> | function | <code>src/hooks/useOcrModule.js:34</code> | The module as above, and whether its load has failed: a module that is null because it is still on its way and one that will not come in this session look the same otherwise. |
| <code>attachBoost</code> | function | <code>src/hooks/useOcrTextLayers.js:456</code> | Create the boost control and its triggers for one runtime. |
| <code>useOcrTextLayers~boostRef</code> | constant | <code>src/hooks/useOcrTextLayers.js:207</code> | The boost control and its triggers while the boost is on: { controller, onPlanned, detach } . |
| <code>createPointerTravelFilter</code> | function | <code>src/hooks/useOcrTextLayers.js:106</code> | Tell pointer moves that travel from those that do not. |
| <code>module.exports</code> | function | <code>src/hooks/useOcrTextLayers.js:181</code> |  |
| <code>OCR_BOOST_ACTIVITY_EVENTS</code> | constant | <code>src/hooks/useOcrTextLayers.js:81</code> | Window events that count as input for the boost: they end the boosted state and restart the idle clock. |
| <code>OCR_BOOST_PENDING_STATUSES</code> | constant | <code>src/hooks/useOcrTextLayers.js:129</code> | Queue statuses \(src/ocr/queue.js OCR_PAGE_STATUS\) of a page still to do. |
| <code>OCR_BOOST_POINTER_SLOP_PX</code> | constant | <code>src/hooks/useOcrTextLayers.js:92</code> | How far \(CSS pixels\) the pointer must travel before a pointer move counts as input for the boost, where the site says nothing else \( ocr.boost.pointerTravelPx , whose default this... |
| <code>OCR_IDLE_SHUTDOWN_MS</code> | constant | <code>src/hooks/useOcrTextLayers.js:66</code> | Idle time after which the OCR worker is terminated to free its memory. |
| <code>onPlanned</code> | function | <code>src/hooks/useOcrTextLayers.js:537</code> | After a window plan \(or a search opening\). |
| <code>PDF_TEXT_ONLY_CONCURRENCY</code> | constant | <code>src/hooks/useOcrTextLayers.js:74</code> | PDF pages read at a time while nothing is recognised \( pdfTextLayer.enabled with OCR off\). |
| <code>useOcrTextLayers~planRef</code> | constant | <code>src/hooks/useOcrTextLayers.js:209</code> | What the last window plan decided for the pages in flight, for the boost to restore. |
| <code>readBoostConfig</code> | function | <code>src/hooks/useOcrTextLayers.js:132</code> |  |
| <code>reportedThreads</code> | function | <code>src/hooks/useOcrTextLayers.js:137</code> |  |
| <code>createPointerTravelFilter~resting</code> | constant | <code>src/hooks/useOcrTextLayers.js:110</code> | Resting place per pointer type: a handful of entries at most. |
| <code>useOcrTextLayers~windowIndexesRef</code> | constant | <code>src/hooks/useOcrTextLayers.js:225</code> | Viewer indexes of the current window \(focus pages and neighbours\): never released. |
| <code>usePageNavigation~fastNext</code> | constant | <code>src/hooks/usePageNavigation.js:140</code> | Fast step: next \(used by timers\). |
| <code>usePageNavigation~fastPrev</code> | constant | <code>src/hooks/usePageNavigation.js:131</code> | Fast step: previous \(used by timers\). |
| <code>usePageNavigation~handleFirstPageWrapper</code> | constant | <code>src/hooks/usePageNavigation.js:104</code> | Wrapper: go to first page. |
| <code>usePageNavigation~handleLastPageWrapper</code> | constant | <code>src/hooks/usePageNavigation.js:117</code> | Wrapper: go to last page. |
| <code>usePageNavigation~handleNextPageWrapper</code> | constant | <code>src/hooks/usePageNavigation.js:91</code> | Wrapper: go to next page \(logs once per user action\). |
| <code>usePageNavigation~handlePrevPageWrapper</code> | constant | <code>src/hooks/usePageNavigation.js:78</code> | Wrapper: go to previous page \(logs once per user action\). |
| <code>PageNavigationAPI</code> | typedef | <code>src/hooks/usePageNavigation.js:49</code> | API returned by usePageNavigation. |
| <code>usePageNavigation</code> | function | <code>src/hooks/usePageNavigation.js:69</code> | Custom hook to handle document page navigation with keyboard/mouse. |
| <code>DEFAULT_REPEAT_INTERVAL_MS</code> | constant | <code>src/hooks/usePageTimer.js:41</code> | Default repeat cadence \(ms\). |
| <code>PageDirection</code> | typedef | <code>src/hooks/usePageTimer.js:38</code> |  |
| <code>PageTimerAPI</code> | typedef | <code>src/hooks/usePageTimer.js:43</code> | API returned by usePageTimer. |
| <code>usePageTimer~startPageTimer</code> | constant | <code>src/hooks/usePageTimer.js:75</code> | Start the timer for continuous page navigation. |
| <code>usePageTimer~stopPageTimer</code> | constant | <code>src/hooks/usePageTimer.js:123</code> | Stop any active delay or interval timer \(idempotent\). |
| <code>usePageTimer</code> | function | <code>src/hooks/usePageTimer.js:60</code> | Custom hook to handle page change with a timer for continuous navigation. |
| <code>module:hooks/usePdfSignatureReports</code> | module | <code>src/hooks/usePdfSignatureReports.js:2</code> | Browser PDF signature inspection. |
| <code>module:hooks/usePdfSignatureReports~isPdfPage</code> | function | <code>src/hooks/usePdfSignatureReports.js:26</code> |  |
| <code>module:hooks/usePdfSignatureReports</code> | function | <code>src/hooks/usePdfSignatureReports.js:40</code> |  |
| <code>useReadAloud~chooseLanguage</code> | constant | <code>src/hooks/useReadAloud.js:179</code> |  |
| <code>module.exports</code> | function | <code>src/hooks/useReadAloud.js:77</code> |  |
| <code>layerSelection</code> | function | <code>src/hooks/useReadAloud.js:41</code> | The selection inside the text layers: its text as it reads on the page, and the language the text flow of its start was given \(the page&#39;s guessed language\), or null outside the la... |
| <code>LEGACY_FOLLOW_UI</code> | constant | <code>src/hooks/useReadAloud.js:34</code> | Preference value an older viewer stored for &amp;quot;follow the interface language&amp;quot;; no longer offered, it counts as automatic. |
| <code>normalizeStoredLanguage</code> | function | <code>src/hooks/useReadAloud.js:67</code> | A stored reading-language choice in today&#39;s form: one of the OCR languages, else null \(automatic\). |
| <code>appendQuery</code> | function | <code>src/i18n.js:134</code> | Helper: append query params safely to a URL. |
| <code>BUNDLED_I18N_RESOURCE_REVISION</code> | constant | <code>src/i18n.js:93</code> | Fallback cache-busting token for bundled locale resources. |
| <code>computeBaseHref</code> | function | <code>src/i18n.js:366</code> | Compute a normalized base href. |
| <code>DIAGNOSTIC_RELOAD_DELAY_MS</code> | constant | <code>src/i18n.js:102</code> | Dev-only reload delay after diagnostic localStorage writes. |
| <code>getBaseLanguageCode</code> | function | <code>src/i18n.js:237</code> | Extract the lowercase base language code from a locale candidate. |
| <code>getI18nVersion</code> | function | <code>src/i18n.js:114</code> | Return cache-busting version token \(see header and utils/i18nVersion.js\). |
| <code>getImportMetaEnv</code> | function | <code>src/i18n.js:60</code> | Return Vite import.meta.env safely. |
| <code>getNormalizedSupportedLanguages</code> | function | <code>src/i18n.js:251</code> | Normalize configured supported languages to non-empty base language codes. |
| <code>getSafeWindow</code> | function | <code>src/i18n.js:43</code> | Return browser window safely in browser, SSR, test, and documentation contexts. |
| <code>getStaticI18nDefaults</code> | function | <code>src/i18n.js:211</code> | Compute app config &amp;amp; defaults safely. |
| <code>getUnsupportedVersionPlaceholders</code> | function | <code>src/i18n.js:167</code> | Find malformed version-like placeholders in loadPath without extra array passes. |
| <code>IS_DEV</code> | constant | <code>src/i18n.js:71</code> | Dev-mode detector \(Vite + Node envs\). |
| <code>normalizeSupportedLanguage</code> | function | <code>src/i18n.js:266</code> | Normalize an arbitrary language candidate to a supported base language. |
| <code>readQuery</code> | function | <code>src/i18n.js:76</code> | Read a query parameter by name \(no deps\). |
| <code>readStoredI18nVersion</code> | function | <code>src/i18n.js:105</code> | Read the persisted diagnostic version token, if storage is available. |
| <code>reloadAfterDiagnosticStorageWrite</code> | function | <code>src/i18n.js:190</code> | Refresh i18n resources after a diagnostic localStorage write. |
| <code>resolveInitialLanguage</code> | function | <code>src/i18n.js:296</code> | Resolve the initial UI language without relying on persisted i18next cache state. |
| <code>resolveLoadPath</code> | function | <code>src/i18n.js:384</code> | Resolve the final translation URL at request time \(with cache buster\). |
| <code>sanitizeI18nPathSegment</code> | function | <code>src/i18n.js:155</code> | Keep i18n URL template substitutions constrained to plain path segments. |
| <code>syncDocumentLanguage</code> | function | <code>src/i18n.js:347</code> | Keep the document language synchronized with the active UI language. |
| <code>WANT_DIAG</code> | constant | <code>src/i18n.js:85</code> | Diagnostics ON only in dev builds. |
| <code>container</code> | constant | <code>src/index.jsx:58</code> | Mount the app into #root. |
| <code>isDev</code> | constant | <code>src/index.jsx:44</code> | Determine environment and set a sensible client-side log level. |
| <code>BootstrapAny</code> | typedef | <code>src/integrations/bootstrapRuntime.js:44</code> |  |
| <code>BootstrapDebugInfo</code> | typedef | <code>src/integrations/bootstrapRuntime.js:33</code> | Opaque information about how startup data reached the viewer. |
| <code>bootstrapDetect</code> | function | <code>src/integrations/bootstrapRuntime.js:299</code> | Detect the best available bootstrap mode. |
| <code>BootstrapDetectOptions</code> | typedef | <code>src/integrations/bootstrapRuntime.js:58</code> | Options controlling bootstrap diagnostics collection. |
| <code>consumeHostStart</code> | function | <code>src/integrations/bootstrapRuntime.js:260</code> | Read and clear the payload queued by window.ODV.start\(...\) . |
| <code>hostStartListeners</code> | constant | <code>src/integrations/bootstrapRuntime.js:66</code> | Callbacks of the app shell, told that a payload has been queued. |
| <code>makeDebugInfo</code> | function | <code>src/integrations/bootstrapRuntime.js:124</code> | Build the debug envelope returned to the app shell. |
| <code>ODV_BOOTSTRAP_MODES</code> | constant | <code>src/integrations/bootstrapRuntime.js:24</code> | Canonical bootstrap modes. |
| <code>ODVHostApi</code> | typedef | <code>src/integrations/bootstrapRuntime.js:51</code> | Host API shape exposed on window.ODV. |
| <code>bootstrapDetect~probeParent</code> | function | <code>src/integrations/bootstrapRuntime.js:312</code> |  |
| <code>bootstrapDetect~probeSessionToken</code> | function | <code>src/integrations/bootstrapRuntime.js:340</code> |  |
| <code>bootstrapDetect~probeSessionUrl</code> | function | <code>src/integrations/bootstrapRuntime.js:326</code> |  |
| <code>&lt;anonymous&gt;~api.start</code> | function | <code>src/integrations/bootstrapRuntime.js:85</code> | Queue a start payload. |
| <code>subscribeToHostStart</code> | function | <code>src/integrations/bootstrapRuntime.js:248</code> | Be told when the host calls window.ODV.start\(...\) . |
| <code>tryNormalizeBundle</code> | function | <code>src/integrations/bootstrapRuntime.js:101</code> | Try to normalize a candidate payload into a bundle with documents. |
| <code>applyIntegrationSettings</code> | function | <code>src/integrations/integrationSettings.js:197</code> | Read the settings of a newly loaded bundle and make them the current overlay. |
| <code>getEffectiveUserLogConfig</code> | function | <code>src/integrations/integrationSettings.js:227</code> | The print-log configuration to use: the site configuration with the current integration&#39;s values on top. |
| <code>getIntegrationSettings</code> | function | <code>src/integrations/integrationSettings.js:216</code> |  |
| <code>IntegrationSettings</code> | typedef | <code>src/integrations/integrationSettings.js:53</code> | The settings in effect for the current session. |
| <code>KNOWN_GROUPS</code> | constant | <code>src/integrations/integrationSettings.js:40</code> | Setting groups this module knows how to read. |
| <code>readRuntimeConfig</code> | function | <code>src/integrations/integrationSettings.js:68</code> | Safely read the runtime configuration from the page. |
| <code>readSettingsPolicy</code> | function | <code>src/integrations/integrationSettings.js:115</code> | Site policy for bundle-carried settings. |
| <code>resetIntegrationSettings</code> | function | <code>src/integrations/integrationSettings.js:211</code> | Forget any overlay. |
| <code>resolveSameOriginEndpoint</code> | function | <code>src/integrations/integrationSettings.js:94</code> | Resolve an endpoint against the document and return it only when it stays on the document&#39;s own origin. |
| <code>sanitizeIntegrationSettings</code> | function | <code>src/integrations/integrationSettings.js:135</code> | Reduce a bundle&#39;s integration.settings to the values the site allows and this module understands. |
| <code>TRUSTED_MODES</code> | constant | <code>src/integrations/integrationSettings.js:37</code> | Bootstrap modes whose bundle came from the viewer&#39;s own origin. |
| <code>UserLogOverride</code> | typedef | <code>src/integrations/integrationSettings.js:44</code> | The print-log values an integration may set. |
| <code>absUrl</code> | function | <code>src/integrations/normalizePortableBundle.js:174</code> | Resolve a file address against the page. |
| <code>DOCUMENT_EXTENSIONS</code> | constant | <code>src/integrations/normalizePortableBundle.js:189</code> | File types a host can name \(docs-src/integrations.md, &amp;quot;File References&amp;quot;\). |
| <code>extFromString</code> | function | <code>src/integrations/normalizePortableBundle.js:207</code> | Infer an extension from a URL or path without its query string or fragment. |
| <code>normalizeToPortableBundle</code> | function | <code>src/integrations/normalizePortableBundle.js:116</code> | Normalize many incoming shapes to a neutral PortableDocumentBundle v1. |
| <code>PortableBundleMetadataAliasMap</code> | typedef | <code>src/integrations/normalizePortableBundle.js:94</code> | Runtime-configurable mapping between semantic metadata aliases and metadata record identifiers used by a host-specific object-document payload. |
| <code>PortableDocumentBundle</code> | typedef | <code>src/integrations/normalizePortableBundle.js:85</code> | A portable bundle groups a session and an array of document entries. |
| <code>PortableDocumentEntry</code> | typedef | <code>src/integrations/normalizePortableBundle.js:73</code> | A single document entry containing one or more files. |
| <code>PortableDocumentFile</code> | typedef | <code>src/integrations/normalizePortableBundle.js:27</code> | A single file reference inside a document. |
| <code>PortableMetadataAliasDetail</code> | typedef | <code>src/integrations/normalizePortableBundle.js:54</code> | One resolved semantic alias derived from raw metadata records. |
| <code>PortableMetadataRecord</code> | typedef | <code>src/integrations/normalizePortableBundle.js:38</code> | A normalized raw metadata record attached to a document. |
| <code>PortableSession</code> | typedef | <code>src/integrations/normalizePortableBundle.js:20</code> | Session info stored on a bundle. |
| <code>spreadUnknown</code> | function | <code>src/integrations/normalizePortableBundle.js:264</code> | Preserve unknown own enumerable properties from host input while excluding keys that were already normalized explicitly. |
| <code>trailingExtension</code> | function | <code>src/integrations/normalizePortableBundle.js:192</code> |  |
| <code>announceThemeToAllowedOrigins</code> | function | <code>src/integrations/ompThemeBridge.js:181</code> | Announce a local \(user-initiated\) theme change to the embedded parent frame, once per allowed origin with that origin as the exact targetOrigin. |
| <code>isRevisionNewer</code> | function | <code>src/integrations/ompThemeBridge.js:86</code> | Order two revisions by their base-36 creation time, as OMP does. |
| <code>isThemeBridgeOriginAllowed</code> | function | <code>src/integrations/ompThemeBridge.js:66</code> | Check an event origin against the configured allow-list \(exact match only\). |
| <code>startOmpThemeBridge~onMessage</code> | function | <code>src/integrations/ompThemeBridge.js:111</code> |  |
| <code>parseThemeBridgeMessage</code> | function | <code>src/integrations/ompThemeBridge.js:41</code> | Validate an inbound postMessage payload. |
| <code>RemoteThemePreference</code> | typedef | <code>src/integrations/ompThemeBridge.js:27</code> | Remote theme preference received over the bridge. |
| <code>startOmpThemeBridge</code> | function | <code>src/integrations/ompThemeBridge.js:102</code> | Start listening for theme changes from allowed origins. |
| <code>b64DecodeUnicode</code> | function | <code>src/integrations/parentBridge.js:93</code> | Decode a base64-encoded Unicode string into text \(handles UTF-8\). |
| <code>getSameOriginOpener</code> | function | <code>src/integrations/parentBridge.js:52</code> | Try to obtain a same-origin opener window reference. |
| <code>getSameOriginParent</code> | function | <code>src/integrations/parentBridge.js:30</code> | Try to obtain a same-origin parent window reference. |
| <code>ParentBootstrapResult</code> | typedef | <code>src/integrations/parentBridge.js:15</code> | Result object when data is obtained from a same-origin parent. |
| <code>readFromOpener</code> | function | <code>src/integrations/parentBridge.js:173</code> | Attempt to read a bootstrap object from a same-origin opener. |
| <code>readFromParent</code> | function | <code>src/integrations/parentBridge.js:164</code> | Attempt to read a bootstrap object from a same-origin parent. |
| <code>readFromRelatedWindow</code> | function | <code>src/integrations/parentBridge.js:182</code> | Attempt to read a bootstrap object from a same-origin parent or opener. |
| <code>readFromWindow</code> | function | <code>src/integrations/parentBridge.js:112</code> | Attempt to read a bootstrap object from a same-origin related window. |
| <code>safeClone</code> | function | <code>src/integrations/parentBridge.js:74</code> | Perform a safe, structured clone of serializable data. |
| <code>b64DecodeUnicode</code> | function | <code>src/integrations/sessionToken.js:75</code> | Decode a Base64 string into a UTF-8 JavaScript string. |
| <code>MAX_B64_LEN</code> | constant | <code>src/integrations/sessionToken.js:34</code> | Upper bound for the Base64 token length \(~200 KB base64 ≈ 150 KB raw\). |
| <code>MAX_RAW_LEN</code> | constant | <code>src/integrations/sessionToken.js:36</code> | Upper bound for the decoded raw string length. |
| <code>normalizeBase64</code> | function | <code>src/integrations/sessionToken.js:54</code> | Normalize a Base64 string to a decodable form: Trim whitespace Convert URL-safe chars &#39;-&#39; → &#39;+&#39;, &#39;_&#39; → &#39;/&#39; Add &#39;=&#39; padding to reach a length divisible by 4 |
| <code>readFromSessionToken</code> | function | <code>src/integrations/sessionToken.js:104</code> | Read and decode a session payload from the URL query string. |
| <code>SessionTokenResult</code> | typedef | <code>src/integrations/sessionToken.js:38</code> | Session token read result. |
| <code>ALLOWED_PROTOCOLS</code> | constant | <code>src/integrations/sessionUrl.js:55</code> | Protocols a session URL may use. |
| <code>hasViewerOrigin</code> | function | <code>src/integrations/sessionUrl.js:63</code> | True when an absolute URL has the viewer&#39;s own origin. |
| <code>isReadableOrigin</code> | function | <code>src/integrations/sessionUrl.js:73</code> | True when the viewer may read a session from the URL: its own origin, or an http\(s\) origin that the site configuration lists. |
| <code>readFromSessionUrl</code> | function | <code>src/integrations/sessionUrl.js:148</code> | Read and fetch a session payload URL from the viewer query string. |
| <code>SessionUrlResult</code> | typedef | <code>src/integrations/sessionUrl.js:16</code> |  |
| <code>utf8ByteLength</code> | function | <code>src/integrations/sessionUrl.js:104</code> | UTF-8 byte length of a string, without allocating an encoded copy. |
| <code>parsePositiveInt</code> | function | <code>src/integrations/urlParams.js:64</code> | Parse a positive integer from a string. |
| <code>pick</code> | function | <code>src/integrations/urlParams.js:51</code> | Pick the first non-empty value among a list of candidate query keys. |
| <code>readFromUrlParams</code> | function | <code>src/integrations/urlParams.js:83</code> | Reads common query params used by the demo and other hosts. |
| <code>UrlParamsData</code> | typedef | <code>src/integrations/urlParams.js:32</code> |  |
| <code>UrlParamsResult</code> | typedef | <code>src/integrations/urlParams.js:39</code> |  |
| <code>circularReplacer</code> | function | <code>src/logging/systemLogger.js:196</code> | Create a JSON replacer that: prevents circular references leaves values otherwise intact |
| <code>LogController#debug</code> | member | <code>src/logging/systemLogger.js:456</code> |  |
| <code>LogController#disableBackendLogging</code> | member | <code>src/logging/systemLogger.js:404</code> | Disable backend forwarding after a non-recoverable configuration/runtime failure. |
| <code>LogController#error</code> | member | <code>src/logging/systemLogger.js:465</code> |  |
| <code>LogController#info</code> | member | <code>src/logging/systemLogger.js:459</code> |  |
| <code>isPlaceholderToken</code> | function | <code>src/logging/systemLogger.js:213</code> | Detect tokens that are clearly placeholders or left unset. |
| <code>levelGte</code> | function | <code>src/logging/systemLogger.js:186</code> | Compare two log levels \(is a &amp;gt;= b ?\). |
| <code>LogController#log</code> | member | <code>src/logging/systemLogger.js:377</code> | Log a message with a given level and optional context. |
| <code>LOG_LEVELS</code> | constant | <code>src/logging/systemLogger.js:44</code> | Valid log levels in ascending verbosity. |
| <code>LogController</code> | class | <code>src/logging/systemLogger.js:243</code> | LogController — small facade around console + optional HTTP forwarding. |
| <code>logger</code> | constant | <code>src/logging/systemLogger.js:469</code> | Export a singleton instance \(sufficient for app usage\). |
| <code>LogLevel</code> | typedef | <code>src/logging/systemLogger.js:41</code> |  |
| <code>NOOP</code> | function | <code>src/logging/systemLogger.js:47</code> | No-op function used when we want to swallow calls cleanly. |
| <code>normalizeLevel</code> | function | <code>src/logging/systemLogger.js:175</code> | Normalize and validate a log level. |
| <code>readMeta</code> | function | <code>src/logging/systemLogger.js:54</code> | Resolve a string from a meta tag \(SSR-safe\). |
| <code>readMetaBool</code> | function | <code>src/logging/systemLogger.js:69</code> | Resolve a boolean from a meta tag content. |
| <code>readRuntimeConfig</code> | function | <code>src/logging/systemLogger.js:81</code> | Resolve a runtime config snapshot from runtime globals \(SSR-safe\). |
| <code>resolveAuthToken</code> | function | <code>src/logging/systemLogger.js:146</code> | Resolve the shared auth token used for posting to /log. |
| <code>resolveBackendUrl</code> | function | <code>src/logging/systemLogger.js:115</code> | Resolve a candidate backend URL using precedence rules and make it absolute relative to document.baseURI \(SSR-safe\). |
| <code>resolveEnabledOverride</code> | function | <code>src/logging/systemLogger.js:163</code> | Resolve an explicit &amp;quot;enabled&amp;quot; boolean if one exists. |
| <code>LogController#sendLogToBackend</code> | member | <code>src/logging/systemLogger.js:422</code> | Attempt to POST the log to the backend, with simple linear retries. |
| <code>LogController#setAuthToken</code> | member | <code>src/logging/systemLogger.js:350</code> | Update/replace the auth token used in &#39;x-log-token&#39;. |
| <code>LogController#setBackendUrl</code> | member | <code>src/logging/systemLogger.js:299</code> | Set the backend ingestion URL \(absolute or relative\). |
| <code>LogController#setHttpTimeout</code> | member | <code>src/logging/systemLogger.js:341</code> | Set axios timeout \(ms\) for backend posts. |
| <code>LogController#setLogLevel</code> | member | <code>src/logging/systemLogger.js:313</code> | Set the current log level. |
| <code>LogController#setLogToBackend</code> | member | <code>src/logging/systemLogger.js:286</code> | Enable/disable HTTP forwarding at runtime. |
| <code>LogController#setRetryInterval</code> | member | <code>src/logging/systemLogger.js:332</code> | Set retry interval \(ms\) for backend forwarding. |
| <code>LogController#setRetryLimit</code> | member | <code>src/logging/systemLogger.js:323</code> | Set retry limit for backend forwarding. |
| <code>shouldEnableBackendLogging</code> | function | <code>src/logging/systemLogger.js:234</code> | Decide whether backend log forwarding may be enabled. |
| <code>LogController#shouldLog</code> | member | <code>src/logging/systemLogger.js:363</code> | Internal: should this level be logged at all \(console or backend\)? |
| <code>LogController#warn</code> | member | <code>src/logging/systemLogger.js:462</code> |  |
| <code>__DEV__</code> | constant | <code>src/logging/userLogger.js:68</code> | True when running in dev \(for debug logging only\). |
| <code>UserLogController#_captureCookieFingerprint</code> | function | <code>src/logging/userLogger.js:184</code> | Internal: hash document.cookie once \(non-blocking\). |
| <code>abToBase64</code> | function | <code>src/logging/userLogger.js:126</code> | Base64 from ArrayBuffer \(for cookie fingerprint\). |
| <code>BootContext</code> | typedef | <code>src/logging/userLogger.js:42</code> |  |
| <code>debug</code> | function | <code>src/logging/userLogger.js:71</code> | Dev-only logger. |
| <code>getRuntimeConfig</code> | function | <code>src/logging/userLogger.js:80</code> | Safely read runtime config from window. |
| <code>UserLogController#initContext</code> | function | <code>src/logging/userLogger.js:176</code> | Initialize context near iframe/viewer creation. |
| <code>isSameOrigin</code> | function | <code>src/logging/userLogger.js:100</code> | Determine if the target URL is same-origin with current document. |
| <code>nonEmptyString</code> | function | <code>src/logging/userLogger.js:119</code> | Trimmed non-empty string, or null. |
| <code>PrintLogPayload</code> | typedef | <code>src/logging/userLogger.js:48</code> |  |
| <code>UserLogController#setUserResolver</code> | function | <code>src/logging/userLogger.js:158</code> | Optional identity resolver supplied by host app. |
| <code>UserLogController#setViewerVersion</code> | function | <code>src/logging/userLogger.js:166</code> | Optional viewer version to add in meta.viewerVersion. |
| <code>sha256Base64</code> | function | <code>src/logging/userLogger.js:136</code> | Async SHA-256 of a string → &amp;quot;sha256- &amp;quot; \(or null\). |
| <code>UserLogController#submitPrint</code> | function | <code>src/logging/userLogger.js:205</code> | Submit a &amp;quot;print&amp;quot; user-log event. |
| <code>toAbsoluteUrl</code> | function | <code>src/logging/userLogger.js:91</code> | Make absolute using document.baseURI when available. |
| <code>tzOffset</code> | function | <code>src/logging/userLogger.js:109</code> | Return timezone offset as &amp;quot;+HH:MM&amp;quot; or &amp;quot;-HH:MM&amp;quot;. |
| <code>UserIdentity</code> | typedef | <code>src/logging/userLogger.js:36</code> |  |
| <code>userLog</code> | constant | <code>src/logging/userLogger.js:325</code> | Export singleton instance. |
| <code>module.exports</code> | function | <code>src/manual-page/ManualPage.jsx:67</code> |  |
| <code>readUrlFragment</code> | function | <code>src/manual-page/ManualPage.jsx:35</code> |  |
| <code>syncUrlFragment</code> | function | <code>src/manual-page/ManualPage.jsx:50</code> | Put the section being read into the URL fragment without adding a history entry. |
| <code>mountManualPage</code> | function | <code>src/manual-page/mountManualPage.jsx:22</code> |  |
| <code>OcrAssetManifest</code> | typedef | <code>src/ocr/assetUrls.js:16</code> |  |
| <code>OcrAssetUrls</code> | typedef | <code>src/ocr/assetUrls.js:25</code> |  |
| <code>readOcrAssetManifest</code> | function | <code>src/ocr/assetUrls.js:39</code> | The manifest the build generated, or null when it is unusable. |
| <code>resolveOcrAssetUrls</code> | function | <code>src/ocr/assetUrls.js:60</code> | Turn the dist-relative manifest paths into absolute URLs. |
| <code>delay</code> | function | <code>src/ocr/benchmark.js:389</code> |  |
| <code>downscaleOcrImage</code> | function | <code>src/ocr/benchmark.js:345</code> | Downscale a page image for a scale scenario: decode, draw at the smaller size, encode as PNG. |
| <code>expandOcrBenchmarkWorkerCounts</code> | function | <code>src/ocr/benchmark.js:137</code> | The worker counts a configured list stands for on this client: explicit counts as they are, 0 as every count from one up to the cores minus one \(bounded by MAX_OCR_WORKER_COUNT, a... |
| <code>integerIn</code> | function | <code>src/ocr/benchmark.js:82</code> |  |
| <code>LAG_SAMPLE_MS</code> | constant | <code>src/ocr/benchmark.js:58</code> | Period of the main-thread lag sampler \(ms\): short enough to see a stalled frame, cheap enough to leave the result alone. |
| <code>LAG_STALL_MS</code> | constant | <code>src/ocr/benchmark.js:60</code> | A lag sample above this counts as a stall the user would notice. |
| <code>runScenario~mainThread</code> | member | <code>src/ocr/benchmark.js:456</code> | Assigned in the finally below. |
| <code>normalizeOcrBenchmarkConfig</code> | function | <code>src/ocr/benchmark.js:94</code> | Read ocr.benchmark with every value bounded; an unusable list falls back to its default. |
| <code>OCR_BENCHMARK_DEFAULTS</code> | constant | <code>src/ocr/benchmark.js:42</code> | Defaults of ocr.benchmark beyond the switch. |
| <code>OcrBenchmarkConfig</code> | typedef | <code>src/ocr/benchmark.js:62</code> |  |
| <code>OcrBenchmarkScenario</code> | typedef | <code>src/ocr/benchmark.js:166</code> |  |
| <code>planOcrBenchmarkScenarios</code> | function | <code>src/ocr/benchmark.js:188</code> | The scenarios a configuration stands for: the worker counts with the languages the engine loads and the full image, then \(with one worker\) the single-language variant when more th... |
| <code>resolveOcrBenchmarkLanguages</code> | function | <code>src/ocr/benchmark.js:161</code> | The languages the engine will load for a configuration: the configured codes \(form checked by getOcrLanguages\) less the ones with no model, as setup.js resolves them, and the defa... |
| <code>runConcurrently</code> | function | <code>src/ocr/benchmark.js:417</code> | Run worker over items with at most concurrency in flight, in order of start. |
| <code>runOcrBenchmark</code> | function | <code>src/ocr/benchmark.js:565</code> | Run the OCR benchmark over the loaded document and save the result. |
| <code>runScenario</code> | function | <code>src/ocr/benchmark.js:445</code> | Recognise the sampled pages once on a fresh engine pool and measure it. |
| <code>selectOcrBenchmarkPages</code> | function | <code>src/ocr/benchmark.js:215</code> | The pages to recognise: loaded pages the OCR queue would recognise \(not skipped by classifyPageSource\), sampled evenly over the document \(or the first ones\), at most pageLimit . |
| <code>startMainThreadLagSampler</code> | function | <code>src/ocr/benchmark.js:269</code> | Sample the main thread&#39;s event-loop lag while a scenario runs: a timer asked for every LAG_SAMPLE_MS, and how late each tick came. |
| <code>summarizeDurations</code> | function | <code>src/ocr/benchmark.js:242</code> | Summary statistics of a list of durations. |
| <code>usedHeapMiB</code> | function | <code>src/ocr/benchmark.js:332</code> |  |
| <code>withTimeout</code> | function | <code>src/ocr/benchmark.js:373</code> |  |
| <code>BOOSTED</code> | member | <code>src/ocr/boost.js:50</code> | The climb ended; the level found applies until the next input. |
| <code>CAUTIOUS</code> | member | <code>src/ocr/boost.js:46</code> | The cautious count applies. |
| <code>createOcrBoostController</code> | function | <code>src/ocr/boost.js:127</code> |  |
| <code>DEFAULT_OCR_BOOST_SLOWDOWN_FRACTION</code> | constant | <code>src/ocr/boost.js:41</code> | How much longer the reference recognition may take before the climb stops \(a quarter\). |
| <code>createOcrBoostController~endedBy</code> | member | <code>src/ocr/boost.js:153</code> | The reason of the disengage that ended the last boosted state. |
| <code>createOcrBoostController~levelBelow</code> | function | <code>src/ocr/boost.js:177</code> | The level below level in the plan, or the cautious count. |
| <code>NO_ROOM</code> | member | <code>src/ocr/boost.js:60</code> | Fewer pages were waiting than the next level&#39;s engines could take. |
| <code>OCR_BOOST_STATE</code> | constant | <code>src/ocr/boost.js:44</code> | The states of the control \(see inspect \). |
| <code>OCR_BOOST_STEPS</code> | constant | <code>src/ocr/boost.js:38</code> | Steps of the climb from the starting level to the maximum. |
| <code>OCR_BOOST_STOP</code> | constant | <code>src/ocr/boost.js:54</code> | Why a climb ended \( stop of inspect \). |
| <code>OcrBoostController</code> | typedef | <code>src/ocr/boost.js:98</code> |  |
| <code>OcrBoostProbe</code> | typedef | <code>src/ocr/boost.js:91</code> |  |
| <code>planOcrBoostLevels</code> | function | <code>src/ocr/boost.js:76</code> | The levels of the climb, in order, above the cautious count. |
| <code>PROBE_FAILED</code> | member | <code>src/ocr/boost.js:62</code> | The reference page could not be recognised at a level, or at the cautious count. |
| <code>RISING</code> | member | <code>src/ocr/boost.js:48</code> | Climbing: a level has been applied and its probe is under way. |
| <code>createOcrBoostController~settledLevel</code> | member | <code>src/ocr/boost.js:149</code> | The level a climb settled at; the next climb starts there. |
| <code>SLOW</code> | member | <code>src/ocr/boost.js:58</code> | A level&#39;s reference recognition was too slow: the level before is kept. |
| <code>createOcrBoostController~stop</code> | member | <code>src/ocr/boost.js:151</code> | Why the last climb ended \(OCR_BOOST_STOP\); null while one runs or was cut short. |
| <code>TOP</code> | member | <code>src/ocr/boost.js:56</code> | Every level was fine: the climb reached the maximum. |
| <code>ASSUMED_DEVICE_MEMORY_GIB</code> | constant | <code>src/ocr/boostBenchmark.js:118</code> | Device memory assumed for a browser that does not report it \(Firefox, Safari\), in GiB. |
| <code>BOOST_ABORT_REASON</code> | constant | <code>src/ocr/boostBenchmark.js:129</code> | Reasons a scenario stopped part-way. |
| <code>BOOST_MAX_WORKER_COUNT</code> | constant | <code>src/ocr/boostBenchmark.js:97</code> | Most workers a boost scenario may ask for. |
| <code>BOOST_SKIP_REASON</code> | constant | <code>src/ocr/boostBenchmark.js:123</code> | Reasons a scenario did not run; kept in the result so the gap in the curve is explained. |
| <code>borrowedModules</code> | member | <code>src/ocr/boostBenchmark.js:46</code> | Memoised result of loadOcrBoostDependencies\(\). |
| <code>createBoostEnginePool</code> | function | <code>src/ocr/boostBenchmark.js:361</code> | A pool of OCR engines for one boost scenario: every engine created and started up front, in parallel, one lane of the page loop per engine. |
| <code>delay</code> | function | <code>src/ocr/boostBenchmark.js:331</code> |  |
| <code>describeOcrBoostCapacity</code> | function | <code>src/ocr/boostBenchmark.js:222</code> | What this client can hold, as the skip rules read it. |
| <code>engineRecognize</code> | function | <code>src/ocr/boostBenchmark.js:629</code> | Recognise on a lane&#39;s engine. |
| <code>fractionIn</code> | function | <code>src/ocr/boostBenchmark.js:166</code> |  |
| <code>HEAP_ABORT_FRACTION</code> | constant | <code>src/ocr/boostBenchmark.js:120</code> | A used JS heap above this share of jsHeapSizeLimit ends the scenario before the page heap does. |
| <code>integerIn</code> | function | <code>src/ocr/boostBenchmark.js:153</code> |  |
| <code>judgeOcrBoostScenario</code> | function | <code>src/ocr/boostBenchmark.js:251</code> | Whether a worker count may run on this client, and why not when it may not. |
| <code>loadOcrBoostDependencies</code> | function | <code>src/ocr/boostBenchmark.js:73</code> | The measuring helpers of benchmark.js \(reused rather than reimplemented, so both benchmarks report the same statistics the same way\) and the engine pieces a scenario is built from... |
| <code>runBoostScenario~mainThread</code> | member | <code>src/ocr/boostBenchmark.js:498</code> | Filled in the finally, so an abort stops the sampler too. |
| <code>normalizeOcrBoostBenchmarkConfig</code> | function | <code>src/ocr/boostBenchmark.js:181</code> | Read ocr.boostBenchmark with every value bounded, as normalizeOcrBenchmarkConfig does for ocr.benchmark : a non-numeric or out-of-range entry is dropped, and a list left with noth... |
| <code>OCR_BOOST_BENCHMARK_DEFAULTS</code> | constant | <code>src/ocr/boostBenchmark.js:100</code> | Defaults of ocr.boostBenchmark beyond the switch. |
| <code>OcrBoostBenchmarkConfig</code> | typedef | <code>src/ocr/boostBenchmark.js:134</code> |  |
| <code>OcrBoostCapacity</code> | typedef | <code>src/ocr/boostBenchmark.js:203</code> |  |
| <code>readJsHeap</code> | function | <code>src/ocr/boostBenchmark.js:285</code> | The page&#39;s JS heap where the browser exposes it \( performance.memory , Chromium only\). |
| <code>runBoostScenario</code> | function | <code>src/ocr/boostBenchmark.js:475</code> | Recognise the sampled pages once on a fresh pool of scenario.workerCount engines and measure it. |
| <code>runInLanes</code> | function | <code>src/ocr/boostBenchmark.js:443</code> | Run worker over items , one lane per engine, each lane pulling the next item from a shared cursor. |
| <code>runOcrBoostBenchmark</code> | function | <code>src/ocr/boostBenchmark.js:657</code> | Run the OCR boost benchmark over the loaded document: one scenario per configured worker count, each on its own pool of that many engines, with the counts this client cannot hold... |
| <code>startAll</code> | function | <code>src/ocr/boostBenchmark.js:408</code> | Start every engine at once and time it. |
| <code>terminateAll</code> | function | <code>src/ocr/boostBenchmark.js:424</code> | Stop every engine; returns how many were asked to stop. |
| <code>withTimeout</code> | function | <code>src/ocr/boostBenchmark.js:305</code> |  |
| <code>assessPdfTextLayer</code> | function | <code>src/ocr/classify.js:93</code> | Judge the text pdf.js extracted from one page. |
| <code>classifyPageSource</code> | function | <code>src/ocr/classify.js:63</code> |  |
| <code>FAILED_PAGE</code> | member | <code>src/ocr/classify.js:33</code> | The page failed to load; there is no image to recognise. |
| <code>maxPrivateUseShare</code> | member | <code>src/ocr/classify.js:56</code> | Above this share of private-use or replacement characters the layer is garbled. |
| <code>minCharacters</code> | member | <code>src/ocr/classify.js:52</code> | Fewer visible characters than this counts as an empty layer: page numbers, a stray header, or a short stamp on an otherwise scanned page. |
| <code>minLetterShare</code> | member | <code>src/ocr/classify.js:54</code> | Below this share of letters and digits among visible characters the layer is garbled. |
| <code>OCR_PAGE_DECISION</code> | constant | <code>src/ocr/classify.js:14</code> | Decides, per page, whether OCR is worth running. |
| <code>PDF_TEXT_LAYER_THRESHOLDS</code> | constant | <code>src/ocr/classify.js:46</code> | Thresholds of assessPdfTextLayer; exported so the documentation and tests state the same numbers. |
| <code>PdfTextLayerAssessment</code> | typedef | <code>src/ocr/classify.js:77</code> |  |
| <code>PROBE_TEXT</code> | member | <code>src/ocr/classify.js:18</code> | PDF: read the text layer first, recognise only when it is not usable. |
| <code>RASTER_EXTENSIONS</code> | constant | <code>src/ocr/classify.js:43</code> | The image formats the viewer rasterises \(utils/documentLoadingConfig.js isRasterImageExtension\). |
| <code>RECOGNITION_OFF</code> | member | <code>src/ocr/classify.js:39</code> | Nothing is recognised in this session \( pdfTextLayer.enabled with ocr.enabled off\) and the page has no usable text of its own: a raster page, or a PDF page whose text layer is emp... |
| <code>RECOGNIZE</code> | member | <code>src/ocr/classify.js:16</code> | Pixels only: recognise. |
| <code>SKIP</code> | member | <code>src/ocr/classify.js:20</code> | Not a page OCR can work on. |
| <code>TEXT_LAYER</code> | member | <code>src/ocr/classify.js:29</code> | The PDF page has a usable text layer that could not be placed as words \(none of its text is upright, or the page has no size\); the viewer&#39;s own text wins. |
| <code>UNSUPPORTED</code> | member | <code>src/ocr/classify.js:31</code> | A format the viewer does not rasterise into a page image. |
| <code>DETECTABLE_LANGUAGES</code> | constant | <code>src/ocr/detectLanguage.js:67</code> | The languages the guess knows function words for \(ISO 639-1\). |
| <code>detectTextLanguage</code> | function | <code>src/ocr/detectLanguage.js:86</code> |  |
| <code>DISTINCTIVE_LETTERS</code> | constant | <code>src/ocr/detectLanguage.js:53</code> | Letters that point at a language more than at its neighbours. |
| <code>FUNCTION_WORDS</code> | constant | <code>src/ocr/detectLanguage.js:40</code> | Common function words per language \(ISO 639-1\), lower case. |
| <code>LETTER_SCORE</code> | constant | <code>src/ocr/detectLanguage.js:31</code> | Score a distinctive letter adds, and the most such letters that count. |
| <code>MIN_HITS</code> | constant | <code>src/ocr/detectLanguage.js:27</code> | Fewest function-word hits the winning language needs. |
| <code>RUNNER_UP_RATIO</code> | constant | <code>src/ocr/detectLanguage.js:29</code> | The winner must have at least this many times the runner-up&#39;s score. |
| <code>TextLanguageGuess</code> | typedef | <code>src/ocr/detectLanguage.js:71</code> |  |
| <code>ASSETS</code> | member | <code>src/ocr/engine.js:59</code> | The worker script, engine core or a language model could not be loaded. |
| <code>classifyOcrStartupError</code> | function | <code>src/ocr/engine.js:103</code> | Classify a start-up error by its message. |
| <code>createOcrEngine</code> | function | <code>src/ocr/engine.js:175</code> | Create an engine for the given languages and asset URLs. |
| <code>CSP</code> | member | <code>src/ocr/engine.js:57</code> | WebAssembly compilation refused: the site CSP lacks &#39;wasm-unsafe-eval&#39; in script-src. |
| <code>DEFAULT_OCR_START_TIMEOUT_MS</code> | constant | <code>src/ocr/engine.js:67</code> | Default bound on worker start-up \(core and models are a few MB; a stalled start stays silent otherwise\). |
| <code>defaultNow</code> | function | <code>src/ocr/engine.js:138</code> |  |
| <code>EMPTY_WASM_MODULE</code> | constant | <code>src/ocr/engine.js:84</code> | The smallest valid WebAssembly module: magic number and version, nothing else. |
| <code>flattenOcrWords</code> | function | <code>src/ocr/engine.js:117</code> | Flatten tesseract.js&#39; block tree into one word list with page-pixel boxes. |
| <code>OCR_PAGE_SEGMENTATION_MODE</code> | constant | <code>src/ocr/engine.js:75</code> | Tesseract page segmentation mode every worker starts with: 3 = fully automatic page segmentation without orientation and script detection \(the mode the tesseract command line uses... |
| <code>OCR_STARTUP_FAILURE</code> | constant | <code>src/ocr/engine.js:55</code> | Why the engine could not start \(see classifyOcrStartupError\). |
| <code>OcrEngine</code> | typedef | <code>src/ocr/engine.js:147</code> |  |
| <code>probeWebAssemblyCompilation</code> | function | <code>src/ocr/engine.js:91</code> | Throw the browser&#39;s own error when WebAssembly modules cannot be compiled on this page, which under a Content-Security-Policy without &#39;wasm-unsafe-eval&#39; is a CompileError that nam... |
| <code>TIMEOUT</code> | member | <code>src/ocr/engine.js:61</code> | The worker gave no answer within the start timeout. |
| <code>toError</code> | function | <code>src/ocr/engine.js:143</code> |  |
| <code>UNKNOWN</code> | member | <code>src/ocr/engine.js:63</code> | Anything else. |
| <code>createOcrEnginePool~acquire</code> | function | <code>src/ocr/enginePool.js:128</code> |  |
| <code>createOcrEnginePool</code> | function | <code>src/ocr/enginePool.js:72</code> |  |
| <code>createOcrEnginePool~drop</code> | function | <code>src/ocr/enginePool.js:197</code> | Terminate one engine and forget it; the next acquisition creates a fresh one in its place. |
| <code>createOcrEnginePool~dropUnstartable</code> | function | <code>src/ocr/enginePool.js:151</code> | An engine could not start in a pool that has worked. |
| <code>createOcrEnginePool~firstFailure</code> | function | <code>src/ocr/enginePool.js:100</code> | The failure that ends OCR for the session: an engine&#39;s, while none has ever started; or, in a pool that has worked, the last of several in a row that each left it without an engin... |
| <code>OCR_ENGINE_BARREN_STARTS</code> | constant | <code>src/ocr/enginePool.js:42</code> | Start-up failures in a row, each leaving the pool without an engine, after which a pool that has worked gives OCR up for the session after all. |
| <code>OcrEnginePool</code> | typedef | <code>src/ocr/enginePool.js:47</code> |  |
| <code>createOcrEnginePool~shrink</code> | function | <code>src/ocr/enginePool.js:179</code> | Terminate idle engines above the ceiling, newest first; the busy ones go as they finish. |
| <code>createOcrEnginePool~takeIdle</code> | function | <code>src/ocr/enginePool.js:116</code> | A free entry now, a new one while under the limit, else null. |
| <code>TERMINATED_MESSAGE</code> | constant | <code>src/ocr/enginePool.js:45</code> | Rejection for callers waiting on a free engine when the pool is terminated. |
| <code>createOcrImagePreparer~armReplyTimer</code> | function | <code>src/ocr/imagePreparer.js:133</code> | Start the reply clock for the oldest pending request; nothing pending clears it. |
| <code>createOcrImagePreparer</code> | function | <code>src/ocr/imagePreparer.js:75</code> |  |
| <code>disposeOcrImagePreparer</code> | function | <code>src/ocr/imagePreparer.js:280</code> | End the shared preparer&#39;s worker \(useOcrTextLayers.js on unmount\); the next use makes a new one. |
| <code>getOcrImagePreparer</code> | function | <code>src/ocr/imagePreparer.js:274</code> | The viewer&#39;s one preparer, created on first use \(prepareImage.js, the benchmarks\). |
| <code>OCR_IMAGE_PREPARER_IDLE_MS</code> | constant | <code>src/ocr/imagePreparer.js:43</code> | Idle time after which the preparation worker is terminated \(restarted by the next page\). |
| <code>OCR_IMAGE_PREPARER_MAX_FAILURES</code> | constant | <code>src/ocr/imagePreparer.js:45</code> | Worker failures after which the session prepares on the main thread only. |
| <code>OCR_IMAGE_PREPARER_REQUEST_TIMEOUT_MS</code> | constant | <code>src/ocr/imagePreparer.js:52</code> | Longest wait for one reply before the worker counts as failed. |
| <code>OcrImagePreparer</code> | typedef | <code>src/ocr/imagePreparer.js:54</code> |  |
| <code>createOcrImagePreparer~redoPendingOnMainThread</code> | function | <code>src/ocr/imagePreparer.js:153</code> | Finish every pending request on the main thread \(the worker is gone or going\). |
| <code>createOcrImagePreparer~replyTimer</code> | member | <code>src/ocr/imagePreparer.js:97</code> | The reply clock of the oldest pending request \(the one the worker is on\); null when none is pending. |
| <code>createOcrImagePreparer~takePending</code> | function | <code>src/ocr/imagePreparer.js:144</code> | Take a request out of the map; the reply clock restarts for the next oldest, or stops. |
| <code>KNOWN_OCR_LANGUAGES</code> | constant | <code>src/ocr/languages.js:13</code> | Every language code tesseract.js lists a model for \(lower-case, e.g. |
| <code>partitionOcrLanguages</code> | function | <code>src/ocr/languages.js:21</code> | Split codes into those tesseract.js knows a model for and the rest. |
| <code>createEventLoopYield</code> | function | <code>src/ocr/lineRemoval.js:248</code> | Build the function that hands control back to the event loop between bands. |
| <code>removeRulingLines</code> | function | <code>src/ocr/lineRemoval.js:230</code> | Remove the ruling lines of an ImageData-like object in place, synchronously. |
| <code>removeRulingLinesAsync</code> | function | <code>src/ocr/lineRemoval.js:283</code> | Remove the ruling lines of an ImageData-like object in place, yielding to the event loop between bands of rows. |
| <code>RULING_LINE_BAND_ROWS</code> | constant | <code>src/ocr/lineRemoval.js:47</code> | Rows between two yields of the generator. |
| <code>RULING_LINE_DARK_LUMA</code> | constant | <code>src/ocr/lineRemoval.js:37</code> | Dark pixels below this luma \(0..255\) count as ink. |
| <code>RULING_LINE_DILATE_PX</code> | constant | <code>src/ocr/lineRemoval.js:45</code> | Pixels painted white around every line pixel. |
| <code>RULING_LINE_MIN_ASPECT</code> | constant | <code>src/ocr/lineRemoval.js:43</code> | A run is a line only when its length is at least this many times its thinnest thickness. |
| <code>RULING_LINE_MIN_RUN_FLOOR_PX</code> | constant | <code>src/ocr/lineRemoval.js:41</code> | Floor for the minimum run length, so a tiny image never takes glyph strokes for lines. |
| <code>RULING_LINE_MIN_RUN_SHARE</code> | constant | <code>src/ocr/lineRemoval.js:39</code> | Minimum run length as a share of the page&#39;s longer side: 0.2 inch on an 11.7 inch \(A4\) side. |
| <code>rulingLineMinRunPx</code> | function | <code>src/ocr/lineRemoval.js:58</code> | The minimum run length \(px\) for a page of the given size. |
| <code>RulingLineRemovalOptions</code> | typedef | <code>src/ocr/lineRemoval.js:63</code> |  |
| <code>rulingLineRemovalSteps</code> | function | <code>src/ocr/lineRemoval.js:130</code> | Remove the ruling lines of an RGBA image in place, as a generator: each next\(\) processes one band of rows and the final value is the number of pixels painted white \(0 when the pag... |
| <code>THICKNESS_SAMPLES</code> | constant | <code>src/ocr/lineRemoval.js:49</code> | Positions along a run at which its thickness is sampled. |
| <code>thinnestHorizontal</code> | function | <code>src/ocr/lineRemoval.js:83</code> | Thinnest thickness of a horizontal run \(dark rows through it\) sampled along its length. |
| <code>thinnestVertical</code> | function | <code>src/ocr/lineRemoval.js:106</code> | Thinnest thickness of a vertical run \(dark columns through it\) sampled along its length. |
| <code>yieldToEventLoop</code> | constant | <code>src/ocr/lineRemoval.js:272</code> | The default yield between bands \(see createEventLoopYield\). |
| <code>createPdfTextProber~close</code> | function | <code>src/ocr/pdfTextProbe.js:81</code> | Close a document now, whatever reads it. |
| <code>createPdfTextProber</code> | function | <code>src/ocr/pdfTextProbe.js:68</code> |  |
| <code>DEFAULT_OPEN_PDF_DOCUMENTS</code> | constant | <code>src/ocr/pdfTextProbe.js:29</code> | Open pdf.js documents kept for neighbouring pages before the least recently used idle one is closed. |
| <code>defaultGetDocument</code> | function | <code>src/ocr/pdfTextProbe.js:37</code> | pdf.js loading task for a copy of the bytes \(pdf.js takes ownership of the buffer it is given\). |
| <code>createPdfTextProber~holdDocument</code> | function | <code>src/ocr/pdfTextProbe.js:101</code> | The document&#39;s entry, opened if need be, with one more probe reading it. |
| <code>createPdfTextProber~open</code> | constant | <code>src/ocr/pdfTextProbe.js:78</code> | users : probes reading the document now; the bound leaves it open while there are any. |
| <code>PdfTextProber</code> | typedef | <code>src/ocr/pdfTextProbe.js:48</code> |  |
| <code>createPdfTextProber~probeDocument</code> | function | <code>src/ocr/pdfTextProbe.js:152</code> |  |
| <code>createPdfTextProber~releaseDocument</code> | function | <code>src/ocr/pdfTextProbe.js:142</code> | One probe has stopped reading the document. |
| <code>createPdfTextProber~trim</code> | function | <code>src/ocr/pdfTextProbe.js:92</code> | Close the least recently used idle documents above the bound; the ones in use stay. |
| <code>multiplyTransforms</code> | function | <code>src/ocr/pdfTextWords.js:81</code> | pdf.js Util.transform : the product of two affine matrices \[a, b, c, d, e, f\]. |
| <code>PDF_TEXT_DEFAULT_ASCENT</code> | constant | <code>src/ocr/pdfTextWords.js:40</code> | pdf.js&#39;s own fallbacks for a font without metrics \(TextLayer: ascent 0.8, descent -0.2\). |
| <code>pdfTextAdvanceWeight</code> | function | <code>src/ocr/pdfTextWords.js:66</code> | Rough advance of a character relative to a typical lowercase letter, used to share an item&#39;s width among its characters. |
| <code>pdfTextLayerWords</code> | function | <code>src/ocr/pdfTextWords.js:124</code> |  |
| <code>pdfTextLayerWords~pending</code> | member | <code>src/ocr/pdfTextWords.js:135</code> | The word under construction, which the next item may continue. |
| <code>placeItem</code> | function | <code>src/ocr/pdfTextWords.js:103</code> | Where an upright item lies in the viewport, or null when it gets no box. |
| <code>pdfTextLayerWords~previous</code> | member | <code>src/ocr/pdfTextWords.js:133</code> | The last placed item&#39;s end, for the seam test. |
| <code>SEAM_GAP_EM</code> | constant | <code>src/ocr/pdfTextWords.js:51</code> | An item continues the previous one&#39;s word when it starts within this share of the font height after the previous item&#39;s end \(pdf.js writes a space into the string, or a separate s... |
| <code>UPRIGHT_TOLERANCE</code> | constant | <code>src/ocr/pdfTextWords.js:44</code> | Baselines turned by more than this \(radians\) from the viewport&#39;s x axis get no boxes. |
| <code>prepareOcrImage</code> | function | <code>src/ocr/prepareImage.js:36</code> |  |
| <code>canPrepareImagesHere</code> | function | <code>src/ocr/prepareImageCore.js:82</code> | True when this scope can run the copy step at all \(a decoder and a canvas\). |
| <code>CLEANED_IMAGE_TYPE</code> | constant | <code>src/ocr/prepareImageCore.js:49</code> | The copy is encoded losslessly: a JPEG round trip would add its own artefacts. |
| <code>defaultCreateCanvas</code> | function | <code>src/ocr/prepareImageCore.js:70</code> | An OffscreenCanvas where the scope has one \(every worker that has a canvas at all, and the main thread of current browsers\), else a canvas element on the main thread, else nothing. |
| <code>defaultDecode</code> | function | <code>src/ocr/prepareImageCore.js:57</code> |  |
| <code>encodeCanvas</code> | function | <code>src/ocr/prepareImageCore.js:101</code> |  |
| <code>OCR_LINE_REMOVAL_MAX_PIXELS</code> | constant | <code>src/ocr/prepareImageCore.js:54</code> | Pages with more pixels than this have no lines removed, which bounds the removal&#39;s peak memory. |
| <code>PreparedOcrImage</code> | typedef | <code>src/ocr/prepareImageCore.js:111</code> |  |
| <code>PrepareImageLog</code> | typedef | <code>src/ocr/prepareImageCore.js:119</code> |  |
| <code>prepareOcrImageCore</code> | function | <code>src/ocr/prepareImageCore.js:140</code> |  |
| <code>releaseCanvas</code> | function | <code>src/ocr/prepareImageCore.js:87</code> | Free the canvas backing store. |
| <code>createLogCollector</code> | function | <code>src/ocr/prepareWorker.js:39</code> | Collects the core&#39;s log lines for the reply. |
| <code>handlePrepareRequest</code> | function | <code>src/ocr/prepareWorker.js:52</code> |  |
| <code>createOcrQueue~abortJob</code> | function | <code>src/ocr/queue.js:200</code> | Abort one job&#39;s recognition: its worker on a pool, the engine as a whole otherwise. |
| <code>createOcrQueue</code> | function | <code>src/ocr/queue.js:142</code> |  |
| <code>createOcrQueue~finish</code> | function | <code>src/ocr/queue.js:352</code> | Close a job: out of flight, its outcome cached when the page is still wanted, the queue pumped. |
| <code>OCR_OUTCOME_SOURCE</code> | constant | <code>src/ocr/queue.js:74</code> | Where a done outcome&#39;s words come from \( source \). |
| <code>OCR_STEP_TIMEOUTS_MS</code> | constant | <code>src/ocr/queue.js:36</code> | Upper bounds per step, so a promise that never settles \(a pdf.js document that hangs, a page image that never arrives, a worker that stops answering\) fails the page instead of blo... |
| <code>OcrQueue</code> | typedef | <code>src/ocr/queue.js:97</code> |  |
| <code>OcrQueueCandidate</code> | typedef | <code>src/ocr/queue.js:81</code> |  |
| <code>OcrQueueSnapshot</code> | typedef | <code>src/ocr/queue.js:90</code> |  |
| <code>PDF_TEXT</code> | member | <code>src/ocr/queue.js:78</code> | The PDF page&#39;s own text layer, read through pdf.js; the engine never ran. |
| <code>RECOGNITION</code> | member | <code>src/ocr/queue.js:76</code> | The engine recognised the page image. |
| <code>createOcrQueue~retained</code> | member | <code>src/ocr/queue.js:162</code> | null until retainSources is called: every source is retained. |
| <code>TIMEOUT_STEP</code> | constant | <code>src/ocr/queue.js:43</code> | Marker on the error of a step that exceeded its bound. |
| <code>withTimeout</code> | function | <code>src/ocr/queue.js:51</code> |  |
| <code>createOcrReferencePage</code> | function | <code>src/ocr/referencePage.js:35</code> | Draw the reference page and encode it as a PNG blob. |
| <code>defaultCreateCanvas</code> | function | <code>src/ocr/referencePage.js:69</code> |  |
| <code>OCR_REFERENCE_PAGE_LINES</code> | constant | <code>src/ocr/referencePage.js:21</code> | The text of the reference page: letters, digits and a few Swedish characters, two lines. |
| <code>OCR_REFERENCE_PAGE_SIZE</code> | constant | <code>src/ocr/referencePage.js:18</code> | Size of the reference image in CSS pixels; the canvas is drawn at this exact size. |
| <code>createOcrResultCache</code> | function | <code>src/ocr/resultCache.js:38</code> |  |
| <code>DEFAULT_OCR_CACHE_LIMIT</code> | constant | <code>src/ocr/resultCache.js:12</code> | Pages kept per session before the least recently used outcome is dropped. |
| <code>OcrResultCache</code> | typedef | <code>src/ocr/resultCache.js:14</code> |  |
| <code>createConfiguredOcrEngine</code> | function | <code>src/ocr/setup.js:158</code> | Create the engine pool \(enginePool.js\) for the configured languages and asset location, which the queue uses with the matching concurrency. |
| <code>describeOcrSetup</code> | function | <code>src/ocr/setup.js:69</code> | Resolve languages, asset URLs and the worker count from the configuration, logging each problem once. |
| <code>OcrSetup</code> | typedef | <code>src/ocr/setup.js:29</code> |  |
| <code>reportedCores</code> | function | <code>src/ocr/setup.js:41</code> |  |
| <code>reportedDeviceMemoryGiB</code> | function | <code>src/ocr/setup.js:46</code> |  |
| <code>resolveOcrConcurrency</code> | function | <code>src/ocr/setup.js:138</code> | How many pages the queue should keep in flight for pageCount pending pages: the automatic plan for that many pages \(one worker per ocr.workerPolicy.pagesPerWorker \), never above t... |
| <code>maxOcrWindowSize</code> | function | <code>src/ocr/window.js:27</code> |  |
| <code>OCR_WINDOW_AHEAD</code> | constant | <code>src/ocr/window.js:16</code> | Pages queued after each focus page. |
| <code>OCR_WINDOW_BEHIND</code> | constant | <code>src/ocr/window.js:18</code> | Pages queued before each focus page. |
| <code>planOcrWindow</code> | function | <code>src/ocr/window.js:45</code> | Ordered page indexes to process: focus pages first, then the pages after them \(nearest first\), then the pages before them; with wholeDocument , then every remaining page, from the... |
| <code>analyzePageIntegrity</code> | function | <code>src/PerformanceMonitor.jsx:121</code> | Check the flat viewer page list for ordering mistakes that would be user-visible. |
| <code>copyText</code> | function | <code>src/PerformanceMonitor.jsx:367</code> | Copy best-effort text to clipboard without throwing. |
| <code>countBundleMetaFields</code> | function | <code>src/PerformanceMonitor.jsx:323</code> |  |
| <code>describeValueType</code> | function | <code>src/PerformanceMonitor.jsx:236</code> |  |
| <code>downloadText</code> | function | <code>src/PerformanceMonitor.jsx:405</code> | Download best-effort text as a local file without throwing. |
| <code>formatCacheScope</code> | function | <code>src/PerformanceMonitor.jsx:212</code> |  |
| <code>formatDuration</code> | function | <code>src/PerformanceMonitor.jsx:64</code> |  |
| <code>formatTtl</code> | function | <code>src/PerformanceMonitor.jsx:200</code> |  |
| <code>getCaseIdCount</code> | function | <code>src/PerformanceMonitor.jsx:313</code> |  |
| <code>getPayloadTopLevelCount</code> | function | <code>src/PerformanceMonitor.jsx:303</code> |  |
| <code>isPlainObject</code> | function | <code>src/PerformanceMonitor.jsx:246</code> |  |
| <code>MemorySnapshot</code> | typedef | <code>src/PerformanceMonitor.jsx:44</code> |  |
| <code>PerformanceMonitor</code> | function | <code>src/PerformanceMonitor.jsx:434</code> | Performance overlay, mounted by the viewer when diagnostics are enabled. |
| <code>PerformancePanel</code> | function | <code>src/PerformanceMonitor.jsx:481</code> | Expanded diagnostics and the samplers that feed them. |
| <code>resolveElapsedMs</code> | function | <code>src/PerformanceMonitor.jsx:225</code> |  |
| <code>safePrettyStringify</code> | function | <code>src/PerformanceMonitor.jsx:286</code> |  |
| <code>sanitizeForOverlay</code> | function | <code>src/PerformanceMonitor.jsx:260</code> | Redact auth-like values before showing transport payloads in the diagnostics HUD. |
| <code>summarizeBundleSources</code> | function | <code>src/PerformanceMonitor.jsx:336</code> |  |
| <code>PerformancePanel~tick</code> | constant | <code>src/PerformanceMonitor.jsx:540</code> |  |
| <code>toMB</code> | function | <code>src/PerformanceMonitor.jsx:55</code> |  |
| <code>PerformancePanel~updateMemory</code> | constant | <code>src/PerformanceMonitor.jsx:559</code> |  |
| <code>PORTABLE_BUNDLE_SCHEMA_VERSION</code> | constant | <code>src/schemas/portableBundle.js:29</code> | Schema version of this portable bundle definition. |
| <code>PortableDocumentBundle</code> | typedef | <code>src/schemas/portableBundle.js:65</code> | A portable bundle groups a session and an array of document entries. |
| <code>PortableDocumentEntry</code> | typedef | <code>src/schemas/portableBundle.js:53</code> | A single document entry containing one or more files. |
| <code>PortableDocumentFile</code> | typedef | <code>src/schemas/portableBundle.js:39</code> | A single file reference inside a document. |
| <code>PortableSession</code> | typedef | <code>src/schemas/portableBundle.js:31</code> | Session context for a bundle. |
| <code>BumpPostZoom</code> | typedef | <code>src/types/jsdoc-types.js:85</code> | Step the per-pane post-zoom by ±0.1. |
| <code>DocumentRenderHandle</code> | typedef | <code>src/types/jsdoc-types.js:67</code> | Minimal imperative handle exposed by the page renderer for printing. |
| <code>FallbackRenderer</code> | typedef | <code>src/types/jsdoc-types.js:58</code> | Render function signature for ErrorBoundary fallbacks. |
| <code>PageDirection</code> | typedef | <code>src/types/jsdoc-types.js:52</code> | Direction token used by page timers / navigation. |
| <code>PostZoomApi</code> | typedef | <code>src/types/jsdoc-types.js:92</code> | Per-pane post-zoom API that augments the document viewer hook. |
| <code>RefLike</code> | typedef | <code>src/types/jsdoc-types.js:74</code> | Generic &amp;quot;ref-like&amp;quot; object \(for places where React.MutableRefObject is too specific\). |
| <code>SetBooleanState</code> | typedef | <code>src/types/jsdoc-types.js:36</code> | React-like state setter for booleans: accepts a boolean or an updater \(boolean\)-&amp;gt;boolean. |
| <code>SetNumber</code> | typedef | <code>src/types/jsdoc-types.js:22</code> | Simple number setter \(no updater function\). |
| <code>SetNumberState</code> | typedef | <code>src/types/jsdoc-types.js:7</code> | Generic React-like state setter for numbers: accepts either a number or an updater function \(number\)-&amp;gt;number. |
| <code>SetPageNumber</code> | typedef | <code>src/types/jsdoc-types.js:44</code> | React-like state setter for page number: accepts a number or an updater \(number\)-&amp;gt;number. |
| <code>SetString</code> | typedef | <code>src/types/jsdoc-types.js:29</code> | Simple string setter. |
| <code>SetStringNullable</code> | typedef | <code>src/types/jsdoc-types.js:15</code> | Setter for string-or-null values. |
| <code>ZoomMode</code> | typedef | <code>src/types/jsdoc-types.js:80</code> | Sticky zoom modes used by the viewer. |
| <code>applyCanvasBitmapSize</code> | function | <code>src/utils/canvasBitmapSize.js:16</code> | Resize the bitmap of a canvas only when the requested size differs from its current size. |
| <code>module:compareCurtain.buildCurtainClipPath</code> | function | <code>src/utils/compareCurtain.js:88</code> | CSS clip of the top page \(page B\): everything on the A side of the border is cut away. |
| <code>module:compareCurtain.buildCurtainHandleStyle</code> | function | <code>src/utils/compareCurtain.js:102</code> | Position of the grab bar on the border. |
| <code>module:compareCurtain.clampCurtainPosition</code> | function | <code>src/utils/compareCurtain.js:61</code> | Clamp a border position to \[0, 100\] with two decimals; non-numbers fall back to 50. |
| <code>module:compareCurtain.COMPARE_CURTAIN_POSITION</code> | constant | <code>src/utils/compareCurtain.js:27</code> | Border position range and keyboard steps \(percent of the stage\). |
| <code>module:compareCurtain</code> | module | <code>src/utils/compareCurtain.js:2</code> | File: src/utils/compareCurtain.js Curtain view of the compare mode: the two calibrated pages in one coordinate space, page A \(left/primary\) below and page B \(right/compare\) above,... |
| <code>module:compareCurtain.compareCurtainReducer</code> | function | <code>src/utils/compareCurtain.js:170</code> | Reducer for the curtain view. |
| <code>module:compareCurtain~CompareCurtainState</code> | typedef | <code>src/utils/compareCurtain.js:20</code> |  |
| <code>module:compareCurtain~CurtainMode</code> | typedef | <code>src/utils/compareCurtain.js:18</code> |  |
| <code>module:compareCurtain.curtainPositionFromPointer</code> | function | <code>src/utils/compareCurtain.js:117</code> | Border position under a pointer: the share of the stage along the moving axis \(y for the horizontal border, x for the vertical one\). |
| <code>module:compareCurtain~normalizeMode</code> | function | <code>src/utils/compareCurtain.js:51</code> |  |
| <code>module:compareCurtain.resolveCurtainKeyAction</code> | function | <code>src/utils/compareCurtain.js:133</code> | Map a key press on the border to a reducer action: Left/Up −1 %, Right/Down +1 %, Shift ×10. |
| <code>module:compareCurtain.selectCurtainPosition</code> | function | <code>src/utils/compareCurtain.js:75</code> | The border position of the current mode. |
| <code>module:compareCurtain~withPosition</code> | function | <code>src/utils/compareCurtain.js:153</code> |  |
| <code>module:compareOverlay.clampOverlayOpacity</code> | function | <code>src/utils/compareOverlay.js:71</code> | Clamp an opacity to whole percents in \[0, 100\]; non-numbers fall back to the default. |
| <code>module:compareOverlay.COMPARE_LAYER_ROTATION_RANGE</code> | constant | <code>src/utils/compareOverlay.js:57</code> | The rotation a layer&#39;s Basic tab shows \(components/DocumentViewer/CompareLayerPanel.jsx\), in degrees: signed, so that an untouched page is 0 and a small tilt either way a small nu... |
| <code>module:compareOverlay.COMPARE_OVERLAY_OPACITY</code> | constant | <code>src/utils/compareOverlay.js:26</code> | Opacity range and steps of the overlay slider \(percent\). |
| <code>module:compareOverlay.COMPARE_SIDE_PANEL_WIDTH</code> | constant | <code>src/utils/compareOverlay.js:43</code> | Width of the overlay view&#39;s side panel, with the same rules as the thumbnail pane \(utils/thumbnailPaneWidth.js PaneWidthLimits\): narrower than min it stays at min until the drag p... |
| <code>module:compareOverlay</code> | module | <code>src/utils/compareOverlay.js:2</code> | File: src/utils/compareOverlay.js Overlay view of the compare mode: the two compared pages stacked in one coordinate space, the top page drawn semi-transparent. |
| <code>module:compareOverlay.compareOverlayReducer</code> | function | <code>src/utils/compareOverlay.js:102</code> | Reducer for the overlay settings. |
| <code>module:compareOverlay~CompareOverlayState</code> | typedef | <code>src/utils/compareOverlay.js:18</code> |  |
| <code>module:compareOverlay.hasCompareCalibration</code> | function | <code>src/utils/compareOverlay.js:86</code> | True when a calibration exists in the viewer context: the overlay view has been opened since compare mode started. |
| <code>module:compareOverlay.resolveOverlayNudgeKeyAction</code> | function | <code>src/utils/compareOverlay.js:159</code> | The arrow keys move the selected layer only \(1 px, Shift 10 px\), as on the move control. |
| <code>module:compareOverlay.resolveOverlayOpacityKeyAction</code> | function | <code>src/utils/compareOverlay.js:133</code> | Map a key press on the opacity slider to a reducer action: Left/Down −1 %, Right/Up +1 %, Shift ×10, Home 0 %, End 100 %. |
| <code>module:compareTransform~ARROW_PAN</code> | constant | <code>src/utils/compareTransform.js:448</code> | Arrow key → pan axis and direction. |
| <code>module:compareTransform.buildCompareTransformCss</code> | function | <code>src/utils/compareTransform.js:272</code> | CSS transform the renderer applies to the page stage \(transform-origin: page centre\). |
| <code>module:compareTransform.COMPARE_TRANSFORM_LIMITS</code> | constant | <code>src/utils/compareTransform.js:65</code> | Supported range. |
| <code>module:compareTransform</code> | module | <code>src/utils/compareTransform.js:2</code> | File: src/utils/compareTransform.js Free per-page transform for the compare view: stepless scale, free pan and 0.1 degree rotation, one transform per compared page \( primary = lef... |
| <code>module:compareTransform~CompareTransform</code> | typedef | <code>src/utils/compareTransform.js:16</code> | Per-page transform. |
| <code>module:compareTransform.compareTransformReducer</code> | function | <code>src/utils/compareTransform.js:331</code> | Reducer for the per-page transform state. |
| <code>module:compareTransform~CompareTransformState</code> | typedef | <code>src/utils/compareTransform.js:54</code> |  |
| <code>module:compareTransform~CompareTransformTarget</code> | typedef | <code>src/utils/compareTransform.js:52</code> |  |
| <code>module:compareTransform~CompareTransformView</code> | typedef | <code>src/utils/compareTransform.js:43</code> | Which part of a page&#39;s transform a view shows and changes: &#39;standard&#39; : the ordinary viewer. |
| <code>module:compareTransform~finiteOr</code> | function | <code>src/utils/compareTransform.js:97</code> |  |
| <code>module:compareTransform.formatTransformNumber</code> | function | <code>src/utils/compareTransform.js:433</code> | Format a number for a transform field in the UI language, without digit grouping. |
| <code>module:compareTransform.isIdentityCompareTransform</code> | function | <code>src/utils/compareTransform.js:218</code> |  |
| <code>module:compareTransform~mapBoth</code> | function | <code>src/utils/compareTransform.js:306</code> |  |
| <code>module:compareTransform~mergeViewTransform</code> | function | <code>src/utils/compareTransform.js:205</code> | Write what a view changed back into the page&#39;s transform. |
| <code>module:compareTransform.normalizeCompareTransform</code> | function | <code>src/utils/compareTransform.js:135</code> |  |
| <code>module:compareTransform~normalizeOffset</code> | function | <code>src/utils/compareTransform.js:115</code> |  |
| <code>module:compareTransform~normalizeScale</code> | function | <code>src/utils/compareTransform.js:106</code> |  |
| <code>module:compareTransform~normalizeTarget</code> | function | <code>src/utils/compareTransform.js:232</code> |  |
| <code>module:compareTransform.normalizeTransformRotation</code> | function | <code>src/utils/compareTransform.js:126</code> | Normalize an angle to \[0, 360\) with 0.1 degree resolution. |
| <code>module:compareTransform.parseLocaleNumber</code> | function | <code>src/utils/compareTransform.js:404</code> | Parse a number typed by the user in either Swedish \( 12,5 \) or English \( 12.5 \) notation. |
| <code>module:compareTransform.resolveTransformKeyAction</code> | function | <code>src/utils/compareTransform.js:462</code> | Map a key press on a pan control to a reducer action: arrows pan 1 px, Shift+arrows 10 px. |
| <code>module:compareTransform~roundTo</code> | function | <code>src/utils/compareTransform.js:87</code> |  |
| <code>module:compareTransform~sameTransform</code> | function | <code>src/utils/compareTransform.js:284</code> |  |
| <code>module:compareTransform.selectCompareTransform</code> | function | <code>src/utils/compareTransform.js:243</code> | Read one page&#39;s transform. |
| <code>module:compareTransform.selectPageEditTransform</code> | function | <code>src/utils/compareTransform.js:191</code> | What the ordinary viewer&#39;s part of a page&#39;s transform changes of the page itself, for the surfaces away from the large view \(thumbnails, print\): the page&#39;s rotation. |
| <code>module:compareTransform.selectPaneRotation</code> | function | <code>src/utils/compareTransform.js:162</code> |  |
| <code>module:compareTransform.selectPaneScale</code> | function | <code>src/utils/compareTransform.js:154</code> |  |
| <code>module:compareTransform.selectViewTransform</code> | function | <code>src/utils/compareTransform.js:174</code> | The transform one view shows, as the plain four fields. |
| <code>module:compareTransform.splitTransformRotation</code> | function | <code>src/utils/compareTransform.js:255</code> | Split a free angle into the quarter turn drawn by the canvas and the residual applied as CSS. |
| <code>module:compareTransform.toSignedRotation</code> | function | <code>src/utils/compareTransform.js:392</code> | Rotation shown signed in \(-180, 180\], so a small counter-clockwise tilt reads as −0,1 and not as 359,9. |
| <code>module:compareTransform~withTarget</code> | function | <code>src/utils/compareTransform.js:296</code> |  |
| <code>countPdfPages</code> | function | <code>src/utils/documentLoadingConfig.js:559</code> | Count PDF pages in a page descriptor list. |
| <code>detectBrowserFamily</code> | function | <code>src/utils/documentLoadingConfig.js:169</code> |  |
| <code>DocumentLoadingAdaptiveMemoryConfig</code> | typedef | <code>src/utils/documentLoadingConfig.js:30</code> |  |
| <code>DocumentLoadingAssetStoreConfig</code> | typedef | <code>src/utils/documentLoadingConfig.js:72</code> |  |
| <code>DocumentLoadingConfig</code> | typedef | <code>src/utils/documentLoadingConfig.js:154</code> |  |
| <code>DocumentLoadingFetchConfig</code> | typedef | <code>src/utils/documentLoadingConfig.js:50</code> |  |
| <code>DocumentLoadingFetchStrategy</code> | typedef | <code>src/utils/documentLoadingConfig.js:22</code> |  |
| <code>DocumentLoadingMemoryPressureConfig</code> | typedef | <code>src/utils/documentLoadingConfig.js:135</code> |  |
| <code>DocumentLoadingMemoryPressureStage</code> | typedef | <code>src/utils/documentLoadingConfig.js:26</code> |  |
| <code>DocumentLoadingMode</code> | typedef | <code>src/utils/documentLoadingConfig.js:21</code> |  |
| <code>DocumentLoadingPdfWorkerPagePolicy</code> | typedef | <code>src/utils/documentLoadingConfig.js:122</code> |  |
| <code>DocumentLoadingRenderBackend</code> | typedef | <code>src/utils/documentLoadingConfig.js:24</code> |  |
| <code>DocumentLoadingRenderConfig</code> | typedef | <code>src/utils/documentLoadingConfig.js:88</code> |  |
| <code>DocumentLoadingRenderStrategy</code> | typedef | <code>src/utils/documentLoadingConfig.js:23</code> |  |
| <code>DocumentLoadingSourceStoreConfig</code> | typedef | <code>src/utils/documentLoadingConfig.js:61</code> |  |
| <code>DocumentLoadingWarningConfig</code> | typedef | <code>src/utils/documentLoadingConfig.js:41</code> |  |
| <code>formatBytes</code> | function | <code>src/utils/documentLoadingConfig.js:1065</code> | Format a byte size. |
| <code>formatCount</code> | function | <code>src/utils/documentLoadingConfig.js:1100</code> | Format a count with digit grouping. |
| <code>getPerformanceWindowPageCount</code> | function | <code>src/utils/documentLoadingConfig.js:885</code> | Return the page-count window where auto mode should still behave like the fast, eager path. |
| <code>getReportedCoreCount</code> | function | <code>src/utils/documentLoadingConfig.js:188</code> | Return the browser-reported logical core count. |
| <code>normalizeNumber</code> | function | <code>src/utils/documentLoadingConfig.js:369</code> | Coerce a value to a bounded integer . |
| <code>PdfToImageMode</code> | typedef | <code>src/utils/documentLoadingConfig.js:25</code> |  |
| <code>resolvePdfRenderConfigForPageCount</code> | function | <code>src/utils/documentLoadingConfig.js:640</code> | Return a render config with pdfToImageMode and pdfWorkerCount resolved for a known PDF page count. |
| <code>resolvePdfWorkerPlanForPageCount</code> | function | <code>src/utils/documentLoadingConfig.js:579</code> | Resolve the PDF page-worker policy for the current document size. |
| <code>resolveRecommendedRasterWorkerCount</code> | function | <code>src/utils/documentLoadingConfig.js:226</code> |  |
| <code>resolveRecommendedWorkerCount</code> | function | <code>src/utils/documentLoadingConfig.js:206</code> |  |
| <code>RuntimeMemoryTier</code> | typedef | <code>src/utils/documentLoadingConfig.js:20</code> |  |
| <code>shouldRecommendStopping</code> | function | <code>src/utils/documentLoadingConfig.js:1113</code> |  |
| <code>shouldUseMainThreadForPdf</code> | function | <code>src/utils/documentLoadingConfig.js:513</code> | Decide whether a PDF should render on the main thread rather than through workers. |
| <code>SourceStoreMode</code> | typedef | <code>src/utils/documentLoadingConfig.js:16</code> |  |
| <code>SourceStoreProtection</code> | typedef | <code>src/utils/documentLoadingConfig.js:17</code> |  |
| <code>StopRecommendationInput</code> | typedef | <code>src/utils/documentLoadingConfig.js:147</code> |  |
| <code>ThumbnailLoadingStrategy</code> | typedef | <code>src/utils/documentLoadingConfig.js:18</code> |  |
| <code>ThumbnailSourceStrategy</code> | typedef | <code>src/utils/documentLoadingConfig.js:19</code> |  |
| <code>buildAliasDetailRow</code> | function | <code>src/utils/documentMetadata.js:183</code> |  |
| <code>buildAliasLabelsByFieldId</code> | function | <code>src/utils/documentMetadata.js:209</code> |  |
| <code>buildDocumentMetadataMatrixView</code> | function | <code>src/utils/documentMetadata.js:378</code> | Build a session-wide metadata matrix with one row per document and one column per metadata field. |
| <code>buildDocumentMetadataView</code> | function | <code>src/utils/documentMetadata.js:326</code> | Build a UI-friendly projection of one document&#39;s metadata. |
| <code>buildDocumentRows</code> | function | <code>src/utils/documentMetadata.js:308</code> |  |
| <code>buildFieldPresentationHints</code> | function | <code>src/utils/documentMetadata.js:77</code> |  |
| <code>buildRowsFromMetadataAliases</code> | function | <code>src/utils/documentMetadata.js:289</code> |  |
| <code>buildRowsFromMetadataDetails</code> | function | <code>src/utils/documentMetadata.js:279</code> |  |
| <code>buildRowsFromRawMetadata</code> | function | <code>src/utils/documentMetadata.js:247</code> |  |
| <code>bundleDocumentHasMetadata</code> | function | <code>src/utils/documentMetadata.js:69</code> |  |
| <code>documentHasMetadata</code> | function | <code>src/utils/documentMetadata.js:55</code> |  |
| <code>getBundleDocumentById</code> | function | <code>src/utils/documentMetadata.js:44</code> |  |
| <code>getPageCountsByDocumentId</code> | function | <code>src/utils/documentMetadata.js:348</code> | Page count per document, taken from the viewer&#39;s pages. |
| <code>getRawMetadataRecords</code> | function | <code>src/utils/documentMetadata.js:234</code> | Raw metadata records of a document. |
| <code>isObject</code> | function | <code>src/utils/documentMetadata.js:14</code> |  |
| <code>normalizeStringArray</code> | function | <code>src/utils/documentMetadata.js:32</code> |  |
| <code>buildFieldPresentationHints~pushEntry</code> | function | <code>src/utils/documentMetadata.js:83</code> |  |
| <code>resolveMetadataLabel</code> | function | <code>src/utils/documentMetadata.js:129</code> | Resolve the label shown for one metadata row. |
| <code>resolveMetadataValue</code> | function | <code>src/utils/documentMetadata.js:161</code> |  |
| <code>toOptionalText</code> | function | <code>src/utils/documentMetadata.js:22</code> |  |
| <code>&lt;anonymous&gt;~valuesByFieldId</code> | constant | <code>src/utils/documentMetadata.js:395</code> | Distinct values per field: a field can occur more than once in a document. |
| <code>module:utils/i18nVersion.getBuildLocaleToken</code> | function | <code>src/utils/i18nVersion.js:38</code> | Join the build id and the locale content hash into one token. |
| <code>module:utils/i18nVersion.normalizeVersionToken</code> | function | <code>src/utils/i18nVersion.js:25</code> | Normalize optional version tokens; &amp;quot;auto&amp;quot; and blank values mean &amp;quot;not set&amp;quot;. |
| <code>module:utils/i18nVersion.resolveI18nVersion</code> | function | <code>src/utils/i18nVersion.js:53</code> |  |
| <code>module:utils/i18nVersion</code> | module | <code>src/utils/i18nVersion.js:2</code> | Cache-busting version token for the locale files \( locales/&amp;lt;lng&amp;gt;/common.json?v=&amp;lt;token&amp;gt; \). |
| <code>bytesToHex</code> | function | <code>src/utils/idUtils.js:17</code> |  |
| <code>createOpaqueId</code> | function | <code>src/utils/idUtils.js:56</code> | Create a prefixed opaque identifier. |
| <code>createOpaqueIdFragment</code> | function | <code>src/utils/idUtils.js:27</code> | Create an opaque identifier fragment suitable for synthetic keys and document ids. |
| <code>fallbackCounter</code> | member | <code>src/utils/idUtils.js:11</code> | OpenDocViewer — small opaque identifier helpers. |
| <code>module:imageAdjustments.buildImageFilter</code> | function | <code>src/utils/imageAdjustments.js:100</code> | The canvas 2d filter for the adjustments, composed as brightness, contrast, grayscale, invert. |
| <code>module:imageAdjustments~finiteOr</code> | function | <code>src/utils/imageAdjustments.js:24</code> |  |
| <code>module:imageAdjustments.hasImageAdjustment</code> | function | <code>src/utils/imageAdjustments.js:59</code> | Whether any colour adjustment \(brightness, contrast, grayscale, invert\) is off its neutral value. |
| <code>module:imageAdjustments</code> | module | <code>src/utils/imageAdjustments.js:2</code> | File: src/utils/imageAdjustments.js Per-pane pixel adjustments \(brightness, contrast, grayscale, invert\) and the quarter turn the canvas draws. |
| <code>module:imageAdjustments.needsCanvas</code> | function | <code>src/utils/imageAdjustments.js:88</code> | Whether the page must be drawn on the canvas instead of the plain &amp;lt;img&amp;gt; . |
| <code>module:imageAdjustments.NEUTRAL_IMAGE_FILTER</code> | constant | <code>src/utils/imageAdjustments.js:17</code> | The canvas filter for neutral values \(brightness and contrast at 100 %, nothing else\). |
| <code>module:imageAdjustments.normalizeGrayscale</code> | function | <code>src/utils/imageAdjustments.js:36</code> | Grayscale amount in percent, clamped to 0..100. |
| <code>module:imageAdjustments.normalizeInvert</code> | function | <code>src/utils/imageAdjustments.js:47</code> | Invert as a real boolean. |
| <code>module:imageAdjustments.pickStoredImageAdjustments</code> | function | <code>src/utils/imageAdjustments.js:73</code> | The stored image adjustment of one page, normalized: brightness, contrast, grayscale and invert. |
| <code>ORIENTATION_PROBE_BYTES</code> | constant | <code>src/utils/imageOrientation.js:29</code> | How much of the file is read. |
| <code>orientationFromTiff</code> | function | <code>src/utils/imageOrientation.js:43</code> | The orientation tag of the first image directory of a TIFF block, or 0 when it has none. |
| <code>readImageOrientation</code> | function | <code>src/utils/imageOrientation.js:108</code> | The EXIF orientation of an image file. |
| <code>readJpegOrientation</code> | function | <code>src/utils/imageOrientation.js:74</code> | The EXIF orientation of a JPEG, from the start of its bytes. |
| <code>decodeJxl</code> | function | <code>src/utils/jxlDecode.js:40</code> | Decode frame 1 in our Rust/WASM codec. |
| <code>MAX_JXL_PIXELS</code> | constant | <code>src/utils/jxlDecode.js:9</code> | Decode-time input bound: 100 megapixels, checked before any rendered frame is allocated. |
| <code>KEY_TIP_GAP</code> | constant | <code>src/utils/keyTipLayout.js:12</code> | Gap between two labels in a row and between the rows \(CSS px\). |
| <code>KEY_TIP_MAX_ROWS</code> | constant | <code>src/utils/keyTipLayout.js:14</code> | Rows the labels may spread over before they are allowed to overlap. |
| <code>KeyTipInput</code> | typedef | <code>src/utils/keyTipLayout.js:16</code> |  |
| <code>KeyTipPlacement</code> | typedef | <code>src/utils/keyTipLayout.js:24</code> |  |
| <code>packKeyTips</code> | function | <code>src/utils/keyTipLayout.js:40</code> |  |
| <code>packKeyTips~rowEnds</code> | constant | <code>src/utils/keyTipLayout.js:47</code> | Right edge of the last label in each row. |
| <code>I18nLike</code> | typedef | <code>src/utils/localizedValue.js:17</code> | Minimal shape of an i18n instance used by this module. |
| <code>I18nOptionsLike</code> | typedef | <code>src/utils/localizedValue.js:11</code> | A subset of the i18next options object we care about. |
| <code>LocalizedString</code> | typedef | <code>src/utils/localizedValue.js:2</code> | Localized string resolver for admin-supplied config values. |
| <code>OptionLike</code> | typedef | <code>src/utils/localizedValue.js:24</code> | Option-like shape used by the print reason selector. |
| <code>resolveLocalizedValue</code> | function | <code>src/utils/localizedValue.js:41</code> | Return the best string for the active language. |
| <code>resolveOptionLabel</code> | function | <code>src/utils/localizedValue.js:109</code> | Resolve a label for a reason option. |
| <code>buildManualContentsTree</code> | function | <code>src/utils/manualContentsTree.js:78</code> | Build the contents tree from the rendered manual and give every listed heading a unique id. |
| <code>collapseWhitespace</code> | function | <code>src/utils/manualContentsTree.js:40</code> |  |
| <code>countManualMatchesPerSection</code> | function | <code>src/utils/manualContentsTree.js:178</code> | Count search hits per section in a single merge pass. |
| <code>FALLBACK_SLUG</code> | constant | <code>src/utils/manualContentsTree.js:30</code> | Slug used when a heading text has no ASCII letters or digits left. |
| <code>findManualSectionId</code> | function | <code>src/utils/manualContentsTree.js:153</code> | Id of the section that contains the node: the last listed heading at or before it in document order, or &#39;&#39; when the node comes before the first heading. |
| <code>headingStartsAtOrBefore</code> | function | <code>src/utils/manualContentsTree.js:139</code> |  |
| <code>ManualContentsEntry</code> | typedef | <code>src/utils/manualContentsTree.js:13</code> |  |
| <code>ManualContentsGroup</code> | typedef | <code>src/utils/manualContentsTree.js:21</code> |  |
| <code>POSITION_FOLLOWING</code> | constant | <code>src/utils/manualContentsTree.js:33</code> | Node.compareDocumentPosition flags \(numeric so this also runs without a global Node\). |
| <code>slugifyManualHeading</code> | function | <code>src/utils/manualContentsTree.js:51</code> | Derive a heading id from its text. |
| <code>isManualEnabled</code> | function | <code>src/utils/manualEnabled.js:15</code> |  |
| <code>buildManualCandidates</code> | function | <code>src/utils/manualSources.js:113</code> | Candidate manual URLs in priority order: UI language before fallback language. |
| <code>buildManualLanguageCandidates</code> | function | <code>src/utils/manualSources.js:94</code> | Language preference shared by fetched and generated manuals. |
| <code>DEFAULT_SITE_MANUAL_TEMPLATE</code> | constant | <code>src/utils/manualSources.js:14</code> | Resolves which manual HTML file the help dialog shows. |
| <code>interpolateManualTemplate</code> | function | <code>src/utils/manualSources.js:32</code> |  |
| <code>invalidSourceDescription</code> | function | <code>src/utils/manualSources.js:44</code> | Formats an invalid value for diagnostics without invoking a host object&#39;s string coercion. |
| <code>isApplicationShellHtml</code> | function | <code>src/utils/manualSources.js:140</code> | True when the HTML is OpenDocViewer&#39;s own application shell rather than a manual. |
| <code>ManualCandidateResponse</code> | typedef | <code>src/utils/manualSources.js:144</code> |  |
| <code>resolveManualSource</code> | function | <code>src/utils/manualSources.js:158</code> | Fetch candidates in order and return the first one the server delivers as a manual. |
| <code>resolveManualSourceMode</code> | function | <code>src/utils/manualSources.js:65</code> | Resolve help.manual.source. |
| <code>toText</code> | function | <code>src/utils/manualSources.js:22</code> |  |
| <code>getRuntimeMemoryProfile</code> | function | <code>src/utils/memoryProfile.js:63</code> |  |
| <code>readDeviceMemoryGb</code> | function | <code>src/utils/memoryProfile.js:24</code> |  |
| <code>readJsHeapLimitMiB</code> | function | <code>src/utils/memoryProfile.js:37</code> |  |
| <code>resolveTier</code> | function | <code>src/utils/memoryProfile.js:52</code> |  |
| <code>RuntimeMemoryProfile</code> | typedef | <code>src/utils/memoryProfile.js:12</code> |  |
| <code>RuntimeMemoryTier</code> | typedef | <code>src/utils/memoryProfile.js:10</code> |  |
| <code>hasAvifSignature</code> | function | <code>src/utils/modernImageSignatures.js:9</code> | Accept AVIF major or compatible brands only within the first ISO BMFF ftyp box. |
| <code>hasJxlSignature</code> | function | <code>src/utils/modernImageSignatures.js:2</code> | Identify modern raster formats by bytes, independently of names and MIME hints. |
| <code>clampPage</code> | function | <code>src/utils/navigationUtils.js:54</code> | Clamp a page number into \[1, totalPages\]. |
| <code>handleFirstPage</code> | constant | <code>src/utils/navigationUtils.js:124</code> | Navigate to the first page \(always sets page to 1\). |
| <code>handleLastPage</code> | constant | <code>src/utils/navigationUtils.js:149</code> | Navigate to the last page \(no-op if totalPages invalid\). |
| <code>handleNextPage</code> | constant | <code>src/utils/navigationUtils.js:94</code> | Navigate to the next page \(no-op if already at the last page\). |
| <code>handlePrevPage</code> | constant | <code>src/utils/navigationUtils.js:69</code> | Navigate to the previous page \(no-op if already at page 1\). |
| <code>isValidTotalPages</code> | function | <code>src/utils/navigationUtils.js:43</code> | Check whether totalPages looks valid \(&amp;gt;= 1\). |
| <code>toPositiveInt</code> | function | <code>src/utils/navigationUtils.js:31</code> | Coerce a value to a positive integer \(minimum 1\). |
| <code>hasInnerNeutral</code> | function | <code>src/utils/neutralSnap.js:35</code> | True when the neutral value lies inside the range and not at one of its ends. |
| <code>NEUTRAL_SNAP_PX</code> | constant | <code>src/utils/neutralSnap.js:15</code> | How near the neutral value, in pixels of the thumb&#39;s travel, a dragged value is pulled to it. |
| <code>neutralFraction</code> | function | <code>src/utils/neutralSnap.js:48</code> | Where the neutral value lies along the thumb&#39;s travel, 0 to 1. |
| <code>SLIDER_THUMB_PX</code> | constant | <code>src/utils/neutralSnap.js:24</code> | The width of a native slider&#39;s thumb in Chromium. |
| <code>snapToNeutral</code> | function | <code>src/utils/neutralSnap.js:69</code> | The value a drag ends on: the neutral one when the dragged value lies within the pull, the dragged value otherwise. |
| <code>createTrackedObjectUrl</code> | function | <code>src/utils/objectUrlRegistry.js:36</code> |  |
| <code>getTrackedObjectUrlCount</code> | function | <code>src/utils/objectUrlRegistry.js:96</code> |  |
| <code>getTrackedObjectUrlSourceFormat</code> | function | <code>src/utils/objectUrlRegistry.js:67</code> | Return the original JXL/AVIF MIME type for a tracked URL, or an empty string for other assets. |
| <code>isTrackedObjectUrl</code> | function | <code>src/utils/objectUrlRegistry.js:86</code> | Check whether a blob/object URL is still tracked as live by the viewer. |
| <code>revokeAllTrackedObjectUrls</code> | function | <code>src/utils/objectUrlRegistry.js:104</code> | Revoke every tracked object URL. |
| <code>revokeTrackedObjectUrl</code> | function | <code>src/utils/objectUrlRegistry.js:56</code> |  |
| <code>revokeTrackedObjectUrls</code> | function | <code>src/utils/objectUrlRegistry.js:75</code> |  |
| <code>TRACKED_URL_SOURCE_FORMATS</code> | constant | <code>src/utils/objectUrlRegistry.js:13</code> | Original formats that must remain lossless when their displayed asset is printed. |
| <code>describeOcrBoost</code> | function | <code>src/utils/ocrBoostStatus.js:47</code> |  |
| <code>OCR_BOOST_FALLBACK</code> | constant | <code>src/utils/ocrBoostStatus.js:16</code> | Keys of ocr.boost and their English fallbacks. |
| <code>OcrBoostDescription</code> | typedef | <code>src/utils/ocrBoostStatus.js:29</code> |  |
| <code>speechLanguagesForOcr</code> | function | <code>src/utils/ocrLanguageCodes.js:23</code> | The ISO 639-1 languages of a list of Tesseract codes, each once, in order; codes without a known language are left out. |
| <code>isOcrModuleRequested</code> | function | <code>src/utils/ocrLoader.js:53</code> | True once the full module&#39;s import has been requested in this session. |
| <code>isPdfTextModuleRequested</code> | function | <code>src/utils/ocrLoader.js:58</code> | True once the text-only entry&#39;s import has been requested in this session. |
| <code>loadOcrModule</code> | function | <code>src/utils/ocrLoader.js:30</code> |  |
| <code>modulePromise</code> | member | <code>src/utils/ocrLoader.js:21</code> | The full module \(OCR on\). |
| <code>resetOcrModuleForTests</code> | function | <code>src/utils/ocrLoader.js:63</code> | Test hook: forget the cached imports so the next call imports again. |
| <code>textModulePromise</code> | member | <code>src/utils/ocrLoader.js:23</code> | The text-only entry \(only a PDF page&#39;s own text\). |
| <code>makeOcrPageKey</code> | function | <code>src/utils/ocrPageKey.js:18</code> |  |
| <code>ocrPageKeyOf</code> | function | <code>src/utils/ocrPageKey.js:29</code> |  |
| <code>SEPARATOR</code> | constant | <code>src/utils/ocrPageKey.js:11</code> | Key of one document page in the OCR result map \( ocrPages on the viewer context\). |
| <code>createOcrProgressEstimator</code> | function | <code>src/utils/ocrProgress.js:60</code> |  |
| <code>describeOcrTimeLeft</code> | function | <code>src/utils/ocrProgress.js:122</code> | The words for an estimate: which ocr.progress key, and its figures. |
| <code>describeOcrTimeLeftShort</code> | function | <code>src/utils/ocrProgress.js:138</code> | The short words for an estimate, for the details the button unfolds: which ocr.progress key, and its figures. |
| <code>expiresInMs</code> | function | <code>src/utils/ocrProgress.js:108</code> |  |
| <code>MIN_SAMPLES</code> | constant | <code>src/utils/ocrProgress.js:33</code> | Measurements kept however old they are, so a slow client still gets a pace. |
| <code>OCR_PROGRESS_FALLBACK</code> | constant | <code>src/utils/ocrProgress.js:36</code> | Keys of ocr.progress and their English fallbacks. |
| <code>OCR_PROGRESS_MIN_PAGES</code> | constant | <code>src/utils/ocrProgress.js:31</code> | Pages that must have been finished since the starting point before a pace is trusted. |
| <code>OCR_PROGRESS_WINDOW_MS</code> | constant | <code>src/utils/ocrProgress.js:29</code> | Finished pages older than this say nothing about the pace now. |
| <code>record</code> | function | <code>src/utils/ocrProgress.js:72</code> | Tell the estimator how many pages are finished now. |
| <code>remainingMs</code> | function | <code>src/utils/ocrProgress.js:93</code> |  |
| <code>SHORT_SECONDS_STEP</code> | constant | <code>src/utils/ocrProgress.js:51</code> | Under a minute the short form counts seconds in steps of this many. |
| <code>findOcrMatches</code> | function | <code>src/utils/ocrSearch.js:73</code> | All matches of a term in an index, in reading order, without overlaps. |
| <code>findOcrMatchesInOutcome</code> | function | <code>src/utils/ocrSearch.js:102</code> | Matches of a term in one outcome \(the index is built on first use\). |
| <code>indexes</code> | constant | <code>src/utils/ocrSearch.js:32</code> | Index per outcome; outcomes are immutable objects from the result cache. |
| <code>normalizeOcrSearchTerm</code> | function | <code>src/utils/ocrSearch.js:39</code> | The form a term is matched in: whitespace collapsed to single spaces, trimmed, lower-cased. |
| <code>OcrDocumentMatch</code> | typedef | <code>src/utils/ocrSearch.js:107</code> |  |
| <code>OcrSearchIndex</code> | typedef | <code>src/utils/ocrSearch.js:16</code> |  |
| <code>ocrSearchIndexOf</code> | function | <code>src/utils/ocrSearch.js:48</code> | Build \(or reuse\) the search index of a done outcome. |
| <code>OcrSearchMatch</code> | typedef | <code>src/utils/ocrSearch.js:23</code> |  |
| <code>searchOcrPages</code> | function | <code>src/utils/ocrSearch.js:125</code> | Matches of a term across the recognised pages of a document, in page order, each page&#39;s matches in reading order. |
| <code>measureOcrDetailsWidth</code> | function | <code>src/utils/ocrSearchPlacement.js:245</code> | Measure the room for the search button&#39;s details \( resolveOcrDetailsRoom \) and resolve their width. |
| <code>measureOcrSearchContentWidth</code> | function | <code>src/utils/ocrSearchPlacement.js:136</code> | CSS px the field&#39;s contents need with the input at its minimum: every child but the input at its width \(the status is not shrunk, so its width is its text&#39;s\), the gaps between the... |
| <code>measureOcrSearchInputMinWidth</code> | function | <code>src/utils/ocrSearchPlacement.js:119</code> | The input&#39;s least width as laid out \(CSS px\): its min-width , plus its padding and border when they lie outside it \(the input is content-box: 48 px of content and 14 px around it\). |
| <code>measureOcrSearchPlacement</code> | function | <code>src/utils/ocrSearchPlacement.js:161</code> | Gather the measures for resolveOcrSearchPlacement from the DOM around the search&#39;s root. |
| <code>OCR_DETAILS_UNFOLDED_MARGIN_EM</code> | constant | <code>src/utils/ocrSearchPlacement.js:189</code> | The details&#39; right margin when unfolded, in their own em \(styles/ocr.css\). |
| <code>OCR_SEARCH_INPUT_MIN_WIDTH</code> | constant | <code>src/utils/ocrSearchPlacement.js:27</code> | The input&#39;s least width \(CSS px\), as .toolbar-ocr-search-input has it. |
| <code>OCR_SEARCH_INPUT_PREFERRED_WIDTH</code> | constant | <code>src/utils/ocrSearchPlacement.js:33</code> | The input&#39;s width the field asks for \(CSS px, laid out\) when it has been measured: room for a few words of a term. |
| <code>OCR_SEARCH_PANEL_HANG_GAP</code> | constant | <code>src/utils/ocrSearchPlacement.js:39</code> | Air between the toolbar&#39;s lower edge and a hanging field. |
| <code>OCR_SEARCH_PANEL_HANG_INSET</code> | constant | <code>src/utils/ocrSearchPlacement.js:35</code> | Padding and border a hanging field adds around its contents \(CSS px, both sides\). |
| <code>OCR_SEARCH_PANEL_MARGIN</code> | constant | <code>src/utils/ocrSearchPlacement.js:37</code> | Air kept between the field and the rest of the toolbar; half of it to the viewport edge when hanging. |
| <code>OCR_SEARCH_PANEL_MIN_INLINE_WIDTH</code> | constant | <code>src/utils/ocrSearchPlacement.js:25</code> | Below this inline width the field hangs under the toolbar instead. |
| <code>OCR_SEARCH_PANEL_WIDTH</code> | constant | <code>src/utils/ocrSearchPlacement.js:17</code> | Full width of the field \(CSS px\). |
| <code>OcrSearchPlacement</code> | typedef | <code>src/utils/ocrSearchPlacement.js:41</code> |  |
| <code>resolveOcrDetailsRoom</code> | function | <code>src/utils/ocrSearchPlacement.js:207</code> | The room the search button&#39;s details may take \(CSS px\): what the toolbar&#39;s spacer has left, plus what the details take already \(the spacer gave it\), less what the toolbar overflow... |
| <code>resolveOcrDetailsWidth</code> | function | <code>src/utils/ocrSearchPlacement.js:226</code> | How wide the search button&#39;s details may unfold \(CSS px\): the button grows into the room the toolbar has and does not push the toolbar&#39;s end out for more than the count. |
| <code>resolveOcrSearchPlacement</code> | function | <code>src/utils/ocrSearchPlacement.js:76</code> |  |
| <code>hasSearchableOcrText</code> | function | <code>src/utils/ocrStatus.js:106</code> | Whether a page&#39;s recognised text can be searched: the outcome is final and holds words. |
| <code>OCR_STATUS_FALLBACK</code> | constant | <code>src/utils/ocrStatus.js:13</code> | Status keys and their English fallbacks. |
| <code>OCR_STATUS_LED</code> | constant | <code>src/utils/ocrStatus.js:33</code> | LED state \(components/common/StatusLed.jsx\) per status key; &#39;&#39; \(no outcome yet\) is off. |
| <code>ocrStatusKeyOf</code> | function | <code>src/utils/ocrStatus.js:62</code> | Status key of a page&#39;s OCR outcome. |
| <code>countCharacters</code> | function | <code>src/utils/ocrTextLayout.js:46</code> | The number of typographic characters in text : letter-spacing is added after each grapheme cluster, not after each code point \(a letter and its combining accent are one\). |
| <code>FALLBACK_ADVANCE</code> | constant | <code>src/utils/ocrTextLayout.js:25</code> | Average advance per character relative to the font size, used when text cannot be measured. |
| <code>isOcrLayerSelection</code> | function | <code>src/utils/ocrTextLayout.js:317</code> | Whether a selection lies within OCR text layers only \(one or several pages\), so that its text can be read line by line and a copy of it replaced. |
| <code>layoutOcrLines</code> | function | <code>src/utils/ocrTextLayout.js:174</code> | Place the words of an outcome inside an unrotated frame of frameWidth × frameHeight CSS px, grouped into lines. |
| <code>measureMinimumFontSize</code> | function | <code>src/utils/ocrTextLayout.js:255</code> | The smallest font size the browser lays text out at here, in CSS px, or 0 when it enforces none. |
| <code>measureWordWidth</code> | function | <code>src/utils/ocrTextLayout.js:62</code> | Width of text at fontSize px, measured with a canvas context when one exists \(jsdom and print have none, then an estimate keeps the layout consistent\). |
| <code>MIN_LETTER_SPACING_EM</code> | constant | <code>src/utils/ocrTextLayout.js:32</code> | Tightest letter-spacing, relative to the font size. |
| <code>OCR_LAYER_FONT_FAMILY</code> | constant | <code>src/utils/ocrTextLayout.js:23</code> | Font used for the invisible words; width is fitted per word so the family only affects fallback estimates. |
| <code>OCR_LAYOUT_SCALE_MAX</code> | constant | <code>src/utils/ocrTextLayout.js:240</code> | The largest factor the layer is laid out enlarged by \(ocrLayoutScale\). |
| <code>OCR_WORD_JOINER</code> | constant | <code>src/utils/ocrTextLayout.js:27</code> | The character that joins the words of a line without offering a wrap opportunity. |
| <code>OcrLayout</code> | typedef | <code>src/utils/ocrTextLayout.js:119</code> |  |
| <code>ocrLayoutScale</code> | function | <code>src/utils/ocrTextLayout.js:297</code> | How much larger than the page frame the layer has to be laid out for none of its font sizes to fall below the browser&#39;s minimum: 1 when there is no minimum or every word is tall e... |
| <code>OcrLinePlacement</code> | typedef | <code>src/utils/ocrTextLayout.js:105</code> |  |
| <code>ocrReadingOrder</code> | function | <code>src/utils/ocrTextLayout.js:136</code> | The words of an outcome in reading order, grouped into lines by the rule the text layer lays them out with: a word whose box starts below the vertical middle of the previous word&#39;... |
| <code>ocrSelectionText</code> | function | <code>src/utils/ocrTextLayout.js:341</code> | The plain text of a selection inside the layer as it reads on the page: the words of a line separated by spaces \(the DOM joins them with no-break spaces\) and the lines by newlines... |
| <code>OcrWordPlacement</code> | typedef | <code>src/utils/ocrTextLayout.js:83</code> |  |
| <code>findOlderConfigNamesInUse</code> | function | <code>src/utils/olderConfigNameWarnings.js:68</code> | The older names that are in use in a runtime configuration. |
| <code>formatOlderConfigNameWarning</code> | function | <code>src/utils/olderConfigNameWarnings.js:102</code> |  |
| <code>OLDER_NAMES</code> | constant | <code>src/utils/olderConfigNameWarnings.js:32</code> | Each entry answers whether its older name is set to a value that the reader accepts, which is exactly when the older name decides the result. |
| <code>OlderConfigName</code> | typedef | <code>src/utils/olderConfigNameWarnings.js:17</code> |  |
| <code>reported</code> | constant | <code>src/utils/olderConfigNameWarnings.js:108</code> | Older names already reported during this page load. |
| <code>resetOlderConfigNameWarnings</code> | function | <code>src/utils/olderConfigNameWarnings.js:140</code> | For tests: forget what has been reported, as a new page load would. |
| <code>warnAboutOlderConfigNames</code> | function | <code>src/utils/olderConfigNameWarnings.js:117</code> | Warn in the browser console about each older name in use, once per page load and per name. |
| <code>applyOdvThemeToDocument</code> | function | <code>src/utils/ompThemePreference.js:291</code> | Apply the resolved theme to the document \(SSR-safe\). |
| <code>createSharedThemeRevision</code> | function | <code>src/utils/ompThemePreference.js:228</code> | Create a unique revision starting with the creation time \(per the contract\). |
| <code>detectSystemTheme</code> | function | <code>src/utils/ompThemePreference.js:262</code> | Detect the OS/browser colour scheme \(SSR-safe; defaults to light\). |
| <code>getEffectiveOdvThemeMode</code> | function | <code>src/utils/ompThemePreference.js:337</code> | Resolve the effective ODV theme mode from the shared preference, the local ODV setting and migration. |
| <code>getSession</code> | function | <code>src/utils/ompThemePreference.js:69</code> | Keep denied-storage choices scoped to the current browsing context. |
| <code>getSharedThemePreference</code> | function | <code>src/utils/ompThemePreference.js:208</code> | Read the winning shared preference: newest revision wins and is mirrored to the other store; on a tie \(or when a revision cannot be read\) the cookie wins. |
| <code>isSharedThemeMode</code> | function | <code>src/utils/ompThemePreference.js:90</code> |  |
| <code>migrateLocalThemeToShared</code> | function | <code>src/utils/ompThemePreference.js:310</code> | Migrate an existing local ODV theme setting into the shared preference. |
| <code>mirrorSharedThemePreference</code> | function | <code>src/utils/ompThemePreference.js:189</code> | Persist a shared value to both stores \(each write tolerates denied storage\). |
| <code>OdvThemeMode</code> | typedef | <code>src/utils/ompThemePreference.js:42</code> | ODV theme mode \(the shared modes plus the viewer-specific Normal variant\). |
| <code>OdvThemeName</code> | typedef | <code>src/utils/ompThemePreference.js:47</code> | Concrete ODV palette. |
| <code>parseSharedThemeValue</code> | function | <code>src/utils/ompThemePreference.js:102</code> | Parse a raw stored shared-preference value. |
| <code>readSharedRawFromCookie</code> | function | <code>src/utils/ompThemePreference.js:119</code> | Read the raw shared value from the cookie \(URI-encoded JSON per the contract\). |
| <code>readSharedRawFromStorage</code> | function | <code>src/utils/ompThemePreference.js:137</code> | Read the raw shared value from the localStorage mirror. |
| <code>resolveConcreteTheme</code> | function | <code>src/utils/ompThemePreference.js:277</code> | Resolve the concrete ODV palette for an ODV theme mode. |
| <code>setOdvThemeMode</code> | function | <code>src/utils/ompThemePreference.js:371</code> | Persist a user theme choice: system/light/dark are written to the shared preference \(new revision\) and mirrored locally; a stale Normal binding is cleared. |
| <code>setSharedThemePreference</code> | function | <code>src/utils/ompThemePreference.js:252</code> | Store a new shared choice with a fresh revision in both stores. |
| <code>SharedThemeMode</code> | typedef | <code>src/utils/ompThemePreference.js:37</code> | Shared OMP theme mode. |
| <code>SharedThemePreference</code> | typedef | <code>src/utils/ompThemePreference.js:52</code> | Parsed shared preference value. |
| <code>sharedThemeRevisionTime</code> | function | <code>src/utils/ompThemePreference.js:81</code> | Read the base-36 creation time, matching the OMP preference ordering contract. |
| <code>writeSharedToCookie</code> | function | <code>src/utils/ompThemePreference.js:150</code> |  |
| <code>writeSharedToStorage</code> | function | <code>src/utils/ompThemePreference.js:169</code> |  |
| <code>PageAssetRenderer#assertNotDisposed</code> | function | <code>src/utils/pageAssetRenderer.js:463</code> |  |
| <code>PageAssetRenderer#closePdfEntry</code> | function | <code>src/utils/pageAssetRenderer.js:556</code> |  |
| <code>createRenderLimiter</code> | function | <code>src/utils/pageAssetRenderer.js:103</code> | Run tasks in the order they arrive, at most getLimit\(\) of them at a time. |
| <code>PageAssetRenderer#evictedPdfEntries</code> | member | <code>src/utils/pageAssetRenderer.js:313</code> | Evicted PDF entries that still have readers, or are still being closed. |
| <code>PageAssetRenderer#getPdfDocument</code> | function | <code>src/utils/pageAssetRenderer.js:518</code> | Return the open PDF.js document of a source, opening it on first use. |
| <code>PageAssetDescriptor</code> | typedef | <code>src/utils/pageAssetRenderer.js:39</code> |  |
| <code>PageAssetRendererOptions</code> | typedef | <code>src/utils/pageAssetRenderer.js:33</code> |  |
| <code>PageAssetRenderer#pdfReaders</code> | member | <code>src/utils/pageAssetRenderer.js:311</code> | Readers per source key; an evicted PDF document is closed when its last reader is done. |
| <code>PageAssetRenderer#rebuildWorkerPool</code> | function | <code>src/utils/pageAssetRenderer.js:368</code> | Build the worker pools from the effective config. |
| <code>PageAssetRenderer#renderImageOnMainThread</code> | function | <code>src/utils/pageAssetRenderer.js:860</code> | Render one TIFF or raster image page on the main thread. |
| <code>PageAssetRenderer#renderInImageWorker</code> | function | <code>src/utils/pageAssetRenderer.js:821</code> | Render a TIFF or raster image page in the image worker pool. |
| <code>PageAssetRenderer#renderPageAsset</code> | function | <code>src/utils/pageAssetRenderer.js:879</code> | Render one requested page asset. |
| <code>RenderPageAssetOptions</code> | typedef | <code>src/utils/pageAssetRenderer.js:47</code> |  |
| <code>PageAssetRenderer#renderPdfPageAssetBatch</code> | function | <code>src/utils/pageAssetRenderer.js:675</code> | Render a PDF page set through the PDF worker pool as one partitioned batch. |
| <code>PageAssetRenderer#resolvePdfPageResolution</code> | function | <code>src/utils/pageAssetRenderer.js:983</code> | Read page geometry only when a persisted asset needs an exact resolution identity. |
| <code>PageAssetRenderer#runWorkerFallback</code> | member | <code>src/utils/pageAssetRenderer.js:321</code> | A worker pool that stops hands back all its queued renders at once. |
| <code>PageAssetRenderer#withPdfDocument</code> | function | <code>src/utils/pageAssetRenderer.js:572</code> | Read from a PDF document that stays open until read has settled, also when other sources push it out of the cache in the meantime. |
| <code>BlobLruCache</code> | class | <code>src/utils/pageAssetStore.js:180</code> |  |
| <code>PageAssetStore#cleanup</code> | function | <code>src/utils/pageAssetStore.js:495</code> |  |
| <code>PageAssetStore#cleanupStaleSessions</code> | function | <code>src/utils/pageAssetStore.js:550</code> |  |
| <code>createPageAssetStore</code> | function | <code>src/utils/pageAssetStore.js:221</code> |  |
| <code>createSessionId</code> | function | <code>src/utils/pageAssetStore.js:62</code> |  |
| <code>PageAssetStore#deleteSessionRecords</code> | function | <code>src/utils/pageAssetStore.js:519</code> | Remove this session&#39;s records from the database, except for a reload cache. |
| <code>PageAssetStore#enqueueWrite</code> | function | <code>src/utils/pageAssetStore.js:360</code> |  |
| <code>PageAssetStore#ensureDb</code> | function | <code>src/utils/pageAssetStore.js:591</code> |  |
| <code>PageAssetStore#ensureKey</code> | function | <code>src/utils/pageAssetStore.js:633</code> |  |
| <code>BlobLruCache#get</code> | function | <code>src/utils/pageAssetStore.js:190</code> |  |
| <code>PageAssetStore#getAsset</code> | function | <code>src/utils/pageAssetStore.js:436</code> |  |
| <code>PageAssetStore#getIndexedDbRecord</code> | function | <code>src/utils/pageAssetStore.js:794</code> |  |
| <code>PageAssetStore#getStats</code> | function | <code>src/utils/pageAssetStore.js:307</code> |  |
| <code>hasIndexedDb</code> | function | <code>src/utils/pageAssetStore.js:38</code> |  |
| <code>hasWebCrypto</code> | function | <code>src/utils/pageAssetStore.js:49</code> |  |
| <code>PageAssetStore#makeIndexedDbRecord</code> | function | <code>src/utils/pageAssetStore.js:726</code> |  |
| <code>makeStorageKey</code> | function | <code>src/utils/pageAssetStore.js:31</code> |  |
| <code>PageAssetStore#maybePromote</code> | function | <code>src/utils/pageAssetStore.js:658</code> | Call it from inside the write queue only. |
| <code>openAssetStoreDb</code> | function | <code>src/utils/pageAssetStore.js:109</code> |  |
| <code>PageAssetStore#PageAssetStore</code> | class | <code>src/utils/pageAssetStore.js:229</code> |  |
| <code>PageAssetStoreStats</code> | typedef | <code>src/utils/pageAssetStore.js:129</code> |  |
| <code>PageAssetStore#persistenceBlocked</code> | member | <code>src/utils/pageAssetStore.js:259</code> | Protection was requested but cannot be given, so nothing may be written to IndexedDB. |
| <code>PageAssetStore#promoteToIndexedDb</code> | function | <code>src/utils/pageAssetStore.js:349</code> | Force promotion to IndexedDB for the current session when supported. |
| <code>PageAssetStore#promotionFailed</code> | member | <code>src/utils/pageAssetStore.js:261</code> | A failed promotion is not repeated: the thresholds stay exceeded for every later asset. |
| <code>PageAssetStore#putAsset</code> | function | <code>src/utils/pageAssetStore.js:370</code> |  |
| <code>PageAssetStore#putIndexedDbEntry</code> | function | <code>src/utils/pageAssetStore.js:711</code> |  |
| <code>PutPageAssetOptions</code> | typedef | <code>src/utils/pageAssetStore.js:163</code> |  |
| <code>PageAssetStore#ready</code> | function | <code>src/utils/pageAssetStore.js:288</code> |  |
| <code>PageAssetStore#recordToBlob</code> | function | <code>src/utils/pageAssetStore.js:824</code> |  |
| <code>PageAssetStore#recordToMeta</code> | function | <code>src/utils/pageAssetStore.js:772</code> |  |
| <code>requestToPromise</code> | function | <code>src/utils/pageAssetStore.js:84</code> |  |
| <code>BlobLruCache#set</code> | function | <code>src/utils/pageAssetStore.js:203</code> |  |
| <code>PageAssetStore#startTransaction</code> | function | <code>src/utils/pageAssetStore.js:615</code> | Start a transaction on the asset records. |
| <code>StoredPageAssetMeta</code> | typedef | <code>src/utils/pageAssetStore.js:146</code> |  |
| <code>PageAssetStore#touchIndexedDbRecord</code> | function | <code>src/utils/pageAssetStore.js:807</code> |  |
| <code>transactionDone</code> | function | <code>src/utils/pageAssetStore.js:95</code> |  |
| <code>PageAssetStore#updateConfig</code> | function | <code>src/utils/pageAssetStore.js:334</code> | Update runtime thresholds for the active session. |
| <code>PageAssetWorkerPool#allocateTaskId</code> | function | <code>src/utils/pageAssetWorkerPool.js:157</code> |  |
| <code>PageAssetWorkerPool#canRender</code> | function | <code>src/utils/pageAssetWorkerPool.js:129</code> |  |
| <code>createPageAssetWorkerPool</code> | function | <code>src/utils/pageAssetWorkerPool.js:51</code> |  |
| <code>PageAssetWorkerPool#dispose</code> | function | <code>src/utils/pageAssetWorkerPool.js:320</code> |  |
| <code>PageAssetWorkerPool#getWorkerCount</code> | function | <code>src/utils/pageAssetWorkerPool.js:120</code> |  |
| <code>PageAssetWorkerPool#handleError</code> | function | <code>src/utils/pageAssetWorkerPool.js:288</code> |  |
| <code>PageAssetWorkerPool#handleMessage</code> | function | <code>src/utils/pageAssetWorkerPool.js:246</code> |  |
| <code>isRasterExt</code> | function | <code>src/utils/pageAssetWorkerPool.js:59</code> |  |
| <code>PageAssetWorkerEntry</code> | typedef | <code>src/utils/pageAssetWorkerPool.js:19</code> |  |
| <code>PageAssetWorkerPool#PageAssetWorkerPool</code> | class | <code>src/utils/pageAssetWorkerPool.js:83</code> |  |
| <code>PageAssetWorkerPoolOptions</code> | typedef | <code>src/utils/pageAssetWorkerPool.js:11</code> |  |
| <code>PendingWorkerTask</code> | typedef | <code>src/utils/pageAssetWorkerPool.js:27</code> |  |
| <code>PageAssetWorkerPool#pump</code> | function | <code>src/utils/pageAssetWorkerPool.js:192</code> |  |
| <code>PageAssetWorkerPool#rejectQueuedWithFallback</code> | function | <code>src/utils/pageAssetWorkerPool.js:181</code> | Settle every queued task so that its caller renders the page on the main thread instead. |
| <code>PageAssetWorkerPool#renderAsset</code> | function | <code>src/utils/pageAssetWorkerPool.js:141</code> |  |
| <code>WorkerTaskInput</code> | typedef | <code>src/utils/pageAssetWorkerPool.js:36</code> |  |
| <code>module:pageEditRaster~canvasToPngBlob</code> | function | <code>src/utils/pageEditRaster.js:85</code> |  |
| <code>module:pageEditRaster.drawPageSurface</code> | function | <code>src/utils/pageEditRaster.js:31</code> | Size the canvas for the turned page and draw the page into it with its image filter. |
| <code>module:pageEditRaster~loadPageImage</code> | function | <code>src/utils/pageEditRaster.js:68</code> |  |
| <code>module:pageEditRaster</code> | module | <code>src/utils/pageEditRaster.js:2</code> | File: src/utils/pageEditRaster.js Draws a page with its session edits \(utils/pageEdits.js\). |
| <code>module:pageEditRaster~releaseCanvas</code> | function | <code>src/utils/pageEditRaster.js:103</code> | Free a canvas&#39; backing store without waiting for garbage collection. |
| <code>module:pageEditRaster.renderEditedPageBlob</code> | function | <code>src/utils/pageEditRaster.js:122</code> | Raster a page with its edits, as the active-page print does for the page on screen: the quarter turn and the image filter drawn into the page surface, then the rest of the transfo... |
| <code>module:pageEdits.buildPageEdits</code> | function | <code>src/utils/pageEdits.js:53</code> | Join the two per-page stores into one map of edited pages. |
| <code>module:pageEdits.describePageEdit</code> | function | <code>src/utils/pageEdits.js:180</code> | What a small copy of the page \(a thumbnail\) can show of an edit: the quarter turn and the image filter are exact, the rest of the transform \(zoom, position, fine angle\) is only fl... |
| <code>module:pageEdits~editHasOffset</code> | function | <code>src/utils/pageEdits.js:90</code> | Whether the edit moves the page. |
| <code>module:pageEdits.EMPTY_PAGE_EDITS</code> | constant | <code>src/utils/pageEdits.js:33</code> | The page-edit map of a session without edits. |
| <code>module:pageEdits.formatPageNumberList</code> | function | <code>src/utils/pageEdits.js:139</code> | Page numbers as a short sorted list for a label: a run of three or more is joined with an en dash \(&amp;quot;5–7&amp;quot;\), and a list of more than maxParts parts ends in &amp;quot;+N&amp;quot;... |
| <code>module:pageEdits~PageEdit</code> | typedef | <code>src/utils/pageEdits.js:24</code> |  |
| <code>module:pageEdits.pageEditKey</code> | function | <code>src/utils/pageEdits.js:76</code> | One edit as a stable string: equal strings mean the same printed and shown page. |
| <code>module:pageEdits</code> | module | <code>src/utils/pageEdits.js:2</code> | File: src/utils/pageEdits.js A page&#39;s session edits as one value: its transform \(utils/compareTransform.js, whose rotation carries the 90-degree turns\) and its image adjustment \(u... |
| <code>module:pageEdits~PageEdits</code> | typedef | <code>src/utils/pageEdits.js:30</code> | Edited pages by original page number. |
| <code>module:pageEdits.pageEditsDependOnZoom</code> | function | <code>src/utils/pageEdits.js:98</code> |  |
| <code>module:pageEdits.pageEditsSignature</code> | function | <code>src/utils/pageEdits.js:116</code> | The edits of a set of pages as one string, for cache keys and effect dependencies. |
| <code>module:pageEdits.samePageEdits</code> | function | <code>src/utils/pageEdits.js:167</code> |  |
| <code>module:pageEdits~toPageNumber</code> | function | <code>src/utils/pageEdits.js:41</code> |  |
| <code>addBatchSizeCandidate</code> | function | <code>src/utils/pdfBenchmark.js:156</code> | Keep a batch-size list ordered and unique. |
| <code>addPhaseDuration</code> | function | <code>src/utils/pdfBenchmark.js:570</code> |  |
| <code>addPhaseDurations</code> | function | <code>src/utils/pdfBenchmark.js:661</code> |  |
| <code>addScenario</code> | function | <code>src/utils/pdfBenchmark.js:237</code> |  |
| <code>calculateTransitionPhaseDurations</code> | function | <code>src/utils/pdfBenchmark.js:584</code> | Convert progress markers into phase durations by measuring time between phase transitions. |
| <code>createBenchmarkScenarios</code> | function | <code>src/utils/pdfBenchmark.js:413</code> |  |
| <code>createEmptyPhaseDurations</code> | function | <code>src/utils/pdfBenchmark.js:546</code> |  |
| <code>createFocusedBenchmarkScenarios</code> | function | <code>src/utils/pdfBenchmark.js:326</code> | Create a compact benchmark matrix that answers the important tuning questions without spending most of the run on combinations that are already known to be poor: single worker vs... |
| <code>createMatrixBenchmarkScenarios</code> | function | <code>src/utils/pdfBenchmark.js:259</code> |  |
| <code>createScenarioKey</code> | function | <code>src/utils/pdfBenchmark.js:221</code> |  |
| <code>createScenarioLabel</code> | function | <code>src/utils/pdfBenchmark.js:208</code> |  |
| <code>createScenarioPdfConfig</code> | function | <code>src/utils/pdfBenchmark.js:425</code> |  |
| <code>delay</code> | function | <code>src/utils/pdfBenchmark.js:771</code> |  |
| <code>describeBenchmarkBatchPlan</code> | function | <code>src/utils/pdfBenchmark.js:182</code> | Describe the actual batch plan for one benchmark run. |
| <code>describeScenarioPlan</code> | function | <code>src/utils/pdfBenchmark.js:466</code> |  |
| <code>expandBenchmarkBatchSizes</code> | function | <code>src/utils/pdfBenchmark.js:502</code> | Expand configured benchmark sizes with values near the current auto plan. |
| <code>finalizePhaseSpans</code> | function | <code>src/utils/pdfBenchmark.js:644</code> |  |
| <code>finiteNumberOrNull</code> | function | <code>src/utils/pdfBenchmark.js:529</code> |  |
| <code>groupEventsByNumericKey</code> | function | <code>src/utils/pdfBenchmark.js:612</code> |  |
| <code>isPdfBenchmarkEnabled</code> | function | <code>src/utils/pdfBenchmark.js:762</code> |  |
| <code>normalizeBatchCounts</code> | function | <code>src/utils/pdfBenchmark.js:74</code> |  |
| <code>normalizeBatchSizes</code> | function | <code>src/utils/pdfBenchmark.js:57</code> |  |
| <code>normalizeBenchmarkConfig</code> | function | <code>src/utils/pdfBenchmark.js:736</code> |  |
| <code>normalizeInteger</code> | function | <code>src/utils/pdfBenchmark.js:47</code> |  |
| <code>normalizeIntegerList</code> | function | <code>src/utils/pdfBenchmark.js:93</code> |  |
| <code>normalizeMergeModes</code> | function | <code>src/utils/pdfBenchmark.js:127</code> |  |
| <code>normalizeProfile</code> | function | <code>src/utils/pdfBenchmark.js:144</code> |  |
| <code>normalizeStrategies</code> | function | <code>src/utils/pdfBenchmark.js:110</code> |  |
| <code>normalizeTimingPhase</code> | function | <code>src/utils/pdfBenchmark.js:538</code> |  |
| <code>recordPhaseSpan</code> | function | <code>src/utils/pdfBenchmark.js:556</code> |  |
| <code>resolveBenchmarkWorkerPolicy</code> | function | <code>src/utils/pdfBenchmark.js:168</code> | Resolve the PDF worker count with the same policy as generated-PDF output. |
| <code>roundMilliseconds</code> | function | <code>src/utils/pdfBenchmark.js:521</code> |  |
| <code>runPdfGenerationBenchmark</code> | function | <code>src/utils/pdfBenchmark.js:819</code> |  |
| <code>selectBenchmarkPages</code> | function | <code>src/utils/pdfBenchmark.js:798</code> | Pages to measure. |
| <code>summarizeBenchmarkTiming</code> | function | <code>src/utils/pdfBenchmark.js:672</code> |  |
| <code>summarizeTaskDurations</code> | function | <code>src/utils/pdfBenchmark.js:628</code> |  |
| <code>RetryingBinaryDataFactory#fetch</code> | function | <code>src/utils/pdfjsDocumentOptions.js:65</code> |  |
| <code>FETCH_RETRY_DELAYS_MS</code> | constant | <code>src/utils/pdfjsDocumentOptions.js:18</code> | Waits before the second and the third attempt to fetch a pdf.js resource. |
| <code>fetchBytesWithRetry</code> | function | <code>src/utils/pdfjsDocumentOptions.js:34</code> |  |
| <code>isTransientStatus</code> | function | <code>src/utils/pdfjsDocumentOptions.js:26</code> | A status that a later attempt can change. |
| <code>PDFJS_WASM_BASE_URL</code> | constant | <code>src/utils/pdfjsDocumentOptions.js:8</code> | Shared pdf.js document-loading options. |
| <code>RetryingBinaryDataFactory</code> | class | <code>src/utils/pdfjsDocumentOptions.js:55</code> | Fetches the resources pdf.js asks for \(its BinaryDataFactory option\). |
| <code>withPdfJsDocumentOptions</code> | function | <code>src/utils/pdfjsDocumentOptions.js:81</code> |  |
| <code>ensurePdfWorkerScript</code> | function | <code>src/utils/pdfjsWorkerScript.js:45</code> | Make sure that the pdf.js worker script can be fetched before pdf.js asks for it. |
| <code>fetchPdfWorkerScript</code> | function | <code>src/utils/pdfjsWorkerScript.js:19</code> |  |
| <code>PDF_WORKER_SCRIPT_RETRY_DELAYS_MS</code> | constant | <code>src/utils/pdfjsWorkerScript.js:10</code> | Waits before the second and the third attempt to fetch the pdf.js worker script. |
| <code>pdfWorkerScriptReady</code> | member | <code>src/utils/pdfjsWorkerScript.js:13</code> | The fetch of the pdf.js worker script: running or successful, never a failed one. |
| <code>normalizePdfLayoutValue</code> | function | <code>src/utils/pdfLayout.js:3</code> | Normalize a non-negative PDF layout setting without treating numeric zero as missing. |
| <code>PdfPageWorkerEntry</code> | typedef | <code>src/utils/pdfPageWorkerPool.js:50</code> |  |
| <code>PdfPageWorkerPool#PdfPageWorkerPool</code> | class | <code>src/utils/pdfPageWorkerPool.js:66</code> |  |
| <code>PdfPageWorkerPoolOptions</code> | typedef | <code>src/utils/pdfPageWorkerPool.js:43</code> |  |
| <code>buildSelectedOptionDetails</code> | function | <code>src/utils/pdfPrebuildPlan.js:140</code> |  |
| <code>clampInteger</code> | function | <code>src/utils/pdfPrebuildPlan.js:30</code> |  |
| <code>createPdfPrebuildAllPagesVariants</code> | function | <code>src/utils/pdfPrebuildPlan.js:312</code> | Create all cacheable all-pages PDF variant descriptors for a runtime config. |
| <code>createPdfPrebuildVariantKey</code> | function | <code>src/utils/pdfPrebuildPlan.js:366</code> |  |
| <code>createPrintFormatVariant</code> | function | <code>src/utils/pdfPrebuildPlan.js:233</code> |  |
| <code>createReasonVariants</code> | function | <code>src/utils/pdfPrebuildPlan.js:204</code> |  |
| <code>getActiveLanguageKey</code> | function | <code>src/utils/pdfPrebuildPlan.js:275</code> |  |
| <code>getPdfPrebuildAllPagesLanguageDependency</code> | function | <code>src/utils/pdfPrebuildPlan.js:290</code> | Return the language dependency that should invalidate an all-pages prebuild run. |
| <code>getReasonOptions</code> | function | <code>src/utils/pdfPrebuildPlan.js:180</code> |  |
| <code>isNonEmptyObject</code> | function | <code>src/utils/pdfPrebuildPlan.js:40</code> |  |
| <code>isReasonFieldShown</code> | function | <code>src/utils/pdfPrebuildPlan.js:190</code> | Whether the print dialog shows the reason field; mirrors usePrintRangeConfig . |
| <code>normalizeCopyMarkerStates</code> | function | <code>src/utils/pdfPrebuildPlan.js:66</code> |  |
| <code>normalizeLanguageList</code> | function | <code>src/utils/pdfPrebuildPlan.js:48</code> |  |
| <code>normalizePdfOrientationMode</code> | function | <code>src/utils/pdfPrebuildPlan.js:90</code> |  |
| <code>normalizePdfPrebuildAllPagesConfig</code> | function | <code>src/utils/pdfPrebuildPlan.js:158</code> |  |
| <code>resolveOptionPrintText</code> | function | <code>src/utils/pdfPrebuildPlan.js:118</code> | Resolve the string that should be used on physical print output for an option. |
| <code>resolvePrebuildPdfOrientation</code> | function | <code>src/utils/pdfPrebuildPlan.js:100</code> |  |
| <code>resolveVariantLanguageContext</code> | function | <code>src/utils/pdfPrebuildPlan.js:266</code> |  |
| <code>canReuseGeneratedPdfPrint</code> | function | <code>src/utils/pdfPrintCacheKey.js:110</code> | Active-page PDF output is a capture of the surface on screen. |
| <code>getPdfPrintCacheKey</code> | function | <code>src/utils/pdfPrintCacheKey.js:83</code> | Compare the content-affecting print settings that determine whether an existing generated PDF can be reused. |
| <code>getPdfPrintCacheKeyOptions</code> | function | <code>src/utils/pdfPrintCacheKey.js:33</code> |  |
| <code>isFullSessionPageSequence</code> | function | <code>src/utils/pdfPrintCacheKey.js:119</code> |  |
| <code>isPdfPrintCacheLanguageIgnored</code> | function | <code>src/utils/pdfPrintCacheKey.js:54</code> |  |
| <code>normalizePdfPrintCacheLanguageMode</code> | function | <code>src/utils/pdfPrintCacheKey.js:23</code> |  |
| <code>normalizePdfPrintCachePageNumbers</code> | function | <code>src/utils/pdfPrintCacheKey.js:62</code> |  |
| <code>stablePrintText</code> | function | <code>src/utils/pdfPrintCacheKey.js:15</code> |  |
| <code>applyPdfScaleOverride</code> | function | <code>src/utils/pdfResolution.js:120</code> | Apply an explicit per-render scale override to a normalized policy, the same way getPdfResolutionInputs does on the main thread: the override becomes a fixed scale and raises maxS... |
| <code>normalizePdfResolution</code> | function | <code>src/utils/pdfResolution.js:29</code> | Normalize a render config, including the legacy fullPageScale alias. |
| <code>PDF_POINTS_PER_INCH</code> | constant | <code>src/utils/pdfResolution.js:10</code> | PDF user space is 72 points per inch; a scale factor is therefore dpi / 72. |
| <code>PDF_RESOLUTION_SCALE_LIMIT</code> | constant | <code>src/utils/pdfResolution.js:17</code> | Upper bound for configured scale factors. |
| <code>resolvePdfRenderScale</code> | function | <code>src/utils/pdfResolution.js:62</code> | Resolve an effective scale without reading browser globals. |
| <code>resolvePdfResolutionBoost</code> | function | <code>src/utils/pdfResolution.js:100</code> | Double the current effective scale for a one-shot boost. |
| <code>resolvePdfViewportResolution</code> | function | <code>src/utils/pdfResolution.js:129</code> | Resolve a scale-one, already rotated PDF.js viewport and retain inputs for cache/boost checks. |
| <code>isPdfPage</code> | function | <code>src/utils/pdfResolutionBoost.js:39</code> |  |
| <code>makePdfResolutionPageKey</code> | function | <code>src/utils/pdfResolutionBoost.js:27</code> | The key the viewer context files a page&#39;s boost under. |
| <code>PdfResolutionBoostStatus</code> | typedef | <code>src/utils/pdfResolutionBoost.js:12</code> | available : the page can be rendered once more at a higher resolution. |
| <code>readPdfResolutionBoostStatus</code> | function | <code>src/utils/pdfResolutionBoost.js:50</code> | Where the boost of one page stands. |
| <code>getPdfResolutionDiagnostics</code> | function | <code>src/utils/pdfResolutionRuntime.js:39</code> | Effective PDF display diagnostics, with null scale until a page has been rendered. |
| <code>getPdfResolutionInputs</code> | function | <code>src/utils/pdfResolutionRuntime.js:15</code> | Capture serializable browser inputs before sending a render request to a window-less worker. |
| <code>recordPdfResolution</code> | function | <code>src/utils/pdfResolutionRuntime.js:34</code> | Record successful rendering/restoration only; never collect document identifiers. |
| <code>registerPdfViewerWidth</code> | function | <code>src/utils/pdfResolutionRuntime.js:9</code> | Register a live content-width measurement without triggering renders on resize. |
| <code>module:utils/pdfSignatureDocuments.buildSignatureDocuments</code> | function | <code>src/utils/pdfSignatureDocuments.js:119</code> | Fold per-file signature reports into per-document entries. |
| <code>module:utils/pdfSignatureDocuments.findSignatureDocumentBySourceKey</code> | function | <code>src/utils/pdfSignatureDocuments.js:220</code> |  |
| <code>module:utils/pdfSignatureDocuments.getPageSignatureDocumentKey</code> | function | <code>src/utils/pdfSignatureDocuments.js:55</code> | Document key of a page. |
| <code>module:utils/pdfSignatureDocuments.getSignatureFileHeading</code> | function | <code>src/utils/pdfSignatureDocuments.js:233</code> | Heading for one file of a multi-file document: &amp;quot;File k of m: name&amp;quot;, or &amp;quot;File k of m&amp;quot; when no file name is available. |
| <code>module:utils/pdfSignatureDocuments.getSignatureFilePages</code> | function | <code>src/utils/pdfSignatureDocuments.js:248</code> | Page range of a file inside its document, &amp;quot;Pages 19–24&amp;quot; or &amp;quot;Page 3&amp;quot;; &#39;&#39; when unknown. |
| <code>module:utils/pdfSignatureDocuments.getSourceFileNameFromUrl</code> | function | <code>src/utils/pdfSignatureDocuments.js:71</code> | Display file name from a source URL: the last path segment, only when it looks like a file name \(has an extension\). |
| <code>module:utils/pdfSignatureDocuments~pickNewestSignature</code> | function | <code>src/utils/pdfSignatureDocuments.js:95</code> |  |
| <code>module:utils/pdfSignatureDocuments~SignatureDocumentEntry</code> | typedef | <code>src/utils/pdfSignatureDocuments.js:34</code> |  |
| <code>module:utils/pdfSignatureDocuments~SignatureFileEntry</code> | typedef | <code>src/utils/pdfSignatureDocuments.js:20</code> |  |
| <code>module:utils/pdfSignatureDocuments.summarizeSignatureDocuments</code> | function | <code>src/utils/pdfSignatureDocuments.js:203</code> | Totals for the toolbar overview button, or null when nothing is signed \(the button is then not rendered\). |
| <code>module:utils/pdfSignatureDocuments</code> | module | <code>src/utils/pdfSignatureDocuments.js:2</code> | Per-document aggregation of PDF signature reports. |
| <code>module:utils/pdfSignatureInspector.disposePdfSignatureWorker</code> | function | <code>src/utils/pdfSignatureInspector.js:204</code> | Terminate the signature worker \(e.g. |
| <code>module:utils/pdfSignatureInspector.getDocumentSignatures</code> | function | <code>src/utils/pdfSignatureInspector.js:166</code> | Inspect the signatures of one document. |
| <code>module:utils/pdfSignatureInspector~InspectionError</code> | class | <code>src/utils/pdfSignatureInspector.js:29</code> | Rejection reason that carries the integrity code for the placeholder report. |
| <code>module:utils/pdfSignatureInspector</code> | module | <code>src/utils/pdfSignatureInspector.js:1</code> | PDF signature inspection - the single entry point for application code. |
| <code>module:utils/pdfSignatureInspector~workerHandle</code> | member | <code>src/utils/pdfSignatureInspector.js:44</code> | Lazily created worker handle: { worker, broken, pending } where pending maps requestId to its resolve/reject callbacks. |
| <code>module:utils/pdfSignatureRenderCheck.createRenderComparator</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:169</code> | Create a comparator for one file. |
| <code>module:utils/pdfSignatureRenderCheck~Encoder#digest</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:541</code> | SHA-256 of the encoding, with every large blob&#39;s own SHA-256 in its record. |
| <code>module:utils/pdfSignatureRenderCheck~Encoder</code> | class | <code>src/utils/pdfSignatureRenderCheck.js:443</code> | Deterministic, type-tagged binary encoding of structured-clone data, written into one growing buffer. |
| <code>module:utils/pdfSignatureRenderCheck~fingerprinted</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:298</code> | Wrap a loaded pdf.js document with cached, id-independent digests. |
| <code>module:utils/pdfSignatureRenderCheck~isInvisibleSignatureWidget</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:365</code> | A widget a document-timestamp append may add: a signature field that shows nothing. |
| <code>module:utils/pdfSignatureRenderCheck~Labels</code> | class | <code>src/utils/pdfSignatureRenderCheck.js:414</code> | Ids are numbered in order of first use per page. |
| <code>module:utils/pdfSignatureRenderCheck.RENDER_CHECK_MAX_PAGES</code> | constant | <code>src/utils/pdfSignatureRenderCheck.js:66</code> | Page budget: larger documents are not compared \(fail closed\). |
| <code>module:utils/pdfSignatureRenderCheck.RENDER_CHECK_MAX_TOTAL_MS</code> | constant | <code>src/utils/pdfSignatureRenderCheck.js:62</code> | Absolute cap for all comparisons of one comparator \(one file\), in ms. |
| <code>module:utils/pdfSignatureRenderCheck.RENDER_CHECK_PAGE_WATCHDOG_MS</code> | constant | <code>src/utils/pdfSignatureRenderCheck.js:64</code> | Longest one page, or the document-level sections, may take, in ms. |
| <code>module:utils/pdfSignatureRenderCheck.RENDER_CHECK_PER_PAGE_MS</code> | constant | <code>src/utils/pdfSignatureRenderCheck.js:60</code> | Allowance per page \(both revisions\), in ms. |
| <code>module:utils/pdfSignatureRenderCheck.RENDER_CHECK_STARTUP_MS</code> | constant | <code>src/utils/pdfSignatureRenderCheck.js:58</code> | Allowance for loading pdf.js and opening both revisions, in ms. |
| <code>module:utils/pdfSignatureRenderCheck.renderCheckBudgetMs</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:98</code> | Wall-clock budget for comparing a document of pageCount pages: startup + pageCount x per page, never more than the total cap. |
| <code>module:utils/pdfSignatureRenderCheck~RenderCheckError</code> | class | <code>src/utils/pdfSignatureRenderCheck.js:117</code> | Raised for anything that prevents a complete comparison. |
| <code>module:utils/pdfSignatureRenderCheck.renderCheckLimits</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:81</code> | The time limits, with optional overrides \(positive numbers only\). |
| <code>module:utils/pdfSignatureRenderCheck~RenderCheckLimits</code> | typedef | <code>src/utils/pdfSignatureRenderCheck.js:68</code> |  |
| <code>module:utils/pdfSignatureRenderCheck~RenderCheckResult</code> | typedef | <code>src/utils/pdfSignatureRenderCheck.js:125</code> |  |
| <code>module:utils/pdfSignatureRenderCheck.renderCheckVerdict</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:138</code> | Map a comparison result to a signature verdict. |
| <code>module:utils/pdfSignatureRenderCheck~RenderComparator</code> | typedef | <code>src/utils/pdfSignatureRenderCheck.js:149</code> |  |
| <code>module:utils/pdfSignatureRenderCheck.resolveResource</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:393</code> | The resolved object for an id, from the one container pdf.js sends it to: g_* ids \(fonts, globally cached images\) are document-wide commonObjs , every other id is the page&#39;s objs . |
| <code>module:utils/pdfSignatureRenderCheck~resourceValue</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:401</code> | Plain data for a resolved pdf.js object; fonts expose their state through getters. |
| <code>module:utils/pdfSignatureRenderCheck</code> | module | <code>src/utils/pdfSignatureRenderCheck.js:1</code> | pdf.js differential confirmation for appended revisions. |
| <code>module:utils/pdfSignatureRenderCheck~withoutSignatureFields</code> | function | <code>src/utils/pdfSignatureRenderCheck.js:375</code> | Signature-typed form fields are dropped; what they show is in the page annotations. |
| <code>module:utils/pdfSignatureRevisions~activeXrefChain</code> | function | <code>src/utils/pdfSignatureRevisions.js:556</code> | Return the signed revision&#39;s active cross-reference sections, newest first. |
| <code>module:utils/pdfSignatureRevisions.allDicts</code> | function | <code>src/utils/pdfSignatureRevisions.js:216</code> | The single enumeration point for revision rules. |
| <code>module:utils/pdfSignatureRevisions~assertLinearizationIgnored</code> | function | <code>src/utils/pdfSignatureRevisions.js:600</code> | pdf.js reads a file as linearized when its first object is a dictionary with /Linearized &amp;gt; 0 and an /L equal to the length it measures from the %PDF- header \(Linearization.crea... |
| <code>module:utils/pdfSignatureRevisions~assertNoEscapedSecurityKeys</code> | function | <code>src/utils/pdfSignatureRevisions.js:672</code> | pdf-lib and pdf.js decode #xx escapes in names differently \(pdf-lib only uppercase hex\), so an escaped duplicate of a security key \(an escaped /Root in a trailer, /L in a lineariz... |
| <code>module:utils/pdfSignatureRevisions~assertRawStartxrefs</code> | function | <code>src/utils/pdfSignatureRevisions.js:646</code> | pdf.js starts at the LAST startxref it finds in the raw bytes, including bytes inside stream data that pdf-lib skips by /Length. |
| <code>module:utils/pdfSignatureRevisions~assertXrefConsistent</code> | function | <code>src/utils/pdfSignatureRevisions.js:776</code> | Step 2 \(mandatory, design flag F-a\): every appended cross-reference entry must point at the definition pdf-lib used, so pdf.js \(offsets\) and pdf-lib \(last definition\) see the same... |
| <code>module:utils/pdfSignatureRevisions.classifyAppendedRevisions</code> | function | <code>src/utils/pdfSignatureRevisions.js:266</code> | Classify the unsigned data appended after a signature&#39;s covered range. |
| <code>module:utils/pdfSignatureRevisions~collectShallowRefs</code> | function | <code>src/utils/pdfSignatureRevisions.js:908</code> | Every object number referenced directly by the given objects \(no resolution\). |
| <code>module:utils/pdfSignatureRevisions.createRevisionLog</code> | function | <code>src/utils/pdfSignatureRevisions.js:58</code> | Create an empty revision log. |
| <code>module:utils/pdfSignatureRevisions.decodeXrefStream</code> | function | <code>src/utils/pdfSignatureRevisions.js:931</code> | Decode the entries of a cross-reference stream \(ISO 32000-1 7.5.8\), including the PNG predictors writers commonly use. |
| <code>module:utils/pdfSignatureRevisions~DTS_FIELD_KEYS</code> | constant | <code>src/utils/pdfSignatureRevisions.js:42</code> | Keys a new document-timestamp field \(merged with its widget\) may carry. |
| <code>module:utils/pdfSignatureRevisions~DTS_WIDGET_KEYS</code> | constant | <code>src/utils/pdfSignatureRevisions.js:44</code> | Keys a separate widget of a new document-timestamp field may carry. |
| <code>module:utils/pdfSignatureRevisions~EXEMPT_CATALOG_KEYS</code> | constant | <code>src/utils/pdfSignatureRevisions.js:40</code> | Catalog entries an unsigned update may add or change without touching content. |
| <code>module:utils/pdfSignatureRevisions.hasEscapedSecurityKey</code> | function | <code>src/utils/pdfSignatureRevisions.js:693</code> | Tokenize raw PDF source and report whether a dictionary KEY is a # -escaped spelling \(uppercase or lowercase hex, as pdf.js decodes it\) of one of SECURITY_KEYS. |
| <code>module:utils/pdfSignatureRevisions.installRevisionLogHooks</code> | function | <code>src/utils/pdfSignatureRevisions.js:105</code> | Install the revision-log hooks on a pdf-lib PDFParser INSTANCE \(never on a prototype\). |
| <code>module:utils/pdfSignatureRevisions~linearizedFirstPageSection</code> | function | <code>src/utils/pdfSignatureRevisions.js:621</code> | The first-page cross-reference section of a signed linearized file \(ISO 32000-1 Annex F\), or null. |
| <code>module:utils/pdfSignatureRevisions~noteStream</code> | function | <code>src/utils/pdfSignatureRevisions.js:85</code> | Called by the structural-stream decoder for a top-level ObjStm/XRef stream. |
| <code>module:utils/pdfSignatureRevisions~reachable</code> | function | <code>src/utils/pdfSignatureRevisions.js:886</code> | Object numbers reachable from values through map \(final state\), capped. |
| <code>module:utils/pdfSignatureRevisions~revisionMaps</code> | function | <code>src/utils/pdfSignatureRevisions.js:531</code> | The state at E \( pre : last definition before E\), the appended definitions per object number, and the final state \( post : pdf-lib&#39;s last definition\). |
| <code>module:utils/pdfSignatureRevisions~RevisionVerdict</code> | typedef | <code>src/utils/pdfSignatureRevisions.js:32</code> |  |
| <code>module:utils/pdfSignatureRevisions~SECURITY_KEYS</code> | constant | <code>src/utils/pdfSignatureRevisions.js:51</code> | Keys whose spelling must agree between pdf-lib and pdf.js \(see hasEscapedSecurityKey\). |
| <code>module:utils/pdfSignatureRevisions</code> | module | <code>src/utils/pdfSignatureRevisions.js:1</code> | Appended-revision classifier for PDF signatures. |
| <code>module:utils/pdfSignatureRevisions~Verdict</code> | class | <code>src/utils/pdfSignatureRevisions.js:249</code> |  |
| <code>module:utils/pdfSignatures.collectPdfSignatures</code> | function | <code>src/utils/pdfSignatures.js:1484</code> | Collect signature information from PDF bytes. |
| <code>module:utils/pdfSignatures~curvePointSize</code> | function | <code>src/utils/pdfSignatures.js:692</code> | Point size of the certificate&#39;s named curve, or null when the SPKI does not name one of the WebCrypto curves. |
| <code>module:utils/pdfSignatures~DECODABLE_STREAM_FILTERS</code> | constant | <code>src/utils/pdfSignatures.js:139</code> | Structural stream filters pdf-lib&#39;s decodePDFRawStream can decode. |
| <code>module:utils/pdfSignatures~discoverSignatures</code> | function | <code>src/utils/pdfSignatures.js:346</code> | Walk every indirect object; collect signature dictionaries together with the field dictionary that references them \(for /T\). |
| <code>module:utils/pdfSignatures~errorSignatureReport</code> | function | <code>src/utils/pdfSignatures.js:1266</code> | Placeholder for an exception: ViewerLimitError -&amp;gt; not checked with its code, anything else -&amp;gt; indeterminate. |
| <code>module:utils/pdfSignatures.indeterminateSignatureReport</code> | function | <code>src/utils/pdfSignatures.js:1255</code> | Inspection failed in a way that is neither a known viewer limit nor proof of a defect \(shown as a warning\). |
| <code>module:utils/pdfSignatures.installIndirectObjectHeaderProbe</code> | function | <code>src/utils/pdfSignatures.js:1300</code> | pdf-lib&#39;s skipJibberish probes every byte of leading junk with matchIndirectObjectHeader, which throws \(building an Error\) on each miss: ~17 us per byte, so a 64 KiB prefix cost a... |
| <code>module:utils/pdfSignatures.notCheckedSignatureReport</code> | function | <code>src/utils/pdfSignatures.js:1244</code> | The viewer could not inspect the document&#39;s signatures because of its own limits \(budget, worker, library, read error\); there is no evidence of a defect. |
| <code>module:utils/pdfSignatures~oidOf</code> | function | <code>src/utils/pdfSignatures.js:678</code> | Dotted OID of an asn1js ObjectIdentifier \(or raw OID element\), else null. |
| <code>module:utils/pdfSignatures.parsePdfDateString</code> | function | <code>src/utils/pdfSignatures.js:273</code> | Parse a PDF date string \(&amp;quot;D:YYYYMMDDHHmmSS+02&#39;30&#39;&amp;quot;, also without the D: prefix, with partial fields, or without a timezone - a missing timezone is treated as UTC\). |
| <code>module:utils/pdfSignatures~PdfSignatureInfo</code> | typedef | <code>src/utils/pdfSignatures.js:23</code> | One inspected PDF signature \(level-1 integrity view\). |
| <code>module:utils/pdfSignatures~PdfSignatureIntegrity</code> | typedef | <code>src/utils/pdfSignatures.js:65</code> | Produced integrity values. |
| <code>module:utils/pdfSignatures~PdfSignatureIntegrityCode</code> | typedef | <code>src/utils/pdfSignatures.js:71</code> | Closed set of integrity codes \(see INTEGRITY_CODES in utils/pdfSignatureStatus.js\). |
| <code>module:utils/pdfSignatures~PdfSignatureReport</code> | typedef | <code>src/utils/pdfSignatures.js:76</code> |  |
| <code>module:utils/pdfSignatures~pdfText</code> | function | <code>src/utils/pdfSignatures.js:260</code> | Decode a PDF text string object \(literal string or hex string\) to a JS string, honouring the UTF-16BE byte-order mark. |
| <code>module:utils/pdfSignatures~placeholderSignatureReport</code> | function | <code>src/utils/pdfSignatures.js:1226</code> | Document-level placeholder: one signature entry without identity fields, so an inspection failure never claims that the document is unsigned. |
| <code>module:utils/pdfSignatures~setIntegrity</code> | function | <code>src/utils/pdfSignatures.js:496</code> |  |
| <code>module:utils/pdfSignatures~setIntegrityFromError</code> | function | <code>src/utils/pdfSignatures.js:509</code> | Classify an exception: a ViewerLimitError is not-checked-in-viewer with its own code, anything else cannot be classified and is indeterminate . |
| <code>module:utils/pdfSignatures.SUPPORTED_SUBFILTERS</code> | constant | <code>src/utils/pdfSignatures.js:84</code> | SubFilters with level-1 handling. |
| <code>module:utils/pdfSignatures~updateSigningTimeWindow</code> | function | <code>src/utils/pdfSignatures.js:875</code> | Compare only the selected signing time with the certificate window, never with now. |
| <code>module:utils/pdfSignatures</code> | module | <code>src/utils/pdfSignatures.js:1</code> | PDF signature collection - level 1 integrity inspection. |
| <code>module:utils/pdfSignatures~verifyCmsSignature</code> | function | <code>src/utils/pdfSignatures.js:1152</code> | Verify the CMS signature value with WebCrypto. |
| <code>module:utils/pdfSignatures~verifyEmbeddedSignatureTimestamp</code> | function | <code>src/utils/pdfSignatures.js:933</code> | Verify the unsigned id-aa-signatureTimeStampToken attribute, when present. |
| <code>module:utils/pdfSignatures~verifySignedDataStructure</code> | function | <code>src/utils/pdfSignatures.js:738</code> | Parse and verify one CMS SignedData structure. |
| <code>module:utils/pdfSignatures~ViewerLimitError</code> | class | <code>src/utils/pdfSignatures.js:147</code> | A check the viewer could not perform because of its own limits \(budget, missing algorithm, failing machinery\), with no evidence of a defect. |
| <code>module:utils/pdfSignatures~WEBCRYPTO_HASHES</code> | constant | <code>src/utils/pdfSignatures.js:137</code> | Hash names WebCrypto implements. |
| <code>module:utils/pdfSignatureStatus.formatSignatureTime</code> | function | <code>src/utils/pdfSignatureStatus.js:289</code> | Format a signature-related ISO time \(signing, validation, certificate validity\) as local time, &amp;quot;2022-04-27 19:55&amp;quot;, in both supported languages. |
| <code>module:utils/pdfSignatureStatus.getIntegrityCodeText</code> | function | <code>src/utils/pdfSignatureStatus.js:204</code> | Localized plain-language line for an integrity code, or null for a missing or unknown code \(closed set, nothing outside it is ever rendered\). |
| <code>module:utils/pdfSignatureStatus.getIntegrityLabel</code> | function | <code>src/utils/pdfSignatureStatus.js:183</code> | Shared localized status text for the badge tooltip and the dialogs. |
| <code>module:utils/pdfSignatureStatus.getReportSignatureSeverity</code> | function | <code>src/utils/pdfSignatureStatus.js:172</code> | Worst severity across all signatures. |
| <code>module:utils/pdfSignatureStatus.getSignatureCount</code> | function | <code>src/utils/pdfSignatureStatus.js:265</code> |  |
| <code>module:utils/pdfSignatureStatus.getSignatureSeverity</code> | function | <code>src/utils/pdfSignatureStatus.js:159</code> | Severity of one signature: the worse of its integrity and its signing-time check. |
| <code>module:utils/pdfSignatureStatus.getSigningTimeCheckLabel</code> | function | <code>src/utils/pdfSignatureStatus.js:218</code> | Localized signing-time check text, or null when the signature carries no signing-time check \(the parser has not checked it\). |
| <code>module:utils/pdfSignatureStatus.getSigningTimeWarningSignature</code> | function | <code>src/utils/pdfSignatureStatus.js:239</code> | The most severe signing-time check among signatures that carry one, or null when none of them is a warning. |
| <code>module:utils/pdfSignatureStatus.getWorstSignatureIntegrity</code> | function | <code>src/utils/pdfSignatureStatus.js:251</code> | The worst integrity status among a document&#39;s signatures, or null when there are none. |
| <code>module:utils/pdfSignatureStatus~INTEGRITY_ALIASES</code> | constant | <code>src/utils/pdfSignatureStatus.js:40</code> | Legacy values accepted from older caches. |
| <code>module:utils/pdfSignatureStatus.INTEGRITY_CODES</code> | constant | <code>src/utils/pdfSignatureStatus.js:66</code> | Closed set of integrityCode values produced by utils/pdfSignatures.js and utils/pdfSignatureInspector.js. |
| <code>module:utils/pdfSignatureStatus~INTEGRITY_WORST_FIRST</code> | constant | <code>src/utils/pdfSignatureStatus.js:50</code> | Integrity statuses ordered worst-first. |
| <code>module:utils/pdfSignatureStatus.normalizeSignatureIntegrity</code> | function | <code>src/utils/pdfSignatureStatus.js:121</code> | Fail closed for missing, unexpected and inherited property names: anything outside the known set \(after resolving legacy aliases\) is unreadable . |
| <code>module:utils/pdfSignatureStatus.normalizeSigningTimeCheck</code> | function | <code>src/utils/pdfSignatureStatus.js:144</code> | Missing values mean the check was not performed; an unknown string fails closed to outside-validity \(a warning\). |
| <code>module:utils/pdfSignatureStatus.normalizeUncheckedSeverity</code> | function | <code>src/utils/pdfSignatureStatus.js:134</code> | The site switch pdfSignatures.uncheckedSeverity : exactly &#39;warning&#39; shows not-checked signatures as warnings; anything else keeps them &#39;ok&#39;. |
| <code>module:utils/pdfSignatureStatus~pad2</code> | function | <code>src/utils/pdfSignatureStatus.js:278</code> |  |
| <code>module:utils/pdfSignatureStatus.reportHasSignatures</code> | function | <code>src/utils/pdfSignatureStatus.js:273</code> |  |
| <code>module:utils/pdfSignatureStatus~SEVERITY_BY_INTEGRITY</code> | constant | <code>src/utils/pdfSignatureStatus.js:25</code> | Severity class per integrity status. |
| <code>module:utils/pdfSignatureStatus~SEVERITY_BY_SIGNING_TIME_CHECK</code> | constant | <code>src/utils/pdfSignatureStatus.js:96</code> | Severity per signing-time check. |
| <code>module:utils/pdfSignatureStatus.SIGNING_TIME_CODES</code> | constant | <code>src/utils/pdfSignatureStatus.js:104</code> | Closed set of signingTimeCode values; texts under signatures.signingTimeCode.&amp;lt;code&amp;gt; . |
| <code>module:utils/pdfSignatureStatus</code> | module | <code>src/utils/pdfSignatureStatus.js:2</code> | Signature UI status helpers for browser integrity. |
| <code>canvasFont</code> | function | <code>src/utils/pdfTextEncoding.js:131</code> |  |
| <code>createCanvas</code> | function | <code>src/utils/pdfTextEncoding.js:101</code> |  |
| <code>createTextImage</code> | function | <code>src/utils/pdfTextEncoding.js:186</code> | Draw one run on a canvas. |
| <code>drawPdfHeaderMarker</code> | function | <code>src/utils/pdfTextEncoding.js:276</code> | Write the copy marker centred at the top of the page box, in bold on a white field so that it can be read on a dark page. |
| <code>drawPdfText</code> | function | <code>src/utils/pdfTextEncoding.js:218</code> | Draw one line of text with its baseline at y . |
| <code>drawUnavailablePdfPage</code> | function | <code>src/utils/pdfTextEncoding.js:307</code> | Write the text of a stand-in sheet in the middle of the page box, shrunk to fit on one line. |
| <code>fitsBuiltInPdfFont</code> | function | <code>src/utils/pdfTextEncoding.js:64</code> |  |
| <code>getMeasuringContext</code> | function | <code>src/utils/pdfTextEncoding.js:115</code> |  |
| <code>getState</code> | function | <code>src/utils/pdfTextEncoding.js:42</code> |  |
| <code>isBuiltInCharacter</code> | function | <code>src/utils/pdfTextEncoding.js:55</code> |  |
| <code>measureBuiltInText</code> | function | <code>src/utils/pdfTextEncoding.js:144</code> |  |
| <code>measurePdfText</code> | function | <code>src/utils/pdfTextEncoding.js:173</code> | Width of a text as drawPdfText draws it. |
| <code>measureRun</code> | function | <code>src/utils/pdfTextEncoding.js:157</code> |  |
| <code>PdfTextState</code> | typedef | <code>src/utils/pdfTextEncoding.js:28</code> |  |
| <code>replaceMissingCharacters</code> | function | <code>src/utils/pdfTextEncoding.js:92</code> |  |
| <code>splitTextRuns</code> | function | <code>src/utils/pdfTextEncoding.js:73</code> | Split text into runs of whole words that fit the built-in fonts, and runs that do not. |
| <code>TEXT_IMAGE_SCALE</code> | constant | <code>src/utils/pdfTextEncoding.js:21</code> | Pixels per point: about 290 dpi. |
| <code>WINDOWS_1252_EXTRA</code> | constant | <code>src/utils/pdfTextEncoding.js:14</code> | Characters of Windows-1252 in 0x80-0x9F. |
| <code>batchProgressUnitsFromEvent</code> | function | <code>src/utils/pdfWorkerDispatcher.js:156</code> | Convert worker phases to deterministic job units: 1 unit for loading the PDF engine per batch 1 unit per loaded page image 1 unit per generated page 1 unit for finalizing each par... |
| <code>clampInteger</code> | function | <code>src/utils/pdfWorkerDispatcher.js:41</code> |  |
| <code>clampNumber</code> | function | <code>src/utils/pdfWorkerDispatcher.js:114</code> |  |
| <code>countBatchJobUnits</code> | function | <code>src/utils/pdfWorkerDispatcher.js:124</code> |  |
| <code>createBatchJob</code> | function | <code>src/utils/pdfWorkerDispatcher.js:276</code> |  |
| <code>createPdfProgressPlan</code> | function | <code>src/utils/pdfWorkerDispatcher.js:135</code> |  |
| <code>createPdfWithWorkerDispatcher</code> | function | <code>src/utils/pdfWorkerDispatcher.js:386</code> | Dispatch generated-PDF work to the worker layer. |
| <code>mergePdfBlobs</code> | function | <code>src/utils/pdfWorkerDispatcher.js:363</code> |  |
| <code>mergePdfBlobsSinglePass</code> | function | <code>src/utils/pdfWorkerDispatcher.js:321</code> |  |
| <code>PdfWorkerBatch</code> | typedef | <code>src/utils/pdfWorkerDispatcher.js:16</code> |  |
| <code>PdfWorkerPlan</code> | typedef | <code>src/utils/pdfWorkerDispatcher.js:23</code> |  |
| <code>planPdfWorkerBatches</code> | function | <code>src/utils/pdfWorkerDispatcher.js:78</code> | Split pages into worker tasks. |
| <code>progressValueFromWorkerEvent</code> | function | <code>src/utils/pdfWorkerDispatcher.js:299</code> |  |
| <code>resolveAutoPdfWorkerBatchSize</code> | function | <code>src/utils/pdfWorkerDispatcher.js:56</code> | Pick a conservative future batch size from a pages-per-worker target. |
| <code>runLimitedTasks</code> | function | <code>src/utils/pdfWorkerDispatcher.js:188</code> | Run async work with a small in-process dispatcher. |
| <code>runPdfWorkerTask</code> | function | <code>src/utils/pdfWorkerDispatcher.js:217</code> |  |
| <code>sumProgress</code> | function | <code>src/utils/pdfWorkerDispatcher.js:310</code> |  |
| <code>throwIfAborted</code> | function | <code>src/utils/pdfWorkerDispatcher.js:101</code> |  |
| <code>escapeMetaName</code> | function | <code>src/utils/performanceOverlayFlag.js:14</code> |  |
| <code>isPerformanceOverlayEnabled</code> | function | <code>src/utils/performanceOverlayFlag.js:72</code> | Determine whether the diagnostics/performance overlay is enabled. |
| <code>readRuntimeBooleanFlag</code> | function | <code>src/utils/performanceOverlayFlag.js:34</code> | Resolve a boolean flag from \(precedence order\): window. |
| <code>PERF_OVERLAY_COLLAPSED_STORAGE_KEY</code> | constant | <code>src/utils/perfOverlayCollapsedPreference.js:2</code> | Browser-local preference for the optional performance overlay. |
| <code>readPerfOverlayCollapsed</code> | function | <code>src/utils/perfOverlayCollapsedPreference.js:8</code> | Read the saved preference, defaulting to expanded if storage is unavailable. |
| <code>storePerfOverlayCollapsed</code> | function | <code>src/utils/perfOverlayCollapsedPreference.js:21</code> | Save the preference and return the collapsed state to use. |
| <code>beginComposedPage</code> | function | <code>src/utils/printCore.js:732</code> | Shared set-up of a composed compare page: place both pages, size the offscreen canvas and paint a white sheet. |
| <code>collectAllPrintableDataUrlsFromDom</code> | function | <code>src/utils/printCore.js:900</code> | Collect printable image sources from the DOM as a fallback when the renderer handle cannot provide an explicit all-pages list. |
| <code>CompareCurtainPrintView</code> | typedef | <code>src/utils/printCore.js:554</code> | View state of the curtain view needed to print it \(utils/compareCurtain.js\). |
| <code>CompareOverlayPrintView</code> | typedef | <code>src/utils/printCore.js:545</code> | View state of the overlay view needed to print it \(utils/compareOverlay.js\). |
| <code>composeCompareCurtainCanvas</code> | function | <code>src/utils/printCore.js:783</code> | Compose the curtain view onto one canvas: page A whole, page B clipped to its side of the border \(below a horizontal border, right of a vertical one\), each page with its own compa... |
| <code>composeCompareOverlayCanvas</code> | function | <code>src/utils/printCore.js:761</code> | Compose the overlay view onto one canvas: the bottom page opaque, the top page at the view&#39;s opacity, each page with its own compare transform. |
| <code>ComposedPagePlacement</code> | typedef | <code>src/utils/printCore.js:564</code> | One page placed in the shared page-pixel space of a composed compare page. |
| <code>composePagePrintCanvas</code> | function | <code>src/utils/printCore.js:692</code> | Active page output uses the untransformed page frame as its sheet. |
| <code>createHiddenIframe</code> | function | <code>src/utils/printCore.js:277</code> | Create the temporary hidden iframe used as the print document host. |
| <code>createPrintError</code> | function | <code>src/utils/printCore.js:49</code> | Report a print that cannot be carried out. |
| <code>drawComposedPage</code> | function | <code>src/utils/printCore.js:670</code> | Draw one placed page onto the composed canvas. |
| <code>getLeaseRelease</code> | function | <code>src/utils/printCore.js:956</code> | Get the function that releases print URL leases held through the document renderer. |
| <code>getODVConfig</code> | function | <code>src/utils/printCore.js:235</code> | Read runtime configuration from the globals populated by public/odv.config.js . |
| <code>getPrintableDataUrl</code> | function | <code>src/utils/printCore.js:186</code> | Safely derive a printable data URL from an element that is either a or an . |
| <code>handlePrint</code> | function | <code>src/utils/printCore.js:372</code> | Handles the print functionality for the CURRENT page/image. |
| <code>handlePrintAll</code> | function | <code>src/utils/printCore.js:1017</code> | Print all available pages in viewer order. |
| <code>handlePrintCompareCurtain</code> | function | <code>src/utils/printCore.js:887</code> | Print the curtain view as ONE page: page A with page B clipped at the current border, each page with its own compare transform. |
| <code>handlePrintCompareOverlay</code> | function | <code>src/utils/printCore.js:871</code> | Print the overlay view as ONE page: page B over page A at the current opacity, each page with its own compare transform. |
| <code>handlePrintCurrentComparison</code> | function | <code>src/utils/printCore.js:461</code> | Print both currently visible compare panes as a two-page print job. |
| <code>handlePrintRange</code> | function | <code>src/utils/printCore.js:1165</code> | Print an inclusive page range. |
| <code>handlePrintSequence</code> | function | <code>src/utils/printCore.js:1093</code> | Print an explicit page sequence such as 3,1,2 . |
| <code>HiddenIframe</code> | typedef | <code>src/utils/printCore.js:117</code> | Return type for the hidden-iframe factory. |
| <code>HiddenPrintJob</code> | typedef | <code>src/utils/printCore.js:124</code> | One print through the hidden iframe. |
| <code>isLeasableSurfaceUrl</code> | function | <code>src/utils/printCore.js:919</code> | Only blob URLs can be revoked mid-print by the provider; data: and remote URLs need no lease \(releasing them is a no-op\). |
| <code>isPageUnavailable</code> | function | <code>src/utils/printCore.js:712</code> | The requested page failed to load, as opposed to being on screen or still loading. |
| <code>isVisiblyMeasurable</code> | function | <code>src/utils/printCore.js:144</code> | Check whether a candidate element is both present in layout and not hidden by basic CSS visibility. |
| <code>leaseSurfaceBlobUrl</code> | function | <code>src/utils/printCore.js:932</code> | Lease a live surface blob URL for the duration of a print flow so a supersession \(resolution boost, force-refresh\) cannot revoke it mid-print. |
| <code>PageRange</code> | typedef | <code>src/utils/printCore.js:75</code> | A 1-based inclusive page range. |
| <code>pickLargestVisibleElement</code> | function | <code>src/utils/printCore.js:161</code> | Best-effort: pick the largest visible or inside a container \(or document\). |
| <code>placeComposedPage</code> | function | <code>src/utils/printCore.js:601</code> | Placement of one page in the shared page-pixel space. |
| <code>placedPageBounds</code> | function | <code>src/utils/printCore.js:621</code> |  |
| <code>PrintAllOptions</code> | typedef | <code>src/utils/printCore.js:82</code> | Options for printing multiple pages \(all/range/sequence\). |
| <code>PrintCandidate</code> | typedef | <code>src/utils/printCore.js:98</code> | Internal: candidate node for &amp;quot;largest visible&amp;quot; heuristics. |
| <code>printComposedComparison</code> | function | <code>src/utils/printCore.js:819</code> | Shared body of the overlay and curtain print \(after their invoked log line\): one composed page through the single-page print document, with the same config and base token context... |
| <code>PrintHeaderCfg</code> | typedef | <code>src/utils/printCore.js:105</code> | Print header config \(runtime\) consumed by the print overlay logic. |
| <code>printInHiddenIframe</code> | function | <code>src/utils/printCore.js:314</code> | Render a print document in a hidden iframe and print it. |
| <code>PrintOptions</code> | typedef | <code>src/utils/printCore.js:59</code> | Options for single-page printing. |
| <code>printSurfaceUrls</code> | function | <code>src/utils/printCore.js:506</code> | Print page surfaces that are already read from the screen; null prints a stand-in sheet. |
| <code>resolveActiveNode</code> | function | <code>src/utils/printCore.js:258</code> | Attempt to resolve the currently active visual node to print. |
| <code>resolveAllPageDataUrls</code> | function | <code>src/utils/printCore.js:981</code> | Resolve all printable page URLs, preferring the renderer&#39;s imperative API and falling back to DOM inspection. |
| <code>resolveComposeFrame</code> | function | <code>src/utils/printCore.js:644</code> | The area of the composed page in page pixels: the visible stage when its size is known \(both pages share the stage&#39;s top-left as origin\), otherwise the union of both transformed p... |
| <code>resolveOrientation</code> | function | <code>src/utils/printCore.js:221</code> | Compute page orientation from dimensions when options.orientation === &#39;auto&#39;. |
| <code>resolvePrintableSurface</code> | function | <code>src/utils/printCore.js:717</code> | Active print/export preserves fine geometry; composed views explicitly use raw surfaces. |
| <code>surfaceSize</code> | function | <code>src/utils/printCore.js:583</code> | Intrinsic pixel size of a rendered page surface \(the canvas already carries the quarter turn\). |
| <code>DATE_TIME_TOKEN_RE</code> | constant | <code>src/utils/printDateTime.js:10</code> | {{now}} , ${date} , {{time\|\|&#39;-&#39;}} : the built-in tokens, not a path such as {{metadata.date}} . |
| <code>getPrintedDateTimeText</code> | function | <code>src/utils/printDateTime.js:40</code> | The date and time text a PDF made at date prints. |
| <code>getPrintedDateTimeTokens</code> | function | <code>src/utils/printDateTime.js:19</code> | The built-in date and time tokens of the header and footer. |
| <code>buildOverlayElement</code> | function | <code>src/utils/printDom.js:230</code> | Build a header/footer DIV element for a page using config + tokens. |
| <code>buildPrintCss</code> | function | <code>src/utils/printDom.js:136</code> | Build the print-only CSS string \(inlined within the print iframe\). |
| <code>buildPrintFormatElements</code> | function | <code>src/utils/printDom.js:278</code> | Build configured print-format header/watermark elements for a page. |
| <code>buildUnavailablePageElement</code> | function | <code>src/utils/printDom.js:356</code> | Content of the sheet that stands in for a page without an image. |
| <code>enabled</code> | function | <code>src/utils/printDom.js:125</code> |  |
| <code>ensureBody</code> | function | <code>src/utils/printDom.js:205</code> |  |
| <code>ensureHead</code> | function | <code>src/utils/printDom.js:179</code> |  |
| <code>mergeOverlayCss</code> | function | <code>src/utils/printDom.js:451</code> |  |
| <code>normalizeApplyTo</code> | function | <code>src/utils/printDom.js:87</code> | Normalize runtime overlay application mode. |
| <code>normalizeNonNegativeNumber</code> | function | <code>src/utils/printDom.js:77</code> | Normalize an unknown configuration value to a non-negative number. |
| <code>normalizePageOrientation</code> | function | <code>src/utils/printDom.js:108</code> |  |
| <code>normalizeTrustedExtraCss</code> | function | <code>src/utils/printDom.js:117</code> |  |
| <code>populateBodyAndPrint</code> | function | <code>src/utils/printDom.js:378</code> | Attach pages and images into the \(cleared\) body, wait for image terminal states, then print. |
| <code>PrintOverlayCfg</code> | typedef | <code>src/utils/printDom.js:26</code> | Print overlay config \(runtime\) consumed by the print overlay logic. |
| <code>renderMultiDocument</code> | function | <code>src/utils/printDom.js:511</code> | Render a multi-page print document in the given print iframe document. |
| <code>renderSingleDocument</code> | function | <code>src/utils/printDom.js:473</code> | Render a single-page print document in the given print iframe document. |
| <code>shouldApplyOverlay</code> | function | <code>src/utils/printDom.js:98</code> |  |
| <code>TokenContext</code> | typedef | <code>src/utils/printDom.js:38</code> | Token context used by templates. |
| <code>tr</code> | function | <code>src/utils/printDom.js:64</code> | Tiny helper to translate with safe fallback. |
| <code>waitForImagesToLoad</code> | function | <code>src/utils/printDom.js:321</code> |  |
| <code>parsePrintSequence</code> | function | <code>src/utils/printParse.js:51</code> | Parse &amp;quot;Custom pages&amp;quot; into a sequence. |
| <code>ParseResult</code> | typedef | <code>src/utils/printParse.js:16</code> | Result of parsing a custom pages string. |
| <code>tr</code> | function | <code>src/utils/printParse.js:31</code> | Tiny helper to translate with safe fallback. |
| <code>addImageWithFallback</code> | function | <code>src/utils/printPdf.js:1124</code> |  |
| <code>appendRichColumnLine</code> | function | <code>src/utils/printPdf.js:649</code> |  |
| <code>appendRichLineBreak</code> | function | <code>src/utils/printPdf.js:610</code> |  |
| <code>appendRichText</code> | function | <code>src/utils/printPdf.js:620</code> |  |
| <code>asNumber</code> | function | <code>src/utils/printPdf.js:243</code> | Convert a value to a finite number for PDF layout calculations. |
| <code>blobToDataUrl</code> | function | <code>src/utils/printPdf.js:2665</code> |  |
| <code>buildPdfPagePlans</code> | function | <code>src/utils/printPdf.js:1775</code> |  |
| <code>calculateOverlayReserve</code> | function | <code>src/utils/printPdf.js:1824</code> |  |
| <code>canvasToBlob</code> | function | <code>src/utils/printPdf.js:2650</code> |  |
| <code>canvasToPngDataUrl</code> | function | <code>src/utils/printPdf.js:2636</code> | Convert a canvas to a PNG data URL without using synchronous toDataURL when browser support for async toBlob is available. |
| <code>clamp01</code> | function | <code>src/utils/printPdf.js:268</code> | Clamp a numeric value to the inclusive 0..1 range. |
| <code>collectedSourceLeases</code> | constant | <code>src/utils/printPdf.js:2504</code> | Exact lease entries behind each array returned by collectPrintablePdfSources and the function that releases them, so releasePrintablePdfSources releases what was leased rather tha... |
| <code>collectPrintablePdfSources</code> | function | <code>src/utils/printPdf.js:2515</code> | Collect printable page image URLs without creating or opening a PDF. |
| <code>createAbortError</code> | function | <code>src/utils/printPdf.js:275</code> |  |
| <code>createDefaultSegment</code> | function | <code>src/utils/printPdf.js:1313</code> |  |
| <code>createJsPdfOptions</code> | function | <code>src/utils/printPdf.js:1212</code> |  |
| <code>createPdfFromDocumentHandle</code> | function | <code>src/utils/printPdf.js:2559</code> |  |
| <code>createPrintPdfBlob</code> | function | <code>src/utils/printPdf.js:1896</code> | Build a PDF blob from page image URLs and print metadata. |
| <code>createPrintPdfBlobInWorker</code> | function | <code>src/utils/printPdf.js:1798</code> |  |
| <code>createUprightJpegDataUrl</code> | function | <code>src/utils/printPdf.js:1082</code> | An upright copy of a JPEG whose stored pixels are turned. |
| <code>describeImageSource</code> | function | <code>src/utils/printPdf.js:875</code> |  |
| <code>describeModuleExports</code> | function | <code>src/utils/printPdf.js:1849</code> |  |
| <code>describeValueType</code> | function | <code>src/utils/printPdf.js:901</code> |  |
| <code>downloadPdfBlob</code> | function | <code>src/utils/printPdf.js:2072</code> |  |
| <code>drawRichSegments</code> | function | <code>src/utils/printPdf.js:1545</code> |  |
| <code>drawRichTextBlock</code> | function | <code>src/utils/printPdf.js:1572</code> |  |
| <code>drawWatermark</code> | function | <code>src/utils/printPdf.js:1621</code> |  |
| <code>drawWatermarkImage</code> | function | <code>src/utils/printPdf.js:1666</code> | Draw a prepared transparent PNG watermark, scaled to page width and centered. |
| <code>drawWatermarkText</code> | function | <code>src/utils/printPdf.js:1605</code> | Draw one layer of the text watermark, centred on x . |
| <code>elementMatchesClassSelectorPart</code> | function | <code>src/utils/printPdf.js:416</code> |  |
| <code>ensureWritableRichLine</code> | function | <code>src/utils/printPdf.js:602</code> |  |
| <code>escapeRegExp</code> | function | <code>src/utils/printPdf.js:34</code> | Escape regular-expression metacharacters in literal text. |
| <code>executeOutputAction</code> | function | <code>src/utils/printPdf.js:2324</code> |  |
| <code>fitRichSegmentsToWidth</code> | function | <code>src/utils/printPdf.js:1354</code> |  |
| <code>fitRichSegmentTextToWidth</code> | function | <code>src/utils/printPdf.js:1324</code> |  |
| <code>flattenRichLines</code> | function | <code>src/utils/printPdf.js:669</code> |  |
| <code>getElementStyleHints</code> | function | <code>src/utils/printPdf.js:477</code> |  |
| <code>getImageDimension</code> | function | <code>src/utils/printPdf.js:1096</code> |  |
| <code>getLeaseRelease</code> | function | <code>src/utils/printPdf.js:2395</code> | Get the function that releases print URL leases held through the document renderer. |
| <code>getRichLineColumns</code> | function | <code>src/utils/printPdf.js:1245</code> |  |
| <code>getSelectedPrintableDataUrls</code> | function | <code>src/utils/printPdf.js:2424</code> | Read printable page image URLs from the document renderer. |
| <code>getUnavailableTextAt</code> | function | <code>src/utils/printPdf.js:1765</code> |  |
| <code>handlePdfCompareCurtain</code> | function | <code>src/utils/printPdf.js:2813</code> | Generate/print/download a ONE-page PDF of the curtain view: page A with page B clipped at the current border, each page with its own compare transform. |
| <code>handlePdfCompareOverlay</code> | function | <code>src/utils/printPdf.js:2799</code> | Generate/print/download a ONE-page PDF of the overlay view: page B over page A \(or swapped\) at the current opacity, each page with its own compare transform. |
| <code>handlePdfCurrent</code> | function | <code>src/utils/printPdf.js:2686</code> | Generate/print/download a PDF from the currently rendered active page surface. |
| <code>handlePdfCurrentComparison</code> | function | <code>src/utils/printPdf.js:2720</code> | Generate/print/download a two-page PDF from the currently rendered comparison surfaces. |
| <code>handlePdfOutput</code> | function | <code>src/utils/printPdf.js:2577</code> |  |
| <code>htmlToRichLines</code> | function | <code>src/utils/printPdf.js:693</code> | Parse a small, print-template-oriented HTML subset into styled text lines for jsPDF. |
| <code>imageElementUrl</code> | function | <code>src/utils/printPdf.js:2625</code> | Read the URL an surface currently displays \(empty for any other element\). |
| <code>imageExtensionFromUrl</code> | function | <code>src/utils/printPdf.js:985</code> |  |
| <code>imageFormatAttempts</code> | function | <code>src/utils/printPdf.js:1107</code> |  |
| <code>imageToJpegDataUrl</code> | function | <code>src/utils/printPdf.js:1027</code> |  |
| <code>imageToPngDataUrl</code> | function | <code>src/utils/printPdf.js:1005</code> | Convert image to a PNG data URL when jsPDF cannot consume the original image element/format directly. |
| <code>inferImageFormat</code> | function | <code>src/utils/printPdf.js:963</code> |  |
| <code>isBlockNode</code> | function | <code>src/utils/printPdf.js:493</code> | Check whether an HTML node name should be treated as block-level in PDF text flow. |
| <code>isBoldFontWeight</code> | function | <code>src/utils/printPdf.js:350</code> | Check whether a CSS font-weight value should be treated as bold text. |
| <code>isLeasableSurfaceUrl</code> | function | <code>src/utils/printPdf.js:2357</code> | Only blob URLs can be revoked mid-print by the provider; data: and remote URLs need no lease \(releasing them is a no-op\). |
| <code>layoutRichColumns</code> | function | <code>src/utils/printPdf.js:1398</code> |  |
| <code>leaseSurfaceBlobUrls</code> | function | <code>src/utils/printPdf.js:2371</code> | Lease the live blob URL behind an already-rendered surface for the duration of a PDF flow. |
| <code>loadImage</code> | function | <code>src/utils/printPdf.js:825</code> |  |
| <code>loadImagesConcurrently</code> | function | <code>src/utils/printPdf.js:917</code> |  |
| <code>loadJsPdf</code> | function | <code>src/utils/printPdf.js:1863</code> | Dynamically load the jsPDF constructor used by generated PDF output. |
| <code>makeTokenContext</code> | function | <code>src/utils/printPdf.js:1700</code> |  |
| <code>measureRichSegment</code> | function | <code>src/utils/printPdf.js:1294</code> |  |
| <code>measureRichSegments</code> | function | <code>src/utils/printPdf.js:1304</code> |  |
| <code>normalizePdfOrientationMode</code> | function | <code>src/utils/printPdf.js:1171</code> |  |
| <code>normalizeQuality</code> | function | <code>src/utils/printPdf.js:255</code> | Normalize canvas/PDF image quality to the browser-supported 0..1 range. |
| <code>normalizeRichLine</code> | function | <code>src/utils/printPdf.js:1269</code> |  |
| <code>normalizeRichSegments</code> | function | <code>src/utils/printPdf.js:1228</code> |  |
| <code>pageFormatForImage</code> | function | <code>src/utils/printPdf.js:1200</code> |  |
| <code>pageNumberToIndex</code> | function | <code>src/utils/printPdf.js:2546</code> | Convert a 1-based printable page number into the matching 0-based data URL index. |
| <code>parseTemplateCssClassSelector</code> | function | <code>src/utils/printPdf.js:392</code> | Parse a supported class-only selector into descendant selector parts. |
| <code>parseTemplateCssStyleRules</code> | function | <code>src/utils/printPdf.js:455</code> | Parse only the small CSS subset used by trusted print header/footer templates. |
| <code>parseTextStyleDeclarations</code> | function | <code>src/utils/printPdf.js:362</code> |  |
| <code>PDF_LIBRARY_LOAD_FAILED</code> | constant | <code>src/utils/printPdf.js:101</code> | code of the error when the PDF library itself could not be fetched \(usePrintPipeline.js\). |
| <code>pdfComposedComparison</code> | function | <code>src/utils/printPdf.js:2767</code> | Shared body of the overlay and curtain PDF output: the compared pages composed onto ONE page, then generated/printed/downloaded like the single active page. |
| <code>PdfPrintLanguage</code> | typedef | <code>src/utils/printPdf.js:193</code> | The language of one PDF job, in the shape resolveLocalizedValue and resolveWatermarkAssetSrc read. |
| <code>PdfPrintOptions</code> | typedef | <code>src/utils/printPdf.js:170</code> |  |
| <code>PdfRichColumn</code> | typedef | <code>src/utils/printPdf.js:226</code> |  |
| <code>PdfRichLine</code> | typedef | <code>src/utils/printPdf.js:234</code> |  |
| <code>PdfRichSegment</code> | typedef | <code>src/utils/printPdf.js:218</code> |  |
| <code>PdfTemplateCssStyleRule</code> | typedef | <code>src/utils/printPdf.js:212</code> |  |
| <code>PdfTextStyleHints</code> | typedef | <code>src/utils/printPdf.js:202</code> |  |
| <code>printableSourceFromElement</code> | function | <code>src/utils/printPdf.js:2599</code> | Extract a safe printable image source from an already-rendered canvas or image element. |
| <code>printPdfBlob</code> | function | <code>src/utils/printPdf.js:2094</code> | Print a generated PDF through a hidden iframe. |
| <code>readSourceOrientation</code> | function | <code>src/utils/printPdf.js:1057</code> | The EXIF orientation of the file behind an image, decided by its bytes: the URL of a page image does not tell the format. |
| <code>releasePrintablePdfSources</code> | function | <code>src/utils/printPdf.js:2529</code> | Release URL leases previously acquired through collectPrintablePdfSources when the consumer is done with them \(prebuild/benchmark keep the URLs only while rendering\). |
| <code>renderOverlayRichLines</code> | function | <code>src/utils/printPdf.js:809</code> |  |
| <code>reportProgress</code> | function | <code>src/utils/printPdf.js:1716</code> |  |
| <code>resolveJsPdfConstructor</code> | function | <code>src/utils/printPdf.js:1836</code> | Resolve jsPDF from common ESM/CJS export shapes used by bundlers. |
| <code>resolvePdfImageLoadConcurrency</code> | function | <code>src/utils/printPdf.js:1729</code> |  |
| <code>resolvePdfOrientationMode</code> | function | <code>src/utils/printPdf.js:1181</code> |  |
| <code>resolvePdfWorkerPlan</code> | function | <code>src/utils/printPdf.js:1742</code> | Resolve the generated-PDF worker plan. |
| <code>richLineHasText</code> | function | <code>src/utils/printPdf.js:571</code> |  |
| <code>richLineIsEmpty</code> | function | <code>src/utils/printPdf.js:579</code> |  |
| <code>sanitizeDiagnosticText</code> | function | <code>src/utils/printPdf.js:888</code> |  |
| <code>sanitizeParsedTemplateDocument</code> | function | <code>src/utils/printPdf.js:556</code> | Keep only the attributes used by the generated-PDF rich text subset. |
| <code>sanitizeTemplateHtmlForPdf</code> | function | <code>src/utils/printPdf.js:542</code> | Keep generated-PDF print templates inside the small rich-text subset consumed below. |
| <code>segmentFontStyle</code> | function | <code>src/utils/printPdf.js:1281</code> |  |
| <code>selectPageContexts</code> | function | <code>src/utils/printPdf.js:2314</code> |  |
| <code>stripDisallowedTemplateElements</code> | function | <code>src/utils/printPdf.js:505</code> | Remove elements that are never meaningful in generated PDF header/footer text. |
| <code>swapRichLineBufferContents</code> | function | <code>src/utils/printPdf.js:591</code> | Replace one line buffer with another while preserving the original array object. |
| <code>templateCssRuleMatchesElement</code> | function | <code>src/utils/printPdf.js:425</code> |  |
| <code>throwIfAborted</code> | function | <code>src/utils/printPdf.js:292</code> | Stop PDF generation as soon as the caller cancels the operation. |
| <code>waitUnlessAborted</code> | function | <code>src/utils/printPdf.js:305</code> | Wait for work that cannot be cancelled itself, such as fetching a library file, but stop waiting as soon as the caller cancels. |
| <code>htmlToRichLines~walk</code> | function | <code>src/utils/printPdf.js:708</code> |  |
| <code>warnDeprecatedPrintableUrlExportAlias</code> | function | <code>src/utils/printPdf.js:2340</code> |  |
| <code>warnPdfText</code> | function | <code>src/utils/printPdf.js:1532</code> |  |
| <code>withPrintLanguage</code> | function | <code>src/utils/printPdf.js:788</code> | Fix the language of a PDF job. |
| <code>wrapRichLines</code> | function | <code>src/utils/printPdf.js:1479</code> |  |
| <code>yieldToBrowser</code> | function | <code>src/utils/printPdf.js:333</code> | Yield one browser paint opportunity so progress updates become visible before expensive synchronous jsPDF operations run on the main thread. |
| <code>isSafeImageSrc</code> | function | <code>src/utils/printSanitize.js:16</code> | Allow-list image sources used for printing. |
| <code>applyBraceTokensEscaped</code> | function | <code>src/utils/printTemplate.js:654</code> |  |
| <code>applyConditionalBlocks</code> | function | <code>src/utils/printTemplate.js:725</code> | Resolve conditional blocks of the form \[\[{{path}}, &amp;quot;content&amp;quot;\]\]. |
| <code>applyLegacyTokensEscaped</code> | function | <code>src/utils/printTemplate.js:754</code> | Expand legacy ${...} tokens. |
| <code>applyTemplateTokensEscaped</code> | function | <code>src/utils/printTemplate.js:804</code> | Perform safe token substitution for print templates. |
| <code>buildMetadataTokenMap</code> | function | <code>src/utils/printTemplate.js:330</code> | Build a generic metadata lookup map from raw metadata, aliases and details. |
| <code>buildSessionTokenAliases</code> | function | <code>src/utils/printTemplate.js:411</code> |  |
| <code>convertNewlinesToBreaks</code> | function | <code>src/utils/printTemplate.js:742</code> | Convert template newlines to HTML line breaks after token expansion. |
| <code>decodeTemplateLiteral</code> | function | <code>src/utils/printTemplate.js:665</code> | Decode the small string literal grammar used inside conditional blocks. |
| <code>escapeHtmlSegment</code> | function | <code>src/utils/printTemplate.js:30</code> | Escape raw text characters for HTML text context. |
| <code>findCaseInsensitiveKey</code> | function | <code>src/utils/printTemplate.js:226</code> |  |
| <code>findFirstPresentText</code> | function | <code>src/utils/printTemplate.js:212</code> | Return the first present text value from an iterable collection. |
| <code>formatDateTokens</code> | function | <code>src/utils/printTemplate.js:106</code> | Format the built-in print date tokens. |
| <code>getByPath</code> | function | <code>src/utils/printTemplate.js:256</code> | Resolve a dotted-path property from an object \(e.g., &amp;quot;doc.title&amp;quot;\). |
| <code>hasPrintableValue</code> | function | <code>src/utils/printTemplate.js:147</code> | Treat null-like host values as absent so conditional blocks suppress their whole label/value pair. |
| <code>isPlainObject</code> | function | <code>src/utils/printTemplate.js:127</code> |  |
| <code>isPresentText</code> | function | <code>src/utils/printTemplate.js:203</code> | Test whether optionalText returned a usable string. |
| <code>makeBaseTokenContext</code> | function | <code>src/utils/printTemplate.js:479</code> | Build the base token context used by print templates. |
| <code>makePageTokenContext</code> | function | <code>src/utils/printTemplate.js:531</code> | Derive a page-specific token context by adding the document metadata tied to one printed page. |
| <code>normalizeDocumentOrdinal</code> | function | <code>src/utils/printTemplate.js:376</code> | Normalize host document numbers to the print-template convention. |
| <code>normalizePositiveInteger</code> | function | <code>src/utils/printTemplate.js:137</code> | Normalize page/document counters to a non-negative integer. |
| <code>ODVPrintWindow</code> | typedef | <code>src/utils/printTemplate.js:455</code> | Window-level values optionally supplied by embedding hosts. |
| <code>optionalText</code> | function | <code>src/utils/printTemplate.js:192</code> |  |
| <code>parseTokenExpression</code> | function | <code>src/utils/printTemplate.js:584</code> | Parse a token expression: path or path\|\|fallbackLiteral. |
| <code>putMetadataValue</code> | function | <code>src/utils/printTemplate.js:317</code> | Store a metadata value under a safe, useful key if that key is not already populated. |
| <code>resolveBundleDocumentForPage</code> | function | <code>src/utils/printTemplate.js:386</code> |  |
| <code>resolveCopyMarkerText</code> | function | <code>src/utils/printTemplate.js:239</code> | Resolve the configured copy/print-format marker text consistently across print backends. |
| <code>resolveMetadataRecordKey</code> | function | <code>src/utils/printTemplate.js:290</code> |  |
| <code>resolveMetadataRecordLabel</code> | function | <code>src/utils/printTemplate.js:299</code> |  |
| <code>resolveMetadataRecordValue</code> | function | <code>src/utils/printTemplate.js:281</code> |  |
| <code>resolvePriorityObjectValueText</code> | function | <code>src/utils/printTemplate.js:163</code> | Resolve the first printable display value from a host-supplied metadata object. |
| <code>resolveTokenExpressionEscaped</code> | function | <code>src/utils/printTemplate.js:642</code> |  |
| <code>tryGetDocumentMetadata</code> | function | <code>src/utils/printTemplate.js:439</code> | Read document metadata from a viewer handle without leaking handle-specific checks into the token-context builder. |
| <code>valueToText</code> | function | <code>src/utils/printTemplate.js:178</code> |  |
| <code>zeroPad2</code> | function | <code>src/utils/printTemplate.js:94</code> | Format a non-negative date/time component as at least two digits. |
| <code>getUnavailablePageText</code> | function | <code>src/utils/printUnavailablePage.js:38</code> |  |
| <code>resolvePrintedPageNumber</code> | function | <code>src/utils/printUnavailablePage.js:22</code> | Number the user knows the page by: its place in the session. |
| <code>module:createPrintPdfBlob</code> | module | <code>src/utils/printUtils.js:88</code> | Create a printable PDF blob from the current print job. |
| <code>printUtils.default</code> | namespace | <code>src/utils/printUtils.js:100</code> | Default print utilities namespace. |
| <code>module:downloadPdfBlob</code> | module | <code>src/utils/printUtils.js:98</code> | Download a generated PDF blob. |
| <code>module:handlePdfCompareCurtain</code> | module | <code>src/utils/printUtils.js:83</code> | Generate a one-page PDF of the curtain view of the compare mode and open the print dialog. |
| <code>module:handlePdfCompareOverlay</code> | module | <code>src/utils/printUtils.js:78</code> | Generate a one-page PDF of the overlay view of the compare mode and open the print dialog. |
| <code>module:handlePdfCurrent</code> | module | <code>src/utils/printUtils.js:68</code> | Generate a PDF for the current page and open the print dialog. |
| <code>module:handlePdfCurrentComparison</code> | module | <code>src/utils/printUtils.js:73</code> | Generate a PDF for the current comparison pane and open the print dialog. |
| <code>module:handlePdfOutput</code> | module | <code>src/utils/printUtils.js:63</code> | Generate a PDF for the current selection/range and open the print dialog. |
| <code>module:handlePrint</code> | module | <code>src/utils/printUtils.js:23</code> | Print the current selection/range through the HTML path. |
| <code>module:handlePrintAll</code> | module | <code>src/utils/printUtils.js:28</code> | Print all pages through the HTML path. |
| <code>module:handlePrintCompareCurtain</code> | module | <code>src/utils/printUtils.js:43</code> | Print the curtain view of the compare mode as one composed page through the HTML path. |
| <code>module:handlePrintCompareOverlay</code> | module | <code>src/utils/printUtils.js:38</code> | Print the overlay view of the compare mode as one composed page through the HTML path. |
| <code>module:handlePrintCurrentComparison</code> | module | <code>src/utils/printUtils.js:33</code> | Print the current comparison pane through the HTML path. |
| <code>module:handlePrintRange</code> | module | <code>src/utils/printUtils.js:48</code> | Print a specific page range through the HTML path. |
| <code>module:handlePrintSequence</code> | module | <code>src/utils/printUtils.js:53</code> | Print a parsed custom page sequence through the HTML path. |
| <code>module:parsePrintSequence</code> | module | <code>src/utils/printUtils.js:58</code> | Parse a user-entered &amp;quot;Custom pages&amp;quot; string into a page sequence. |
| <code>module:printPdfBlob</code> | module | <code>src/utils/printUtils.js:93</code> | Print a generated PDF blob. |
| <code>module:printUtils</code> | module | <code>src/utils/printUtils.js:2</code> | OpenDocViewer — Print Utilities Facade Re-export the stable print API and parser from the internal modules. |
| <code>currentLanguage</code> | function | <code>src/utils/printWatermark.js:13</code> |  |
| <code>normalizeWatermarkMode</code> | function | <code>src/utils/printWatermark.js:38</code> |  |
| <code>resolveWatermarkAssetSrc</code> | function | <code>src/utils/printWatermark.js:64</code> | Resolve the image asset for COPY/KOPIA watermark modes. |
| <code>resolveWatermarkMode</code> | function | <code>src/utils/printWatermark.js:51</code> |  |
| <code>toAbsoluteUrl</code> | function | <code>src/utils/printWatermark.js:21</code> |  |
| <code>getPublicAssetUrl</code> | function | <code>src/utils/publicAssetUrl.js:13</code> |  |
| <code>getReloadCacheAesKey</code> | function | <code>src/utils/reloadCacheCrypto.js:180</code> |  |
| <code>getReloadCacheAesKeyStorageState</code> | function | <code>src/utils/reloadCacheCrypto.js:165</code> |  |
| <code>readStoredKey</code> | function | <code>src/utils/reloadCacheCrypto.js:112</code> | Read the session&#39;s valid key and copy its record to every storage. |
| <code>reloadKeyDeadline</code> | function | <code>src/utils/reloadCacheCrypto.js:233</code> | Non-persistent keys have no reload deadline. |
| <code>reloadRecordTime</code> | function | <code>src/utils/reloadCacheCrypto.js:228</code> | Keep the indexed eviction timestamp within the key&#39;s original lifetime. |
| <code>removeExpiredKeyRecords</code> | function | <code>src/utils/reloadCacheCrypto.js:88</code> | Remove expired and unreadable key records of every session; they are no longer used. |
| <code>removeExpiredReloadCacheKeys</code> | function | <code>src/utils/reloadCacheCrypto.js:138</code> | Remove expired and unreadable reload-cache keys of every session from the browser storage. |
| <code>STORAGE_PREFIX</code> | constant | <code>src/utils/reloadCacheCrypto.js:12</code> | Short-lived reload-cache key helpers. |
| <code>createDocumentSourceKey</code> | function | <code>src/utils/reloadCacheIdentity.js:115</code> |  |
| <code>createPersistedPageAssetKey</code> | function | <code>src/utils/reloadCacheIdentity.js:143</code> |  |
| <code>createReloadCacheSessionId</code> | function | <code>src/utils/reloadCacheIdentity.js:41</code> |  |
| <code>createRenderAssetSignature</code> | function | <code>src/utils/reloadCacheIdentity.js:123</code> |  |
| <code>describeDocumentSourceKey</code> | function | <code>src/utils/reloadCacheIdentity.js:53</code> |  |
| <code>part</code> | function | <code>src/utils/reloadCacheIdentity.js:33</code> |  |
| <code>stableHash</code> | function | <code>src/utils/reloadCacheIdentity.js:14</code> |  |
| <code>addScenario</code> | function | <code>src/utils/renderDecodeBenchmark.js:435</code> |  |
| <code>createAbortError</code> | function | <code>src/utils/renderDecodeBenchmark.js:294</code> |  |
| <code>createScenarios</code> | function | <code>src/utils/renderDecodeBenchmark.js:481</code> |  |
| <code>createTimeoutError</code> | function | <code>src/utils/renderDecodeBenchmark.js:339</code> |  |
| <code>delay</code> | function | <code>src/utils/renderDecodeBenchmark.js:305</code> |  |
| <code>deriveCountsFromMultipliers</code> | function | <code>src/utils/renderDecodeBenchmark.js:222</code> |  |
| <code>deriveWorkerCountsFromPageTargets</code> | function | <code>src/utils/renderDecodeBenchmark.js:235</code> |  |
| <code>getHardwareConcurrency</code> | function | <code>src/utils/renderDecodeBenchmark.js:190</code> |  |
| <code>isRenderDecodeBenchmarkEnabled</code> | function | <code>src/utils/renderDecodeBenchmark.js:286</code> |  |
| <code>mergePositiveCounts</code> | function | <code>src/utils/renderDecodeBenchmark.js:204</code> |  |
| <code>normalizeInteger</code> | function | <code>src/utils/renderDecodeBenchmark.js:51</code> |  |
| <code>normalizeMainThreadConcurrencies</code> | function | <code>src/utils/renderDecodeBenchmark.js:118</code> |  |
| <code>normalizeMultiplierList</code> | function | <code>src/utils/renderDecodeBenchmark.js:99</code> |  |
| <code>normalizePdfToImageModes</code> | function | <code>src/utils/renderDecodeBenchmark.js:147</code> |  |
| <code>normalizePdfWorkerBatchMode</code> | function | <code>src/utils/renderDecodeBenchmark.js:173</code> |  |
| <code>normalizePositiveNumberList</code> | function | <code>src/utils/renderDecodeBenchmark.js:81</code> |  |
| <code>normalizeRenderBenchmarkConfig</code> | function | <code>src/utils/renderDecodeBenchmark.js:246</code> |  |
| <code>normalizeSampleMode</code> | function | <code>src/utils/renderDecodeBenchmark.js:182</code> |  |
| <code>normalizeVariants</code> | function | <code>src/utils/renderDecodeBenchmark.js:130</code> |  |
| <code>normalizeWorkerCounts</code> | function | <code>src/utils/renderDecodeBenchmark.js:62</code> |  |
| <code>resolveScenarioConcurrency</code> | function | <code>src/utils/renderDecodeBenchmark.js:686</code> |  |
| <code>runLimited</code> | function | <code>src/utils/renderDecodeBenchmark.js:567</code> |  |
| <code>runRenderDecodeBenchmark</code> | function | <code>src/utils/renderDecodeBenchmark.js:1087</code> |  |
| <code>runScenario</code> | function | <code>src/utils/renderDecodeBenchmark.js:916</code> |  |
| <code>selectBenchmarkPages</code> | function | <code>src/utils/renderDecodeBenchmark.js:392</code> |  |
| <code>summarizeByExtension</code> | function | <code>src/utils/renderDecodeBenchmark.js:591</code> |  |
| <code>throwIfAborted</code> | function | <code>src/utils/renderDecodeBenchmark.js:330</code> |  |
| <code>withTimeout</code> | function | <code>src/utils/renderDecodeBenchmark.js:353</code> |  |
| <code>clampRenderSurfaceSize</code> | function | <code>src/utils/renderSurfaceBounds.js:25</code> | Clamp a requested raster surface into a conservative browser-safe envelope while preserving its aspect ratio. |
| <code>MAX_RENDER_SURFACE_DIMENSION</code> | constant | <code>src/utils/renderSurfaceBounds.js:9</code> | OpenDocViewer — conservative raster surface bounds. |
| <code>boundedNumber</code> | function | <code>src/utils/runtimeConfig.js:570</code> |  |
| <code>clampNumber</code> | function | <code>src/utils/runtimeConfig.js:902</code> | Clamp a numeric config value to a safe range. |
| <code>DEFAULT_OCR_LANGUAGES</code> | constant | <code>src/utils/runtimeConfig.js:286</code> | Default OCR languages \(Tesseract language codes\), tried together on every text line. |
| <code>DEFAULT_OCR_WORKER_COUNT</code> | constant | <code>src/utils/runtimeConfig.js:463</code> | ocr.workerCount when the key is missing: 0, the automatic choice of resolveOcrWorkerPlan. |
| <code>DEFAULT_ZOOM_MODE_ALIAS_ENTRIES</code> | constant | <code>src/utils/runtimeConfig.js:47</code> | User-facing zoom-mode aliases mapped to ViewerDefaultZoomMode values. |
| <code>describeOcrAssetBaseUrl</code> | function | <code>src/utils/runtimeConfig.js:825</code> | Describe how ocr.assetBaseUrl resolves. |
| <code>describeOcrLanguages</code> | function | <code>src/utils/runtimeConfig.js:745</code> | Describe how ocr.languages resolves: the usable codes, the entries that were ignored and whether the default list stood in. |
| <code>describeOcrWorkerCount</code> | function | <code>src/utils/runtimeConfig.js:549</code> | Describe ocr.workerCount \(how many tesseract.js workers recognise pages at the same time\) without resolving the automatic choice, so the caller can report a rejected or clamped va... |
| <code>getKeyboardPrintShortcutBehavior</code> | function | <code>src/utils/runtimeConfig.js:139</code> | Resolve the configured Ctrl/Cmd+P behavior. |
| <code>getOcrAssetBaseUrl</code> | function | <code>src/utils/runtimeConfig.js:850</code> | Resolve where the OCR engine, worker and language files are served from \( ocr.assetBaseUrl \): the url of describeOcrAssetBaseUrl, so null both for the default and for an ignored v... |
| <code>getOcrLanguages</code> | function | <code>src/utils/runtimeConfig.js:794</code> | Resolve the OCR languages \( ocr.languages \): the languages of describeOcrLanguages. |
| <code>getOmpThemeBridgeAllowedOrigins</code> | function | <code>src/utils/runtimeConfig.js:1311</code> | Resolve the allowed origins for the opt-in cross-origin theme bridge. |
| <code>getPdfSignatureInspectionStart</code> | function | <code>src/utils/runtimeConfig.js:261</code> | Resolve when PDF signature inspection may start \( pdfSignatures.inspectAfter \): &#39;firstPage&#39; \(default\) starts once the first page is shown, &#39;allPages&#39; waits until every page of the... |
| <code>getPdfSignatureUncheckedSeverity</code> | function | <code>src/utils/runtimeConfig.js:278</code> | Resolve the symbol severity for a signature the viewer could not check itself \(integrity not-checked-in-viewer : format, algorithm, budget, encryption, worker failure\), from pdfSi... |
| <code>getPrintDefaultMode</code> | function | <code>src/utils/runtimeConfig.js:1154</code> | Resolve the default print page mode used when the user has not stored an override. |
| <code>getPrintFormatConfig</code> | function | <code>src/utils/runtimeConfig.js:1296</code> | Resolve the same copy-header default for HTML and PDF without changing host configuration. |
| <code>getPrintSelectionWorkspaceConfig</code> | function | <code>src/utils/runtimeConfig.js:1179</code> | Resolve the print-selection workspace configuration. |
| <code>getRuntimeConfig</code> | function | <code>src/utils/runtimeConfig.js:116</code> | Read the merged runtime configuration from the browser environment. |
| <code>getSessionUrlAllowedOrigins</code> | function | <code>src/utils/runtimeConfig.js:1279</code> | Resolve the other origins a session URL \( ?sessionurl= / ?bundleUrl= \) may be read from. |
| <code>getThemeDefaultMode</code> | function | <code>src/utils/runtimeConfig.js:1262</code> | Resolve the site&#39;s default theme mode — the mode used ONLY while the browser has no stored theme choice \(no shared OMP_THEME_PREFERENCE and no legacy local ODV setting\). |
| <code>getToolbarLargeButtonsDefault</code> | function | <code>src/utils/runtimeConfig.js:862</code> | Resolve the site default for the &amp;quot;Larger toolbar buttons&amp;quot; preference \( toolbar.largeButtons \). |
| <code>getViewerCustomFitSizeLimits</code> | function | <code>src/utils/runtimeConfig.js:1130</code> | Resolve the configured custom-size limits. |
| <code>getViewerCustomFitWidthFactorPercent</code> | function | <code>src/utils/runtimeConfig.js:1116</code> | Resolve the custom-size width factor percentage. |
| <code>getViewerDefaultZoomMode</code> | function | <code>src/utils/runtimeConfig.js:1103</code> | Resolve the initial page zoom mode. |
| <code>getViewerEdgeScrollPageTurnConfig</code> | function | <code>src/utils/runtimeConfig.js:1203</code> | Resolve the optional scroll-at-edge page turn gesture. |
| <code>getViewerProblemNoticeConfig</code> | function | <code>src/utils/runtimeConfig.js:1221</code> | Resolve the configurable viewer-level problem notice. |
| <code>INVALID_CHARACTERS</code> | member | <code>src/utils/runtimeConfig.js:805</code> | The value contains whitespace or a control character; the URL parser would strip them, which could hide a scheme. |
| <code>isCompareCurtainEnabled</code> | function | <code>src/utils/runtimeConfig.js:211</code> | Resolve whether the compare curtain view is available \( compare.curtain.enabled \). |
| <code>isCompareCurtainPrintEnabled</code> | function | <code>src/utils/runtimeConfig.js:223</code> | Resolve whether the compare curtain view offers its print action \( compare.curtain.print.enabled \). |
| <code>isCompareOverlayEnabled</code> | function | <code>src/utils/runtimeConfig.js:187</code> | Resolve whether the compare overlay view is available \( compare.overlay.enabled \). |
| <code>isCompareOverlayPrintEnabled</code> | function | <code>src/utils/runtimeConfig.js:199</code> | Resolve whether the compare overlay view offers its print action \( compare.overlay.print.enabled \). |
| <code>isDocumentMetadataUiEnabled</code> | function | <code>src/utils/runtimeConfig.js:152</code> | Resolve whether document metadata UI affordances should be available. |
| <code>isFineTuneEnabled</code> | function | <code>src/utils/runtimeConfig.js:174</code> | Master capability for page fine tuning and calibration-dependent compare views. |
| <code>isOcrBenchmarkEnabled</code> | function | <code>src/utils/runtimeConfig.js:379</code> | Resolve whether the opt-in OCR benchmark is offered under About -&amp;gt; Diagnostics \( ocr.benchmark.enabled \). |
| <code>isOcrBoostBenchmarkEnabled</code> | function | <code>src/utils/runtimeConfig.js:392</code> | Resolve whether the opt-in OCR boost benchmark is offered under About -&amp;gt; Diagnostics \( ocr.boostBenchmark.enabled \). |
| <code>isOcrBoostEnabled</code> | function | <code>src/utils/runtimeConfig.js:433</code> | Resolve whether the OCR boost runs \( ocr.boost.enabled \): only the boolean literal true , and only while OCR itself is on. |
| <code>isOcrEnabled</code> | function | <code>src/utils/runtimeConfig.js:309</code> | Resolve whether in-browser OCR of scanned pages is turned on \( ocr.enabled \). |
| <code>isOcrLineRemovalEnabled</code> | function | <code>src/utils/runtimeConfig.js:352</code> | Resolve whether the ruling lines of tables and forms are removed from a copy of the page image before recognition \( ocr.removeRulingLines \). |
| <code>isOcrSearchCtrlFOverrideEnabled</code> | function | <code>src/utils/runtimeConfig.js:702</code> | Resolve whether Ctrl+F \(Cmd+F on a Mac\) opens the toolbar&#39;s search in the text layers instead of the browser&#39;s own find \( ocr.search.overridesCtrlF \). |
| <code>isOcrSearchEnabled</code> | function | <code>src/utils/runtimeConfig.js:688</code> | Resolve whether the toolbar&#39;s search in the text layers is offered \( ocr.search.enabled \). |
| <code>isOcrWholeDocumentEnabled</code> | function | <code>src/utils/runtimeConfig.js:366</code> | Resolve whether the OCR queue works through the whole document in the background \( ocr.recognizeWholeDocument \): after the window around the shown page, the remaining pages in rea... |
| <code>isPageTextEnabled</code> | function | <code>src/utils/runtimeConfig.js:339</code> | Resolve whether pages can have a text layer at all: OCR is on \( ocr.enabled \), or a PDF page&#39;s own text is read without it \( pdfTextLayer.enabled \). |
| <code>isPdfSignatureInspectionEnabled</code> | function | <code>src/utils/runtimeConfig.js:248</code> | Resolve whether PDF signature inspection runs at all \( pdfSignatures.enabled \). |
| <code>isPdfTextLayerEnabled</code> | function | <code>src/utils/runtimeConfig.js:325</code> | Resolve whether a PDF page&#39;s own text is shown as a text layer while OCR is off \( pdfTextLayer.enabled \). |
| <code>isReadAloudEnabled</code> | function | <code>src/utils/runtimeConfig.js:718</code> | Resolve whether read-aloud is offered \( ocr.speech.enabled \): the entry in the page&#39;s context menu and the &amp;quot;Reading language&amp;quot; row in the settings dialog. |
| <code>isSignatureThumbnailPageBadgeEnabled</code> | function | <code>src/utils/runtimeConfig.js:235</code> | Resolve whether every page thumbnail of a signed PDF file shows the small signature symbol. |
| <code>isSpeechLanguageAutoDetectEnabled</code> | function | <code>src/utils/runtimeConfig.js:673</code> | Resolve whether the language of a page&#39;s text is guessed among the OCR languages, for the read-aloud language and the text layer&#39;s lang \( ocr.speech.autoDetectLanguage \). |
| <code>KEYBOARD_PRINT_SHORTCUT_BEHAVIORS</code> | constant | <code>src/utils/runtimeConfig.js:31</code> | Runtime validation values for KeyboardPrintShortcutBehavior; the typedef documents the public contract. |
| <code>KeyboardPrintShortcutBehavior</code> | typedef | <code>src/utils/runtimeConfig.js:9</code> |  |
| <code>MAX_OCR_WORKER_COUNT</code> | constant | <code>src/utils/runtimeConfig.js:465</code> | Most workers a site may ask for with an explicit ocr.workerCount ; larger values are clamped. |
| <code>normalizeBoolean</code> | function | <code>src/utils/runtimeConfig.js:880</code> | Normalize a runtime flag to a boolean. |
| <code>normalizeCustomFitSizeLimitPreference</code> | function | <code>src/utils/runtimeConfig.js:1077</code> | Normalize the optional user custom-size limits. |
| <code>normalizeCustomFitWidthFactorPercent</code> | function | <code>src/utils/runtimeConfig.js:1048</code> | Normalize a custom fit-width factor. |
| <code>normalizeDefaultZoomMode</code> | function | <code>src/utils/runtimeConfig.js:1016</code> | Normalize a runtime default zoom mode to the internal DocumentViewer mode. |
| <code>normalizeFloat</code> | function | <code>src/utils/runtimeConfig.js:948</code> | Normalize a floating-point runtime config value and clamp it to the supplied range. |
| <code>normalizeInteger</code> | function | <code>src/utils/runtimeConfig.js:927</code> | Normalize an integer config value and clamp it to the supplied range. |
| <code>normalizeOcrBoostConfig</code> | function | <code>src/utils/runtimeConfig.js:445</code> | Read ocr.boost : a number out of range is clamped to the nearest bound, whatever is missing or not a finite number gets the default, and a trigger is open unless it is the literal... |
| <code>normalizeOcrWorkerPolicy</code> | function | <code>src/utils/runtimeConfig.js:585</code> | Read ocr.workerPolicy : a number out of range is clamped to the nearest bound, and whatever is missing or not a finite number \(a numeric string included\) gets the default. |
| <code>normalizeOptionalCustomFitFactorPercent</code> | function | <code>src/utils/runtimeConfig.js:1059</code> | Normalize an optional custom-size limit percentage. |
| <code>normalizePrintDefaultMode</code> | function | <code>src/utils/runtimeConfig.js:1031</code> | Normalize a user-facing print default mode. |
| <code>normalizeResetSessionFallbackTarget</code> | function | <code>src/utils/runtimeConfig.js:977</code> | Resolve the configured reset-session fallback target. |
| <code>normalizeResetSessionTarget</code> | function | <code>src/utils/runtimeConfig.js:965</code> | Normalize the runtime session-reset target. |
| <code>normalizeZoomModeText</code> | function | <code>src/utils/runtimeConfig.js:991</code> | Normalize a user-facing zoom mode string before alias lookup. |
| <code>OCR_ASSET_BASE_URL_REJECTIONS</code> | constant | <code>src/utils/runtimeConfig.js:799</code> | Why describeOcrAssetBaseUrl ignores a value; the OCR module logs the reason once. |
| <code>OCR_BOOST_DEFAULTS</code> | constant | <code>src/utils/runtimeConfig.js:416</code> | Defaults of ocr.boost . |
| <code>OCR_BOOST_HARD_MAX_WORKER_COUNT</code> | constant | <code>src/utils/runtimeConfig.js:397</code> | Most workers the boost may ever use, whatever a client reports \( ocr.boost.maxWorkerCount is clamped to it\). |
| <code>OCR_LANGUAGE_CODE_PATTERN</code> | constant | <code>src/utils/runtimeConfig.js:298</code> | Tesseract language codes: three lower-case letters, optionally with _suffixes \(chi_sim, aze_cyrl\). |
| <code>OCR_LANGUAGE_PRESETS</code> | constant | <code>src/utils/runtimeConfig.js:292</code> | Named forms of ocr.languages : a string a site writes instead of an array of codes. |
| <code>OCR_WORKER_POLICY_DEFAULTS</code> | constant | <code>src/utils/runtimeConfig.js:519</code> | Defaults of ocr.workerPolicy , set from the OCR benchmark \(About -&amp;gt; Diagnostics\) on a 4-core, 16 GB client \(Chromium, 2026-11-10\): 40 evenly spaced pages of a 300-page scanned... |
| <code>OcrBoostConfig</code> | typedef | <code>src/utils/runtimeConfig.js:399</code> | ocr.boost : more workers while the user is idle \(src/ocr/boost.js\). |
| <code>OcrWorkerCountConfig</code> | typedef | <code>src/utils/runtimeConfig.js:529</code> |  |
| <code>OcrWorkerPlan</code> | typedef | <code>src/utils/runtimeConfig.js:599</code> |  |
| <code>OcrWorkerPolicy</code> | typedef | <code>src/utils/runtimeConfig.js:467</code> | The thresholds the automatic worker count is made from \( ocr.workerPolicy \). |
| <code>PDF_SIGNATURE_UNCHECKED_SEVERITIES</code> | constant | <code>src/utils/runtimeConfig.js:33</code> | Runtime validation values for PdfSignatureUncheckedSeverity; the first one is the default. |
| <code>PdfSignatureUncheckedSeverity</code> | typedef | <code>src/utils/runtimeConfig.js:12</code> |  |
| <code>PRINT_DEFAULT_MODE_ALIASES</code> | constant | <code>src/utils/runtimeConfig.js:37</code> | User-facing print default mode aliases mapped to persisted PrintDefaultMode values. |
| <code>PrintDefaultMode</code> | typedef | <code>src/utils/runtimeConfig.js:11</code> |  |
| <code>PrintSelectionWorkspaceConfig</code> | typedef | <code>src/utils/runtimeConfig.js:75</code> |  |
| <code>QUERY_OR_FRAGMENT</code> | member | <code>src/utils/runtimeConfig.js:801</code> | The value carries ? |
| <code>readBooleanSwitch</code> | function | <code>src/utils/runtimeConfig.js:164</code> | Read a strict boolean switch: only a real boolean counts, anything else \(missing, strings such as &amp;quot;false&amp;quot;, numbers, null, objects\) falls back to defaultValue . |
| <code>RESET_SESSION_TARGETS</code> | constant | <code>src/utils/runtimeConfig.js:35</code> | Runtime validation values for ResetSessionTarget; the typedef documents the public contract. |
| <code>ResetSessionTarget</code> | typedef | <code>src/utils/runtimeConfig.js:13</code> | Session-reset target for the support/problem notice. |
| <code>resolveDefaultZoomModeAlias</code> | function | <code>src/utils/runtimeConfig.js:1002</code> | Resolve a normalized zoom-mode alias to the internal viewer mode. |
| <code>resolveOcrWorkerCount</code> | function | <code>src/utils/runtimeConfig.js:660</code> | The workerCount of resolveOcrWorkerPlan. |
| <code>resolveOcrWorkerPlan</code> | function | <code>src/utils/runtimeConfig.js:633</code> | Resolve how many OCR workers to run. |
| <code>SCHEME</code> | member | <code>src/utils/runtimeConfig.js:803</code> | The value has a scheme other than http or https \(javascript:, data:, blob:, file:, a drive letter\). |
| <code>ViewerCustomFitSizeLimits</code> | typedef | <code>src/utils/runtimeConfig.js:68</code> |  |
| <code>ViewerDefaultZoomMode</code> | typedef | <code>src/utils/runtimeConfig.js:10</code> |  |
| <code>ViewerEdgeScrollPageTurnConfig</code> | typedef | <code>src/utils/runtimeConfig.js:82</code> |  |
| <code>ViewerProblemNoticeConfig</code> | typedef | <code>src/utils/runtimeConfig.js:90</code> |  |
| <code>BlobLruCache</code> | class | <code>src/utils/sourceTempStore.js:219</code> |  |
| <code>SourceTempStore#cleanup</code> | function | <code>src/utils/sourceTempStore.js:644</code> |  |
| <code>SourceTempStore#cleanupStaleSessions</code> | function | <code>src/utils/sourceTempStore.js:706</code> |  |
| <code>createSessionId</code> | function | <code>src/utils/sourceTempStore.js:80</code> |  |
| <code>createSourceTempStore</code> | function | <code>src/utils/sourceTempStore.js:269</code> |  |
| <code>BlobLruCache#delete</code> | function | <code>src/utils/sourceTempStore.js:256</code> |  |
| <code>SourceTempStore#deleteSessionRecords</code> | function | <code>src/utils/sourceTempStore.js:671</code> | Remove this session&#39;s records from the database. |
| <code>SourceTempStore#deleteSource</code> | function | <code>src/utils/sourceTempStore.js:605</code> |  |
| <code>SourceTempStore#enqueueWrite</code> | function | <code>src/utils/sourceTempStore.js:448</code> |  |
| <code>SourceTempStore#ensureDb</code> | function | <code>src/utils/sourceTempStore.js:772</code> |  |
| <code>SourceTempStore#ensureKey</code> | function | <code>src/utils/sourceTempStore.js:790</code> |  |
| <code>BlobLruCache#get</code> | function | <code>src/utils/sourceTempStore.js:229</code> |  |
| <code>SourceTempStore#getArrayBuffer</code> | function | <code>src/utils/sourceTempStore.js:596</code> |  |
| <code>SourceTempStore#getBlob</code> | function | <code>src/utils/sourceTempStore.js:531</code> |  |
| <code>SourceTempStore#getIndexedDbRecord</code> | function | <code>src/utils/sourceTempStore.js:935</code> |  |
| <code>SourceTempStore#getMeta</code> | function | <code>src/utils/sourceTempStore.js:523</code> |  |
| <code>SourceTempStore#getSessionId</code> | function | <code>src/utils/sourceTempStore.js:377</code> |  |
| <code>SourceTempStore#getStats</code> | function | <code>src/utils/sourceTempStore.js:384</code> |  |
| <code>hasIndexedDb</code> | function | <code>src/utils/sourceTempStore.js:56</code> |  |
| <code>hasWebCrypto</code> | function | <code>src/utils/sourceTempStore.js:67</code> |  |
| <code>SourceTempStore#makeIndexedDbRecord</code> | function | <code>src/utils/sourceTempStore.js:887</code> |  |
| <code>makeStorageKey</code> | function | <code>src/utils/sourceTempStore.js:49</code> |  |
| <code>SourceTempStore#maybePromote</code> | function | <code>src/utils/sourceTempStore.js:815</code> | Call it from inside the write queue only. |
| <code>normalizePositiveInteger</code> | function | <code>src/utils/sourceTempStore.js:119</code> |  |
| <code>normalizeTtlMs</code> | function | <code>src/utils/sourceTempStore.js:105</code> |  |
| <code>openTempStoreDb</code> | function | <code>src/utils/sourceTempStore.js:154</code> |  |
| <code>SourceTempStore#persistenceBlocked</code> | member | <code>src/utils/sourceTempStore.js:317</code> | Protection was requested but cannot be given, so nothing may be written to IndexedDB. |
| <code>SourceTempStore#promoteToIndexedDb</code> | function | <code>src/utils/sourceTempStore.js:437</code> | Force promotion to IndexedDB for the current session when supported. |
| <code>SourceTempStore#promotionFailed</code> | member | <code>src/utils/sourceTempStore.js:319</code> | A failed promotion is not repeated: the thresholds stay exceeded for every later source. |
| <code>SourceTempStore#putIndexedDbEntry</code> | function | <code>src/utils/sourceTempStore.js:870</code> |  |
| <code>SourceTempStore#putSource</code> | function | <code>src/utils/sourceTempStore.js:460</code> |  |
| <code>PutSourceOptions</code> | typedef | <code>src/utils/sourceTempStore.js:205</code> |  |
| <code>SourceTempStore#ready</code> | function | <code>src/utils/sourceTempStore.js:346</code> |  |
| <code>SourceTempStore#recordToBlob</code> | function | <code>src/utils/sourceTempStore.js:995</code> |  |
| <code>SourceTempStore#recordToMeta</code> | function | <code>src/utils/sourceTempStore.js:976</code> |  |
| <code>requestToPromise</code> | function | <code>src/utils/sourceTempStore.js:129</code> |  |
| <code>BlobLruCache#set</code> | function | <code>src/utils/sourceTempStore.js:243</code> |  |
| <code>SourceMeta</code> | typedef | <code>src/utils/sourceTempStore.js:191</code> |  |
| <code>SourceStoreStats</code> | typedef | <code>src/utils/sourceTempStore.js:174</code> |  |
| <code>SourceTempStore#SourceTempStore</code> | class | <code>src/utils/sourceTempStore.js:277</code> |  |
| <code>SourceTempStore#touchIndexedDbRecord</code> | function | <code>src/utils/sourceTempStore.js:958</code> |  |
| <code>transactionDone</code> | function | <code>src/utils/sourceTempStore.js:140</code> |  |
| <code>SourceTempStore#updateConfig</code> | function | <code>src/utils/sourceTempStore.js:411</code> | Update runtime thresholds for the active session. |
| <code>canonicalLocale</code> | function | <code>src/utils/speech.js:80</code> | A voice&#39;s locale in canonical form \(&#39;sv_se&#39; → &#39;sv-SE&#39;\), or &#39;&#39; for none. |
| <code>isLocalSpeechVoice</code> | function | <code>src/utils/speech.js:94</code> | Whether a voice runs on the machine. |
| <code>isSpeechSynthesisAvailable</code> | function | <code>src/utils/speech.js:25</code> |  |
| <code>pickSpeechVoice</code> | function | <code>src/utils/speech.js:131</code> | The local voice to use for a locale: exact locale first, then the same base language \(the browser&#39;s default voice first among equals\), else null. |
| <code>resolveSpeechLanguage</code> | function | <code>src/utils/speech.js:37</code> | The speech locale for a viewer UI language \(&#39;sv&#39; → &#39;sv-SE&#39;\); other codes pass through. |
| <code>speakText</code> | function | <code>src/utils/speech.js:167</code> | Speak text aloud with a local voice. |
| <code>SPEECH_MAX_CHUNK_LENGTH</code> | constant | <code>src/utils/speech.js:20</code> | Longest chunk handed to the synthesiser \(characters\). |
| <code>SpeechController</code> | typedef | <code>src/utils/speech.js:144</code> |  |
| <code>speechLocaleLabel</code> | function | <code>src/utils/speech.js:109</code> | The name of a locale in the UI language \(&#39;sv-SE&#39; in Swedish: &amp;quot;svenska \(Sverige\)&amp;quot;\), through Intl.DisplayNames where the browser has it, else the code itself. |
| <code>splitSpeechChunks</code> | function | <code>src/utils/speech.js:53</code> | Split text into chunks the synthesiser reads through: lines first, then sentences, then at word boundaries when a sentence is still too long. |
| <code>filterComparePrintBlocks</code> | function | <code>src/utils/standardManual.js:210</code> | Remove only the composed-print blocks disabled by site switches. |
| <code>filterHeadingRules</code> | function | <code>src/utils/standardManual.js:146</code> | Apply exact-id and OCR heading rules to a parsed manual. |
| <code>filterPrintActionBlocks</code> | function | <code>src/utils/standardManual.js:355</code> | Filter only self-contained print blocks that the actual print-dialog predicates disable. |
| <code>filterSelectionWorkspaceBlocks</code> | function | <code>src/utils/standardManual.js:292</code> | The selection switch removes the full-page workspace, not selection itself. |
| <code>filterStandardManual</code> | function | <code>src/utils/standardManual.js:544</code> | Filter and sanitize the bundled standard manual for a supplied runtime config. |
| <code>findHeadingSegment</code> | function | <code>src/utils/standardManual.js:53</code> |  |
| <code>firstNumberedTextNode</code> | function | <code>src/utils/standardManual.js:479</code> |  |
| <code>guideContainerFor</code> | function | <code>src/utils/standardManual.js:44</code> | The embedded guide is a hard boundary. |
| <code>hasRemainingFragmentLink</code> | function | <code>src/utils/standardManual.js:416</code> |  |
| <code>headingLevel</code> | function | <code>src/utils/standardManual.js:32</code> |  |
| <code>headingSegmentRange</code> | function | <code>src/utils/standardManual.js:70</code> |  |
| <code>isInsideRange</code> | function | <code>src/utils/standardManual.js:175</code> |  |
| <code>leadingStrongText</code> | function | <code>src/utils/standardManual.js:195</code> |  |
| <code>localFragmentId</code> | function | <code>src/utils/standardManual.js:87</code> | Decode a same-document fragment. |
| <code>matchesOcrRule</code> | function | <code>src/utils/standardManual.js:133</code> |  |
| <code>normalizedText</code> | function | <code>src/utils/standardManual.js:187</code> |  |
| <code>pruneOrphanedLightboxes</code> | function | <code>src/utils/standardManual.js:429</code> | Remove lightbox subtrees whose last thumbnail belonged to removed content. |
| <code>recordRemovedSubtree</code> | function | <code>src/utils/standardManual.js:104</code> | Remember ids and lightbox references before a subtree leaves the document. |
| <code>removeAuthoredNavigationEntries</code> | function | <code>src/utils/standardManual.js:447</code> | Authored contents repeat a section&#39;s full title, so unlinking alone would leave hidden headings searchable. |
| <code>removeHeadingSegment</code> | function | <code>src/utils/standardManual.js:122</code> |  |
| <code>removeStandardManualElements</code> | function | <code>src/utils/standardManual.js:274</code> |  |
| <code>renumberVisibleHeadings</code> | function | <code>src/utils/standardManual.js:506</code> | Renumber visible h2 prefixes per guide and mirror those numbers into contents and cross-links. |
| <code>replaceNumberPrefix</code> | function | <code>src/utils/standardManual.js:494</code> |  |
| <code>sanitizeManualHtml</code> | function | <code>src/utils/standardManual.js:19</code> |  |
| <code>unlinkRemovedTargets</code> | function | <code>src/utils/standardManual.js:467</code> | Preserve link text and inline markup while removing only links to ids that this filter actually removed. |
| <code>failOpen</code> | function | <code>src/utils/standardManualRules.js:173</code> | Read a UI predicate without letting a host-owned Proxy/getter hide manual content. |
| <code>localizedGuideRule</code> | function | <code>src/utils/standardManualRules.js:46</code> | Declare the actual authored aliases for one logical section. |
| <code>requiredDocument</code> | function | <code>src/utils/standardManualRules.js:25</code> |  |
| <code>resolveStandardManualRuleStates</code> | function | <code>src/utils/standardManualRules.js:189</code> | Resolve every site switch that can hide standard-manual content. |
| <code>standardManualLogicalRules</code> | constant | <code>src/utils/standardManualRules.js:79</code> | Generator-validated logical rules. |
| <code>standardManualOcrSectionRules</code> | constant | <code>src/utils/standardManualRules.js:147</code> | OCR headings use the same id in standalone and embedded guides. |
| <code>standardManualRuleIds</code> | constant | <code>src/utils/standardManualRules.js:159</code> | A flat compatibility list of every real element id referenced by the logical manifest. |
| <code>standardManualSectionRules</code> | constant | <code>src/utils/standardManualRules.js:116</code> | Exact-id heading rules. |
| <code>standardManualSelectionPartialRules</code> | constant | <code>src/utils/standardManualRules.js:130</code> | Structural cleanup for selection sections that also contain ordinary Delete/printing help. |
| <code>collectConfigDiagnostics</code> | function | <code>src/utils/supportDiagnostics.js:139</code> |  |
| <code>collectLocationDiagnostics</code> | function | <code>src/utils/supportDiagnostics.js:126</code> |  |
| <code>collectNavigatorDiagnostics</code> | function | <code>src/utils/supportDiagnostics.js:109</code> |  |
| <code>collectSupportDiagnostics</code> | function | <code>src/utils/supportDiagnostics.js:355</code> |  |
| <code>createDefaultDiagnosticsFilename</code> | function | <code>src/utils/supportDiagnostics.js:65</code> |  |
| <code>downloadJsonFile</code> | function | <code>src/utils/supportDiagnostics.js:397</code> | Download a JSON diagnostics payload in browser environments. |
| <code>getAppVersionFromWindowGlobals</code> | function | <code>src/utils/supportDiagnostics.js:30</code> |  |
| <code>hasOwn</code> | function | <code>src/utils/supportDiagnostics.js:56</code> |  |
| <code>loadLatestBenchmarkResult</code> | function | <code>src/utils/supportDiagnostics.js:253</code> |  |
| <code>loadLatestOcrBenchmarkResult</code> | function | <code>src/utils/supportDiagnostics.js:311</code> | The latest OCR benchmark result \(src/ocr/benchmark.js\), if one was recorded in this browser. |
| <code>loadLatestOcrBoostBenchmarkResult</code> | function | <code>src/utils/supportDiagnostics.js:334</code> | The latest OCR boost benchmark result \(src/ocr/boostBenchmark.js\), if one was recorded in this browser. |
| <code>loadLatestPdfBenchmarkResult</code> | function | <code>src/utils/supportDiagnostics.js:269</code> |  |
| <code>loadLatestRenderDecodeBenchmarkResult</code> | function | <code>src/utils/supportDiagnostics.js:289</code> |  |
| <code>logDiagnosticsDownloadFailure</code> | function | <code>src/utils/supportDiagnostics.js:85</code> |  |
| <code>normalizeDownloadFilename</code> | function | <code>src/utils/supportDiagnostics.js:76</code> |  |
| <code>resolveAppVersion</code> | function | <code>src/utils/supportDiagnostics.js:93</code> |  |
| <code>resolveBuildId</code> | function | <code>src/utils/supportDiagnostics.js:102</code> |  |
| <code>resolveImportMetaEnvValue</code> | function | <code>src/utils/supportDiagnostics.js:41</code> |  |
| <code>saveLatestOcrBenchmarkResult</code> | function | <code>src/utils/supportDiagnostics.js:319</code> |  |
| <code>saveLatestOcrBoostBenchmarkResult</code> | function | <code>src/utils/supportDiagnostics.js:342</code> |  |
| <code>saveLatestPdfBenchmarkResult</code> | function | <code>src/utils/supportDiagnostics.js:277</code> |  |
| <code>saveLatestRenderDecodeBenchmarkResult</code> | function | <code>src/utils/supportDiagnostics.js:297</code> |  |
| <code>module:thumbnailPaneWidth.clampPaneWidth</code> | function | <code>src/utils/thumbnailPaneWidth.js:44</code> |  |
| <code>module:thumbnailPaneWidth.isPaneCollapseHint</code> | function | <code>src/utils/thumbnailPaneWidth.js:71</code> | Whether a drag to raw is in the stretch where the pane still shows at min but will snap away if the drag goes on: the pane is dimmed there, so the snap is no surprise. |
| <code>module:thumbnailPaneWidth~PaneWidthLimits</code> | typedef | <code>src/utils/thumbnailPaneWidth.js:19</code> |  |
| <code>module:thumbnailPaneWidth.resolveDraggedPaneWidth</code> | function | <code>src/utils/thumbnailPaneWidth.js:57</code> | The width a drag to raw gives. |
| <code>module:thumbnailPaneWidth.resolvePaneKeyWidth</code> | function | <code>src/utils/thumbnailPaneWidth.js:86</code> | The width a key on the edge gives. |
| <code>module:thumbnailPaneWidth</code> | module | <code>src/utils/thumbnailPaneWidth.js:2</code> | File: src/utils/thumbnailPaneWidth.js The width of the thumbnail pane as its edge decides it \(components/DocumentViewer/ ThumbnailPaneEdge.jsx\). |
| <code>applyToolbarDensityToDocument</code> | function | <code>src/utils/toolbarDensity.js:22</code> | Apply the toolbar density to the document root \(SSR-safe\). |
| <code>toolbarDensityFor</code> | function | <code>src/utils/toolbarDensity.js:12</code> |  |
| <code>clearCustomFitSizeLimitPreference</code> | function | <code>src/utils/viewerPreferences.js:540</code> |  |
| <code>clearCustomFitWidthFactorPreference</code> | function | <code>src/utils/viewerPreferences.js:485</code> |  |
| <code>clearDefaultZoomModePreference</code> | function | <code>src/utils/viewerPreferences.js:450</code> |  |
| <code>clearPrintDefaultModePreference</code> | function | <code>src/utils/viewerPreferences.js:425</code> |  |
| <code>clearThemeSharedRevision</code> | function | <code>src/utils/viewerPreferences.js:352</code> | Clear the stored binding between a local Normal choice and its shared OMP revision. |
| <code>CustomFitSizeLimitPreference</code> | typedef | <code>src/utils/viewerPreferences.js:20</code> |  |
| <code>getCustomFitSizeLimitPreference</code> | function | <code>src/utils/viewerPreferences.js:500</code> |  |
| <code>getCustomFitWidthFactorPreference</code> | function | <code>src/utils/viewerPreferences.js:459</code> |  |
| <code>getDefaultZoomModePreference</code> | function | <code>src/utils/viewerPreferences.js:434</code> |  |
| <code>getEffectiveToolbarLargeButtons</code> | function | <code>src/utils/viewerPreferences.js:572</code> | Resolve whether the toolbar uses large buttons: a stored user choice wins, otherwise the runtime config default toolbar.largeButtons \(large unless explicitly false\). |
| <code>getLanguagePreference</code> | function | <code>src/utils/viewerPreferences.js:361</code> |  |
| <code>getPrintDefaultModePreference</code> | function | <code>src/utils/viewerPreferences.js:407</code> |  |
| <code>getSpeechLanguagePreference</code> | function | <code>src/utils/viewerPreferences.js:384</code> | The stored read-aloud language choice \(see speechLanguage \), or null for automatic. |
| <code>getThemeModePreference</code> | function | <code>src/utils/viewerPreferences.js:311</code> |  |
| <code>getThemePreference</code> | function | <code>src/utils/viewerPreferences.js:282</code> |  |
| <code>getToolbarLargeButtonsPreference</code> | function | <code>src/utils/viewerPreferences.js:552</code> | The user&#39;s stored &amp;quot;Larger toolbar buttons&amp;quot; choice from the settings dialog. |
| <code>getViewerPreferences</code> | function | <code>src/utils/viewerPreferences.js:242</code> |  |
| <code>isExplicitTheme</code> | function | <code>src/utils/viewerPreferences.js:55</code> |  |
| <code>isThemeMode</code> | function | <code>src/utils/viewerPreferences.js:63</code> |  |
| <code>normalizeDefaultZoomModePreference</code> | function | <code>src/utils/viewerPreferences.js:83</code> |  |
| <code>normalizePreferences</code> | function | <code>src/utils/viewerPreferences.js:110</code> |  |
| <code>normalizeThemeModeValue</code> | function | <code>src/utils/viewerPreferences.js:73</code> | Normalize legacy theme-mode values. |
| <code>parsePreferences</code> | function | <code>src/utils/viewerPreferences.js:160</code> |  |
| <code>readPreferencesFromCookie</code> | function | <code>src/utils/viewerPreferences.js:172</code> |  |
| <code>readPreferencesFromStorage</code> | function | <code>src/utils/viewerPreferences.js:189</code> |  |
| <code>replaceViewerPreferences</code> | function | <code>src/utils/viewerPreferences.js:273</code> | Persist an already-normalized full preference object. |
| <code>setCustomFitSizeLimitPreference</code> | function | <code>src/utils/viewerPreferences.js:513</code> |  |
| <code>setCustomFitWidthFactorPreference</code> | function | <code>src/utils/viewerPreferences.js:472</code> |  |
| <code>setDefaultZoomModePreference</code> | function | <code>src/utils/viewerPreferences.js:442</code> |  |
| <code>setLanguagePreference</code> | function | <code>src/utils/viewerPreferences.js:372</code> | Persist a language choice, or clear it when the normalized value is empty. |
| <code>setPrintDefaultModePreference</code> | function | <code>src/utils/viewerPreferences.js:418</code> |  |
| <code>setSpeechLanguagePreference</code> | function | <code>src/utils/viewerPreferences.js:396</code> | Persist the read-aloud language choice \(a language code\), or clear it \(automatic\) when the value is empty. |
| <code>setThemeModePreference</code> | function | <code>src/utils/viewerPreferences.js:328</code> | Persist the user&#39;s theme mode preference. |
| <code>setThemePreference</code> | function | <code>src/utils/viewerPreferences.js:301</code> |  |
| <code>setToolbarLargeButtonsPreference</code> | function | <code>src/utils/viewerPreferences.js:561</code> |  |
| <code>setViewerPreferences</code> | function | <code>src/utils/viewerPreferences.js:252</code> |  |
| <code>ViewerPreferences</code> | typedef | <code>src/utils/viewerPreferences.js:27</code> |  |
| <code>writePreferences</code> | function | <code>src/utils/viewerPreferences.js:232</code> | Write a full preference object to both stores. |
| <code>writePreferencesToCookie</code> | function | <code>src/utils/viewerPreferences.js:202</code> |  |
| <code>writePreferencesToStorage</code> | function | <code>src/utils/viewerPreferences.js:215</code> |  |
| <code>applyZoom</code> | function | <code>src/utils/zoomUtils.js:140</code> | Set a new zoom value using the provided setter, clamped to \[MIN_ZOOM, MAX_ZOOM\]. |
| <code>calculateFitToScreenZoom</code> | function | <code>src/utils/zoomUtils.js:160</code> | Calculate and set a zoom that fits the render surface within both viewport axes. |
| <code>calculateFitToWidthZoom</code> | function | <code>src/utils/zoomUtils.js:200</code> | Calculate and set a zoom that fits the render surface width within the pane viewport. |
| <code>clamp</code> | function | <code>src/utils/zoomUtils.js:43</code> | Clamp a numeric value into the inclusive range \[min, max\]. |
| <code>getRenderableSize</code> | function | <code>src/utils/zoomUtils.js:95</code> | Read the intrinsic size of the active render surface. |
| <code>getViewport</code> | function | <code>src/utils/zoomUtils.js:80</code> | Resolve an exact viewport element from either a DOM node or a React-like ref. |
| <code>getViewportSize</code> | function | <code>src/utils/zoomUtils.js:126</code> | Read the exact client viewport available to the rendered pane. |
| <code>handleZoomIn</code> | function | <code>src/utils/zoomUtils.js:245</code> | Increase the zoom level by 10% \(multiplicative\), clamped to the safe range. |
| <code>handleZoomOut</code> | function | <code>src/utils/zoomUtils.js:260</code> | Decrease the zoom level by ~9.09% \(inverse of +10%\), clamped to the safe range. |
| <code>hasValidDimensions</code> | function | <code>src/utils/zoomUtils.js:60</code> |  |
| <code>isPositiveFiniteNumber</code> | function | <code>src/utils/zoomUtils.js:51</code> |  |
| <code>MAX_ZOOM</code> | constant | <code>src/utils/zoomUtils.js:15</code> | Maximum allowed zoom factor \(800%\). |
| <code>MIN_ZOOM</code> | constant | <code>src/utils/zoomUtils.js:13</code> | Minimum allowed zoom factor \(5%\). |
| <code>normalizeOptionalFactor</code> | function | <code>src/utils/zoomUtils.js:69</code> |  |
| <code>ZOOM_CHANGE_THRESHOLD</code> | constant | <code>src/utils/zoomUtils.js:21</code> | Treat zoom deltas smaller than this as unchanged to avoid redundant React updates. |
| <code>ZOOM_IN_MULTIPLIER</code> | constant | <code>src/utils/zoomUtils.js:17</code> | Zoom-in multiplier: each click increases zoom by 10% of the current zoom level \(1.1x\). |
| <code>ZOOM_OUT_MULTIPLIER</code> | constant | <code>src/utils/zoomUtils.js:19</code> | Zoom-out multiplier: inverse of +10%, approximately a 9.09% decrease. |
| <code>ZoomCalcOptions</code> | typedef | <code>src/utils/zoomUtils.js:23</code> | Optional calculation overrides. |
| <code>createFallbackMainThreadError</code> | function | <code>src/workers/imageWorker.js:44</code> | Creates an error that tells the caller this worker path is unsupported and should be retried on the main thread. |
| <code>PdfCacheEntry</code> | typedef | <code>src/workers/pdfPageWorker.js:21</code> |  |
| <code>module:workers/pdfSignatureWorker~loadPdfjs</code> | function | <code>src/workers/pdfSignatureWorker.js:34</code> | The viewer&#39;s pdf.js build, loaded only when an appended revision needs the differential confirmation. |
| <code>module:workers/pdfSignatureWorker</code> | module | <code>src/workers/pdfSignatureWorker.js:1</code> | Web worker entry for PDF signature inspection. |
| <code>encodeUprightJpeg</code> | function | <code>src/workers/pdfWorker.js:137</code> | Re-encode a decoded image at full size. |
