# Overlay Studio 停止器 —— 只按 5177 端口、只杀 node 进程
$ErrorActionPreference = 'SilentlyContinue'

$listeners = Get-NetTCPConnection -LocalPort 5177 -State Listen -ErrorAction Ignore |
    Where-Object { (Get-Process -Id $_.OwningProcess -ErrorAction Ignore).ProcessName -eq 'node' } |
    Select-Object -ExpandProperty OwningProcess -Unique

if (-not $listeners) {
    Write-Host ''
    Write-Host 'ℹ️  没有发现在 5177 端口运行的 Overlay Studio，无需停止。' -ForegroundColor Yellow
    exit 0
}

foreach ($procId in $listeners) {
    $p = Get-Process -Id $procId
    if ($p) {
        Stop-Process -Id $procId -Force
        Write-Host ''
        Write-Host ("🛑 已停止服务器进程 PID {0}" -f $procId) -ForegroundColor Green
    }
}

Write-Host ''
Write-Host '✅ 完成。浏览器刷新 http://localhost:5177/ 显示无法访问，即为已彻底停止。' -ForegroundColor Green
