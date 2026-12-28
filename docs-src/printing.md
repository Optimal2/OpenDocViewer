# Printing design notes

The print flow is deliberately separated from the main viewer UI because printing crosses several browser constraints: DOM capture, image safety, hidden document rendering, and timing around `window.print()`.

## Responsibilities by module

- `DocumentToolbar/usePrintPipeline.js`
  - the single print pipeline owned by `DocumentViewer`: dialog target, options, user log,
    direct/PDF dispatch, PDF cache and progress for the toolbar and both compare views
- `DocumentToolbar/PrintPipelineDialogs.jsx`
  - hosts that pipeline's print dialog and progress in the currently visible toolbar
- `PrintRangeDialog.jsx`
  - modal UI for print mode and metadata
- `usePrintRangeDialog.js`
  - validation and submit orchestration for the dialog
- `printUtils.js`
  - thin convenience exports that bridge the toolbar into `printCore.js`
- `printCore.js`
  - chooses the active printable source(s)
  - resolves print options
  - creates the hidden iframe
  - calls the DOM rendering helpers
- `printDom.js`
  - writes the iframe document contents
- `printParse.js`
  - parses user-provided page ranges and sequences
- `printTemplate.js`
  - expands optional header tokens
- `printSanitize.js`
  - validates image sources before they are embedded into the print iframe

## Current high-level flow

The current viewer uses one unified print dialog. The user first chooses a print method from a
single dropdown:

- Active page
- All pages
- Simple range
- Custom pages

The dialog then shows only the extra fields relevant to the chosen method, while the shared print
details section (reason / for-whom / optional header metadata) stays consistent across modes.

To keep the dialog compact, the **Pages and scope** card is hidden entirely when the chosen method
does not need any extra scope input (for example **Active page** outside compare mode, or **All
pages** when no saved selection/filter is active).

When compare mode is active and the user prints the active page, the dialog can also prepare either:

- the left / primary page only
- both compare panes as a two-page print job

When the user chooses both compare panes, the summary text now names both page numbers explicitly so
the dialog reflects the actual pair that will be prepared.

Printing is intentionally unavailable until every page has reached a terminal loaded/failed state.
That keeps the dialog stable while totals are still changing and prevents accidental duplicate
submissions while the browser is still discovering new pages.

### Single-page print

1. resolve the active canvas or image
2. derive a printable URL or data URL
3. resolve page orientation
4. create a hidden iframe
5. render printable DOM into the iframe
6. wait for the document/image to settle
7. call `print()`
8. clean up the iframe

### Multi-page print

1. resolve all page URLs from the renderer handle or DOM fallbacks
2. optionally filter those URLs by range or explicit sequence
3. compute a cleanup delay that scales with the page count
4. render a multi-page document into the hidden iframe
5. call `print()` when the images have loaded, and remove the iframe afterwards

The iframe is kept until `print()` has been called, within a load limit of 60 seconds plus 1 second
per page. A print that reaches the limit is a failed print.

A page that could not be loaded keeps its position, in direct print and in the generated PDF. A
sheet that names the page number and says that the page could not be loaded is printed in its place,
with the page's own header and footer. No other page takes its place. In direct print this also
covers a page image that fails while the print document is being built, and a PDF does the same
unless no image at all can be read, which is an error. The active page and "print both" in a
comparison follow the same rule; the overlay and curtain views need both pages and give an error. A
page that is still loading is an error, not a sheet. The all-pages prebuild keeps
no PDF of a session where a page could not be loaded.

A notice names the pages that got such a sheet and stays until the user closes it or prints again.
When a direct print is started while the page images of an earlier one still load, the notice names
the pages that fail in either of them from then on.
A generated PDF with such a sheet is not kept for reuse: the next print tries to load the pages
again.

Custom pages are separated by spaces, commas, semicolons, tabs or line breaks. A range may use a
hyphen or a typographic dash. Any other character between two digits makes the input invalid;
elsewhere such characters are ignored, so `pages 1-3` prints pages 1 to 3.

A direct print that cannot be carried out is shown to the user in the same error state as a failed
generated PDF, also when it fails after the page images have started to load. The HTML print log row is written after the browser print call returns normally. This indicates
handoff to the browser. The browser does not report whether the user cancelled the system dialog.
PDF logging continues to record submission.

### Overlay and curtain print

The **Print** button inside each compare view opens the same `PrintRangeDialog` as the main
toolbar. Its target is fixed to **one composed page**, so page-method and page/scope choices are
hidden. The shared options (reason, for-whom, configured header/footer metadata, copy watermark
and PDF orientation) and the same **direct print / Print via PDF / Save PDF** decision remain.
The normal loading and PDF-in-progress locks apply to these buttons too.

- **Overlay:** `handlePrintCompareOverlay` composes both rendered pages, page B over page A at the
  current opacity, preserving each page's zoom, pan and rotation.
- **Curtain:** `handlePrintCompareCurtain` composes both rendered pages with the current
  horizontal/vertical border and its position, preserving both pages' transforms. Page B is
  visible below a horizontal border or to the right of a vertical border.

The view state is read when the dialog is submitted. Both paths use the visible stage dimensions
and shared zoom, so the result captures the page content in the current visible window, without
toolbar controls, slider, border handle or corner labels. This is a composed raster page, not two
separate source pages. It goes through the single-page iframe path with the usual print options.
For the PDF backend, `handlePdfCompareOverlay` / `handlePdfCompareCurtain` produce the same single
composed page with the shared PDF output and progress flow; transient view compositions are not
reused from the PDF cache. The existing side-by-side two-page print is unchanged.

All targets use the same `userLog.submitPrint` call and row shape: `action`, `reason`, `forWhom`,
`printFormat`, `printFormatValue`, `docId`, `fileName`, `pageCount`, `pages`, `copies`, `sessionId`,
`userId`. `sessionId` and `userId` are the loaded bundle's `session.id` and `session.userId`; with
`userLog.transport: 'json'` they fill the envelope's `session.id` and `user.id` (`user.name` stays
`null`). The form transport sends only `reason` and `forWhom`. For these
two views, `pageCount` is **1**, `pages` identifies the compared source pages, `docId` and
`fileName` are `null`, and `copies` is `1`. The action remains `print`, `print-pdf` or `download-pdf`
according to the chosen output. Logging never blocks printing.

Set `compare.overlay.print.enabled: false` or `compare.curtain.print.enabled: false` to hide
that view's Print button. The corresponding `compare.overlay.enabled` / `compare.curtain.enabled`
key controls the whole view. All four default to `true` and can be overridden in
`odv.site.config.js`; see [Runtime configuration](runtime-configuration.md#compare-views-and-printing).

## Print progress overlays

OpenDocViewer no longer shows the older informational overlay for HTML/browser printing. In
practice, that notice appeared too briefly to be useful and could visually compete with the PDF
progress dialog.

Progress is now shown only when OpenDocViewer actively generates a PDF, either for **Print via
PDF** or **Save PDF**. The progress dialog reports how many pages have been processed before the
browser PDF print preview or download is started.

The legacy `print.preparationNoticeThresholdPages` runtime key is ignored and remains only as a
harmless compatibility key for older site-local configuration files.

## Why hidden iframes are used

The frontend uses hidden iframes rather than popup windows so printing can happen without popup blockers and without moving state into a second top-level browsing context.

## Important constraints

- printing from a tainted canvas is not always possible
- DOM-based page collection must tolerate virtualization or missing non-visible pages
- header token substitution must not become an injection path
- cleanup timing must leave enough time for the print dialog and image decode to start

## Future refactor boundaries

If print code grows further, the most natural split points are:

- hidden-iframe lifecycle management
- active-page source resolution
- all-page / range / sequence resolution
- print-header token preparation

## Copy marker and watermark

OpenDocViewer can expose a **copy watermark** checkbox in the print dialog. By default it is not checked, so normal prints do not get a watermark and `{{copyMarkerText}}` / `{{printFormat}}` (`{{isCopy}}` remains as a backward-compatible alias) are empty.

Relevant config:

```js
print: {
  format: {
    enabled: true,
    useValueForOutput: true,
    headerMarker: { enabled: false },
    watermark: {
      enabled: true,
      showOption: true,
      defaultChecked: false,
      mode: 'auto', // 'auto', 'copy', 'kopia', or 'custom'
      assets: {
        copy: 'assets/watermarks/copy.png',
        kopia: 'assets/watermarks/kopia.png'
      },
      // Optional trusted CSS appended to the isolated print iframe watermark rule.
      css: ''
    },
    options: [
      {
        value: 'KOPIA',
        label: { en: 'Copy', sv: 'Kopia' },
        checkboxLabel: { en: 'Add copy watermark', sv: 'Lägg till KOPIA-vattenstämpel' },
        printValue: { en: 'COPY', sv: 'KOPIA' }
      }
    ]
  }
}
```

Behavior:

- **Upgrade note.** Older HTML templates with an omitted header setting could show a copy header. Set `print.format.headerMarker.enabled` explicitly to `true` to retain that behavior. Both formats now default to `false`.
- `headerMarker.enabled: true` prints the marker text at the top of every page, in HTML print and in generated PDFs, with or without the watermark. Only the value `true` turns it on. `headerMarker.css` can append trusted CSS for the HTML print; it does not apply to generated PDFs.
- `watermark.showOption: true` shows the checkbox to the user.
- `watermark.defaultChecked: false` makes normal print the default.
- `watermark.mode: 'auto'` uses the bundled transparent PNG watermark matching the current UI language: COPY for English and KOPIA for Swedish.
- `watermark.mode: 'copy'` or `'kopia'` forces one bundled PNG regardless of language.
- `watermark.mode: 'custom'` keeps the generated text overlay based on the resolved configured marker text.
- `watermark.assets` can point to deployment-local transparent PNGs when the built-in COPY/KOPIA files should be replaced.
- `watermark.css` can append trusted site-local CSS for the watermark element inside the isolated print iframe.
- `watermark.showOption: false` and `watermark.defaultChecked: true` forces the configured marker without allowing the user to disable it.
- `printValue` is the preferred output text for print/header/footer tokens and may be localized.
- If `printValue` is missing, legacy `useValueForOutput` decides whether `value` or localized `label` is used.

## Print header/footer metadata templates

Print header and footer are configured independently through `printHeader` and `printFooter`.
Both use the same template engine and both are evaluated per printed page. By default, `layout: 'flow'` reserves space for header/footer so the source page image is scaled into the remaining page area instead of being covered. Use `layout: 'overlay'` only when a deployment explicitly accepts drawing the header/footer on top of the page.

The HTML/browser print path renders the configured header/footer as real HTML inside the print
iframe and can therefore use normal print CSS. The generated-PDF backend uses jsPDF and does not
attempt full browser layout, but it supports the small rich-text subset expected in headers and
footers: line breaks, block breaks, `<b>`, `<strong>`, `<bold>`, `<i>`, `<em>`, equivalent inline
`font-weight`/`font-style` declarations, `text-align: left|right|center`, and simple two-column
header/footer rows using `display:flex` with `justify-content:space-between`. More advanced CSS
layout should stay in the HTML print path.

jsPDF's built-in fonts hold the Windows-1252 characters only. Words with other characters, such as
Polish or Cyrillic names, are drawn as images in the generated PDF: they look right on paper but
cannot be searched or copied. Where no canvas is available, such characters are replaced with `?`
and a warning is logged without the text.

A JPEG page with an EXIF orientation is re-encoded upright for the generated PDF, because PDF readers
ignore the tag. Other JPEG pages are embedded as they are.

Supported token forms:

```text
{{now}}
{{date}}
{{time}}
{{page}}
{{totalPages}}
{{reason}}
{{reasonSelection.output}}
{{reasonSelection.label.sv}}
{{reasonSelection.printValue.sv}}
{{forWhom}}
{{printFormat}}
{{printFormatSelection.output}}
{{printFormatSelection.label.sv}}
{{printFormatSelection.printValue.sv}}
{{copyMarkerText}}
{{printFormatOutput}}
{{isCopy}}
{{UserId}}
{{session.userId}}
{{doc.documentId}}
{{doc.documentPageNumber}}
{{doc.documentPageCount}}
{{metadata.1001}}
{{metadata.patientId}}
{{metadataAlias.patientId.value}}
{{metadataAlias.patientId.lookupValue}}
```

`date` is written as `yyyy-MM-dd`, `time` as `HH:mm`, and `now` as both with a space between. The
format does not depend on the language of the viewer or the browser.

`doc.title` is a derived convenience value. It comes from the normalized bundle document `title`,
then `name`, then `documentId` as fallback. It is not expected to exist as a literal `doc.title`
field in the host session payload.

For metadata aliases configured through `integrations.portableBundle.metadataAliases`, use:

- `{{metadata.<alias>}}` for the selected alias value, respecting the alias `prefer` rule.
- `{{metadataAlias.<alias>.value}}` to force the raw metadata `Value`.
- `{{metadataAlias.<alias>.lookupValue}}` to force the raw metadata `LookupValue`.

Example: if `patientId` maps to field id `1001` with `prefer: 'value'`, use
`{{metadata.patientId}}` or `{{metadataAlias.patientId.value}}`.

`{{copyMarkerText}}` and `{{printFormatOutput}}` contain the resolved print-format output text, for example `KOPIA`. `{{isCopy}}` is kept as a backward-compatible alias even though it contains text rather than a boolean value.
It is intentionally available for configurable header/footer placement while the watermark remains
controlled by `print.format.watermark.enabled` and by the checkbox/forced default configuration.

Conditional blocks prevent empty labels from being printed:

```text
[[{{UserId}}, "Utskriven av: {{UserId}} | "]]
[[{{reason}}, "Orsak: {{reason}} | "]]
```

If the condition token is `null`, `undefined`, an empty string, or a null-like string, the entire
block is omitted. This avoids output such as `Utskriven av: | Orsak: |` when the host session lacks
those values.

Newlines in configured templates are rendered as print line breaks. Token values are HTML-escaped
before insertion. Admin-authored template markup, such as `<strong>`, is preserved.

## Generated PDF print backend

The print dialog can optionally offer two separate print actions:

- **Print via HTML** uses the normal browser HTML/iframe print pipeline.
- **Print via PDF** generates a PDF inside OpenDocViewer from the selected page images, applies configured header/footer text and copy watermark text, then sends that PDF to the browser's PDF print flow.

This is intended as an alternative for browsers that are slow to create print previews from large HTML documents with many image pages. It is configurable and direct print remains the default primary action. PDF generation shows an OpenDocViewer progress indicator before the browser PDF print preview opens. The progress dialog can be cancelled with the visible cancel button or Escape; OpenDocViewer asks for confirmation before aborting the generation run. While the finished PDF is being opened, cancelling stops the print preview. Once the preview has opened, or the file has been handed to the browser, the same button only closes the notice.

Configuration surface:

```js
print: {
  actions: {
    downloadPdf: {
      enabled: true,
      label: { en: 'Save PDF', sv: 'Spara PDF' },
      tooltip: { en: 'Save the generated PDF.', sv: 'Spara den genererade PDF-filen.' }
    },
    printHtml: {
      enabled: true,
      label: { en: 'Print via HTML', sv: 'Skriv ut via HTML' },
      tooltip: {
        en: 'Use the browser print preview.',
        sv: 'Använd webbläsarens utskriftsförhandsgranskning.'
      }
    },
    printPdf: {
      enabled: true,
      label: { en: 'Print via PDF', sv: 'Skriv ut via PDF' },
      tooltip: {
        en: 'OpenDocViewer generates a PDF before printing.',
        sv: 'OpenDocViewer skapar en PDF innan utskrift.'
      }
    }
  },
  pdf: {
    enabled: true,
    defaultMode: 'direct', // 'direct' or 'safe'; no effect on output, each dialog action selects its own print method
    allowDownload: false,
    filename: 'opendocviewer-print.pdf',
    cacheLanguageMode: 'strict', // 'strict' or 'ignore'
    marginPt: 8,
    headerReservePt: 18,
    footerReservePt: 14,
    textFontSize: 7,
    imageFallbackQuality: 0.9
  }
}
```

If `allowDownload` is `true`, the dialog also shows a **Save PDF** action unless `print.actions.downloadPdf.enabled` is `false`. The HTML and PDF print buttons can likewise be hidden with `print.actions.printHtml.enabled` and `print.actions.printPdf.enabled`, and each action can use localized `label` and `tooltip` values. Active-page PDF output uses the currently rendered active surface so transient image edits are preserved. Multi-page output, HTML and PDF, uses the original page image blobs in the requested print order, except for pages the user has edited in the session (rotation, image adjustment, fine tuning): those are rastered with their edits, so a page prints the same whichever print scope includes it, unless the user unticks **Adjusted pages: …**, the checkbox that lists them and that the dialog shows only when the job has an adjusted page (see `docs-src/compare-transform.md`, "Where the adjustment travels").

Up to 32 on-demand PDF blobs totaling at most 64 MiB are kept in a session-scoped in-memory cache so repeated prints or downloads with the same content-affecting settings do not need to regenerate the PDF. The key includes the session edits of the pages in the job, so a PDF built before an edit is not handed out after it, while an edit to a page outside the job leaves the entry valid. An on-demand PDF print shows the date and time at which it was requested, also when the PDF takes a while to generate. A kept PDF is therefore only reused while the `now`, `date` and `time` tokens of the header and footer that are not turned off still give the same text: with `{{time}}` within the same minute, with only `{{date}}` during the same day, and without such tokens whatever the time. Otherwise the PDF is generated again and replaces the kept one. Least recently used entries are evicted first. An oversized output is not retained. A token counts in every language of a template and inside a conditional block, so a PDF can be generated again although its visible text would have been the same (`src/utils/printDateTime.js`). Active-page output is intentionally not keyed for reuse because it is a capture of the surface on screen. If the runtime enters hard memory protection, OpenDocViewer drops the generated-PDF cache and the prebuilt PDFs, builds none in advance and keeps no new PDFs, while keeping the latest dialog settings available for restore.

`print.pdf.cacheLanguageMode` controls whether localized print text participates in this generated-PDF cache key. The default, `strict`, treats resolved reason and copy-marker text as content-affecting, and a PDF kept from an earlier print is only reused in the UI language it was generated in. Set it to `ignore` only when the deployment guarantees that generated PDF headers, footers and fixed option output are language-independent for the same stable option values. In `ignore` mode, the cache key still includes page numbers, recipient text, selected option values, free-text reason content and PDF orientation, but it does not reject a cached PDF only because the active UI language changed.

PDF benchmark execution is controlled separately by `print.pdf.benchmark.enabled` and defaults to `false`. Keep it disabled in normal production use; enable it temporarily only when support needs to measure PDF generation on a specific client. The normal support diagnostics JSON download remains available even when benchmark execution is disabled.

### All-pages PDF prebuild

`print.pdf.prebuildAllPages` is an opt-in background cache for common **all pages** PDF outputs. When enabled, OpenDocViewer prepares matching PDFs after the document has loaded so the later print action can often open the browser PDF preview immediately.

```js
print: {
  pdf: {
    prebuildAllPages: {
      enabled: false,
      languages: ['current'], // or e.g. ['sv'] for fixed-language print output
      copyMarker: 'default',  // 'default', 'on', 'off', or 'both'
      includeFixedReasons: true,
      includeEmptyReason: false,
      includeFreeTextReasons: false,
      allowDateTimeTokens: true,
      maxPages: 500,
      maxVariants: 12,
      startDelayMs: 1500,
      concurrency: 1
    }
  }
}
```

When the print dialog shows no reason field (`userLog.ui.showReasonWhen` is `auto` with both the user log and the print header off, or is `never`), one variant without a reason is planned per language and copy-marker state. When the reason field is shown, only fixed reason options are planned by default; a reason field with free text only plans nothing. Options that require free text, such as "Other reason", are excluded unless `includeFreeTextReasons` is explicitly enabled. `copyMarker: 'both'` plans both the normal and copy-watermark state. With `print.format.watermark.enabled: false` the dialog offers no marker, so only the normal state is planned. With `allowDateTimeTokens: true` (default), a prebuilt PDF keeps the creation date and time even when printed later. Set it to `false` when the requested print time must appear. With `allowDateTimeTokens: false` nothing is prepared in advance when the `printHeader` or `printFooter` template, unless turned off, has a `now`, `date` or `time` token in any language. If the user starts a PDF print or PDF download while this background work is still running, the prebuild run pauses, keeps already cached variants, and resumes the remaining variants after the active PDF job leaves the progress dialog. The same applies while the overlay or curtain view replaces the page view: cached variants are kept, a variant being built is stopped, and the remaining variants are built when the page view returns.

`languages: ['current']` makes the planned PDF output follow the active UI language, so changing language intentionally invalidates the prebuild run. Explicit languages such as `['sv']` describe fixed print output and are independent of the active UI language. This is useful for deployments where generated PDF headers, footers and print reason output stay the same even when the OpenDocViewer interface is switched between languages.
