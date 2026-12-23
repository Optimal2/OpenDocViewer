// File: src/components/DocumentToolbar/HelpOverlayDialog.jsx
/**
 * Full-screen help overlay for OpenDocViewer.
 *
 * The overlay is intentionally text-only for now so it stays lightweight and easy to maintain while
 * still giving users a concise in-product manual for the most important workflows.
 */

import React, { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';

/**
 * @param {Object} props
 * @param {boolean} props.isOpen
 * @param {function(): void} props.onClose
 * @returns {(React.ReactElement|null)}
 */
export default function HelpOverlayDialog({ isOpen, onClose }) {
  const { t } = useTranslation('common');
  const dialogRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));

  useEffect(() => {
    if (!isOpen) return undefined;

    dialogRef.current?.focus?.();

    /** @param {KeyboardEvent} event */
    const handleEscape = (event) => {
      if (String(event?.key || '') !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose?.();
    };

    document.addEventListener('keydown', handleEscape, true);
    window.addEventListener('keydown', handleEscape, true);
    return () => {
      document.removeEventListener('keydown', handleEscape, true);
      window.removeEventListener('keydown', handleEscape, true);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="odv-help-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="odv-help-title"
      data-odv-shortcuts="off"
      onKeyDownCapture={(event) => {
        if (String(event?.key || '') !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onClose?.();
      }}
      onMouseDown={(event) => {
        if (event.target !== event.currentTarget) return;
        onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        className="odv-help-dialog"
        tabIndex={-1}
        data-odv-shortcuts="off"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="odv-help-header">
          <div>
            <h2 id="odv-help-title" className="odv-help-title">
              {t('help.title', { defaultValue: 'OpenDocViewer help' })}
            </h2>
            <p className="odv-help-subtitle">
              {t('help.subtitle', {
                defaultValue: 'A short guide to navigation, comparison, thumbnails, selection, image adjustments, and printing.',
              })}
            </p>
          </div>
          <button
            type="button"
            className="odv-help-close-icon"
            onClick={onClose}
            aria-label={t('help.close', { defaultValue: 'Close' })}
            title={t('help.close', { defaultValue: 'Close' })}
          >
            <span className="material-icons" aria-hidden="true">close</span>
          </button>
        </div>

        <div className="odv-help-body">
          <section className="odv-help-section">
            <h3>{t('help.sections.navigation.title', { defaultValue: 'Navigation' })}</h3>
            <p>{t('help.sections.navigation.intro', {
              defaultValue: 'Use the toolbar, Arrow Up/Arrow Down, Page Up/Page Down, Home, and End to move through the material.',
            })}</p>
            <ul>
              <li>{t('help.sections.navigation.pageMode', {
                defaultValue: 'Normal navigation moves one page at a time.',
              })}</li>
              <li>{t('help.sections.navigation.shiftMode', {
                defaultValue: 'Use Arrow Right to open or select the right compare pane. Use Arrow Left to select the primary / left pane; press Arrow Left again while the primary pane is active to close compare mode. Hold Shift in compare mode to temporarily target the opposite pane.',
              })}</li>
              <li>{t('help.sections.navigation.ctrlMode', {
                defaultValue: 'Hold Ctrl when more than one document is loaded to move document by document instead of page by page.',
              })}</li>
              <li>{t('help.sections.navigation.ctrlShiftMode', {
                defaultValue: 'Hold Ctrl + Shift in compare mode to navigate whole documents in the temporary opposite pane.',
              })}</li>
            </ul>
          </section>

          <section className="odv-help-section">
            <h3>{t('help.sections.compare.title', { defaultValue: 'Compare mode' })}</h3>
            <p>{t('help.sections.compare.body', {
              defaultValue: 'Compare mode shows two pages side by side. The left page is the primary page and the right page is the compare page.',
            })}</p>
            <ul>
              <li>{t('help.sections.compare.fineTune', {
                defaultValue: "Page adjustments: the ring in the page’s top-left corner unfolds when it is pointed at and gives the choices for the page: zoom in steps of 10 % (in compare mode only, where each pane has a zoom of its own beside the toolbar’s), rotation by 90°, Color settings, a higher resolution for a PDF page, and last a reset of the page’s rotation and image, and in compare mode of the pane’s zoom too. A page larger than its pane is moved around by dragging it or scrolling. An adjustment belongs to the page: the page has it in either pane of compare mode, in its thumbnail and in the print, and while both panes show the same page they change together. The zoom is the exception: it is how the pane shows the page, so it does not mark the page as adjusted and is not printed. A zoomed page is printed whole. The image has a panel of its own: the Color settings button opens the Image panel with sliders for brightness, contrast and grayscale, and Invert. Click a percentage to type a value. Drag the top of the panel to move it; the same button or the cross closes it, and it opens beside the button again next time. In the overlay view and the curtain view each page has a card in the side panel: zoom (0.1 %), rotation (0.1°, with a 90° button on each side that keeps the fine tuning: 4.6° → 94.6°) and position (px) on the Basic tab, and the image on the Color tab. Each card has a reset of its own, and Reset in the toolbar clears both. Those two views hold the alignment of the two pages: a zoom and a rotation of its own and a position, set on the card or by dragging the page. The alignment is saved with the page and shown only in those two views; the ordinary viewer shows the page with its own rotation, and in compare mode with its own zoom, and never moved. A page rotated in the ordinary viewer is not rotated in those two views, and the other way round; the thumbnail and a multi-page print follow the ordinary viewer.",
              })}</li>
              <li>{t('help.sections.compare.overlay', {
                defaultValue: 'Overlay: the stacked-layers button puts page B on top of page A. The view has its own zoom, rotation, position and image adjustment for each page: what is set side by side does not show here, and what is set here does not show side by side. The panel on the left starts with the view’s own controls: the switch between Transparency and Curtain, and the slider between the two layers, with layer 1 alone at its left end, layer 2 alone at its right and an even blend at the mark in the middle. Below them it has one card per layer, with zoom, rotation and position on the Basic tab and the image on the Color tab. On Basic a value is typed into its field or stepped with the buttons beside it; on Color a slider sets a value roughly and the field beside it exactly. Select a layer in the panel to move it by dragging or with the arrow keys. Reset clears both layers, each card has a reset of its own, and so has each row, last in the row. Leave or Esc returns to the compare view and keeps the calibration.',
              })}</li>
              <li>{t('help.sections.compare.curtain', {
                defaultValue: 'Curtain: shows the calibrated pages with a border you drag – page A on one side, page B on the other. Choose Horizontal or Vertical at the top of the panel on the left; arrow keys move the border 1 % (Shift: 10 %). Open it from the overlay view, or from the toolbar once the overlay view has calibrated the pages. If the overlay is disabled for this installation, the curtain uses the compare view calibration directly. The panel on the left is the overlay view’s, with one card per layer; select a layer to move it by dragging the page or, while the border does not have focus, with the arrow keys. Transparency in the mode switch shows the overlay view. Leave or Esc returns to the compare view.',
              })}</li>
              <li>{t('help.sections.compare.overlayPrint', {
                defaultValue: 'Print in the overlay view: prints one composed page of the visible area with the current opacity and both pages’ zoom, position, rotation and image adjustment. The usual print dialog offers the same options, direct print, Print via PDF and Save PDF. The button is only shown when printing is enabled for this view.',
              })}</li>
              <li>{t('help.sections.compare.curtainPrint', {
                defaultValue: 'Print in the curtain view: prints one composed page of the visible area with the current border direction and position and both pages’ zoom, position, rotation and image adjustment. It uses the same print dialog and direct/PDF choices. The button is only shown when printing is enabled for this view.',
              })}</li>
            </ul>
          </section>

          <section className="odv-help-section">
            <h3>{t('help.sections.thumbnails.title', { defaultValue: 'Thumbnails and document grouping' })}</h3>
            <p>{t('help.sections.thumbnails.body', {
              defaultValue: 'The thumbnail pane shows document boundaries and page metadata. T shows the visible page number in the current selection. D shows the document number. S shows the page number inside that document.',
            })}</p>
            <ul>
              <li>{t('help.sections.thumbnails.boundaries', {
                defaultValue: 'The sticky document label at the top of the thumbnail pane follows your current position in the list.',
              })}</li>
              <li>{t('help.sections.thumbnails.contextMenu', {
                defaultValue: 'Right-click a thumbnail or a large page to hide the current page, hide the whole document from the active selection, or show document metadata when it is available.',
              })}</li>
            </ul>
          </section>

          <section className="odv-help-section">
            <h3>{t('help.sections.selection.title', { defaultValue: 'Selection' })}</h3>
            <p>{t('help.sections.selection.body', {
              defaultValue: 'Open print selection from the toolbar to remove pages, change order, and save the sequence used by the viewer.',
            })}</p>
            <ul>
              <li>{t('help.sections.selection.collapse', {
                defaultValue: 'When explicit document metadata is available, document mode can move whole documents while respecting document boundaries.',
              })}</li>
              <li>{t('help.sections.selection.shortcut', {
                defaultValue: 'Press Delete to hide the current active page from the saved selection. Hold Shift in compare mode to hide the temporary opposite page instead. Hold Ctrl to hide the whole current document for the targeted pane.',
              })}</li>
            </ul>
            <p>{t('help.sections.selection.empty', {
              defaultValue: 'If the selection hides everything, the viewer shows a message where you can restore the full session.',
            })}</p>
          </section>

          <section className="odv-help-section">
            <h3>{t('help.sections.adjustments.title', { defaultValue: 'Image adjustments' })}</h3>
            <p>{t('help.sections.adjustments.body', {
              defaultValue: "Rotation, brightness, contrast, a higher resolution for a PDF page and the reset are in the ring in the page’s top-left corner: point at it and it unfolds. Brightness and contrast are in the Image panel that the ring’s Color settings button opens. In an installation with fine tuning turned off (fineTune.enabled: false) there is no ring, and the same controls are in the toolbar instead. The viewer keeps using fast image rendering until you actually apply a real adjustment. Only then does that pane switch to canvas rendering.",
            })}</p>
            <ul>
              <li>{t('help.sections.adjustments.primary', {
                defaultValue: 'Each page has a ring of its own, in compare mode too: a ring adjusts the page of its pane.',
              })}</li>
              <li>{t('help.sections.adjustments.compare', {
                defaultValue: 'The keyboard shortcuts target the active pane; hold Shift in compare mode to temporarily target the opposite pane.',
              })}</li>
              <li>{t('help.sections.adjustments.reset', {
                defaultValue: 'Adjustments belong to the page. They stay when you move to another page, and the thumbnail shows the page turned and adjusted with a marker. When you print several pages and one of them is adjusted, the print dialog asks whether the adjustments follow; Active page always prints the page as shown. In compare mode it is the left pane\'s adjustments that the thumbnail shows and that follow when several pages are printed. Nothing is saved to the archive.',
              })}</li>
              <li>{t('help.sections.adjustments.shortcut', {
                defaultValue: 'Use Ctrl + Arrow Left and Ctrl + Arrow Right to rotate the targeted pane.',
              })}</li>
            </ul>
          </section>


          <section className="odv-help-section">
            <h3>{t('help.sections.settings.title', { defaultValue: 'Settings' })}</h3>
            <p>{t('help.sections.settings.body', {
              defaultValue: 'The gear button at the end of the toolbar opens Settings: language, theme (System, Normal, Light, Dark), larger toolbar buttons, the default print scope, the default zoom and the limits of the custom size. Every setting applies at once and is saved in this browser. System follows the browser or operating-system preference and falls back to light when that preference is unavailable. Normal is the balanced middle theme.',
            })}</p>
          </section>

          <section className="odv-help-section">
            <h3>{t('help.sections.printing.title', { defaultValue: 'Printing' })}</h3>
            <p>{t('help.sections.printing.body', {
              defaultValue: 'Open the print dialog from the toolbar. Choose a print method from the list, then review the print details before the browser prepares the preview.',
            })}</p>
            <p>{t('help.sections.printing.selection', {
              defaultValue: 'If a saved selection changes page membership or order, “All pages” can use either the current selection or the full session.',
            })}</p>
          </section>

          <section className="odv-help-section">
            <h3>{t('help.sections.shortcuts.title', { defaultValue: 'Close dialogs' })}</h3>
            <p>{t('help.sections.shortcuts.body', {
              defaultValue: 'Press Escape to close the print dialog or this help overlay.',
            })}</p>
          </section>
        </div>

        <div className="odv-help-footer">
          <button type="button" className="odv-help-close-button" onClick={onClose}>
            {t('help.close', { defaultValue: 'Close' })}
          </button>
        </div>
      </div>
    </div>
  );
}

HelpOverlayDialog.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};
