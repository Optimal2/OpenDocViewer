// File: src/utils/thumbnailHeaderLookup.js
/**
 * Lookup of a thumbnail row's document-boundary header in the thumbnail list's DOM. It is kept
 * outside DocumentThumbnailList.jsx so that the component file exports components only.
 */

/**
 * Locate a row's inline document-boundary header and its row shell for the sticky-header
 * measurement. The page button (`#thumbnail-N`) sits inside `.thumbnail-option-frame` (3d3a8ec);
 * the header is the frame's previous sibling and the shell is the frame's parent. Rows without
 * the frame (legacy DOM) resolve from the button itself. Returns nulls when the row has no
 * boundary header.
 *
 * @param {Element|null|undefined} listNode
 * @param {number} pageIndex zero-based
 * @returns {{ header: Element|null, shell: Element|null }}
 */
export function resolveRowHeaderAndShell(listNode, pageIndex) {
  const wrapper = listNode?.querySelector?.(`#thumbnail-${pageIndex + 1}`) || null;
  const frame = wrapper?.closest?.('.thumbnail-option-frame') || wrapper;
  const header = frame?.previousElementSibling || null;
  const shell = frame?.parentElement || null;
  if (!header || !shell || !header.classList?.contains('thumbnail-document-boundary')) {
    return { header: null, shell: null };
  }
  return { header, shell };
}
