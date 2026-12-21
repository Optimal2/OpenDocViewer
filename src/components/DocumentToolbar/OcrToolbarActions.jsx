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
 * switches are never read and the group does not exist.
 *
 * While two pages are compared (`suspended`) the pages' text is off. The group keeps its place,
 * so the search does not come and go with the mode, but holds a greyed button in the search's
 * stead: disabled, with why in its tooltip and name, no status, no details and no field. It is
 * the search's own button box; where the search shows its count beside the icon (a device
 * without hover) the greyed button is the narrower by that, to the left, into the spacer. The search itself is unmounted, which closes an open search and gives
 * Ctrl+F back to the browser.
 */
import React from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import OcrSearchBar from './OcrSearchBar.jsx';
import StatusLed from '../common/StatusLed.jsx';
import { isOcrEnabled, isOcrSearchCtrlFOverrideEnabled, isOcrSearchEnabled } from '../../utils/runtimeConfig.js';

/**
 * @param {Object} props
 * @param {number} props.pageNumber  Original session page number (1-based) of the displayed page.
 * @param {function(number): void} props.setPageNumber  Takes an original session page number.
 * @param {Array<Object>} props.allPages  The viewer's pages.
 * @param {('toolbar'|'end')} [props.placement='toolbar']  'end': in the toolbar's end group,
 *   without a separator, growing to the left.
 * @param {boolean} [props.suspended=false]  True while two pages are compared: the greyed
 *   button in the search's place.
 * @returns {React.ReactElement}
 */
export default function OcrToolbarActions({ pageNumber, setPageNumber, allPages, placement = 'toolbar', suspended = false }) {
  const { t } = useTranslation('common');
  const atEnd = placement === 'end';
  const search = isOcrSearchEnabled();
  const ctrlF = search && isOcrSearchCtrlFOverrideEnabled();
  // False while only a PDF page's own text is read (`pdfTextLayer.enabled` with OCR off).
  const recognition = isOcrEnabled();
  if (suspended) {
    // The search's own name first, as on the button it stands in for, then why it is greyed.
    // With the search switched off the place held a status indicator: its text says the same.
    const searchName = recognition
      ? t('ocr.search.open', { defaultValue: 'Search in the recognised text' })
      : t('ocr.search.openOwnText', { defaultValue: 'Search in the document’s text' });
    const reason = t('ocr.search.offWhileComparing', { defaultValue: 'Not available while two pages are compared' });
    const label = search
      ? `${searchName} · ${reason}`
      : t('ocr.search.textOffWhileComparing', { defaultValue: 'The pages’ text is off while two pages are compared' });
    return (
      <div className={`toolbar-ocr-actions${atEnd ? ' toolbar-ocr-actions--end' : ''}`} data-odv-ocr="actions" data-ocr-placement={atEnd ? 'end' : 'toolbar'} data-ocr-search="suspended" data-ocr-search-ctrl-f="off" data-ocr-recognition={recognition ? 'on' : 'off'}>
        {atEnd ? null : <div className="separator" />}
        <div className="toolbar-ocr-search is-suspended" data-odv-ocr="search" data-ocr-search="suspended">
          <button
            type="button"
            className={`odv-btn odv-btn--with-status-led toolbar-ocr-search-toggle is-suspended${search ? '' : ' is-status-only'}`}
            data-odv-ocr="status"
            data-ocr-state="suspended"
            aria-label={label}
            title={label}
            disabled
          >
            <span className="material-icons" aria-hidden="true">{search ? 'search' : 'text_fields'}</span>
            <StatusLed state="off" size="xs" title={label} className="odv-toolbar-runtime-led" />
          </button>
        </div>
      </div>
    );
  }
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
  suspended: PropTypes.bool,
};
