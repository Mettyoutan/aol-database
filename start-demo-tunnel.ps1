<#
.SYNOPSIS
  Menjalankan Backend (port 4000), Frontend production (port 3000), dan Cloudflare Quick Tunnel
  dalam satu perintah untuk keperluan demo.
  Pastikan MySQL di XAMPP sudah dijalankan terlebih dahulu.
#>

$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir 'backend'
$FrontendDir = Join-Path $RootDir 'frontend'

function Test-TcpPort {
  param([string]$HostName = '127.0.0.1', [int]$Port)
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $async = $client.BeginConnect($HostName, $Port, $null, $null)
    $connected = $async.AsyncWaitHandle.WaitOne(800, $false)
    if ($connected -and $client.Connected) {
      $client.EndConnect($async)
      $client.Close()
      return $true
    }
    $client.Close()
    return $false
  } catch {
    return $false
  }
}

function Find-Cloudflared {
  $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }

  $candidates = @(
    "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe",
    "$env:ProgramFiles\cloudflared\cloudflared.exe",
    "$env:LOCALAPPDATA\Microsoft\WinGet\Links\cloudflared.exe"
  )
  foreach ($path in $candidates) {
    if ($path -and (Test-Path $path)) { return $path }
  }
  return $null
}

$cloudflaredExe = Find-Cloudflared
if (-not $cloudflaredExe) {
  Write-Host '[ERROR] cloudflared tidak ditemukan. Install dulu dengan:' -ForegroundColor Red
  Write-Host '  winget install --id Cloudflare.cloudflared' -ForegroundColor Yellow
  exit 1
}

if (-not (Test-TcpPort -Port 3306)) {
  Write-Host '[PERINGATAN] MySQL (port 3306) belum terdeteksi aktif.' -ForegroundColor Yellow
  Write-Host 'Pastikan MySQL di XAMPP sudah di-Start agar login & database berjalan penuh.' -ForegroundColor Yellow
}

$startedProcesses = @()

try {
  if (Test-TcpPort -Port 4000) {
    Write-Host '[OK] Backend sudah aktif di port 4000.' -ForegroundColor Green
  } else {
    if (-not (Test-Path (Join-Path $BackendDir 'dist\index.js'))) {
      Write-Host '[BUILD] Membuild backend...' -ForegroundColor Cyan
      Push-Location $BackendDir
      npm run build
      Pop-Location
    }
    Write-Host '[START] Menjalankan backend (port 4000)...' -ForegroundColor Cyan
    $backendProc = Start-Process -FilePath 'node' `
      -ArgumentList 'dist/index.js' `
      -WorkingDirectory $BackendDir `
      -PassThru `
      -WindowStyle Hidden
    $startedProcesses += $backendProc
  }

  if (Test-TcpPort -Port 3000) {
    Write-Host '[OK] Frontend sudah aktif di port 3000.' -ForegroundColor Green
  } else {
    if (-not (Test-Path (Join-Path $FrontendDir '.next\BUILD_ID'))) {
      Write-Host '[BUILD] Membuild frontend...' -ForegroundColor Cyan
      Push-Location $FrontendDir
      npm run build
      Pop-Location
    }
    Write-Host '[START] Menjalankan frontend production (port 3000)...' -ForegroundColor Cyan
    $frontendProc = Start-Process -FilePath 'cmd.exe' `
      -ArgumentList '/c', 'npm run start' `
      -WorkingDirectory $FrontendDir `
      -PassThru `
      -WindowStyle Hidden
    $startedProcesses += $frontendProc
  }

  Write-Host '[WAIT] Menunggu server lokal siap...' -ForegroundColor Cyan
  $ready = $false
  for ($i = 0; $i -lt 30; $i++) {
    if ((Test-TcpPort -Port 4000) -and (Test-TcpPort -Port 3000)) {
      $ready = $true
      break
    }
    Start-Sleep -Milliseconds 500
  }

  if (-not $ready) {
    Write-Host '[ERROR] Server lokal (port 3000/4000) gagal aktif tepat waktu.' -ForegroundColor Red
    exit 1
  }

  Write-Host ''
  Write-Host '============================================================' -ForegroundColor Green
  Write-Host ' Server lokal aktif:' -ForegroundColor Green
  Write-Host '   Lokal  : http://localhost:3000' -ForegroundColor White
  Write-Host '   API    : http://localhost:3000/api/health (proxy -> :4000)' -ForegroundColor White
  Write-Host ' Membuka Cloudflare Quick Tunnel... (tekan Ctrl+C untuk stop)' -ForegroundColor Green
  Write-Host '============================================================' -ForegroundColor Green
  Write-Host ''

  & $cloudflaredExe tunnel --url http://127.0.0.1:3000
}
finally {
  foreach ($proc in $startedProcesses) {
    if ($proc -and -not $proc.HasExited) {
      Write-Host "[STOP] Menghentikan proses (PID $($proc.Id))..." -ForegroundColor Yellow
      & taskkill /PID $proc.Id /T /F 2>$null | Out-Null
    }
  }
}
