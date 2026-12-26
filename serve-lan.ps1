param(
  [int]$Port = 8765
)

$root = $PSScriptRoot
if ([string]::IsNullOrEmpty($root)) { $root = 'c:\Gemini antigavity projects\daemonheim' }
$rootFull = [IO.Path]::GetFullPath($root)

$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.ico'  = 'image/x-icon'
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
$listener.Start()

$lanIps = (ipconfig | Select-String 'IPv4') | ForEach-Object {
  if ($_ -match ':\s*(\d+\.\d+\.\d+\.\d+)') { $Matches[1] }
} | Where-Object { $_ -notlike '127.*' }

Write-Output "=========================================="
Write-Output " Daemonheim Delve LAN Server Running!"
Write-Output " PC:    http://localhost:$Port/"
foreach ($ip in $lanIps) {
  Write-Output " Phone: http://${ip}:$Port/"
}
Write-Output "=========================================="

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 3000
      $client.SendTimeout = 5000
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [Text.Encoding]::ASCII, $false, 1024, $true)
      $reqLine = $reader.ReadLine()
      if ([string]::IsNullOrEmpty($reqLine)) { continue }
      # Drain request headers
      while ($true) {
        $line = $reader.ReadLine()
        if ([string]::IsNullOrEmpty($line)) { break }
      }

      $parts = $reqLine.Split(' ')
      $rawPath = if ($parts.Length -ge 2) { $parts[1] } else { '/' }
      $cleanPath = ($rawPath -split '\?')[0]
      $cleanPath = [Uri]::UnescapeDataString($cleanPath).TrimStart('/')
      if ([string]::IsNullOrEmpty($cleanPath)) { $cleanPath = 'index.html' }

      $target = [IO.Path]::GetFullPath((Join-Path $rootFull ($cleanPath -replace '/', '\')))
      if ((Test-Path $target -PathType Leaf) -and $target.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase)) {
        $ext = [IO.Path]::GetExtension($target).ToLowerInvariant()
        $ctype = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
        $body = [IO.File]::ReadAllBytes($target)
        $header = "HTTP/1.1 200 OK`r`nContent-Type: $ctype`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
        $hBytes = [Text.Encoding]::ASCII.GetBytes($header)
        $stream.Write($hBytes, 0, $hBytes.Length)
        $stream.Write($body, 0, $body.Length)
      } else {
        $body = [Text.Encoding]::UTF8.GetBytes('404 Not Found')
        $header = "HTTP/1.1 404 Not Found`r`nContent-Type: text/plain`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
        $hBytes = [Text.Encoding]::ASCII.GetBytes($header)
        $stream.Write($hBytes, 0, $hBytes.Length)
        $stream.Write($body, 0, $body.Length)
      }
      $stream.Flush()
    } catch {
      # Ignore client disconnects/timeouts
    } finally {
      $client.Close()
    }
  }
} finally {
  $listener.Stop()
}
