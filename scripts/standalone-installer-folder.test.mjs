// File: scripts/standalone-installer-folder.test.mjs
/**
 * installer/Package.wxs must let an upgrade without INSTALLFOLDER find the folder of the earlier
 * installation. The file is read, not built: the elevated upgrade test
 * (scripts/test-standalone-installer.ps1 -Mode Upgrade) runs the same case with real MSIs.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));

function readPackage() {
  const xml = fs.readFileSync(path.join(here, '..', 'installer', 'Package.wxs'), 'utf8');
  const { document } = new JSDOM(xml, { contentType: 'text/xml' }).window;
  expect(Array.from(document.getElementsByTagName('parsererror')).map((node) => node.textContent)).toEqual([]);
  return document;
}

const elements = (parent, name) => Array.from(parent.getElementsByTagName(name));
const attributes = (element, names) => Object.fromEntries(names.map((name) => [name, element.getAttribute(name)]));

test('the installation folder is stored by the installed feature', () => {
  const document = readPackage();
  const [value] = elements(document, 'RegistryValue');
  expect(value, 'a registry value is written').toBeTruthy();
  expect(value.getAttribute('Value')).toBe('[INSTALLFOLDER]');
  expect(value.getAttribute('KeyPath')).toBe('yes');

  const componentId = value.parentNode.getAttribute('Id');
  const [feature] = elements(document, 'Feature');
  expect(elements(feature, 'ComponentRef').map((node) => node.getAttribute('Id'))).toContain(componentId);
});

test('an upgrade without INSTALLFOLDER uses the stored folder', () => {
  const document = readPackage();
  const [value] = elements(document, 'RegistryValue');
  const [search] = elements(document, 'RegistrySearch');
  const location = ['Root', 'Key', 'Name'];
  expect(attributes(search, location)).toEqual(attributes(value, location));
  // Both must use the same registry view, or the search finds nothing.
  expect(search.getAttribute('Bitness')).toBe(value.parentNode.getAttribute('Bitness'));

  const setters = elements(document, 'SetProperty').filter((node) => node.getAttribute('Id') === 'INSTALLFOLDER');
  expect(setters).toHaveLength(1);
  expect(setters[0].getAttribute('Value')).toBe(`[${search.parentNode.getAttribute('Id')}]`);
  expect(setters[0].getAttribute('After')).toBe('AppSearch');
});

test('INSTALLFOLDER on the command line wins over the stored folder', () => {
  const document = readPackage();
  // AppSearch overwrites the property it searches for, also when the command line has set it.
  const [search] = elements(document, 'RegistrySearch');
  const searched = search.parentNode.getAttribute('Id');
  expect(searched).not.toBe('INSTALLFOLDER');

  const setter = elements(document, 'SetProperty').find((node) => node.getAttribute('Id') === 'INSTALLFOLDER');
  expect(setter.getAttribute('Condition')).toBe(`${searched} AND NOT INSTALLFOLDER`);
});
