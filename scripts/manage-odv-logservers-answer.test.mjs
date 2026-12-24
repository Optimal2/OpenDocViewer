// File: scripts/manage-odv-logservers-answer.test.mjs
/**
 * Runs Test-LogServerAnswer from Manage-ODV-LogServers.ps1 against HTTP servers on loopback. Only
 * that function is loaded from the script; no service is read or changed.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, 'Manage-ODV-LogServers.ps1');

const harness = String.raw`
param([string]$ScriptPath, [string]$LogServerPort, [string]$OtherPort)
$ErrorActionPreference = 'Stop'
$tokens = $null; $parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($ScriptPath, [ref]$tokens, [ref]$parseErrors)
foreach ($statement in $ast.EndBlock.Statements) {
  if ($statement -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $statement.Name -eq 'Test-LogServerAnswer') {
    . ([scriptblock]::Create($statement.Extent.Text))
  }
}
Write-Output "LOGSERVER $(Test-LogServerAnswer -Port $LogServerPort)"
Write-Output "OTHER $(Test-LogServerAnswer -Port $OtherPort)"
`;

/** Start a server that gives the same answer to every request. */
function serve(contentType, body) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((_request, response) => {
      response.writeHead(200, { 'Content-Type': contentType });
      response.end(body);
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

test('only the health answer of a log server counts as an answer', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-logservers-answer-'));
  const servers = [];
  try {
    servers.push(await serve('application/json; charset=utf-8', '{"ok":true}'));
    servers.push(await serve('text/html', '<!doctype html><title>Another site</title>'));
    const harnessPath = path.join(dir, 'harness.ps1');
    fs.writeFileSync(harnessPath, harness, 'ascii');
    const [logServerPort, otherPort] = servers.map((server) => String(server.address().port));
    const output = await new Promise((resolve) => {
      execFile(
        'pwsh',
        ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', harnessPath, '-ScriptPath', script, '-LogServerPort', logServerPort, '-OtherPort', otherPort],
        { encoding: 'utf8', timeout: 90_000, windowsHide: true, env: { ...process.env, NO_COLOR: '1', TERM: 'dumb' } },
        (_error, stdout, stderr) => resolve(stdout + stderr),
      );
    });
    assert.match(output, /^LOGSERVER True\s*$/m, output);
    assert.match(output, /^OTHER False\s*$/m, output);
  } finally {
    for (const server of servers) {
      server.closeAllConnections();
      server.close();
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}, 120_000);
