// File: src/utils/__tests__/printTemplate.test.js
// @vitest-environment node
/**
 * Print header and footer tokens: a page shows the metadata of its own document, and a value is
 * printed as the text it is (docs-src/printing.md).
 */
import { describe, expect, it } from 'vitest';
import { applyTemplateTokensEscaped, makeBaseTokenContext, makePageTokenContext } from '../printTemplate.js';

describe('print header tokens', () => {
  it('takes the metadata of the document that the page belongs to', () => {
    const bundle = {
      session: { id: 'session' },
      documents: ['a', 'b', 'c'].map((id) => ({ documentId: id, metadata: { reference: `reference of ${id}` } })),
    };
    const base = makeBaseTokenContext(undefined, '', '', '', { bundle });
    const header = (page) => applyTemplateTokensEscaped('{{doc.id}}: {{metadata.reference}}', makePageTokenContext(base, page, bundle));

    expect(header({ documentId: 'b', documentNumber: 2 })).toBe('b: reference of b');
    expect(header({ documentId: 'c', documentNumber: 3 })).toBe('c: reference of c');
    // A page without an id is matched by its 1-based document number.
    expect(header({ documentNumber: 1 })).toBe('a: reference of a');
  });

  it.each([
    ['preferred', '<b>{{forWhom}}</b>'],
    ['legacy', '<b>${forWhom}</b>'],
  ])('prints markup in a value as text with %s tokens', (_name, template) => {
    const context = makeBaseTokenContext(undefined, '', '<img src="x">');
    expect(applyTemplateTokensEscaped(template, context)).toBe('<b>&lt;img src=&quot;x&quot;&gt;</b>');
  });

  it('prints token syntax in a value as text', () => {
    const context = makeBaseTokenContext(undefined, '{{forWhom}}', 'Clinic');
    expect(applyTemplateTokensEscaped('${reason} / ${forWhom}', context)).toBe('{{forWhom}} / Clinic');
  });
});
