# 운영 서버 관리자 API 호출 (토큰은 이 PC의 Windows 계정으로 암호화된 파일에서 읽음)
# 사용법:  .\scripts\admin.ps1 sync      # 즉시 수집 + 매칭
#          .\scripts\admin.ps1 logs      # 최근 수집 기록
#          .\scripts\admin.ps1 recompute # 매칭만 다시 계산
param([ValidateSet('sync', 'logs', 'recompute')][string]$Action = 'logs')

$tokenFile = Join-Path $env:USERPROFILE '.gov-support\admin-token.enc'
if (-not (Test-Path $tokenFile)) { Write-Error "토큰 파일이 없습니다: $tokenFile"; exit 1 }
$secure = Get-Content $tokenFile | ConvertTo-SecureString
$token = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

$base = 'https://gov-support-api.developjun0328.workers.dev/api/admin'
$headers = @{ 'X-Admin-Token' = $token }
switch ($Action) {
  'sync'      { $r = Invoke-RestMethod -Method Post -Uri "$base/sync" -Headers $headers -TimeoutSec 180 }
  'recompute' { $r = Invoke-RestMethod -Method Post -Uri "$base/recompute" -Headers $headers -TimeoutSec 180 }
  'logs'      { $r = (Invoke-RestMethod -Uri "$base/sync-logs" -Headers $headers).items | Select-Object -First 10 }
}
$r | ConvertTo-Json -Depth 5
