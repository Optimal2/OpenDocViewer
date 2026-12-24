// File: src/components/DocumentViewer/ThumbnailPaneEdge.jsx
/**
 * File: src/components/DocumentViewer/ThumbnailPaneEdge.jsx
 *
 * The edge between a side pane and the page. It is the one control of the pane's width (the
 * rules are in utils/thumbnailPaneWidth.js, the state in hooks/usePaneWidth.js). The thumbnail
 * pane has it, and so has the side panel of the overlay view (CompareOverlayView.jsx), which
 * passes its own texts in `labels`:
 *
 * - Drag it to set the width. Dragged far enough to the left the pane snaps away.
 * - While the pane is hidden the edge stays at the window's left side, a little wider, with a
 *   button that shows the pane again at the width it last had. The edge can also be dragged out.
 * - Double-click it for the default width.
 * - It is a focusable separator: ArrowLeft/ArrowRight step the width (Shift: longer steps),
 *   Home and End are the narrowest and the widest, Enter and Space hide and show the pane.
 *
 * A drag indicator marks the edge as something to drag, whatever the width.
 *
 * The drag uses pointer capture, so it follows the pointer over the page and out of the window.
 * A press that does not move is not a drag: it leaves the width alone, which is what lets the
 * double-click through.
 *
 * @component
 */

import React, { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';

/** A press must move this far (CSS px) before it is a drag. */
const DRAG_SLOP = 3;

/**
 * @param {Object} props
 * @param {number} props.width     The pane's width; 0 while it is hidden.
 * @param {number} props.maxWidth
 * @param {function(): void} props.onDragStart
 * @param {function(number): void} props.onDrag  Horizontal distance from where the drag began.
 * @param {function(): void} props.onDragEnd
 * @param {function(string, boolean): boolean} props.onKey  True when the key was handled.
 * @param {function(): void} props.onResetWidth
 * @param {function(): void} props.onShow
 * @param {{ edge:string, edgeTitle:string, edgeHiddenTitle:string, show:string }=} props.labels
 *   The texts of another pane than the thumbnail pane: the separator's name, its tooltip while
 *   the pane is shown and while it is hidden, and the name of the button that shows it.
 * @returns {React.ReactElement}
 */
const ThumbnailPaneEdge = ({ width, maxWidth, onDragStart, onDrag, onDragEnd, onKey, onResetWidth, onShow, labels }) => {
  const { t } = useTranslation('common');
  const pressRef = useRef(/** @type {({ id:number, startX:number, moved:boolean }|null)} */ (null));
  const [dragging, setDragging] = useState(false);
  const collapsed = !(width > 0);

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pressRef.current = { id: event.pointerId, startX: event.clientX, moved: false };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* not capturable: the drag still follows inside the edge */ }
  };

  const handlePointerMove = (event) => {
    const press = pressRef.current;
    if (!press || press.id !== event.pointerId) return;
    const delta = event.clientX - press.startX;
    if (!press.moved) {
      if (Math.abs(delta) < DRAG_SLOP) return;
      press.moved = true;
      setDragging(true);
      onDragStart();
    }
    onDrag(delta);
  };

  const endPress = (event) => {
    const press = pressRef.current;
    if (!press || press.id !== event.pointerId) return;
    pressRef.current = null;
    if (!press.moved) return;
    setDragging(false);
    onDragEnd();
  };

  const handleKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // Enter and Space hide or show the pane, so a held key acts once. The arrows step on.
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (!onKey(event.key, event.shiftKey)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const edgeLabel = labels?.edge || t('thumbnails.controls.edge', { defaultValue: 'Thumbnail pane width' });
  const edgeTitle = collapsed
    ? labels?.edgeHiddenTitle || t('thumbnails.controls.edgeHiddenTitle', { defaultValue: 'Drag to the right to show the thumbnails' })
    : labels?.edgeTitle || t('thumbnails.controls.edgeTitle', { defaultValue: 'Drag to change the width of the thumbnail pane; drag far to the left to hide it. Double-click for the default width.' });
  const showLabel = labels?.show || t('thumbnails.controls.showPane', { defaultValue: 'Show thumbnails' });

  return (
    <div
      className={[
        'thumbnail-pane-edge',
        collapsed ? 'is-collapsed' : '',
        dragging ? 'is-dragging' : '',
      ].filter(Boolean).join(' ')}
    >
      {collapsed ? (
        <button
          type="button"
          className="thumbnail-pane-edge-show"
          aria-label={showLabel}
          title={showLabel}
          onClick={onShow}
        >
          <span className="material-icons" aria-hidden="true">chevron_right</span>
        </button>
      ) : null}
      <div
        className="thumbnail-pane-edge-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label={edgeLabel}
        aria-valuenow={Math.max(0, Math.round(width))}
        aria-valuemin={0}
        aria-valuemax={maxWidth}
        title={edgeTitle}
        tabIndex={0}
        data-odv-shortcuts="off"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPress}
        onPointerCancel={endPress}
        onLostPointerCapture={endPress}
        onDoubleClick={onResetWidth}
        onKeyDown={handleKeyDown}
      >
        <span className="material-icons" aria-hidden="true">drag_indicator</span>
      </div>
    </div>
  );
};

ThumbnailPaneEdge.propTypes = {
  width: PropTypes.number.isRequired,
  maxWidth: PropTypes.number.isRequired,
  onDragStart: PropTypes.func.isRequired,
  onDrag: PropTypes.func.isRequired,
  onDragEnd: PropTypes.func.isRequired,
  onKey: PropTypes.func.isRequired,
  onResetWidth: PropTypes.func.isRequired,
  onShow: PropTypes.func.isRequired,
  labels: PropTypes.shape({
    edge: PropTypes.string.isRequired,
    edgeTitle: PropTypes.string.isRequired,
    edgeHiddenTitle: PropTypes.string.isRequired,
    show: PropTypes.string.isRequired,
  }),
};

export default React.memo(ThumbnailPaneEdge);
