import { expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const config = readFileSync(resolve(import.meta.dirname, '..', '..', 'public', 'web.config'), 'utf8');

it('makes watermark images revalidate instead of inheriting the immutable cache policy', () => {
  // The images keep their names when a site replaces them or an upgrade ships new ones.
  const location = config.match(/<location path="assets\/watermarks">[\s\S]*?<\/location>/)?.[0] ?? '';
  expect(location).toMatch(/<remove\s+name="Cache-Control"\s*\/>/);
  expect(location).toMatch(/<add\s+name="Cache-Control"\s+value="no-cache, must-revalidate"\s*\/>/);
  expect(location).not.toMatch(/immutable/);
});
