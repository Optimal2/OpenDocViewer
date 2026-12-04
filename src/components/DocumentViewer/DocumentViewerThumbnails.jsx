// File: src/components/DocumentViewer/DocumentViewerThumbnails.jsx
/**
 * OpenDocViewer — Document Viewer Thumbnails (Wrapper)
 *
 * Provides the deterministic thumbnail list for the viewer shell. The pane's width is set with
 * its edge (ThumbnailPaneEdge.jsx).
 */
import React from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import DocumentThumbnailList from '../DocumentThumbnailList.jsx';

/**
 * @param {Object} props
 * @param {Array.<{ thumbnailUrl: string, status: number }>} props.allPages
 * @param {number} props.pageNumber - Original 1-based selected page number.
 * @param {function(number): void} props.setPageNumber - Accepts original 1-based page number.
 * @param {Object} props.thumbnailsContainerRef
 * @param {number} props.width
 * @param {function(number, Object=): void} [props.selectForCompare]
 * @param {boolean} [props.isComparing]
 * @param {(number|null)} [props.comparePageNumber]
 * @param {'primary'|'compare'} [props.activePane]
 * @param {{ shift:boolean, ctrl:boolean }} props.navigationModifierState
 * @param {boolean} props.selectionPanelEnabled
 * @param {boolean} props.draftSelectionDirty
 * @param {boolean} props.selectionActive
 * @param {function(): void} props.clearSelectionFilter
 * @param {function(number): boolean} props.hidePageFromSelection
 * @param {function(number): boolean} props.hideDocumentFromSelection
 * @param {function(number): boolean} [props.onOpenDocumentMetadata]
 * @param {function(string, HTMLElement=): boolean} [props.onOpenSignatures]
 * @param {Array<Object>} [props.signatureDocuments] Signed documents from utils/pdfSignatureDocuments.js.
 * @returns {React.ReactElement}
 */
const DocumentViewerThumbnails = ({
  allPages,
  pageNumber,
  setPageNumber,
  thumbnailsContainerRef,
  width,
  selectForCompare,
  isComparing = false,
  comparePageNumber = null,
  pageEdits = null,
  activePane = 'primary',
  navigationModifierState,
  selectionPanelEnabled,
  draftSelectionDirty,
  selectionActive,
  clearSelectionFilter,
  hidePageFromSelection,
  hideDocumentFromSelection,
  onOpenDocumentMetadata,
  onOpenSignatures,
  signatureDocuments,
}) => {
  const { t } = useTranslation('common');
  const canClearSelection = selectionActive || draftSelectionDirty;

  return (
    <div className="thumbnail-pane-shell" style={{ width: `${width}px`, minWidth: `${width}px` }}>
      {/* The pane's width is set with its edge (ThumbnailPaneEdge.jsx). This row is only there
          while a selection filter hides pages, for the button that clears it. */}
      {canClearSelection ? (
      <div className="thumbnail-pane-toolbar-stack" aria-label={t('thumbnails.controls.groupLabel', { defaultValue: 'Thumbnail pane controls' })}>
        <div className="thumbnail-pane-toolbar-row is-actions">
          <div className="thumbnail-pane-toolbar-actions">
              <button
                type="button"
                className="thumbnail-pane-toolbar-button is-compact is-danger"
                onMouseDown={(event) => event.preventDefault()}
                onClick={clearSelectionFilter}
                aria-label={t('thumbnails.selection.clearFilter', { defaultValue: 'Clear the selection filter and show all pages' })}
                title={t('thumbnails.selection.clearFilter', { defaultValue: 'Clear the selection filter and show all pages' })}
              >
                <span className="material-icons" aria-hidden="true">filter_alt_off</span>
              </button>
          </div>
        </div>
      </div>
      ) : null}

      <DocumentThumbnailList
        allPages={allPages}
        pageNumber={pageNumber}
        setPageNumber={setPageNumber}
        thumbnailsContainerRef={thumbnailsContainerRef}
        width={width}
        selectForCompare={selectForCompare}
        isComparing={isComparing}
        comparePageNumber={comparePageNumber}
        pageEdits={pageEdits}
        activePane={activePane}
        navigationModifierState={navigationModifierState}
        selectionPanelEnabled={selectionPanelEnabled}
        onHidePageFromSelection={hidePageFromSelection}
        onHideDocumentFromSelection={hideDocumentFromSelection}
        onOpenDocumentMetadata={onOpenDocumentMetadata}
        onOpenSignatures={onOpenSignatures}
        signatureDocuments={signatureDocuments}
      />
    </div>
  );
};

DocumentViewerThumbnails.propTypes = {
  allPages: PropTypes.arrayOf(
    PropTypes.shape({
      thumbnailUrl: PropTypes.string,
      status: PropTypes.number.isRequired,
    })
  ).isRequired,
  pageNumber: PropTypes.number.isRequired,
  setPageNumber: PropTypes.func.isRequired,
  thumbnailsContainerRef: PropTypes.shape({
    current: PropTypes.any,
  }).isRequired,
  width: PropTypes.number.isRequired,
  selectForCompare: PropTypes.func,
  isComparing: PropTypes.bool,
  comparePageNumber: PropTypes.oneOfType([PropTypes.number, PropTypes.oneOf([null])]),
  pageEdits: PropTypes.instanceOf(Map),
  activePane: PropTypes.oneOf(['primary', 'compare']),
  navigationModifierState: PropTypes.shape({
    shift: PropTypes.bool.isRequired,
    ctrl: PropTypes.bool.isRequired,
  }).isRequired,
  selectionPanelEnabled: PropTypes.bool.isRequired,
  draftSelectionDirty: PropTypes.bool.isRequired,
  selectionActive: PropTypes.bool.isRequired,
  clearSelectionFilter: PropTypes.func.isRequired,
  hidePageFromSelection: PropTypes.func.isRequired,
  hideDocumentFromSelection: PropTypes.func.isRequired,
  onOpenDocumentMetadata: PropTypes.func,
  onOpenSignatures: PropTypes.func,
  signatureDocuments: PropTypes.arrayOf(PropTypes.object),
};

export default React.memo(DocumentViewerThumbnails);
