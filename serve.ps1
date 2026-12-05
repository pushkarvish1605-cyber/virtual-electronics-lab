$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$port = if ($env:PORT) { [int]$env:PORT } else { 8765 }
$prefix = "http://127.0.0.1:$port/"

$logOut = Join-Path $root 'serve.out.log'
$logErr = Join-Path $root 'serve.err.log'
$dataDir = Join-Path $root 'data'
$progressFile = Join-Path $dataDir 'state-progress.json'
$circuitsFile = Join-Path $dataDir 'state-circuits.json'
$flowchartsDir = Join-Path $root 'assets\flowcharts'

$startTime = [DateTime]::UtcNow
$script:reqCount = 0
$script:recentLogs = New-Object 'System.Collections.Generic.List[string]'

function Write-Log([string]$msg, [bool]$isErr = $false) {
  $ts = [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ')
  $line = "[$ts] $msg"
  $script:recentLogs.Add($line)
  if ($script:recentLogs.Count -gt 60) { $script:recentLogs.RemoveAt(0) }
  $target = if ($isErr) { $logErr } else { $logOut }
  try {
    if ((Test-Path -LiteralPath $target) -and ((Get-Item -LiteralPath $target).Length -gt 524288)) {
      Move-Item -Force -LiteralPath $target -Destination "$target.1"
    }
    [System.IO.File]::AppendAllText($target, "$line`r`n", [System.Text.Encoding]::UTF8)
  } catch { }
}

function Send-Json($ctx, [int]$statusCode, $obj) {
  $json = $obj | ConvertTo-Json -Depth 12 -Compress
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  $ctx.Response.StatusCode = $statusCode
  $ctx.Response.ContentType = 'application/json; charset=utf-8'
  $ctx.Response.Headers['Cache-Control'] = 'no-store'
  $ctx.Response.Headers['X-Content-Type-Options'] = 'nosniff'
  $ctx.Response.ContentLength64 = $bytes.Length
  if ($ctx.Request.HttpMethod -ne 'HEAD') {
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  }
  $ctx.Response.Close()
}

function Read-JsonBody($ctx, [int]$maxBytes = 524288) {
  $len = $ctx.Request.ContentLength64
  if ($len -gt $maxBytes) { throw [System.InvalidOperationException]::new("Payload too large ($len bytes)") }
  $sr = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
  $raw = $sr.ReadToEnd()
  $sr.Dispose()
  if ([System.Text.Encoding]::UTF8.GetByteCount($raw) -gt $maxBytes) {
    throw [System.InvalidOperationException]::new("Payload exceeds byte cap")
  }
  return $raw
}

$mimeTypes = @{
  '.html'  = 'text/html; charset=utf-8'
  '.css'   = 'text/css; charset=utf-8'
  '.js'    = 'application/javascript; charset=utf-8'
  '.mjs'   = 'application/javascript; charset=utf-8'
  '.json'  = 'application/json; charset=utf-8'
  '.pdf'   = 'application/pdf'
  '.svg'   = 'image/svg+xml'
  '.png'   = 'image/png'
  '.jpg'   = 'image/jpeg'
  '.jpeg'  = 'image/jpeg'
  '.webp'  = 'image/webp'
  '.ico'   = 'image/x-icon'
  '.woff2' = 'font/woff2'
  '.wasm'  = 'application/wasm'
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
try {
  $listener.Start()
} catch {
  Write-Log "FATAL listener start failure on ${prefix}: $($_.Exception.Message)" $true
  throw
}

Write-Output "CircuitLab Studio backend listening on $prefix (PID $PID)"
Write-Log "START CircuitLab Studio backend on $prefix PID=$PID"

try {
  while ($listener.IsListening) {
    $ctx = $null
    try {
      $ctx = $listener.GetContext()
      $script:reqCount++
      $method = $ctx.Request.HttpMethod.ToUpperInvariant()
      $reqPath = $ctx.Request.Url.AbsolutePath

      if ($reqPath -eq '/api/health') {
        $pdfCount = if (Test-Path -LiteralPath $flowchartsDir) {
          (Get-ChildItem -LiteralPath $flowchartsDir -Filter '*.pdf').Count
        } else { 0 }
        Send-Json $ctx 200 @{
          ok             = $true
          service        = 'circuitlab-studio'
          version        = '2.1.0'
          pid            = $PID
          port           = $port
          uptimeSec      = [Math]::Round(([DateTime]::UtcNow - $startTime).TotalSeconds, 1)
          requestsServed = $script:reqCount
          flowchartsPdfs = $pdfCount
          timestamp      = [DateTime]::UtcNow.ToString('o')
        }
        continue
      }

      if ($reqPath -eq '/api/logs') {
        Send-Json $ctx 200 @{ ok = $true; logs = $script:recentLogs.ToArray() }
        continue
      }

      if ($reqPath -eq '/api/flowcharts') {
        $items = @()
        if (Test-Path -LiteralPath $flowchartsDir) {
          Get-ChildItem -LiteralPath $flowchartsDir -Filter '*.pdf' | ForEach-Object {
            $items += @{ file = $_.Name; url = "/assets/flowcharts/$($_.Name)"; sizeBytes = $_.Length }
          }
        }
        Send-Json $ctx 200 @{ ok = $true; files = $items }
        continue
      }

      if ($reqPath -eq '/api/progress') {
        if ($method -eq 'GET') {
          if (Test-Path -LiteralPath $progressFile) {
            $txt = [System.IO.File]::ReadAllText($progressFile, [System.Text.Encoding]::UTF8)
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($txt)
            $ctx.Response.StatusCode = 200
            $ctx.Response.ContentType = 'application/json; charset=utf-8'
            $ctx.Response.Headers['Cache-Control'] = 'no-store'
            $ctx.Response.ContentLength64 = $bytes.Length
            $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
            $ctx.Response.Close()
          } else {
            Send-Json $ctx 200 @{ empty = $true }
          }
          continue
        } elseif ($method -eq 'POST') {
          $body = Read-JsonBody $ctx
          $null = $body | ConvertFrom-Json
          $tmp = "$progressFile.tmp"
          [System.IO.File]::WriteAllText($tmp, $body, [System.Text.Encoding]::UTF8)
          Move-Item -Force -LiteralPath $tmp -Destination $progressFile
          Write-Log "POST /api/progress saved ($([System.Text.Encoding]::UTF8.GetByteCount($body)) bytes)"
          Send-Json $ctx 200 @{ ok = $true; savedAt = [DateTime]::UtcNow.ToString('o') }
          continue
        }
      }

      if ($reqPath -eq '/api/circuits') {
        if ($method -eq 'GET') {
          if (Test-Path -LiteralPath $circuitsFile) {
            $txt = [System.IO.File]::ReadAllText($circuitsFile, [System.Text.Encoding]::UTF8)
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($txt)
            $ctx.Response.StatusCode = 200
            $ctx.Response.ContentType = 'application/json; charset=utf-8'
            $ctx.Response.Headers['Cache-Control'] = 'no-store'
            $ctx.Response.ContentLength64 = $bytes.Length
            $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
            $ctx.Response.Close()
          } else {
            Send-Json $ctx 200 @{ projects = @(); empty = $true }
          }
          continue
        } elseif ($method -eq 'POST') {
          $body = Read-JsonBody $ctx
          $null = $body | ConvertFrom-Json
          $tmp = "$circuitsFile.tmp"
          [System.IO.File]::WriteAllText($tmp, $body, [System.Text.Encoding]::UTF8)
          Move-Item -Force -LiteralPath $tmp -Destination $circuitsFile
          Write-Log "POST /api/circuits saved ($([System.Text.Encoding]::UTF8.GetByteCount($body)) bytes)"
          Send-Json $ctx 200 @{ ok = $true; savedAt = [DateTime]::UtcNow.ToString('o') }
          continue
        }
      }

      if ($method -ne 'GET' -and $method -ne 'HEAD') {
        Send-Json $ctx 405 @{ ok = $false; error = 'Method not allowed' }
        continue
      }

      if ($reqPath -eq '/') { $reqPath = '/index.html' }
      $decoded = [Uri]::UnescapeDataString($reqPath).TrimStart('/').Replace('/', '\')
      $full = [System.IO.Path]::GetFullPath((Join-Path $root $decoded))
      $rootPrefix = $root.TrimEnd('\') + '\'
      if (-not $full.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-Json $ctx 403 @{ ok = $false; error = 'Forbidden path' }
        continue
      }
      if ($full -match 'state-(progress|circuits)\.json' -or $full -match '\.log$') {
        Send-Json $ctx 403 @{ ok = $false; error = 'Protected backend artifact' }
        continue
      }
      if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
        Send-Json $ctx 404 @{ ok = $false; error = "Not found: $reqPath" }
        continue
      }

      $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
      $ctx.Response.StatusCode = 200
      $ctx.Response.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
      $ctx.Response.Headers['X-Content-Type-Options'] = 'nosniff'
      $ctx.Response.Headers['Referrer-Policy'] = 'no-referrer'
      if ($ext -in @('.pdf', '.png', '.jpg', '.jpeg', '.webp', '.woff2')) {
        $ctx.Response.Headers['Cache-Control'] = 'public, max-age=3600'
      } else {
        $ctx.Response.Headers['Cache-Control'] = 'no-store'
      }
      if ($ctx.Request.QueryString['download'] -eq '1') {
        $fname = [System.IO.Path]::GetFileName($full)
        $ctx.Response.Headers['Content-Disposition'] = "attachment; filename=`"$fname`""
      }

      $bytes = [System.IO.File]::ReadAllBytes($full)
      $ctx.Response.ContentLength64 = $bytes.Length
      if ($method -ne 'HEAD') {
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      }
      $ctx.Response.Close()
    } catch [System.Net.HttpListenerException] {
      Write-Log "Client socket closed cleanly: $($_.Exception.Message)" $false
      try { if ($ctx) { $ctx.Response.Abort() } } catch { }
    } catch {
      Write-Log "Request error [$reqPath]: $($_.Exception.Message)" $true
      try { if ($ctx) { Send-Json $ctx 500 @{ ok = $false; error = 'Internal backend error' } } } catch { }
    }
  }
} finally {
  Write-Log 'STOP CircuitLab Studio backend'
  try { $listener.Stop() } catch { }
}
