<#
.SYNOPSIS
  Smoke-test the ODV IIS proxy app endpoints.

.DESCRIPTION
  Sends two POST requests through the proxy:
    1) {BaseUrl}/log              (JSON + x-log-token)
    2) {BaseUrl}/userlog/record   (form-encoded: reason, forWhom)

  The user-log request carries an Origin header with the scheme, host and port of BaseUrl, as a
  browser on that address sends. The user log server requires it when ODV_STRICT_ORIGIN=true,
  so BaseUrl must be the public address of the proxy.

.PARAMETER BaseUrl
  Base URL of the IIS proxy app (e.g., http://localhost:8080/ODVProxy or with trailing slash).

.PARAMETER Token
  Optional system-log token to send as x-log-token. If not provided, the script
  can read it from an explicitly supplied -TokenFile.

.PARAMETER TokenFile
  Optional path to a text file containing the token (one line). No file is read by default.

.OUTPUTS
  Exit code 0 when both requests return HTTP 2xx, otherwise 1.
#>

[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)]
  [string]$BaseUrl,

  [string]$Token,

  [string]$TokenFile
)

$ErrorActionPreference = 'Stop'

function Write-Ok  ($m){ Write-Host "[✓] $m" -ForegroundColor Green }
function Write-Err ($m){ Write-Host "[×] $m" -ForegroundColor Red }
function Write-Info($m){ Write-Host "[*] $m" -ForegroundColor Cyan }
function Write-Warn($m){ Write-Host "[!] $m" -ForegroundColor Yellow }

# Normalize base URL to have exactly one trailing slash
if (-not $BaseUrl.EndsWith('/')) { $BaseUrl = "$BaseUrl/" }

# Origin of BaseUrl. Invoke-WebRequest reads an address without a scheme as http.
$originUri = [Uri]$(if ($BaseUrl -match '^[a-z][a-z0-9+.-]*://') { $BaseUrl } else { "http://$BaseUrl" })
$origin = "$($originUri.Scheme)://$($originUri.Authority)"

# If no token provided, read it only from an explicitly supplied file.
if (-not $Token -and $TokenFile -and (Test-Path -Path $TokenFile)) {
  try {
    $Token = (Get-Content -Path $TokenFile -Raw).Trim()
    if (-not $Token) { Write-Warn "Token file exists but is empty: $TokenFile" }
  } catch {
    Write-Warn "Could not read token file: $TokenFile"
  }
}

Write-Info "Base URL : $BaseUrl"
Write-Info "Token    : " -NoNewline
if ($Token) { Write-Host "(provided or read from file)" -ForegroundColor Gray } else { Write-Host "(none)" -ForegroundColor Yellow }

# Helper: perform POST, show the result and return $true for HTTP 2xx.
function Invoke-Probe {
  param(
    [Parameter(Mandatory=$true)] [string]$Url,
    [Parameter(Mandatory=$true)] [hashtable]$Options, # method, headers, contentType, body
    [string]$Label = ""
  )

  $prefix = if ($Label) { "[$Label] " } else { '' }
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  try {
    $resp = Invoke-WebRequest -Uri $Url `
                              -Method ($Options.method) `
                              -Headers ($Options.headers) `
                              -ContentType ($Options.contentType) `
                              -Body ($Options.body) `
                              -TimeoutSec 30 `
                              -UseBasicParsing `
                              -ErrorAction Stop
    $sw.Stop()
    $code = [int]$resp.StatusCode
    if ($code -ge 200 -and $code -lt 300) {
      Write-Ok "$prefix$Url -> HTTP $code ($($sw.ElapsedMilliseconds) ms)"
      return $true
    }
    Write-Err "$prefix$Url -> HTTP $code ($($sw.ElapsedMilliseconds) ms)"
    return $false
  } catch {
    $sw.Stop()
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
      $code = [int]$_.Exception.Response.StatusCode
      Write-Err "$prefix$Url -> HTTP $code ($($sw.ElapsedMilliseconds) ms)"
    } else {
      Write-Err "$prefix$Url -> request failed ($($sw.ElapsedMilliseconds) ms): $($_.Exception.Message)"
    }
    return $false
  }
}

$failures = 0

# 1) /log  (requires x-log-token; otherwise 401)
$logUrl = "${BaseUrl}log"
$logHeaders = @{}
if ($Token) { $logHeaders['x-log-token'] = $Token }

$logBodyObj = @{
  level   = 'info'
  message = 'ODVProxy smoke test'
  context = @{
    source = 'Test-ODV-IISProxy.ps1'
    ts     = (Get-Date).ToUniversalTime().ToString('o')
  }
}
$logBodyJson = $logBodyObj | ConvertTo-Json -Depth 4

if (-not (Invoke-Probe -Url $logUrl -Options @{
  method      = 'POST'
  headers     = $logHeaders
  contentType = 'application/json'
  body        = $logBodyJson
} -Label 'system-log')) { $failures++ }

# 2) /userlog/record  (form-encoded)
$userUrl = "${BaseUrl}userlog/record"
$userForm = @{
  reason  = 'proxy-selftest'
  forWhom = 'ODVProxy test'
}

# Build x-www-form-urlencoded safely (avoid `-join` parsing issues)
$kvPairs = New-Object System.Collections.Generic.List[string]
foreach ($k in $userForm.Keys) {
  $encoded = "{0}={1}" -f [Uri]::EscapeDataString([string]$k), [Uri]::EscapeDataString([string]$userForm[$k])
  [void]$kvPairs.Add($encoded)
}
$userBody = [string]::Join('&', $kvPairs)

if (-not (Invoke-Probe -Url $userUrl -Options @{
  method      = 'POST'
  headers     = @{ Origin = $origin }
  contentType = 'application/x-www-form-urlencoded'
  body        = $userBody
} -Label 'user-log')) { $failures++ }

Write-Host ""
if ($failures -gt 0) {
  Write-Err "$failures of 2 requests failed."
  exit 1
}
Write-Info "Done."
exit 0
