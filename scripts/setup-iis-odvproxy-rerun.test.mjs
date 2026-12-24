// File: scripts/setup-iis-odvproxy-rerun.test.mjs
/**
 * A rerun of Setup-IIS-ODVProxy.ps1 keeps the addresses and enable switches of the installed
 * web.config when they are not given. The script runs against stand-ins for the IIS cmdlets that
 * do nothing; the run stops before the script starts if an IIS command would resolve to anything
 * else. How the allow list is handled is tested in setup-iis-odvproxy.test.mjs.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, 'Setup-IIS-ODVProxy.ps1');
const template = path.join(here, '..', 'IIS-ODVProxyApp', 'web.config.template');

const DEFAULT_SYSTEM = 'http://127.0.0.1:3001/log';
const DEFAULT_USER = 'http://127.0.0.1:3002/userlog/record';
const CUSTOM_SYSTEM = 'http://127.0.0.1:3011/log?a=1&amp;b=2';
const CUSTOM_USER = 'http://127.0.0.1:3012/userlog/record';

const harness = String.raw`
param([string]$ScriptPath, [string]$ParamsPath)
$ErrorActionPreference = 'Stop'
function global:Import-Module { }
function global:Get-WebGlobalModule { 'installed' }
function global:Get-WebConfigurationProperty { 'allowed' }
function global:Set-WebConfigurationProperty { }
function global:Add-WebConfigurationProperty { }
function global:New-WebAppPool { }
function global:New-WebApplication { }
function global:Restart-WebAppPool { }
function global:Set-ItemProperty { }
function global:Test-Path {
  param($Path)
  if ("$Path" -like 'IIS:*') { return $false }
  Microsoft.PowerShell.Management\Test-Path -LiteralPath $Path
}
$tokens = $null; $errors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($ScriptPath, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw "Setup script does not parse: $($errors[0].Message)" }
foreach ($node in $ast.FindAll({ param($node) $node -is [System.Management.Automation.Language.CommandAst] }, $true)) {
  $name = $node.GetCommandName()
  if (-not $name -or $node.InvocationOperator -ne 'Unknown') { throw "Refusing to run: '$($node.Extent.Text)' starts a program." }
  if ($name -notmatch 'Web|AppPool|IIS|^Import-Module$|^Set-ItemProperty$') { continue }
  $resolved = Get-Command -Name $name -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $resolved -or $resolved.CommandType -ne 'Function') { throw "Refusing to run: '$name' is not a stand-in." }
}
$params = @{}
(Get-Content -LiteralPath $ParamsPath -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $params[$_.Name] = $_.Value }
& $ScriptPath @params
`;

/** One installation folder. run() returns the output and the web.config that the run wrote. */
function withInstallation(body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'odv-iis-rerun-'));
  const site = path.join(dir, 'site');
  const configPath = path.join(site, 'web.config');
  const harnessPath = path.join(dir, 'harness.ps1');
  const paramsPath = path.join(dir, 'params.json');
  // An inherited PSModulePath would make Windows PowerShell load PowerShell 7's modules.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toLowerCase() !== 'psmodulepath'));
  try {
    fs.mkdirSync(site);
    fs.writeFileSync(harnessPath, harness, 'ascii');
    body({
      seed: (text) => fs.writeFileSync(configPath, text, 'utf8'),
      run(params = {}) {
        fs.writeFileSync(paramsPath, JSON.stringify({ SiteName: 'Test Site', PhysicalPath: site, ...params }), 'ascii');
        const result = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned',
          '-File', harnessPath, '-ScriptPath', script, '-ParamsPath', paramsPath],
        { env, encoding: 'utf8', windowsHide: true, timeout: 90_000 });
        const output = `${result.stdout}${result.stderr}`;
        assert.equal(result.status, 0, output);
        return { output, webConfig: fs.readFileSync(configPath, 'utf8') };
      },
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Whether the rule is enabled, and its address as written in the file. */
function rule(webConfig, name) {
  const block = new RegExp(`<rule name="${name}" enabled="(\\w+)"[\\s\\S]*?</rule>`).exec(webConfig);
  assert.ok(block, `no rule ${name} in:\n${webConfig}`);
  return { enabled: block[1], url: /\surl="([^"]*)"\s+appendQueryString/.exec(block[0])?.[1] };
}

describe.skipIf(process.platform !== 'win32')('a rerun of Setup-IIS-ODVProxy.ps1', () => {
  test('keeps the addresses and the disabled rule when no switch is given', () => {
    withInstallation(({ run }) => {
      const first = run({ SystemLogUrl: CUSTOM_SYSTEM, UserLogUrl: CUSTOM_USER, EnableSystemLog: false });
      const second = run();
      assert.deepEqual(rule(second.webConfig, 'Proxy_SystemLog'), { enabled: 'false', url: CUSTOM_SYSTEM });
      assert.deepEqual(rule(second.webConfig, 'Proxy_UserLog'), { enabled: 'true', url: CUSTOM_USER });
      assert.equal(second.webConfig, first.webConfig);
      assert.ok(second.output.includes(CUSTOM_USER), second.output);
    });
  }, 240_000);

  test('uses the switches that are given and keeps the rest', () => {
    withInstallation(({ run }) => {
      run({ SystemLogUrl: CUSTOM_SYSTEM, UserLogUrl: CUSTOM_USER, EnableSystemLog: false });
      const other = 'http://127.0.0.1:3022/userlog/record';
      const { webConfig } = run({ UserLogUrl: other, EnableSystemLog: true });
      assert.deepEqual(rule(webConfig, 'Proxy_SystemLog'), { enabled: 'true', url: CUSTOM_SYSTEM });
      assert.deepEqual(rule(webConfig, 'Proxy_UserLog'), { enabled: 'true', url: other });
    });
  }, 240_000);

  test('replaces the default addresses of earlier versions but keeps a chosen localhost address', () => {
    withInstallation(({ seed, run }) => {
      // Earlier versions wrote localhost, but the log servers listen on 127.0.0.1.
      seed(run().webConfig.replaceAll('http://127.0.0.1:', 'http://localhost:'));
      const repaired = run().webConfig;
      assert.deepEqual(rule(repaired, 'Proxy_SystemLog'), { enabled: 'true', url: DEFAULT_SYSTEM });
      assert.deepEqual(rule(repaired, 'Proxy_UserLog'), { enabled: 'true', url: DEFAULT_USER });

      const chosen = 'http://localhost:3012/userlog/record';
      run({ UserLogUrl: chosen });
      assert.deepEqual(rule(run().webConfig, 'Proxy_UserLog'), { enabled: 'true', url: chosen });
    });
  }, 480_000);

  test('uses the defaults when the existing file still has the placeholders', () => {
    withInstallation(({ seed, run }) => {
      seed(fs.readFileSync(template, 'utf8'));
      const { webConfig } = run();
      assert.deepEqual(rule(webConfig, 'Proxy_SystemLog'), { enabled: 'true', url: DEFAULT_SYSTEM });
      assert.deepEqual(rule(webConfig, 'Proxy_UserLog'), { enabled: 'true', url: DEFAULT_USER });
    });
  }, 120_000);
});
