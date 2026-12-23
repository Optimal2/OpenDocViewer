// File: src/components/DocumentViewer/compareViewKeys.test.js
// @vitest-environment jsdom
/**
 * Which focused elements of a compare view keep the arrow keys and Escape for themselves.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { isOwnKeyTarget, shouldEscapeCloseView } from './compareViewKeys.js';

function element(html) {
  document.body.innerHTML = html;
  return document.querySelector('[data-target]');
}

afterEach(() => { document.body.innerHTML = ''; });

describe('compare view key targets', () => {
  it('a checkbox keeps neither the arrow keys nor Escape', () => {
    const checkbox = element('<input type="checkbox" data-target>');
    expect(isOwnKeyTarget(checkbox)).toBe(false);
    expect(shouldEscapeCloseView(checkbox)).toBe(true);
  });

  it.each([
    ['a menu', '<div role="menu"><input type="checkbox" data-target></div>'],
    ['an area with its own keys', '<div data-odv-shortcuts="off"><input type="checkbox" data-target></div>'],
  ])('a checkbox in %s leaves the keys to it', (_name, html) => {
    const checkbox = element(html);
    expect(isOwnKeyTarget(checkbox)).toBe(true);
    expect(shouldEscapeCloseView(checkbox)).toBe(false);
  });

  it('a text field keeps both, and a slider only the arrow keys', () => {
    const field = element('<input type="text" data-target>');
    expect(isOwnKeyTarget(field)).toBe(true);
    expect(shouldEscapeCloseView(field)).toBe(false);

    const slider = element('<input type="range" data-target>');
    expect(isOwnKeyTarget(slider)).toBe(true);
    expect(shouldEscapeCloseView(slider)).toBe(true);
  });
});
