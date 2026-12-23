// File: src/components/DocumentViewer/ImageAdjustPanel.jsx
/**
 * File: src/components/DocumentViewer/ImageAdjustPanel.jsx
 *
 * Floating image panel for the page of one pane (utils/imageAdjustments.js): one row per
 * adjustment, each an icon, a name, a slider and the value. The value is a field: click it and
 * type. Invert is a row of its own.
 *
 *   [handle] Image, left page            [reset] [close]
 *   icon  Brightness  ------o------  [ 100 ] %
 *   icon  Contrast    ------o------  [ 100 ] %
 *   icon  Grayscale   o------------  [   0 ] %
 *   icon  Invert      [ ]
 *
 * The panel floats over the viewer (position: fixed), so it never takes room from the page. It
 * is moved by dragging its header, or with the arrow keys on its handle (16 px, Shift: 64 px),
 * and is kept inside the window. Where it stands is state of the mounted panel only: closing it
 * forgets the place, and the next opening starts at `anchor`, beside the button that opened it.
 * Pointing the open panel at the other pane (`pane`) keeps it where it is.
 *
 * It closes with its close button, with Escape while focus is inside it, or with the button
 * that opened it (the parent's concern).
 *
 * @component
 */

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import { hasImageAdjustment } from '../../utils/imageAdjustments.js';
import AdjustSlider from './AdjustSlider.jsx';
import TransformNumberField from './TransformNumberField.jsx';

/** Room kept between the panel and the window's edges (CSS px). */
const WINDOW_MARGIN = 8;
/** Arrow-key step on the handle (CSS px), and the step with Shift. */
const KEY_STEP = 16;
const KEY_STEP_LONG = 64;

/**
 * @param {{ left:number, top:number }} position
 * @param {(HTMLElement|null)} panel
 * @returns {{ left:number, top:number }} The position moved inside the window.
 */
function clampToWindow(position, panel) {
  const width = panel?.offsetWidth || 0;
  const height = panel?.offsetHeight || 0;
  const viewportWidth = typeof window === 'undefined' ? 0 : window.innerWidth;
  const viewportHeight = typeof window === 'undefined' ? 0 : window.innerHeight;
  const maxLeft = Math.max(WINDOW_MARGIN, viewportWidth - width - WINDOW_MARGIN);
  const maxTop = Math.max(WINDOW_MARGIN, viewportHeight - height - WINDOW_MARGIN);
  return {
    left: Math.round(Math.min(Math.max(WINDOW_MARGIN, Number(position?.left) || 0), maxLeft)),
    top: Math.round(Math.min(Math.max(WINDOW_MARGIN, Number(position?.top) || 0), maxTop)),
  };
}

/**
 * @param {Object} props
 * @param {('primary'|'compare')} props.pane The pane whose page the panel adjusts.
 * @param {(string|number)=} props.pageKey Identifies the page shown: a number being typed is dropped
 *   when the page changes, instead of being applied to the next one.
 * @param {boolean=} props.showPaneName Two pages are shown: the title says which one.
 * @param {{ brightness:number, contrast:number, grayscale:number, invert:boolean }=} props.imageProperties
 * @param {{
 *   onBrightnessChange: function(Object, string): void,
 *   onContrastChange: function(Object, string): void,
 *   onGrayscaleChange: function(Object, string): void,
 *   onInvertChange: function(Object, string): void,
 *   onResetImage: function(string): void
 * }} props.imageHandlers The viewer's image handlers (hooks/usePaneImageAdjustments.js); they clamp.
 * @param {{ left:number, top:number }=} props.anchor Where the panel opens (viewport px).
 * @param {function(): void} props.onClose
 * @returns {React.ReactElement}
 */
const ImageAdjustPanel = ({ pane, pageKey = '', showPaneName = false, imageProperties, imageHandlers, anchor, onClose }) => {
  const { t, i18n } = useTranslation('common');
  const language = String(i18n?.resolvedLanguage || i18n?.language || 'en');
  const target = pane === 'compare' ? 'compare' : 'primary';
  const baseId = useId();
  const panelRef = useRef(/** @type {HTMLDivElement|null} */ (null));
  const firstSliderRef = useRef(/** @type {HTMLInputElement|null} */ (null));
  const dragRef = useRef(/** @type {({ id:number, dx:number, dy:number }|null)} */ (null));
  const [position, setPosition] = useState(() => ({
    left: Number(anchor?.left) || WINDOW_MARGIN,
    top: Number(anchor?.top) || WINDOW_MARGIN,
  }));
  const [dragging, setDragging] = useState(false);

  // The panel's size is known only once it is laid out: bring it inside the window before paint.
  useLayoutEffect(() => {
    setPosition((current) => {
      const next = clampToWindow(current, panelRef.current);
      return next.left === current.left && next.top === current.top ? current : next;
    });
  }, []);

  useEffect(() => {
    firstSliderRef.current?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onResize = () => setPosition((current) => {
      const next = clampToWindow(current, panelRef.current);
      return next.left === current.left && next.top === current.top ? current : next;
    });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const moveTo = useCallback((next) => {
    setPosition(clampToWindow(next, panelRef.current));
  }, []);

  const handleHeaderPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // The header's own buttons act on a click; only the handle among them starts a drag.
    if (event.target.closest('button:not(.image-adjust-handle), input')) return;
    dragRef.current = { id: event.pointerId, dx: event.clientX - position.left, dy: event.clientY - position.top };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* not capturable: the move still follows inside the header */ }
    setDragging(true);
  };

  const handleHeaderPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    moveTo({ left: event.clientX - drag.dx, top: event.clientY - drag.dy });
  };

  const endDrag = (event) => {
    if (!dragRef.current || dragRef.current.id !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
  };

  const handleHandleKeyDown = (event) => {
    const step = event.shiftKey ? KEY_STEP_LONG : KEY_STEP;
    const delta = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[event.key];
    if (!delta) return;
    event.preventDefault();
    event.stopPropagation();
    moveTo({ left: position.left + delta[0], top: position.top + delta[1] });
  };

  const handleKeyDown = (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    onClose();
  };

  const brightness = Number(imageProperties?.brightness ?? 100);
  const contrast = Number(imageProperties?.contrast ?? 100);
  const grayscale = Number(imageProperties?.grayscale ?? 0);
  const invert = imageProperties?.invert === true;
  const adjusted = hasImageAdjustment(imageProperties);
  /** @param {('onBrightnessChange'|'onContrastChange'|'onGrayscaleChange')} handler @param {number} value */
  const setImage = (handler, value) => imageHandlers?.[handler]?.({ target: { value } }, target);

  const title = !showPaneName
    ? t('imagePanel.title', { defaultValue: 'Image' })
    : target === 'compare'
      ? t('imagePanel.titleCompare', { defaultValue: 'Image, right page' })
      : t('imagePanel.titlePrimary', { defaultValue: 'Image, left page' });
  const moveLabel = t('imagePanel.move', { defaultValue: 'Move the panel: drag it, or use the arrow keys here (Shift: longer steps)' });
  const resetLabel = t('compareTransform.resetImage', { defaultValue: 'Reset image (brightness, contrast, color)' });
  const closeLabel = t('imagePanel.close', { defaultValue: 'Close' });
  const invalidMessage = t('compareTransform.invalidNumber', { defaultValue: 'Enter a number, for example 12.5 or 12,5' });

  const rows = [
    {
      key: 'brightness',
      icon: 'brightness_6',
      handler: /** @type {'onBrightnessChange'} */ ('onBrightnessChange'),
      value: brightness,
      neutral: 100,
      max: 200,
      name: t('imagePanel.brightness', { defaultValue: 'Brightness' }),
      fieldLabel: t('compareTransform.brightnessField', { defaultValue: 'Brightness in percent (100 = unchanged)' }),
    },
    {
      key: 'contrast',
      icon: 'tonality',
      handler: /** @type {'onContrastChange'} */ ('onContrastChange'),
      value: contrast,
      neutral: 100,
      max: 200,
      name: t('imagePanel.contrast', { defaultValue: 'Contrast' }),
      fieldLabel: t('compareTransform.contrastField', { defaultValue: 'Contrast in percent (100 = unchanged)' }),
    },
    {
      key: 'grayscale',
      icon: 'filter_b_and_w',
      handler: /** @type {'onGrayscaleChange'} */ ('onGrayscaleChange'),
      value: grayscale,
      neutral: 0,
      max: 100,
      name: t('imagePanel.grayscale', { defaultValue: 'Grayscale' }),
      fieldLabel: t('compareTransform.grayscaleField', { defaultValue: 'Grayscale in percent (0 = in color)' }),
    },
  ];
  const invertId = `${baseId}-invert`;

  return (
    <div
      ref={panelRef}
      className={[
        'image-adjust-panel',
        showPaneName ? (target === 'compare' ? 'is-compare' : 'is-primary') : '',
        dragging ? 'is-dragging' : '',
      ].filter(Boolean).join(' ')}
      role="dialog"
      aria-label={title}
      data-odv-shortcuts="off"
      data-odv-image-panel={target}
      style={{ left: `${position.left}px`, top: `${position.top}px` }}
      onKeyDown={handleKeyDown}
    >
      <div
        className="image-adjust-header"
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        <button
          type="button"
          className="image-adjust-handle"
          aria-label={moveLabel}
          title={moveLabel}
          onKeyDown={handleHandleKeyDown}
        >
          <span className="material-icons" aria-hidden="true">drag_indicator</span>
        </button>
        <span className="image-adjust-title">{title}</span>
        <button
          type="button"
          className="image-adjust-header-button"
          aria-label={resetLabel}
          title={resetLabel}
          disabled={!adjusted}
          onClick={() => imageHandlers.onResetImage(target)}
        >
          <span className="material-icons" aria-hidden="true">restart_alt</span>
        </button>
        <button
          type="button"
          className="image-adjust-header-button image-adjust-close"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={onClose}
        >
          <span className="material-icons" aria-hidden="true">close</span>
        </button>
      </div>

      <div className="image-adjust-body">
        {rows.map((row, index) => (
          <div className="image-adjust-row" key={row.key} data-odv-image-row={row.key}>
            <span className="material-icons" aria-hidden="true">{row.icon}</span>
            <span className="image-adjust-name" aria-hidden="true">{row.name}</span>
            <AdjustSlider
              inputRef={index === 0 ? firstSliderRef : undefined}
              max={row.max}
              value={row.value}
              neutral={row.neutral}
              label={row.name}
              valueText={`${row.value} %`}
              onChange={(value) => setImage(row.handler, value)}
            />
            <TransformNumberField
              key={`${target}:${pageKey}`}
              className="is-image image-adjust-value"
              value={row.value}
              decimals={0}
              language={language}
              unit="%"
              step={1}
              min={0}
              max={row.max}
              label={row.fieldLabel}
              invalidMessage={invalidMessage}
              onCommit={(value) => setImage(row.handler, value)}
              onStep={(delta) => setImage(row.handler, row.value + delta)}
            />
          </div>
        ))}
        <div className="image-adjust-row" data-odv-image-row="invert">
          <span className="material-icons" aria-hidden="true">invert_colors</span>
          <label className="image-adjust-name" htmlFor={invertId}>
            {t('imagePanel.invert', { defaultValue: 'Invert' })}
          </label>
          <span className="image-adjust-check">
            <input
              id={invertId}
              type="checkbox"
              checked={invert}
              aria-label={t('compareTransform.invert', { defaultValue: 'Invert colors' })}
              onChange={(event) => imageHandlers.onInvertChange(event, target)}
            />
          </span>
        </div>
      </div>
    </div>
  );
};

ImageAdjustPanel.propTypes = {
  pane: PropTypes.oneOf(['primary', 'compare']).isRequired,
  pageKey: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  showPaneName: PropTypes.bool,
  imageProperties: PropTypes.shape({
    brightness: PropTypes.number,
    contrast: PropTypes.number,
    grayscale: PropTypes.number,
    invert: PropTypes.bool,
  }),
  imageHandlers: PropTypes.shape({
    onBrightnessChange: PropTypes.func.isRequired,
    onContrastChange: PropTypes.func.isRequired,
    onGrayscaleChange: PropTypes.func.isRequired,
    onInvertChange: PropTypes.func.isRequired,
    onResetImage: PropTypes.func.isRequired,
  }).isRequired,
  anchor: PropTypes.shape({
    left: PropTypes.number,
    top: PropTypes.number,
  }),
  onClose: PropTypes.func.isRequired,
};

export default React.memo(ImageAdjustPanel);
