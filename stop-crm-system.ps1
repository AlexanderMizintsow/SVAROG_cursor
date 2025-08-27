# PowerShell скрипт для остановки CRM системы звонков
# Автор: Svarog Team
# Дата: 2024-12-19

Write-Host "🛑 Остановка CRM системы звонков..." -ForegroundColor Red

# Останавливаем CRM сервер
if (Test-Path ".crm-calls-server.pid") {
    $CRM_PID = Get-Content ".crm-calls-server.pid"
    if (Get-Process -Id $CRM_PID -ErrorAction SilentlyContinue) {
        Write-Host "🛑 Остановка CRM сервера (PID: $CRM_PID)..." -ForegroundColor Yellow
        Stop-Process -Id $CRM_PID -Force
        Start-Sleep -Seconds 2
        
        # Принудительно останавливаем, если не остановился
        if (Get-Process -Id $CRM_PID -ErrorAction SilentlyContinue) {
            Write-Host "⚠️ Принудительная остановка CRM сервера..." -ForegroundColor Yellow
            Stop-Process -Id $CRM_PID -Force
        }
        Write-Host "✅ CRM сервер остановлен" -ForegroundColor Green
    } else {
        Write-Host "ℹ️ CRM сервер уже остановлен" -ForegroundColor Cyan
    }
    Remove-Item ".crm-calls-server.pid" -Force
} else {
    Write-Host "ℹ️ PID файл CRM сервера не найден" -ForegroundColor Cyan
}

# Останавливаем Asterisk сервер
if (Test-Path ".asterisk-server.pid") {
    $ASTERISK_PID = Get-Content ".asterisk-server.pid"
    if (Get-Process -Id $ASTERISK_PID -ErrorAction SilentlyContinue) {
        Write-Host "🛑 Остановка Asterisk сервера (PID: $ASTERISK_PID)..." -ForegroundColor Yellow
        Stop-Process -Id $ASTERISK_PID -Force
        Start-Sleep -Seconds 2
        
        # Принудительно останавливаем, если не остановился
        if (Get-Process -Id $ASTERISK_PID -ErrorAction SilentlyContinue) {
            Write-Host "⚠️ Принудительная остановка Asterisk сервера..." -ForegroundColor Yellow
            Stop-Process -Id $ASTERISK_PID -Force
        }
        Write-Host "✅ Asterisk сервер остановлен" -ForegroundColor Green
    } else {
        Write-Host "ℹ️ Asterisk сервер уже остановлен" -ForegroundColor Cyan
    }
    Remove-Item ".asterisk-server.pid" -Force
} else {
    Write-Host "ℹ️ PID файл Asterisk сервера не найден" -ForegroundColor Cyan
}

# Проверяем, что порты освобождены
Write-Host "🔌 Проверка освобождения портов..." -ForegroundColor Yellow

$port5004 = Get-NetTCPConnection -LocalPort 5004 -ErrorAction SilentlyContinue
if ($port5004) {
    Write-Host "⚠️ Порт 5004 все еще занят. Принудительно освобождаем..." -ForegroundColor Yellow
    Stop-Process -Id $port5004.OwningProcess -Force
    Start-Sleep -Seconds 1
}

$port5038 = Get-NetTCPConnection -LocalPort 5038 -ErrorAction SilentlyContinue
if ($port5038) {
    Write-Host "⚠️ Порт 5038 все еще занят. Принудительно освобождаем..." -ForegroundColor Yellow
    Stop-Process -Id $port5038.OwningProcess -Force
    Start-Sleep -Seconds 1
}

# Финальная проверка
$finalPort5004 = Get-NetTCPConnection -LocalPort 5004 -ErrorAction SilentlyContinue
$finalPort5038 = Get-NetTCPConnection -LocalPort 5038 -ErrorAction SilentlyContinue

if (!$finalPort5004 -and !$finalPort5038) {
    Write-Host "✅ Все порты освобождены" -ForegroundColor Green
} else {
    Write-Host "⚠️ Некоторые порты все еще заняты" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "🎉 CRM система звонков остановлена!" -ForegroundColor Green
Write-Host ""
Write-Host "Для запуска системы выполните: .\start-crm-system.ps1" -ForegroundColor Yellow
