// File: src/components/DocumentViewer/CompareLayerPanel.jsx
/**
 * File: src/components/DocumentViewer/CompareLayerPanel.jsx
 *
 * One layer of the side panel of the overlay and curtain views (CompareLayerSidePanel.jsx):
 * everything one of the two pages can be adjusted with there, on two tabs.
 *
 *   [1] Layer 1 · page 3                 (o)   [reset]
 *   [ Basic ] [ Color ]
 *   zoom      [      100,0 % ]      [-] [+]    [reset]
 *   rotation  [        0,0 ° ]      [-90] [+90] [reset]
 *   position  [ X  0,0 px ] [ Y  0,0 px ]      [reset]
 *
 * - The header selects the layer: the selected layer is the one the pointer, Ctrl+wheel and the
 *   arrow keys move on the stage. Its reset clears the layer's alignment, rotation and color.
 * - Basic holds the alignment (zoom and position, utils/compareTransform.js) and the rotation.
 *   Color holds the image adjustments (utils/imageAdjustments.js) and needs `imageHandlers`.
 * - Basic has no sliders. Its values are set to a tenth, and a slider as long as the panel
 *   allows moves a degree or more a pixel. A value is a field that always shows as one, with
 *   its unit inside the frame, and the fields of the three rows start at the same place. The
 *   position's two fields carry their axis inside the frame too, before the value.
 * - A row of Basic has its buttons together at its end: the two step buttons, one percent of
 *   zoom a press and a quarter turn of rotation a press (the quarter turn keeps the fine
 *   angle), and last the row's own reset. The position has the reset alone.
 * - Every value that can be adjusted has a reset of its own, last in its row: zoom, rotation
 *   and position on Basic, brightness, contrast and grayscale on Color. It is greyed where it
 *   stands while the value is the neutral one. A checkbox is its own reset.
 * - The rotation is shown signed, -180 to 180, and the two ends are the same turn. The field's
 *   arrow keys stop at the end they reach and never come out at the other one: the half turn
 *   is shown on the side it was reached from (`halfTurnSide`).
 * - A tab whose values differ from the neutral ones is marked, so that an adjustment on the tab
 *   that is not shown is not forgotten. The mark stands in the tab's right margin, outside the
 *   flow, and the name keeps room for the shown tab's heavier text (`data-label`): a tab is as
 *   wide marked as unmarked and shown as not shown, its name stays in the middle of it, and the
 *   row of tabs does not move.
 *
 * @component
 */

import React, { useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import {
  COMPARE_TRANSFORM_LIMITS,
  isIdentityCompareTransform,
  selectViewTransform,
  toSignedRotation,
} from '../../utils/compareTransform.js';
import { COMPARE_LAYER_ROTATION_RANGE } from '../../utils/compareOverlay.js';
import { hasImageAdjustment } from '../../utils/imageAdjustments.js';
import AdjustSlider from './AdjustSlider.jsx';
import TransformNumberField, { ResetButton } from './TransformNumberField.jsx';

const TABS = /** @type {Array<'basic'|'color'>} */ (['basic', 'color']);

/** One press of a zoom button of a layer row, in percent of the page's size. */
export const LAYER_ZOOM_BUTTON_STEP = 1;

/**
 * @param {Object} props
 * @param {('primary'|'compare')} props.target The page the layer shows.
 * @param {number} props.number 1 or 2: the layer's number in the panel.
 * @param {number} props.pageNumber The page's number in the session.
 * @param {boolean} props.selected The layer the pointer and the arrow keys move.
 * @param {function(('primary'|'compare')): void} props.onSelect
 * @param {{ scale:number, dx:number, dy:number, rotation:number }} props.transform
 * @param {{ brightness:number, contrast:number, grayscale:number, invert:boolean }=} props.imageProperties
 * @param {Object=} props.imageHandlers The viewer's image handlers (hooks/usePaneImageAdjustments.js).
 * @param {function(Object): void} props.onAction compareTransformReducer action dispatcher.
 * @param {boolean} [props.mouseMove=true] Whether dragging the stage moves this layer.
 * @param {function(('primary'|'compare'), boolean): void=} props.onMouseMoveChange Without it
 *   the "Move with the mouse" row is left out.
 * @returns {React.ReactElement}
 */
const CompareLayerPanel = ({
  target, number, pageNumber, selected, onSelect, transform, imageProperties, imageHandlers, onAction,
  mouseMove = true, onMouseMoveChange,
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
  // A half turn is one value with two names, 180 and -180. It is shown on the side the rotation
  // was on before it, so that a value stepped down to -180 rests there. (Adjusting state
  // while rendering: the side follows every rotation that is not the half turn itself.)
  const [halfTurnSide, setHalfTurnSide] = useState(signedRotation < 0 ? -1 : 1);
  if (signedRotation !== 180 && (signedRotation < 0 ? -1 : 1) !== halfTurnSide) {
    setHalfTurnSide(signedRotation < 0 ? -1 : 1);
  }
  const shownRotation = signedRotation === 180 && halfTurnSide < 0 ? -180 : signedRotation;
  const brightness = Number(imageProperties?.brightness ?? 100);
  const contrast = Number(imageProperties?.contrast ?? 100);
  const grayscale = Number(imageProperties?.grayscale ?? 0);
  const invert = imageProperties?.invert === true;
  const imageAdjusted = hasImageAdjustment(imageProperties);
  // The page's own zoom in the ordinary viewer may ride along in the transform: not this panel's.
  const layoutAdjusted = !isIdentityCompareTransform(selectViewTransform(transform, 'advanced'));
  const rotationRange = COMPARE_LAYER_ROTATION_RANGE;

  const nudge = (field, delta) => onAction({ type: 'nudge', target, field, delta });
  const set = (patch) => onAction({ type: 'set', target, transform: patch });
  /**
   * Set the rotation to a signed value. A half turn keeps the sign it was given: also one that
   * is a half turn only once the reducer has rounded it to a tenth and brought it into a turn
   * (180.04, -540).
   * @param {number} value Degrees; the reducer brings a value outside a turn into it.
   */
  const setRotation = (value) => {
    const tenths = ((Math.round(value * 10) % 3600) + 3600) % 3600;
    if (tenths === 1800) setHalfTurnSide(value < 0 ? -1 : 1);
    set({ rotation: value });
  };
  /**
   * A step that stops at the ends of the scale. A typed start is brought into a turn first, as
   * setRotation does, so that 270 steps from -90; a typed half turn keeps its sign.
   * @param {number} delta Degrees.
   * @param {number} [from] The typed rotation; the shown one when nothing was typed.
   */
  const stepRotation = (delta, from = shownRotation) => {
    const tenths = ((Math.round(from * 10) % 3600) + 3600) % 3600;
    const halfTurn = from < 0 ? -180 : 180;
    const start = tenths === 1800 ? halfTurn : toSignedRotation(tenths / 10);
    const next = Math.round((start + delta) * 10) / 10;
    setRotation(Math.max(rotationRange.min, Math.min(rotationRange.max, next)));
  };
  const zoomAtMin = transform.scale <= COMPARE_TRANSFORM_LIMITS.minScale;
  const zoomAtMax = transform.scale >= COMPARE_TRANSFORM_LIMITS.maxScale;
  /** @param {number} sign -1 or 1: one press of a zoom button. */
  const stepZoom = (sign) => {
    if (sign < 0 ? zoomAtMin : zoomAtMax) return;
    nudge('scale', (sign * LAYER_ZOOM_BUTTON_STEP) / 100);
  };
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
  const zoomOutName = t('compareZoom.decrease', { defaultValue: 'Zoom out' });
  const zoomInName = t('compareZoom.increase', { defaultValue: 'Zoom in' });
  /**
   * A row's own reset, last in the row: greyed where it stands while there is nothing to clear.
   * @param {string} name The row, as `data-odv-reset`.
   * @param {string} label
   * @param {boolean} neutral The row's value is the neutral one.
   * @param {function(): void} onClick
   * @returns {React.ReactElement}
   */
  const rowReset = (name, label, neutral, onClick) => (
    <ResetButton className="compare-layer-row-reset" name={name} label={label} disabled={neutral} onClick={onClick} />
  );

  const imageRows = [
    {
      key: 'brightness',
      icon: 'brightness_6',
      handler: /** @type {'onBrightnessChange'} */ ('onBrightnessChange'),
      value: brightness,
      neutral: 100,
      max: 200,
      name: t('imagePanel.brightness', { defaultValue: 'Brightness' }),
      resetLabel: t('compareTransform.resetBrightness', { defaultValue: 'Reset brightness' }),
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
      resetLabel: t('compareTransform.resetContrast', { defaultValue: 'Reset contrast' }),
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
      resetLabel: t('compareTransform.resetGrayscale', { defaultValue: 'Reset grayscale' }),
      fieldLabel: t('compareTransform.grayscaleField', { defaultValue: 'Grayscale in percent (0 = in color)' }),
    },
  ];
  const invertId = `${baseId}-invert`;
  const mouseMoveId = `${baseId}-mouse-move`;
  const mouseMoveTitle = t('compareTransform.mouseMoveTitle', {
    defaultValue: 'On: dragging on the pages moves this layer while it is selected. Off: dragging leaves it where it is; the arrow keys and the fields still move it.',
  });
  const panelId = `${baseId}-panel`;

  return (
    <section
      className={[
        'compare-layer-card',
        target === 'compare' ? 'is-compare' : 'is-primary',
        selected ? 'is-selected' : '',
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
            <span className="compare-layer-tab-name" data-label={tabName(key)}>{tabName(key)}</span>
            <span className={`compare-layer-tab-mark${tabAdjusted(key) ? '' : ' is-empty'}`}>
              <span aria-hidden="true">●</span>
              {tabAdjusted(key) ? <span className="sr-only">{adjustedLabel}</span> : null}
            </span>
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
              <TransformNumberField
                className="is-zoom is-inset"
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
              <span className="compare-layer-steps" role="group" aria-label={zoomName}>
                <button
                  type="button"
                  className="odv-btn icon compare-layer-step"
                  title={zoomOutName}
                  aria-label={zoomOutName}
                  aria-disabled={zoomAtMin ? 'true' : undefined}
                  data-odv-layer-step="zoom-out"
                  onClick={() => stepZoom(-1)}
                >
                  <span className="material-icons" aria-hidden="true">remove</span>
                </button>
                <button
                  type="button"
                  className="odv-btn icon compare-layer-step"
                  title={zoomInName}
                  aria-label={zoomInName}
                  aria-disabled={zoomAtMax ? 'true' : undefined}
                  data-odv-layer-step="zoom-in"
                  onClick={() => stepZoom(1)}
                >
                  <span className="material-icons" aria-hidden="true">add</span>
                </button>
              </span>
              {rowReset(
                'zoom',
                t('compareTransform.resetZoom', { defaultValue: 'Reset zoom' }),
                transform.scale === 1,
                () => set({ scale: 1 }),
              )}
            </div>

            <div className="image-adjust-row" data-odv-layer-row="rotation">
              <span className="material-icons" aria-hidden="true">rotate_right</span>
              <span className="image-adjust-name" aria-hidden="true">{rotationName}</span>
              <TransformNumberField
                className="is-rotation is-inset"
                value={shownRotation}
                decimals={1}
                language={language}
                unit="°"
                step={0.1}
                label={t('compareTransform.rotationField', { defaultValue: 'Rotation in degrees' })}
                invalidMessage={invalidMessage}
                onCommit={(rotation) => setRotation(rotation)}
                onStep={(delta) => stepRotation(delta)}
                onStepFrom={(typed, delta) => stepRotation(delta, typed)}
              />
              <span className="compare-layer-steps" role="group" aria-label={rotationName}>
                <button
                  type="button"
                  data-odv-layer-step="rotate-left"
                  className="odv-btn icon compare-layer-step compare-transform-quarter"
                  title={t('toolbar.rotateLeft90KeepsFine', { defaultValue: 'Rotates −90° and keeps the fine tuning (4.6° → −85.4°)' })}
                  aria-label={t('toolbar.rotateLeft90', { defaultValue: 'Rotate left 90°' })}
                  onClick={() => onAction({ type: 'rotate', target, delta: -90 })}
                >
                  <span className="material-icons" aria-hidden="true">rotate_90_degrees_ccw</span>
                </button>
                <button
                  type="button"
                  data-odv-layer-step="rotate-right"
                  className="odv-btn icon compare-layer-step compare-transform-quarter"
                  title={t('toolbar.rotateRight90KeepsFine', { defaultValue: 'Rotates 90° and keeps the fine tuning (4.6° → 94.6°)' })}
                  aria-label={t('toolbar.rotateRight90', { defaultValue: 'Rotate right 90°' })}
                  onClick={() => onAction({ type: 'rotate', target, delta: 90 })}
                >
                  <span className="material-icons" aria-hidden="true">rotate_90_degrees_cw</span>
                </button>
              </span>
              {rowReset(
                'rotation',
                t('compareTransform.resetRotation', { defaultValue: 'Reset rotation' }),
                transform.rotation === 0,
                () => setRotation(0),
              )}
            </div>

            <div className="image-adjust-row" data-odv-layer-row="position">
              <span className="material-icons" aria-hidden="true">open_with</span>
              <span className="image-adjust-name" aria-hidden="true">{positionName}</span>
              <span className="compare-layer-offset" role="group" aria-label={positionName}>
                <span className="compare-layer-axis" data-odv-layer-axis="x">
                  <TransformNumberField
                    className="is-offset is-inset"
                    value={transform.dx}
                    decimals={1}
                    language={language}
                    prefix="X"
                    unit="px"
                    step={1}
                    label={t('compareTransform.dxField', { defaultValue: 'Horizontal offset in pixels' })}
                    invalidMessage={invalidMessage}
                    onCommit={(dx) => set({ dx })}
                    onStep={(delta) => nudge('dx', delta)}
                  />
                </span>
                <span className="compare-layer-axis" data-odv-layer-axis="y">
                  <TransformNumberField
                    className="is-offset is-inset"
                    value={transform.dy}
                    decimals={1}
                    language={language}
                    prefix="Y"
                    unit="px"
                    step={1}
                    label={t('compareTransform.dyField', { defaultValue: 'Vertical offset in pixels' })}
                    invalidMessage={invalidMessage}
                    onCommit={(dy) => set({ dy })}
                    onStep={(delta) => nudge('dy', delta)}
                  />
                </span>
              </span>
              {rowReset(
                'position',
                t('compareTransform.resetPosition', { defaultValue: 'Reset position' }),
                transform.dx === 0 && transform.dy === 0,
                () => set({ dx: 0, dy: 0 }),
              )}
            </div>

            {/* Below the position: whether dragging the stage moves this layer. A switch for
                the mouse alone, not an adjustment of the page. The checkbox is named by its
                visible label and described by the explanation, which the row shows as a tooltip. */}
            {typeof onMouseMoveChange === 'function' ? (
              <div className="image-adjust-row compare-layer-mouse-move" data-odv-layer-row="mouse-move" title={mouseMoveTitle}>
                <span className="material-icons" aria-hidden="true">mouse</span>
                <label className="image-adjust-name compare-layer-mouse-move-name" htmlFor={mouseMoveId}>
                  {t('compareTransform.mouseMove', { defaultValue: 'Move with the mouse' })}
                </label>
                <span className="image-adjust-check compare-layer-mouse-move-check">
                  <input
                    id={mouseMoveId}
                    type="checkbox"
                    checked={mouseMove}
                    title={mouseMoveTitle}
                    onChange={(event) => onMouseMoveChange(target, event.target.checked)}
                  />
                </span>
              </div>
            ) : null}
          </>
        ) : (
          <>
            {imageRows.map((row) => (
              <div className="image-adjust-row" key={row.key} data-odv-layer-row={row.key}>
                <span className="material-icons" aria-hidden="true">{row.icon}</span>
                <span className="image-adjust-name" aria-hidden="true">{row.name}</span>
                <AdjustSlider
                  max={row.max}
                  value={row.value}
                  neutral={row.neutral}
                  label={row.name}
                  valueText={`${row.value} %`}
                  onChange={(value) => setImage(row.handler, value)}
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
                {rowReset(row.key, row.resetLabel, row.value === row.neutral, () => setImage(row.handler, row.neutral))}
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
  mouseMove: PropTypes.bool,
  onMouseMoveChange: PropTypes.func,
  target: PropTypes.oneOf(['primary', 'compare']).isRequired,
  number: PropTypes.oneOf([1, 2]).isRequired,
  pageNumber: PropTypes.number.isRequired,
  selected: PropTypes.bool.isRequired,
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
