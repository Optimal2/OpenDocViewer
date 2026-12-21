// File: src/components/DocumentToolbar/OcrToolbarActions.jsx
/**
 * The toolbar's OCR group: the search in the text layers (OcrSearchBar.jsx), behind its runtime
 * switches. With `placement="end"` (DocumentToolbar) it is the first control of the toolbar's end
 * group, left of the settings gear, and everything it unfolds grows to the left (the button's
 * details, the field); the mirrored order is CSS (styles/ocr.css, `.toolbar-ocr-actions--end`).
 * With the default placement it follows a separator in the toolbar's own row and grows to the
 * right.
 *
 *
 * - `ocr.search.enabled` (default true; only the literal false turns it off) offers the search.
 *   Off, the search button's place keeps a status-only indicator of the page's recognition (its
 *   LED, tooltip and live region), so the user still sees that text is being recognised, but no
 *   field opens and no match is ever marked; the text layers and the browser's own find stay.
 * - `ocr.search.overridesCtrlF` (default false; only the literal true turns it on) lets Ctrl+F
 *   open the search instead of the browser's find, while the search is offered.
 *
 * Read-aloud is not a toolbar button: it lives in the page's context menu (ReadAloudMenuItem.jsx)
 * and its reading language in the settings dialog (SettingsOverlayDialog.jsx), both fed by
 * ReadAloudProvider, which DocumentViewer mounts while `ocr.speech.enabled` is not the literal
 * false.
 *
 * The wrapper is laid out as `display: contents` (styles/ocr.css), so the separator and the
 * search are the flex items of the row they stand in and take its spacing like every other
 * loose button and separator; the wrapper itself remains the print rule's and the tests' hook.
 * Mounted by DocumentToolbar only while pages can have a text layer: `ocr.enabled` is the
 * literal true, or `pdfTextLayer.enabled` is (a PDF page's own text, nothing recognised; the
 * search bar is then told so and words its status accordingly). With both off this module's
 * switches are never read and the group does not exist. Nor does it while two pages are
 * compared: the pages' text is off there, and unmounting the group closes an open search.
 */
import React from 'react';
import PropTypes from 'prop-types';
import OcrSearchBar from './OcrSearchBar.jsx';
import { isOcrEnabled, isOcrSearchCtrlFOverrideEnabled, isOcrSearchEnabled } from '../../utils/runtimeConfig.js';

/**
 * @param {Object} props
 * @param {number} props.pageNumber  Original session page number (1-based) of the displayed page.
 * @param {function(number): void} props.setPageNumber  Takes an original session page number.
 * @param {Array<Object>} props.allPages  The viewer's pages.
 * @param {('toolbar'|'end')} [props.placement='toolbar']  'end': in the toolbar's end group,
 *   without a separator, growing to the left.
 * @returns {React.ReactElement}
 */
export default function OcrToolbarActions({ pageNumber, setPageNumber, allPages, placement = 'toolbar' }) {
  const atEnd = placement === 'end';
  const search = isOcrSearchEnabled();
  const ctrlF = search && isOcrSearchCtrlFOverrideEnabled();
  // False while only a PDF page's own text is read (`pdfTextLayer.enabled` with OCR off).
  const recognition = isOcrEnabled();
  return (
    <div className={`toolbar-ocr-actions${atEnd ? ' toolbar-ocr-actions--end' : ''}`} data-odv-ocr="actions" data-ocr-placement={atEnd ? 'end' : 'toolbar'} data-ocr-search={search ? 'on' : 'off'} data-ocr-search-ctrl-f={ctrlF ? 'on' : 'off'} data-ocr-recognition={recognition ? 'on' : 'off'}>
      {atEnd ? null : <div className="separator" />}
      <OcrSearchBar pageNumber={pageNumber} setPageNumber={setPageNumber} allPages={allPages} searchEnabled={search} ctrlFOverride={ctrlF} recognition={recognition} />
    </div>
  );
}

OcrToolbarActions.propTypes = {
  pageNumber: PropTypes.number.isRequired,
  setPageNumber: PropTypes.func.isRequired,
  allPages: PropTypes.array,
  placement: PropTypes.oneOf(['toolbar', 'end']),
};
