// File: src/components/DocumentViewer/CompareLayerPanel.jsx
/**
 * File: src/components/DocumentViewer/CompareLayerPanel.jsx
 *
 * One layer of the side panel of the overlay and curtain views (CompareLayerSidePanel.jsx):
 * everything one of the two pages can be adjusted with there, on two tabs.
 *
 *   [1] Layer 1 · page 3   (top)   (o)   [reset]
 *   [ Basic ] [ Color ]
 *   zoom      ------o------  [ 100,0 ] %
 *   rotation  ------o------  [   0,0 ] °
 *             [-90] [+90]
 *   position  X [ 0,0 ] px  Y [ 0,0 ] px
 *
 * - The header selects the layer: the selected layer is the one the pointer, Ctrl+wheel and the
 *   arrow keys move on the stage. Its reset clears the layer's alignment, rotation and color.
 * - Basic holds the alignment (zoom and position, utils/compareTransform.js) and the rotation.
 *   Color holds the image adjustments (utils/imageAdjustments.js) and needs `imageHandlers`.
 * - A slider sets a value roughly and the field beside it exactly. The zoom slider covers the
 *   useful part of the range (COMPARE_LAYER_SLIDERS); the field takes the whole of it.
 * - A tab whose values differ from the neutral ones is marked, so that an adjustment on the tab
 *   that is not shown is not forgotten.
 *
 * @component
 */

import React, { useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import {
  COMPARE_TRANSFORM_LIMITS,
  formatTransformNumber,
  isIdentityCompareTransform,
  selectViewTransform,
  toSignedRotation,
} from '../../utils/compareTransform.js';
import { COMPARE_LAYER_SLIDERS } from '../../utils/compareOverlay.js';
import { hasImageAdjustment } from '../../utils/imageAdjustments.js';
import TransformNumberField, { ResetButton } from './TransformNumberField.jsx';

const TABS = /** @type {Array<'basic'|'color'>} */ (['basic', 'color']);

/**
 * @param {number} value
 * @param {{ min:number, max:number }} range
 * @returns {number} The value where the slider can show it.
 */
function clampToSlider(value, range) {
  return Math.max(range.min, Math.min(range.max, value));
}

/**
 * @param {Object} props
 * @param {('primary'|'compare')} props.target The page the layer shows.
 * @param {number} props.number 1 or 2: the layer's number in the panel.
 * @param {number} props.pageNumber The page's number in the session.
 * @param {boolean} props.selected The layer the pointer and the arrow keys move.
 * @param {boolean} props.top The layer lies on top (the opacity slider is its).
 * @param {function(('primary'|'compare')): void} props.onSelect
 * @param {{ scale:number, dx:number, dy:number, rotation:number }} props.transform
 * @param {{ brightness:number, contrast:number, grayscale:number, invert:boolean }=} props.imageProperties
 * @param {Object=} props.imageHandlers The viewer's image handlers (hooks/usePaneImageAdjustments.js).
 * @param {function(Object): void} props.onAction compareTransformReducer action dispatcher.
 * @returns {React.ReactElement}
 */
const CompareLayerPanel = ({
  target, number, pageNumber, selected, top, onSelect, transform, imageProperties, imageHandlers, onAction,
}) => {
  const { t, i18n } = useTranslation('common');
  const language = String(i18n?.resolvedLanguage || i18n?.language || 'en');
  const baseId = useId();
  const tabRefs = useRef(/** @type {Record<string, (HTMLButtonElement|null)>} */ ({}));
  const [tab, setTab] = useState(/** @type {('basic'|'color')} */ ('basic'));
  const shownTab = imageHandlers ? tab : 'basic';

  const invalidMessage = t('compareTransform.invalidNumber', { defaultValue: 'Enter a number, for example 12.5 or 12,5' });
  const layerName = t(number === 1 ? 'compareOverlay.layer1' : 'compareOverlay.layer2', {
    defaultValue: number === 1 ? 'Layer 1' : 'Layer 2',
  });
  const pageText = t('compareOverlay.layerPage', { page: pageNumber, defaultValue: `page ${pageNumber}` });
  const selectLabel = t('compareOverlay.selectLayer', {
    layer: layerName,
    page: pageNumber,
    defaultValue: `${layerName}, page ${pageNumber}: select it to move it with the pointer and the arrow keys`,
  });
  const resetLabel = t('compareOverlay.resetLayer', {
    layer: layerName,
    defaultValue: `Reset ${layerName}: zoom, rotation, position and color`,
  });

  const zoomPercent = Math.round(transform.scale * 1000) / 10;
  const signedRotation = toSignedRotation(transform.rotation);
  const brightness = Number(imageProperties?.brightness ?? 100);
  const contrast = Number(imageProperties?.contrast ?? 100);
  const grayscale = Number(imageProperties?.grayscale ?? 0);
  const invert = imageProperties?.invert === true;
  const imageAdjusted = hasImageAdjustment(imageProperties);
  // The page's own zoom in the ordinary viewer may ride along in the transform: not this panel's.
  const layoutAdjusted = !isIdentityCompareTransform(selectViewTransform(transform, 'advanced'));

  const nudge = (field, delta) => onAction({ type: 'nudge', target, field, delta });
  const set = (patch) => onAction({ type: 'set', target, transform: patch });
  /** @param {('onBrightnessChange'|'onContrastChange'|'onGrayscaleChange')} handler @param {number} value */
  const setImage = (handler, value) => imageHandlers?.[handler]?.({ target: { value } }, target);
  const resetLayer = () => {
    if (imageHandlers) imageHandlers.onResetPane(target);
    else onAction({ type: 'reset', target });
  };

  const tabs = imageHandlers ? TABS : TABS.slice(0, 1);
  const tabName = (key) => (key === 'basic'
    ? t('compareOverlay.tabBasic', { defaultValue: 'Basic' })
    : t('compareOverlay.tabColor', { defaultValue: 'Color' }));
  const tabAdjusted = (key) => (key === 'basic' ? layoutAdjusted : imageAdjusted);
  const adjustedLabel = t('compareOverlay.tabAdjusted', { defaultValue: 'adjusted' });

  const handleTabKeyDown = (event) => {
    const index = tabs.indexOf(shownTab);
    const next = {
      ArrowLeft: tabs[(index + tabs.length - 1) % tabs.length],
      ArrowRight: tabs[(index + 1) % tabs.length],
      Home: tabs[0],
      End: tabs[tabs.length - 1],
    }[event.key];
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    setTab(next);
    tabRefs.current[next]?.focus?.();
  };

  const zoomName = t('compareTransform.zoomGroup', { defaultValue: 'Zoom' });
  const rotationName = t('compareTransform.rotationGroup', { defaultValue: 'Rotation' });
  const positionName = t('compareTransform.moveGroup', { defaultValue: 'Position' });
  const zoomSlider = COMPARE_LAYER_SLIDERS.zoom;
  const rotationSlider = COMPARE_LAYER_SLIDERS.rotation;

  const imageRows = [
    {
      key: 'brightness',
      icon: 'brightness_6',
      handler: /** @type {'onBrightnessChange'} */ ('onBrightnessChange'),
      value: brightness,
      max: 200,
      name: t('imagePanel.brightness', { defaultValue: 'Brightness' }),
      fieldLabel: t('compareTransform.brightnessField', { defaultValue: 'Brightness in percent (100 = unchanged)' }),
    },
    {
      key: 'contrast',
      icon: 'tonality',
      handler: /** @type {'onContrastChange'} */ ('onContrastChange'),
      value: contrast,
      max: 200,
      name: t('imagePanel.contrast', { defaultValue: 'Contrast' }),
      fieldLabel: t('compareTransform.contrastField', { defaultValue: 'Contrast in percent (100 = unchanged)' }),
    },
    {
      key: 'grayscale',
      icon: 'filter_b_and_w',
      handler: /** @type {'onGrayscaleChange'} */ ('onGrayscaleChange'),
      value: grayscale,
      max: 100,
      name: t('imagePanel.grayscale', { defaultValue: 'Grayscale' }),
      fieldLabel: t('compareTransform.grayscaleField', { defaultValue: 'Grayscale in percent (0 = in color)' }),
    },
  ];
  const invertId = `${baseId}-invert`;
  const panelId = `${baseId}-panel`;

  return (
    <section
      className={[
        'compare-layer-card',
        target === 'compare' ? 'is-compare' : 'is-primary',
        selected ? 'is-selected' : '',
        top ? 'is-top' : '',
      ].filter(Boolean).join(' ')}
      aria-label={layerName}
      data-odv-layer={number}
    >
      <div className="compare-layer-header">
        <button
          type="button"
          className="compare-layer-select"
          aria-pressed={selected}
          aria-label={selectLabel}
          title={selectLabel}
          onClick={() => onSelect(target)}
        >
          <span className="compare-layer-tag" aria-hidden="true">{number}</span>
          <span className="compare-layer-name">{layerName}</span>
          <span className="compare-layer-page">{pageText}</span>
          {top ? (
            <span className="compare-layer-top">{t('compareOverlay.layerOnTop', { defaultValue: 'on top' })}</span>
          ) : null}
          <span className="compare-layer-ring" aria-hidden="true" />
        </button>
        <ResetButton
          label={resetLabel}
          disabled={!layoutAdjusted && !imageAdjusted}
          onClick={resetLayer}
        />
      </div>

      <div
        className="compare-layer-tabs"
        role="tablist"
        aria-label={t('compareOverlay.tabs', { layer: layerName, defaultValue: `Settings of ${layerName}` })}
        data-odv-shortcuts="off"
        onKeyDown={handleTabKeyDown}
      >
        {tabs.map((key) => (
          <button
            key={key}
            ref={(node) => { tabRefs.current[key] = node; }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${key}`}
            className={`compare-layer-tab${tabAdjusted(key) ? ' is-adjusted' : ''}`}
            aria-selected={shownTab === key}
            aria-controls={panelId}
            tabIndex={shownTab === key ? 0 : -1}
            onClick={() => setTab(key)}
          >
            <span>{tabName(key)}</span>
            {tabAdjusted(key) ? (
              <span className="compare-layer-tab-mark">
                <span aria-hidden="true">●</span>
                <span className="sr-only">{adjustedLabel}</span>
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div
        id={panelId}
        className="compare-layer-rows"
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${shownTab}`}
        data-odv-layer-tab={shownTab}
      >
        {shownTab === 'basic' ? (
          <>
            <div className="image-adjust-row" data-odv-layer-row="zoom">
              <span className="material-icons" aria-hidden="true">zoom_in</span>
              <span className="image-adjust-name" aria-hidden="true">{zoomName}</span>
              <input
                type="range"
                className="image-adjust-slider"
                min={zoomSlider.min}
                max={zoomSlider.max}
                step={zoomSlider.step}
                value={clampToSlider(zoomPercent, zoomSlider)}
                aria-label={zoomName}
                aria-valuetext={`${formatTransformNumber(zoomPercent, 1, language)} %`}
                onChange={(event) => set({ scale: Number(event.target.value) / 100 })}
              />
              <TransformNumberField
                className="is-zoom image-adjust-value"
                value={zoomPercent}
                decimals={1}
                language={language}
                unit="%"
                step={0.1}
                min={COMPARE_TRANSFORM_LIMITS.minScale * 100}
                max={COMPARE_TRANSFORM_LIMITS.maxScale * 100}
                label={t('compareTransform.zoomField', { defaultValue: 'Page zoom in percent' })}
                invalidMessage={invalidMessage}
                onCommit={(percent) => set({ scale: percent / 100 })}
                onStep={(deltaPercent) => nudge('scale', deltaPercent / 100)}
              />
            </div>

            <div className="image-adjust-row" data-odv-layer-row="rotation">
              <span className="material-icons" aria-hidden="true">rotate_right</span>
              <span className="image-adjust-name" aria-hidden="true">{rotationName}</span>
              <input
                type="range"
                className="image-adjust-slider"
                min={rotationSlider.min}
                max={rotationSlider.max}
                step={rotationSlider.step}
                value={signedRotation}
                aria-label={rotationName}
                aria-valuetext={`${formatTransformNumber(signedRotation, 1, language)}°`}
                onChange={(event) => set({ rotation: Number(event.target.value) })}
              />
              <TransformNumberField
                className="is-rotation image-adjust-value"
                value={signedRotation}
                decimals={1}
                language={language}
                unit="°"
                step={0.1}
                label={t('compareTransform.rotationField', { defaultValue: 'Rotation in degrees' })}
                invalidMessage={invalidMessage}
                onCommit={(rotation) => set({ rotation })}
                onStep={(delta) => nudge('rotation', delta)}
              />
            </div>

            <div className="compare-layer-row-wide" data-odv-layer-row="quarter">
              <button
                type="button"
                className="odv-btn icon compare-transform-quarter"
                title={t('toolbar.rotateLeft90KeepsFine', { defaultValue: 'Rotates −90° and keeps the fine tuning (4.6° → −85.4°)' })}
                aria-label={t('toolbar.rotateLeft90', { defaultValue: 'Rotate left 90°' })}
                onClick={() => onAction({ type: 'rotate', target, delta: -90 })}
              >
                <span className="material-icons" aria-hidden="true">rotate_90_degrees_ccw</span>
              </button>
              <button
                type="button"
                className="odv-btn icon compare-transform-quarter"
                title={t('toolbar.rotateRight90KeepsFine', { defaultValue: 'Rotates 90° and keeps the fine tuning (4.6° → 94.6°)' })}
                aria-label={t('toolbar.rotateRight90', { defaultValue: 'Rotate right 90°' })}
                onClick={() => onAction({ type: 'rotate', target, delta: 90 })}
              >
                <span className="material-icons" aria-hidden="true">rotate_90_degrees_cw</span>
              </button>
            </div>

            <div className="image-adjust-row" data-odv-layer-row="position">
              <span className="material-icons" aria-hidden="true">open_with</span>
              <span className="image-adjust-name" aria-hidden="true">{positionName}</span>
              <span className="compare-layer-offset" role="group" aria-label={positionName}>
                <span className="compare-transform-axis" aria-hidden="true">X</span>
                <TransformNumberField
                  className="is-offset image-adjust-value"
                  value={transform.dx}
                  decimals={1}
                  language={language}
                  unit="px"
                  step={1}
                  label={t('compareTransform.dxField', { defaultValue: 'Horizontal offset in pixels' })}
                  invalidMessage={invalidMessage}
                  onCommit={(dx) => set({ dx })}
                  onStep={(delta) => nudge('dx', delta)}
                />
                <span className="compare-transform-axis" aria-hidden="true">Y</span>
                <TransformNumberField
                  className="is-offset image-adjust-value"
                  value={transform.dy}
                  decimals={1}
                  language={language}
                  unit="px"
                  step={1}
                  label={t('compareTransform.dyField', { defaultValue: 'Vertical offset in pixels' })}
                  invalidMessage={invalidMessage}
                  onCommit={(dy) => set({ dy })}
                  onStep={(delta) => nudge('dy', delta)}
                />
              </span>
            </div>
          </>
        ) : (
          <>
            {imageRows.map((row) => (
              <div className="image-adjust-row" key={row.key} data-odv-layer-row={row.key}>
                <span className="material-icons" aria-hidden="true">{row.icon}</span>
                <span className="image-adjust-name" aria-hidden="true">{row.name}</span>
                <input
                  type="range"
                  className="image-adjust-slider"
                  min={0}
                  max={row.max}
                  step={1}
                  value={row.value}
                  aria-label={row.name}
                  aria-valuetext={`${row.value} %`}
                  onChange={(event) => setImage(row.handler, Number(event.target.value))}
                />
                <TransformNumberField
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
            <div className="image-adjust-row" data-odv-layer-row="invert">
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
          </>
        )}
      </div>
    </section>
  );
};

CompareLayerPanel.propTypes = {
  target: PropTypes.oneOf(['primary', 'compare']).isRequired,
  number: PropTypes.oneOf([1, 2]).isRequired,
  pageNumber: PropTypes.number.isRequired,
  selected: PropTypes.bool.isRequired,
  top: PropTypes.bool.isRequired,
  onSelect: PropTypes.func.isRequired,
  transform: PropTypes.shape({
    scale: PropTypes.number.isRequired,
    dx: PropTypes.number.isRequired,
    dy: PropTypes.number.isRequired,
    rotation: PropTypes.number.isRequired,
  }).isRequired,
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
    onResetPane: PropTypes.func.isRequired,
  }),
  onAction: PropTypes.func.isRequired,
};

export default React.memo(CompareLayerPanel);
