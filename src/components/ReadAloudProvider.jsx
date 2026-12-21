// File: src/components/ReadAloudProvider.jsx
/**
 * Provides the read-aloud state (hooks/useReadAloud.js) to the page's context menu and the
 * settings dialog (contexts/readAloudContext.js). Mounted by DocumentViewer only while
 * `ocr.enabled` or `pdfTextLayer.enabled` is the literal true and `ocr.speech.enabled` is not the literal false; with
 * either off the viewer renders its children without this provider, so nothing follows the
 * selection and speech synthesis is never touched.
 *
 * While the viewer compares two pages (`suspended`) the pages' text is off: a reading in
 * progress is stopped and the state says `suspended`, so the context menu offers no entry. The
 * reading-language choice in the settings dialog stays, it is a preference and not a page's text.
 */
import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
import ReadAloudContext from '../contexts/readAloudContext.js';
import useReadAloud from '../hooks/useReadAloud.js';

/**
 * @param {{ children: React.ReactNode, suspended: (boolean|undefined) }} props
 * @returns {React.ReactElement}
 */
export default function ReadAloudProvider({ children, suspended = false }) {
  const state = useReadAloud();
  const { stop } = state;
  useEffect(() => {
    if (suspended) stop();
  }, [stop, suspended]);
  const value = { ...state, suspended: Boolean(suspended) };
  return <ReadAloudContext.Provider value={value}>{children}</ReadAloudContext.Provider>;
}

ReadAloudProvider.propTypes = {
  children: PropTypes.node,
  suspended: PropTypes.bool,
};
