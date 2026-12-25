# Page fine tuning and comparison

In the ordinary viewer a page is adjusted from the zone at its top-left corner, see
[The pane's zone](#the-panes-zone): rotation by 90°, the image, a higher resolution for a PDF
page, and a reset, and in compare mode also a zoom of the pane's own in steps of 10 %. There is
no other adjustment surface there. The toolbar
had a **Fine tuning** toggle that showed a panel above each displayed page, with the page's own
zoom and rotation in steps of 0.1 and Ctrl/Cmd+wheel as a 1 % zoom of that page alone; the
toggle, those panels and that wheel gesture are gone. In the ordinary viewer Ctrl/Cmd+wheel
changes the shared zoom, and a page is turned by quarter turns only.

`fineTune.enabled` is the independent master capability (strict boolean, default `true`). When
false, the zones, overlay, curtain and their print surfaces are unavailable. Ordinary
viewing, simple comparison and printing remain available. The fine steps live on in the overlay
and curtain views, which exist to align two pages: both have them on the layer cards of their
side panel.

The pages' text (OCR, or a PDF page's own text) is off in every compare mode: side by side, and
in the overlay and curtain views. No page has a text layer, nothing is searched or read aloud and
the recognition queue pauses until the mode is left. Side by side the ordinary toolbar's search
button is greyed out in its place; the other two views have their own toolbar, without a search
(`docs-src/runtime-configuration.md`, "Compare modes" under OCR).

The compare view shows two pages side by side. To compare two pages exactly — for example as a
semi-transparent overlay or with a draggable "curtain" border — the two pages must first be aligned.
This note describes the transform model that makes that possible, and the overlay view built on it.

## Where the state lived before

| Concern | Before | Source |
| --- | --- | --- |
| Base zoom (shared) | `zoom` + `zoomState` | `useDocumentViewer.js` |
| Per-pane zoom | `postZoomLeft/Right`, ±0.1 steps, 0.1–4 | `hooks/useViewerPostZoom.js` (removed) |
| Rotation | `imageProperties.rotation`, 90° steps, drawn by the canvas | `useDocumentViewer.js`, `DocumentRender.jsx` |
| Pan | Scroll position of `.document-render-viewport` (drag scrolls) | `DocumentViewerRender.jsx` |

## State shape

One transform per compared page, held in the viewer context (`ViewerProvider.jsx`) and implemented
as pure functions in `src/utils/compareTransform.js`:

```js
compareTransforms = {
  primary: { scale: 1, dx: 0, dy: 0, rotation: 0 }, // left pane
  compare: { scale: 1, dx: 0, dy: 0, rotation: 0 }, // right pane
}
// A page turned on its own in the ordinary viewer, or zoomed on its own in compare mode, also
// has `paneScale` and `paneRotation`, for example { scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.5, paneRotation: 90 }.
// `paneScale` is left out while it is 1 and `paneRotation` while it is 0.
```

- `scale` multiplies the shared base zoom. `1` is 100 %. Resolution 0.001 (0.1 %). Range 0.1–8
  (10 %–800 %), so a CSS-scaled surface stays within what browsers composite without visible
  tiling. Values outside the range are clamped.
- `dx`, `dy` are CSS pixels at transform scale 1. The rendered offset is `dx × scale`, so the
  alignment stays put when the page scale changes. Resolution 0.01 px, range ±20 000 px.
- `rotation` is degrees clockwise in [0, 360) with 0.1° resolution.
- `paneScale` is the page's own zoom in compare mode, with the range and resolution of
  `scale`. With one page shown it is kept and not laid out.
- `paneRotation` is the page's own rotation in the ordinary viewer, with the range and
  resolution of `rotation`.

### Two views of a page

A page is shown in two kinds of view, and they do not show the same part of its transform:

| Part | One page shown | Compare mode (side by side) | Overlay and curtain views |
| --- | --- | --- | --- |
| `scale`, `dx`, `dy`, `rotation` (the alignment) | saved, not shown | saved, not shown | shown and edited |
| `paneScale` (the page's own zoom) | saved, not shown | shown and edited | saved, not shown |
| `paneRotation` (the page's own rotation) | shown and edited | shown and edited | saved, not shown |

The zooms, by view (decided 2026-12-17):

- One page shown has one zoom, the toolbar's shared zoom. The zone has no zoom buttons there,
  and the page is laid out at the shared zoom alone (`DocumentViewerRender.jsx` hands
  `DocumentRender` a `paneScale` of 1), whatever `paneScale` the page was given while compared.
- Compare mode has the shared zoom and one more per pane: the page's own zoom, `paneScale`,
  stepped from the pane's zone. A page keeps it when compare mode is left and has it again when
  the page is compared.
- The overlay and curtain views have the alignment's zoom, `scale`.

Only the last is printed. The shared zoom and the page's own zoom are how a pane looks at the
page: neither is in a print, and neither makes the page an adjusted page. Of the ordinary
viewer's part of a transform the rotation alone is an edit of the page
(`selectPageEditTransform`), which is what the thumbnails and the print read. A page zoomed in
a pane is printed whole, and is scrolled over on screen, never cut.

The alignment exists to lay one page over the other, so it is shown only where the pages lie
over each other. The ordinary viewer never shows a page moved. Its zoom and its rotation of a
page are apart from the alignment's: either can be changed without the other following. A page
turned in the ordinary viewer, by a quarter or by a fine angle, is not turned in the overlay and
curtain views, and a page turned there is not turned in the ordinary viewer, its thumbnail or
a multi-page print (decided 2026-12-14; until then the rotation was the page's in every view).

`selectViewTransform(transform, view)` reads the part a view shows as a plain
`{ scale, dx, dy, rotation }`: with `'standard'` the scale is `paneScale`, the rotation is
`paneRotation` and the offset is 0, with `'advanced'` it is the alignment. Every reducer action except `restore` takes an optional
`view` and writes the same part back, leaving the other part of the page as it was; the default
is `'advanced'`. `hooks/useCompareTransforms.js` hands the viewer a dispatcher that marks an
action `view: 'standard'` unless the overlay or curtain view is open (`detached`) or the action
names a view itself, and returns the ordinary viewer's reading of both pages (`viewTransforms`,
`primaryTransform`, `compareTransform`). The overlay and curtain views read the raw context
state.

The state is plain JSON. A later view reads and writes it through the context:

- `compareTransforms` — the state above.
- `getCompareTransform(target)` — selector for `'primary'` or `'compare'`.
- `setCompareTransform(target, partialOrUpdater)` — merge and normalize. It writes the
  alignment of the overlay and curtain views, rotation included; the ordinary viewer's part of
  a page is written with a `set` action marked `view: 'standard'`.
- `dispatchCompareTransform(action)` — reducer actions: `set`, `nudge`, `zoomStep`, `rotate`,
  `reset`, `resetAll`, `resetScale`, `resetAlignment`, `restore` (see the JSDoc in
  `compareTransform.js`).

## Presets write the same state

- The per-pane ±0.1 zoom buttons (`CompareZoomOverlay`) dispatch `zoomStep` with
  `view: 'standard'`, a plain ±0.1 step of the page's own zoom. A fraction is kept
  (100.5 % → 110.5 %), so + then − returns to the value before. The buttons disable at the
  transform limits (`COMPARE_TRANSFORM_LIMITS`, 10 %–800 %). Fit and actual-size modes dispatch
  `resetScale` with `view: 'standard'`, as the old pane zoom reset did; the alignment's zoom is
  left alone.
- The zone's 90° buttons, the 90° toolbar buttons (fine tuning turned off), the 90° quick
  buttons of the overlay and curtain views and the Ctrl+Arrow shortcuts dispatch `rotate`
  (±90). A fine residual is kept.
- Calibration and image adjustments belong to the page, by original page number, whichever
  pane shows it. Navigation saves the page that is left and restores the one that is shown. An
  unvisited page starts neutral; returning restores its values, in either pane. A page edited
  in one pane therefore has its edits when the other pane shows it, and compare mode opens with
  each page as it was left. While both panes show the same page, which is how compare mode
  opens, they show one edit: a change made in one pane is the other pane's too
  (`hooks/useCompareTransforms.js` copies the changed transform to the other slot; the image
  adjustments are stored by page and need no copy). The overlay and curtain views are the
  exception: they exist to move one layer against the other, so there the two layers are
  adjusted apart also when both are the same page (`detached` in both hooks; page B's layer
  gets a copy of the image adjustment the page has in those views, for as long as the view is
  open). When the view closes the page is one again and keeps what layer A has; what was done
  to layer B of the same page is dropped.
- A page's image adjustment is two values, as its rotation is: the ordinary viewer's (one page
  or two side by side) and that of the overlay and curtain views
  (`hooks/usePaneImageAdjustments.js`: `pages` and `advanced`, picked by `detached`). Each is
  kept with the page for the session, starts neutral, and is shown and changed only in its own
  kind of view: a page made brighter side by side is not brighter in the overlay view, and the
  other way round. Each view's resets clear its own only. The thumbnails, "Adjusted pages" and
  the multi-page print follow the ordinary viewer's (`pageImageAdjustments`); the composed
  print of the overlay and curtain views draws theirs. Filtering uses original numbers, so it
  cannot reassign edits to another page. A new bundle clears the bank. Nothing is stored on
  the server or disk. Mode changes preserve alignment; they no longer dispatch
  `resetAlignment`. Outside compare mode the right pane's slot holds no page: leaving compare
  mode stores its page like a navigation.

## How the renderer applies it

`splitTransformRotation` splits the rotation into a quarter turn (0/90/180/270) and a residual in
[-45°, 45°):

- The quarter turn is still drawn by the canvas (`DocumentRender.jsx`), so page layout, axis swap and
  fit modes behave as before. This is the only step that redraws, and it only happens when the angle
  crosses ±45° from a quarter turn. Each kind of view draws the quarter turn of its own rotation:
  the ordinary viewer's image properties carry the pane rotation's (`useDocumentViewer.js`), and
  the overlay and curtain views are handed image properties with the alignment's
  (`DocumentViewer.jsx`, `alignedImagePropertiesA` and `alignedImagePropertiesB`).
- In the overlay and curtain views scale, offset and residual become one CSS transform on the
  page stage (`.document-render-container`), with `transform-origin` at the page centre:
  `scale(s) translate(dx px, dy px) rotate(residual deg)`. The browser composites the existing
  full-resolution raster; nothing is re-rasterised per step, so fractional scales do not lose
  quality. The layers do not scroll, so a CSS transform is all they need.
- In compare mode the page's own zoom is a layout size, not a CSS transform:
  `DocumentRender`'s `paneScale` multiplies the base zoom the stage, the image, the canvas and
  the text layer are laid out at. The pane's scroll area is therefore the whole zoomed page, and
  the page is panned to every edge by scrolling or dragging. A CSS `scale()` would not do: it
  grows the page around its centre without growing the scroll area to the top or left, which
  left those parts of a zoomed page out of reach. Only a fine residual angle is a CSS transform
  there (`buildCompareTransformCss({ rotation })`).
- A step of the page's own zoom keeps the middle of the view where it was
  (`DocumentViewerRender.jsx` sets the pane's scroll position in a layout effect, from the page
  point that was in the middle of the pane; a page that fitted keeps its middle there). Another
  page coming into the pane with another zoom is not a step, and the scroll position is then
  left alone. Compare mode going on or off is not a step either, though it shows or hides the
  page's own zoom: the pane changes width with it, so the step's arithmetic does not hold.
- Single-page and compare modes apply the same reading of the page, but for the page's own
  zoom, which is laid out in compare mode only. Both panes share the base zoom, and the fit
  modes fit the page at the base zoom, not at the page's own. A print of the
  page does not carry its own zoom, see
  [Where the adjustment travels](#where-the-adjustment-travels); the overlay and curtain
  compositions use the base zoom and the alignment only.

## One adjustment model per page

Each page has exactly one adjustment state per kind of view, whichever surface changes it. The
state is the page's transform above plus its image adjustment, held per page by
`hooks/usePaneImageAdjustments.js` (one for the ordinary viewer and one for the overlay and
curtain views, see above) and implemented in `src/utils/imageAdjustments.js`:

```js
imageProperties = {
  rotation: 0,      // the quarter turn of the rotation the view shows, never stored on its own
  brightness: 100,  // percent, 100 = unchanged
  contrast: 100,    // percent, 100 = unchanged
  grayscale: 0,     // percent 0–100, 0 = in colour
  invert: false,    // boolean
}
```

`needsCanvas` decides whether a page is drawn on the canvas at all and `buildImageFilter` builds
the canvas filter (`brightness() contrast()`, then `grayscale()` and `invert()` only when set). With
all-neutral values the page keeps the plain `<img>` fast path, and the neutral filter string is the
one used before grayscale and invert existed, so neutral pages draw the same pixels as before
(`tests/ui/image-filter-neutrality.spec.mjs`).

### The layer cards

The overlay view and the curtain view have a card per page in their side panel
(`CompareLayerPanel.jsx`, see [Overlay view](#overlay-view)). The ordinary viewer has no such
panel: its pages are adjusted from their zones, see [The pane's zone](#the-panes-zone). The
curtain view once had a panel per page above its stage (`CompareTransformControls.jsx`, with a
frame and a reset per kind of adjustment); it went when the curtain view took the overlay view's
shell.

A card holds what the page can be adjusted with there:

- Zoom: a numeric field in percent (0.1 %) and two step buttons. It is the alignment's zoom.
- Rotation: a numeric field in degrees (0.1°, shown signed, `toSignedRotation`) and a 90°
  quick button for each direction. A quarter turn is added to the whole rotation and keeps
  the fine part, so 4,6° followed by the clockwise quick button reads 94,6° (and the
  counter-clockwise one −85,4°): the canvas draws the new quarter turn and the CSS keeps the 4,6°
  residual.
- Position: numeric X/Y fields in pixels, each with its axis and its unit inside its frame;
  the page is also dragged on the stage and moved with the arrow keys (1 px, Shift 10 px).
- Move with the mouse: a checkbox below the position, on from the start. Off, a drag of the
  stage leaves this layer where it is; the fields, the arrow keys and Ctrl+wheel act on it as
  before. It is a switch for the mouse and no adjustment of the page: it is not printed, does
  not mark the layer as adjusted and is not cleared by a reset
  (`hooks/useLayerMouseMove.js`).
- Color: brightness and contrast in percent (0–200, 100 = unchanged), grayscale in percent
  (0–100, 0 = in colour), and an Invert checkbox.
- A reset per value, last in its row: zoom, rotation and position, and brightness, contrast
  and grayscale. It writes that value's neutral one and nothing else, and is disabled while
  the value is neutral (see [Overlay view](#overlay-view) for the row's layout).
- The card's own reset in its header, an icon button (`restart_alt`) named by its tooltip and
  accessible name: `resetPane`, what the view shows of the transform back to neutral (zoom 100 %, rotation 0
  including the quarter turn, no offset) and neutral image. The part of the transform the view
  does not show is kept: a reset in the ordinary viewer leaves the saved alignment with its
  rotation, and a reset in the overlay or curtain view leaves the page's own zoom and rotation.
  The reset is disabled while there is nothing for it to clear.

The numeric field and the reset button are `TransformNumberField.jsx`, which the image panel
uses too.

### The neutral mark

The sliders of the image adjustments, on a card's Color tab and in the floating image panel,
are one component (`AdjustSlider.jsx`): the browser's own slider with two things added for a
value whose neutral one lies inside its range. That is brightness and contrast, 100 of 0 to
200. Grayscale has its neutral value at the end of its range, where the slider stops by
itself, and has neither.

- **A mark** on the track at the neutral value, so that the slider shows where "unchanged" is
  and to which side the value has been taken. It is a short line behind the slider
  (`.image-adjust-slider-mark`), so the thumb covers it at the neutral value. It follows the
  thumb's centre, which travels the slider's width less the thumb's own (16 px in Chromium);
  for a neutral value in the middle, which both marks are, the thumb's width cancels out. In
  forced colours (Windows high contrast) the mark is drawn in the text colour, since a mixed
  colour is replaced by the page's background there.
- **A slight pull**: a value dragged to within two pixels of the mark becomes the neutral one
  (`utils/neutralSnap.js`, `NEUTRAL_SNAP_PX`), so it is found again without letting go of
  the slider; the row's reset does the same with a press. The reach is measured in pixels
  and not in the slider's unit: a slider of about a hundred pixels holds two percent a
  pixel, so the pull takes about four percent on each side there, and more of the range
  where the panel is narrower. Those values are still reached with the field and with the
  keys.
- **Only the pointer is pulled.** The slider counts as dragged from a press on it until the
  pointer is let go (heard on the window, since it may be let go outside the slider) or the
  slider loses focus. The arrow keys step through every value: a pull there would hold the
  value at the mark, where no step could leave it.

### The pane's zone

Each pane of the ordinary viewer has a zone at its top-left corner
(`components/DocumentViewer/CompareZoomOverlay.jsx`). At rest it is a short capsule: the ring is
its top, and its lip below the ring holds a chevron that says there is more underneath. One
frame (`.compare-zoom-frame`) draws the zone's edge, ground, shadow and state (target pane,
selected pane, the pane Shift points at) folded and unfolded; the ring keeps only its mark.
Pointing at the ring or the lip, keyboard focus or a tap unfolds a column of quick adjustments
for that pane's page: the frame grows downwards from capsule to pill and uncovers the controls
as its lower edge passes them. The controls themselves never move, so there is one shape on
screen throughout and a control can be pressed where it first shows. It folds again, the same
way backwards, when the pointer and focus have left, or on Escape. Keyboard focus on the ring
is shown around the frame, the whole shape, and not around the ring inside it; and while the
one shown page has an adjustment the whole frame is filled, folded and unfolded:

- in compare mode only: zoom in, the zoom and zoom out (the reducer's `zoomStep`, ±0.1, of
  the page's own zoom). The zoom is shown as a whole percent (`120 %` for a factor of 1.2) and
  read out in the user's language. With one page shown the three are not rendered at all
  (`CompareZoomOverlay` is given no `onInc`/`onDec`), and the rotation is the first control;
- rotate left and right by 90° (`rotate`), with the plain rotation icons (`rotate_left`,
  `rotate_right`);
- the image button, see [The image panel](#the-image-panel);
- the resolution control, on a PDF page only: it renders the page once more at a higher
  resolution (the viewer context's `enhancePdfPageResolution`). A page of any other kind has no
  such control at all. Where a page's boost stands is read through
  `utils/pdfResolutionBoost.js` (`readPdfResolutionBoostStatus`): available, pending, done or
  maxed; in the last three the control says so and does nothing, and it is filled while pending
  or done. While the shared zoom is a free zoom (`CUSTOM`), the page keeps its size on screen
  with the larger raster, and so does the page in the other pane: the correction is kept per page
  (`rasterScale` in `DocumentRender.jsx`) until a fit mode or actual size is chosen, and the
  shared zoom is not changed;
- the reset, always the last control: `onResetShown` for that pane's page, which is
  `resetImageProperties`. In compare mode that is `resetPane`: it takes back the page's own
  zoom, its rotation and its image. With one page shown it is the rotation and the image
  only: a zoom the page was given in compare mode is not on screen there, so it does not light
  the reset or fill the zone, and the reset leaves it alone. A raised resolution is not an
  adjustment and is not taken back. On an untouched page the reset says
  there is nothing to reset and does nothing.

A control of the zone that has nothing to do is marked `aria-disabled` and stays a focusable
button: a real `disabled` would drop the keyboard focus that holds the zone open the moment
the control was used.

There is no move control: the ordinary viewer shows no page offset, and a zoomed page is panned
by scrolling its pane.

In compare mode the ring is the pane marker ring, which also selects the pane. With one page
shown the zone has a ring of its own (`.odv-pane-tools-head`) that only opens it; while the
page has any adjustment the zone's whole frame is filled. The zone is the ordinary viewer's
one adjustment surface. Each pane frame carries `data-odv-page-rotation`, the rotation the
pane shows its page with in degrees (0 to below 360): there is no other read-out of it. With
`isFineTuneEnabled()` false the zone is only the
pane marker ring in compare mode, and nothing with one page shown; the main toolbar then holds
the image controls, see [The main toolbar](#the-main-toolbar).

### The image panel

In the ordinary viewer the image adjustments are in a floating panel
(`components/DocumentViewer/ImageAdjustPanel.jsx`), opened from an image button in the zone at
the top-left corner of the pane (`DocumentViewerRender.jsx`: `renderImageButton`):

- The button is a control of the pane's zone (`CompareZoomOverlay`'s `extra`, after the
  rotation), see [The pane's zone](#the-panes-zone), and shows with the zone's other controls.
  The button is filled while the panel is open for its pane or its page's image is adjusted.
- The button belongs to the fine-tuning capability: with `isFineTuneEnabled()` false there is
  none, as there was no image group before.
- The panel has one row per adjustment, in the order icon, name, slider, value: brightness and
  contrast (0–200 %), grayscale (0–100 %), and an Invert checkbox on a row of its own. The
  slider is `AdjustSlider.jsx`, see [The neutral mark](#the-neutral-mark). The
  value is a field that reads as text until it is pointed at or focused: click it and type;
  Enter or blur commits, Escape reverts, ArrowUp/ArrowDown step (the layer cards'
  `TransformNumberField`). The header holds the reset of the image and a close button.
- The panel is `position: fixed` and is moved by dragging its header (pointer capture) or with
  the arrow keys on its handle (16 px, Shift 64 px). It is kept inside the window, also when
  the window is resized.
- Its place is state of the mounted panel only. Closing it (the button that opened it, the
  close button, or Escape with focus inside it) forgets the place, and the next opening starts
  beside the button again.
- One panel is open at a time. In compare mode the other pane's button points the open panel
  at that pane without moving it; its title and accent say which page it adjusts. When the
  compare pane goes away, a panel that adjusted it adjusts the page that is left.
- It is not modal (`role="dialog"` without `aria-modal`) and carries
  `data-odv-shortcuts="off"`, so the viewer's shortcuts leave its sliders alone.
- It changes the same page state as the layer cards (`compareImageHandlers`); it
  is not a second model. The zone's reset clears the image too.

### The main toolbar

The main toolbar holds no image controls while fine tuning is enabled (the default): the 90°
buttons, the PDF resolution control, brightness, contrast and the reset are in the zone of each
page, see [The pane's zone](#the-panes-zone) and [The image panel](#the-image-panel). The
framed image group that used to stand in the toolbar is not rendered, and neither is the
separator before it.

With `fineTune.enabled: false` there are no zones, and the toolbar renders the group instead
(`showImageTools` in `DocumentToolbar.jsx`), so such an installation keeps rotation, the
resolution control, brightness, contrast and the reset. The group changes the same page state
as every other surface; it is not a second model. Which page it targets follows the active pane
(and Shift), as before.

- In compare mode the toolbar reset is `resetPane`, the pane's full reset, and its label says so
  (`Reset all (layout and image)`). The group shows the target page's live values: a value chip
  on brightness and contrast when they are off 100 %, and the reset marked `is-active` while
  there is anything to reset, including grayscale and invert, which have no toolbar control of
  their own.
- Outside compare mode the toolbar reset keeps its earlier, narrower scope: rotation 0 and neutral
  image.

`compare.adjust.toolbarMode` (`'mirror'` | `'hide'`) used to choose whether the group stayed or
gave way while the ordinary viewer's fine-tuning panels were shown in compare mode. The key is
retired: with fine tuning enabled there is no group to hide, and those panels are gone. A site file that still sets it is accepted and the key ignored
(`src/utils/__tests__/siteConfigMerge.test.js`).

### Where the adjustment travels

- The overlay and curtain views have an image adjustment of their own per page: what is set
  side by side does not show there, and what is set there does not show side by side. The draw
  is the same one, so the same adjustment gives the same colour in both
  (`tests/ui/compare-overlay.spec.mjs` and `compare-curtain.spec.mjs` set the same values in
  both and compare the canvas pixels).
- Active-page and ordinary two-page HTML/PDF printing read `getPrintableSurface()`: a raster of
  the page with its fine angle (never an offset, and never the page's own zoom: the whole page
  is printed) inside the original page frame (white outside content, clipped at page edges). Quarter turns
  and filters are already drawn. An unadjusted page is handed out as its image element, or as a
  copy of the decoded image when the page has got a new raster that has not loaded yet and the
  address of the shown one is already released. Overlay/curtain
  composition continues to read raw `getActiveCanvas()` and applies the alignment once in the
  shared stage frame.
- Multi-page printing (all pages, a range, a sequence, the selection; HTML and PDF) carries the
  edits of every page in the job, also for pages that are not on screen. The
  renderer hands its page-edit map to `getPrintablePageUrls` (`ViewerProvider.jsx`), which swaps an
  edited page's source image for a raster made by `renderEditedPageBlob`
  (`utils/pageEditRaster.js`). That raster uses the same draw as the large view's canvas
  (`drawPageSurface`) and the same page-frame composition as the active-page print
  (`composePagePrintCanvas`), so a page prints the same whichever print scope includes it. An
  unedited page is not touched: it is handed out as its source image, and a session without
  edits takes the code path it took before. A page whose raster fails is printed from its source
  and a warning is logged. The page-edit map holds the ordinary viewer's rotation of each page,
  so a page that is only aligned in the overlay or curtain view, or only zoomed in a pane of
  compare mode, is not an edited page here and prints as its source. No page in the map is moved; `pageEditsSignature` still carries the
  base zoom for a moved page, which is how an offset would have to be rastered, and never
  meets one.
- The user can leave the edits out. When the pages a multi-page print is set to include an
  edited page, the print dialog shows a checkbox whose label is the list of those pages,
  **Adjusted pages: 1, 5–7, 9** (`usePrintRangeDialog.js`: `adjustedPages`, listed by
  `usePrintPipeline`'s `listAdjustedPages` and shortened by `formatPageNumberList`; what the
  tick means is in the tooltip). A page is named by the number the thumbnails show. It is
  ticked every time the dialog opens, so the print matches the
  thumbnails; unticked, the submit detail carries `includePageEdits: false`, the print helpers ask
  the renderer for the source pages (`getAllPrintableDataUrls(indexes, { includePageEdits: false })`)
  and the generated-PDF cache key is the one of the unedited pages. The one active page has the
  choice too when it is adjusted: ticked it prints the surface on screen as before, unticked the
  job goes through the page-list path for that one page (`handlePrintSequence` /
  `handlePdfOutput` with `includePageEdits: false`), which hands out its source page. The choice
  is not shown when both compared pages or a composed compare view are printed, which print what
  is shown, nor when no page of the job is edited; the detail then has no such field.
- The thumbnails, the tiles of the print selection view and that view's page preview show the
  page's edits: the quarter turn and the image filter are applied to the image with CSS, and a
  marker says the page is adjusted (`describePageEdit`). A fine angle is only marked; the
  page's own zoom and an alignment made in the overlay or curtain view do not mark the page.
  The preview turns the whole page box and bounds the image by the preview area's
  sides, swapped for a sideways turn, so a turned page is fitted in the window like any other.
- An edit made in the right pane is the page's edit like one made in the left: it shows in the
  thumbnails and follows the page into a multi-page print.

`utils/pageEdits.js` is the joined model: `useCompareTransforms` returns the session's
turned pages (`pageTransforms`, read through `selectPageEditTransform`: the ordinary viewer's
rotation as `rotation`, `scale` always 1, no offset; a page that is only zoomed in a pane is
not in the map), `usePaneImageAdjustments` its stored image
adjustments (`pageImageAdjustments`), and `useDocumentViewer` joins them into
`pageEdits`, a map of the edited pages by original page number. The map is the shared
empty map while nothing is edited and keeps its identity while its content is unchanged.

### Input behaviour

Numeric fields accept a decimal comma or point (`parseLocaleNumber`), commit on Enter or blur,
revert on Escape, and step with ArrowUp/ArrowDown (Shift ×10). In the overlay and curtain views
the tabs of a card and the side panel's edge carry `data-odv-shortcuts="off"`, so that their
arrow keys do not also move the selected layer. The arrow keys leave the layer alone while a
menu of the toolbar is open, too (`compareViewKeys.js`: `isOwnKeyTarget`). A focused checkbox
keeps neither the arrow keys nor Escape. In the ordinary viewer a drag always scrolls
the pane, and Ctrl+wheel changes the shared zoom. In the overlay and curtain views a drag of
the stage moves the selected layer (`hooks/useCompareLayerGestures.js`): the stage style is
updated directly and the offset is committed to the context on release, so a drag does not
re-render the viewer for every pointer move. With the selected layer's "Move with the mouse"
off, a press on the stage starts no drag (`dragEnabled`), and the stage has the default cursor
(`is-move-off`) in place of the move cursor. A drag in progress when the switch goes off is
dropped: the layer is back where the drag found it and nothing is committed.

## Overlay view

`CompareOverlayView.jsx` stacks the two compared pages in one coordinate space: page A
(`primary`, left) below, page B (`compare`, right) above. It is opened from a toolbar button
(`toolbar.compareOverlay.open`) that only exists in compare mode with two pages shown, and it
replaces the main toolbar and the viewer surface while open, like the print selection workspace.
Leave or Escape returns to the compare view (Escape also while a slider or a tab has focus; text
fields keep Escape to undo their typed value); leaving compare mode closes it.

The overlay view and the curtain view are two modes of one surface. They have the same shell: a
toolbar row with Leave first and the settings and help last; the side panel
(`CompareLayerSidePanel.jsx`), which starts with the mode switch and the view's own control; and
the same way of moving the selected layer
(`hooks/useCompareLayerGestures.js`). What follows about the shell holds for both.

The view is a toolbar row over a side panel and the stage:

```
[leave] [reset] [print]                                                        [gear] [help]
+ side panel ---------------+ : + stage --------------------------------------+
| [Transparency | Curtain]  | : | page A below, page B above at the slider's  |
| (1) [------o------] (2)   | : | opacity                                     |
| Layer 1, page A           | : |                                             |
| Layer 2, page B           | : |                                             |
+---------------------------+ : +---------------------------------------------+
```

- The toolbar holds what acts on the whole view: Leave, Reset and Print. Its buttons are icons
  alone, with the name as tooltip and accessible name. Leave is first and has a red fill
  (`.compare-view-leave`), so that the way out is found at once.
- The side panel starts with the **view card** (`.compare-mode-card`, rendered by
  `CompareLayerSidePanel.jsx`): what belongs to the view and not to one layer. First the mode
  switch, written out: it shows which of the two full-surface views this is, and its Curtain
  option opens the curtain view. The switch is left out with `compare.curtain.enabled: false`.
  In the curtain view the same switch has Curtain pressed and Transparency shows the overlay
  view; there it is left out with `compare.overlay.enabled: false`. Below the switch stands the
  control that is the view's own, which the view passes to the panel as its child: the slider
  between the two layers here, the direction of the border in the curtain view.
- **The slider between the layers** goes from layer 1 alone at its left end to layer 2 alone at
  its right. It carries no name and no number: each end has its layer's tag (the tag of the
  layer's card, `.compare-layer-tag`, in the layer's colour), the two tags are equally wide,
  and so the slider and its middle stand in the middle of the card. It is the slider of the
  image adjustments (`AdjustSlider.jsx`), with the even blend (50) as its neutral value: the
  middle is marked on the track and a dragged value is pulled to it. Its accessible name is
  "Blend between Layer 1 and Layer 2" and its accessible value says how much of layer 2 shows
  ("Layer 2 at 41 %"); the row's tooltip has both. What it sets is unchanged: the opacity of
  layer 2, which lies above layer 1 (`compareOverlay.opacity`).
- The card is as large in one view as in the other and the switch stands in the same place, so
  nothing in the panel moves when the view is switched. Each option of a switch keeps room for
  its own text written heavier (`data-label` and a hidden `::after` in `layout.css`), so a switch
  is as wide with one option pressed as with the other. The two switches of the curtain view
  (the mode and the direction of the border) share one look (`.compare-switch`): the fill of a
  toolbar button, and the pressed option in the fill the toolbar gives a pressed button.
- With the panel hidden (its edge dragged far to the left) the view card is hidden with it. The
  edge's button shows the panel again.
- Layer 2 always lies above layer 1. The order is fixed in both views: nothing swaps the layers,
  and no card says which one is on top.
- The toolbar ends as the ordinary one does, with the settings button and the help menu
  (`DocumentToolbar/ToolbarEndActions.jsx`, the same component in both toolbars and in the same
  place), so the settings and the manual are reached without leaving the view. Their dialogs are
  modal: Escape closes the dialog and not the view. The About dialog offers no benchmarks here,
  since those run through the ordinary toolbar's print pipeline.
- The side panel holds one card per layer (`CompareLayerPanel.jsx`): layer 1 is page A, layer 2
  page B. Both cards are shown at once, and each has its settings on two tabs. **Basic** has the
  zoom, the rotation, and the position (the offset, in pixels).
  **Color** has brightness, contrast, grayscale and invert.
- **Basic has no sliders.** Its values are set to a tenth, and a slider as long as the panel
  allows moved two percent of zoom or four degrees a pixel. A value is a field, reached in two
  ways: the field to type in (its arrow keys step a tenth, Shift a whole), and the row's two
  buttons for a fixed step (one percent of zoom, `LAYER_ZOOM_BUTTON_STEP`; a quarter turn of
  rotation, which keeps the fine angle). A zoom button at the end of the range is
  `aria-disabled`. The rotation is shown signed, and its two ends, -180 and 180
  (`COMPARE_LAYER_ROTATION_RANGE`), are the same turn: the field's arrow keys stop at the end
  they reach, and the half turn is shown on the side it was reached from, so a rotation
  stepped down to -180 rests there instead of coming out at 180. The quarter-turn buttons do
  go round.
- **A field of Basic is inset** (`is-inset` on `TransformNumberField`): it fills its column
  and always shows as the field it is, with the frame the position's fields have, since
  nothing beside it says that the value can be changed. The unit stands inside the frame, at
  its end, and the position's two fields carry their axis there as well, before the value
  (the field's `prefix`). Both are dimmed as a placeholder is, and the value is centred
  between them. The input is the whole frame and keeps room for the two with its padding
  (`--odv-field-lead`, `--odv-field-trail`), so a press anywhere in the frame lands in the
  input. The fields of the three rows start at the same place; the position's two share the
  field's and the step buttons' columns, so the second ends where the step buttons end.
- **Every value has a reset of its own**, last in its row (`data-odv-reset`): zoom, rotation
  and position on Basic, brightness, contrast and grayscale on Color. It writes the neutral
  value of that row alone and is disabled, greyed where it stands, while the value is the
  neutral one. A checkbox is its own reset. The buttons of a row stand together at its end:
  the two steps 4 px apart, then the reset 8 px from them, so that a press meant for a step
  is not a reset. The card's own reset in its header is still the whole layer's.
- **Color** keeps the image panel's row: a slider that sets the value roughly and a field
  that sets it exactly, read as plain text until it is pointed at. A tab that holds an
  adjustment is marked, so that the one not shown is not forgotten. The mark stands in the
  tab's right margin, outside the flow, and the name keeps room for its heavier text, so a tab
  has one width and its name stays in the middle of it. The shown tab is framed in
  its layer's colour: the frame is the tab's border on the three sides that do not meet the rows,
  so it keeps one width round the corners.
- The panel's width follows the thumbnail pane: the same edge (`ThumbnailPaneEdge.jsx`) and the
  same rules (`utils/thumbnailPaneWidth.js`), through `hooks/usePaneWidth.js` with the panel's own
  limits (`COMPARE_SIDE_PANEL_WIDTH`: 288 to 480 px, 352 by default, hidden when dragged under
  144). Dragged narrower than the narrowest it dims, then snaps away; the edge stays with a
  button that shows the panel at the width it had. The width is kept by `DocumentViewer.jsx`, so
  it outlives the view and is the same in the curtain view. `useThumbnailPaneWidth` is the same
  hook with the thumbnail pane's limits.
- The fields of Basic take what the row has left: about 126 px at the default width, where a
  position field holds a negative four-digit offset (-1234,5). At the narrowest the zoom and
  the rotation still show their longest values whole (800,0 and -180,0), and the position's
  two fields give up their unit for the value wherever the panel is narrower than 336 px (a
  container query on the rows, `odv-layer-rows`, which measures the grid's content box,
  49 px narrower than the panel); the axis stays, since it is what tells the two apart.
- A card's header selects its layer. The **selected layer** is the one that dragging the stage
  moves, that Ctrl+wheel zooms and that the arrow keys move (1 px, Shift 10 px). There is no
  nudge mode: the arrow keys always move the selected layer, except from a control that uses
  them itself (a field, a slider of Color, the tabs, the panel's edge). Layer 2, the one above, is
  selected when the view opens.
- Each card has "Move with the mouse" below its position row (see
  [The layer cards](#the-layer-cards)). The choice is kept per layer by the viewer
  (`DocumentViewer.jsx`, `useLayerMouseMove`), like the panel's width: it is the same in the
  curtain view and when the views are opened again, and it starts on with every new viewer. It
  is not stored.

- Availability: `compare.overlay.enabled: false` hides the entry button, refuses the open action
  in `useCompareOverlay` and prevents rendering through `resolveShownCompareViews`, even with a
  stale open flag. It does not clear calibration or disable ordinary compare mode.
- **Print** opens the shared print dialog for one composed page of the visible stage, with the
  current opacity and both pages' transforms. It uses the same options, direct/PDF
  choice and user print log (`pageCount: 1`) as the toolbar. Setting
  `compare.overlay.print.enabled: false` hides only this Print button.
- Each layer is a `DocumentRender` with the page's alignment and rotation
  (`buildCompareTransformCss` of the raw transform) and the shared base zoom. The page's own
  zoom and rotation from the ordinary viewer are not applied. The layer viewports do not scroll; pan and zoom
  go through the transforms, so both pages stay in the same coordinate space. In fit modes page
  A fits the overlay surface.
- The overlay settings are a second piece of context state, `compareOverlay`
  (`src/utils/compareOverlay.js`): `{ opacity: 0–100 (default 50), calibrated }`,
  changed through `dispatchCompareOverlay` (`setOpacity`, `stepOpacity`, `markCalibrated`,
  `clearCalibrated`, `reset`). The
  slider sets the opacity of page B, the page on top. The state had a `top` field and a `swap`
  action until 2026-12-18; an action the reducer does not know changes nothing.
- Calibration writes the per-page transforms of the viewer context and the views' own image
  adjustments, through the cards' fields and sliders and through the stage (see the selected
  layer above). Keys of the slider between the layers: Left/Right 1 %, Shift 10 %, Home/End to
  the ends.
- **The stage's focus ring** is for the keyboard: it shows when the Tab key brought the focus
  to the stage, in the colour of the selected layer, the one the arrow keys move. A press on
  the stage focuses it too, and a browser then shows the ring at the next key, Shift alone
  included (held for a 10 px step). The stage leaves the ring out for a focus that a press gave
  it (`pointerFocus` in `hooks/useCompareLayerGestures.js`, `.is-pointer-focus`), until the
  focus has left it and come back by the keyboard. The curtain view's stage does the same.
- **Reset** in the toolbar clears both layers, and the reset in a card's header clears its layer:
  the alignment with its rotation and the image, back to the neutral values. The page's own
  zoom and rotation in the ordinary viewer are left alone (the reducer's `reset` in the default
  `'advanced'` view). The
  button is disabled while nothing is adjusted.
- Persistence: the transforms and the overlay settings live in the viewer context, so closing and
  reopening the view (or a later curtain view) keeps them. The alignment is saved with the page
  like the rest of its transform, and the compare view it returns to does not show it.
  `hooks/useCompareOverlay.js` holds
  the open flag and a snapshot taken when the view opens:
  `{ transforms, imageAdjustments: { primary, compare } }`, with `resetCompareOverlayCalibration`
  to restore it. No control calls that at present: the toolbar's reset clears to the neutral
  values instead, on trial, and the snapshot is kept until that is settled.
- While the view is open, the viewer's keyboard navigation is suspended (`interactionSuspended`)
  so arrow keys never change pages behind it.

Tests: `src/utils/__tests__/compareOverlay.test.js`, `src/components/__tests__/compareOverlayView.test.jsx`,
`src/components/__tests__/compareLayerPanel.test.jsx`, `src/components/DocumentToolbar/__tests__/ToolbarEndActions.test.jsx`,
`src/components/__tests__/useCompareOverlay.test.jsx`, `tests/ui/compare-overlay.spec.mjs`.

## Curtain view

`CompareCurtainView.jsx` shows the calibration with a draggable border: the two pages in the
overlay's coordinate space (same `DocumentRender` layers and transforms), page A below and page B
above, page B clipped to one side of the border. It has the overlay view's shell:

```
[leave] [reset] [print]                                                        [gear] [help]
+ side panel ---------------+ : + stage ----------------+-----------------------+
| [Transparency | Curtain]  | : | A · page 3            |            B · page 7 |
| [Horizontal | Vertical]   | : | page A                | page B, clipped       |
| Layer 1, page A           | : |                       |                       |
| Layer 2, page B           | : |                       |                       |
+---------------------------+ : +-----------------------+-----------------------+
```

- The toolbar, the side panel and the selected layer are the overlay view's (see there): Leave is
  first and red, Reset clears both layers, the settings and the help menu are last, and each
  layer has its card with zoom, rotation, position and color. There is no panel above the stage.
  Layer 2 (page B, the one above) is selected when the view opens.
- The view card of the side panel holds the mode switch and, where the overlay view has its
  opacity, the direction of the border: a switch of the same kind and as wide, Horizontal and
  Vertical written out. The row has neither icon nor name: its two options say what it is.
- The stage moves the selected layer as in the overlay view: a drag (unless the layer's "Move
  with the mouse" is off), Ctrl+wheel, and the arrow keys. The border is the exception, and it
  is dragged whatever that switch says. A press on it drags the border and not the layer
  (`data-odv-layer-drag="off"`), and while it has focus the arrow keys are its own. It has focus
  when the view opens and takes it when it is pressed; a press on the stage gives the keys to
  the layer.
- Calibration presence: `compareOverlay.calibrated` is set (`markCalibrated`) when the overlay
  view opens and cleared (`clearCalibrated`) when compare mode ends or the second page goes away;
  `hasCompareCalibration()` reads it.
- Entry: the Curtain option of the overlay view's mode switch, and `CompareCurtainButton.jsx` in
  the compare toolbar next
  to the overlay button. Without a calibration the compare toolbar button is `aria-disabled` (still
  focusable, so its tooltip explains that the overlay view calibrates first). If the overlay is
  disabled by config, the curtain instead uses the compare view's own calibration and does not
  require opening the overlay first.
- Availability: `compare.curtain.enabled: false` hides the entry buttons in both toolbars,
  refuses the open action and prevents rendering even with a stale open flag.
- **Print** opens the shared print dialog for one composed page of the visible stage, with the
  current border orientation/position and both pages' transforms. It uses the same options,
  direct/PDF choice and user print log (`pageCount: 1`) as the toolbar. Setting
  `compare.curtain.print.enabled: false` hides only this Print button.
- Leaving and switching: `hooks/useCompareOverlay.js` holds `curtainOpen` next to the overlay's
  open flag. Leave and Escape return to the compare view from either view, whichever the curtain
  was opened from (`leaveCompareViews`). Transparency in the mode switch shows the overlay view in
  the curtain's place (`switchCompareCurtainToOverlay`): the one it was opened from, as it was
  left, or a newly opened one when the curtain came from the compare view.
- Geometry (`src/utils/compareCurtain.js`): `buildCurtainClipPath(mode, p)` is
  `inset(p% 0% 0% 0%)` in horizontal mode (horizontal line, page B below) and
  `inset(0% 0% 0% p%)` in vertical mode (vertical line, page B right); 0 % shows page B on the
  whole stage, 100 % hides it. The layers fill the non-scrolling stage, so percent of the layer is
  percent of the stage.
- The border: the Horizontal/Vertical switch of the view card and the border itself, a
  `role="slider"` grab bar.
  Arrow keys 1 %, Shift 10 % (`resolveCurtainKeyAction`); the reducer keeps one position per
  mode (`{ mode, positions: { horizontal, vertical } }`) in local state for as long as the view is
  shown, so it starts over when the view is shown again. A drag writes `clip-path` and the bar
  position straight to the DOM and commits on release; the page elements are memoized, so
  neither a drag of the border, a drag of a layer nor keys re-render the pages.
- Labels in the stage corners name the sides, in the layers' colours: `A · page n` (top left),
  `B · page m` (top right in vertical mode, bottom left in horizontal mode).

Tests: `src/utils/__tests__/compareCurtain.test.js`, `src/components/__tests__/compareCurtainView.test.jsx`,
`src/components/__tests__/useCompareOverlay.test.jsx`, `src/__tests__/compareHelp.test.js`,
`tests/ui/compare-curtain.spec.mjs`.

All four `compare` switches default to `true`; `odv.site.config.js` overrides them. Only a literal
`false` disables a key. See [Runtime configuration](runtime-configuration.md#compare-views-and-printing)
for an all-off example and [Printing design notes](printing.md#overlay-and-curtain-print) for the
shared output pipeline.

## Measurement

`tests/ui/compare-transform.spec.mjs` (last test) pans and rotates a 300 dpi A4 raster
(2480 × 3508 px canvas) inside the real compare-pane stage for 240 animation frames, using the
CSS transform path of the overlay and curtain views. Three local runs (Playwright Chromium, headless, Windows 10, 2026-10-11; run 3
inside the full UI suite):

| Run | Median frame | p95 | Max | Median fps |
| --- | --- | --- | --- | --- |
| 1 | 16.7 ms | 33.3 ms | 116.7 ms | 60 |
| 2 | 16.7 ms | 33.4 ms | 250.1 ms | 60 |
| 3 | 16.7 ms | 49.9 ms | 83.4 ms | 60 |

Discrete changes (fields, buttons, arrow keys, Ctrl+wheel notches) go through the viewer context and
re-render its consumers once per change; that path is not part of this measurement.

The test fails if the median exceeds 34 ms (about 30 fps) and logs the numbers on every run.
