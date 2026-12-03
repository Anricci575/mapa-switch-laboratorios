param(
  [string]$ApiUrl = "https://mapa-switch-laboratorios.vercel.app/api/state",
  [string]$TargetJson = "\\192.168.5.137\www\html\switch\js\mapa-visual-switch-laboratorios.json",
  [int]$IntervalSeconds = 5,
  [switch]$Once
)

$ErrorActionPreference = "Stop"

function Get-StringHash([string]$Text) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Text)
    return ([System.BitConverter]::ToString($sha.ComputeHash($bytes))).Replace("-", "")
  } finally {
    $sha.Dispose()
  }
}

$lastHash = ""
if (Test-Path $TargetJson) {
  try {
    $existing = Get-Content -Path $TargetJson -Raw -Encoding UTF8
    $lastHash = Get-StringHash $existing
  } catch {}
}

Write-Host "[SYNC] Iniciando sincronizacion en tiempo real desde $ApiUrl" -ForegroundColor Cyan
Write-Host "[SYNC] Archivo destino: $TargetJson (cada ${IntervalSeconds}s)" -ForegroundColor Cyan

while ($true) {
  try {
    $url = "${ApiUrl}?t=$([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())"
    $resp = Invoke-RestMethod -Uri $url -Method Get -TimeoutSec 15 -Headers @{ "Cache-Control" = "no-cache" }
    $data = if ($null -ne $resp.data) { $resp.data } else { $resp }

    if ($null -ne $data -and $null -ne $data.ports -and $data.ports.Count -eq 52) {
      $jsonText = ($data | ConvertTo-Json -Depth 20) + "`n"
      $newHash = Get-StringHash $jsonText

      if ($newHash -ne $lastHash) {
        $dir = Split-Path -Parent $TargetJson
        if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
        $tmpFile = "$TargetJson.tmp"
        [System.IO.File]::WriteAllText($tmpFile, $jsonText, (New-Object System.Text.UTF8Encoding($false)))
        Move-Item -Path $tmpFile -Destination $TargetJson -Force
        $lastHash = $newHash
        $cableCount = if ($null -ne $data.cables) { $data.cables.Count } else { 0 }
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Actualizado ($cableCount cables) -> $TargetJson" -ForegroundColor Green
      } elseif ($Once) {
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Sin cambios (ya estaba al dia)." -ForegroundColor Gray
      }
    } else {
      Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Respuesta sin estructura valida de 52 puertos." -ForegroundColor Yellow
    }
  } catch {
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Error consultando Vercel: $($_.Exception.Message)" -ForegroundColor Red
  }

  if ($Once) { break }
  Start-Sleep -Seconds $IntervalSeconds
}
