// File: scripts/standalone-installer-payload.test.mjs
/**
 * The payload fragment that build-standalone-installer.ps1 generates must make the MSI replace
 * ordinary files that already exist, and keep the files an administrator may have edited. The
 * script itself is not run: its functions are read from the syntax tree, and one fragment is
 * generated from a small payload. No MSI is built or installed.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, 'build-standalone-installer.ps1');
const adminFiles = path.join(here, 'standalone-installer-admin-files.json');

const harness = String.raw`
param([string]$ScriptPath, [string]$PayloadRoot, [string]$FragmentPath, [string]$AdminFiles)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$tokens = $null; $errors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($ScriptPath, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw "The build script does not parse: $($errors[0].Message)" }
foreach ($definition in $ast.FindAll({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $false)) {
  . ([scriptblock]::Create($definition.Extent.Text))
}
New-PayloadFragment -PayloadRoot $PayloadRoot -FragmentPath $FragmentPath -AdminFileConfigPath $AdminFiles
`;

/** Generate a fragment for the shipped-editable files plus the given ordinary files. */
function generateFragment(ordinaryFiles) {
  // The real path: the temporary folder may be given in its short 8.3 form.
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'odv-installer-payload-')));
  try {
    const payload = path.join(dir, 'payload');
    const editable = JSON.parse(fs.readFileSync(adminFiles, 'utf8')).files
      .filter((entry) => entry.category === 'shipped-editable').map((entry) => entry.path);
    for (const name of [...editable, ...ordinaryFiles]) {
      const file = path.join(payload, ...name.split('/'));
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, name, 'utf8');
    }
    const harnessPath = path.join(dir, 'harness.ps1');
    const fragmentPath = path.join(dir, 'GeneratedPayload.wxs');
    fs.writeFileSync(harnessPath, harness, 'ascii');
    execFileSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', harnessPath, '-ScriptPath', script,
      '-PayloadRoot', payload, '-FragmentPath', fragmentPath, '-AdminFiles', adminFiles],
    { encoding: 'utf8', windowsHide: true, timeout: 90_000, stdio: ['ignore', 'pipe', 'pipe'] });
    const { document } = new JSDOM(fs.readFileSync(fragmentPath, 'utf8'), { contentType: 'text/xml' }).window;
    expect(Array.from(document.getElementsByTagName('parsererror')).map((node) => node.textContent)).toEqual([]);
    return { document, payload, editable };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('the MSI replaces existing ordinary files and keeps the shipped-editable ones', () => {
  const { document, payload, editable } = generateFragment(['index.html', 'odv.config.js']);

  // Without "a" Windows Installer keeps an unversioned file that was modified after it was created.
  const modes = Array.from(document.getElementsByTagName('Property'))
    .filter((node) => node.getAttribute('Id') === 'REINSTALLMODE').map((node) => node.getAttribute('Value'));
  expect(modes).toEqual(['amus']);

  // The mode holds for the whole package, so exactly these components must opt out of it.
  const kept = Array.from(document.getElementsByTagName('Component'))
    .filter((node) => node.getAttribute('NeverOverwrite') === 'yes' && node.getAttribute('Permanent') === 'yes')
    .map((node) => path.relative(payload, node.getElementsByTagName('File')[0].getAttribute('Source')).split(path.sep).join('/'));
  expect(kept.sort()).toEqual([...editable].sort());
}, 120_000);
