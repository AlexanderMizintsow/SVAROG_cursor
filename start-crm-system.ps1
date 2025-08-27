# PowerShell скрипт для запуска CRM системы звонков
# Автор: Svarog Team
# Дата: 2024-12-19

Write-Host "🚀 Запуск CRM системы звонков..." -ForegroundColor Green

# Проверяем, что PostgreSQL запущен
Write-Host "📊 Проверка PostgreSQL..." -ForegroundColor Yellow
try {
    $pgTest = Invoke-Sqlcmd -Query "SELECT 1" -ErrorAction Stop
    Write-Host "✅ PostgreSQL доступен" -ForegroundColor Green
} catch {
    Write-Host "❌ PostgreSQL не запущен или недоступен" -ForegroundColor Red
    Write-Host "Запустите PostgreSQL и попробуйте снова" -ForegroundColor Yellow
    exit 1
}

# Проверяем, что порт 5004 свободен
Write-Host "🔌 Проверка порта 5004..." -ForegroundColor Yellow
$port5004 = Get-NetTCPConnection -LocalPort 5004 -ErrorAction SilentlyContinue
if ($port5004) {
    Write-Host "⚠️ Порт 5004 уже занят. Останавливаем существующий процесс..." -ForegroundColor Yellow
    Stop-Process -Id $port5004.OwningProcess -Force
    Start-Sleep -Seconds 2
}
Write-Host "✅ Порт 5004 свободен" -ForegroundColor Green

# Проверяем, что порт 5038 свободен
Write-Host "🔌 Проверка порта 5038..." -ForegroundColor Yellow
$port5038 = Get-NetTCPConnection -LocalPort 5038 -ErrorAction SilentlyContinue
if ($port5038) {
    Write-Host "⚠️ Порт 5038 уже занят. Останавливаем существующий процесс..." -ForegroundColor Yellow
    Stop-Process -Id $port5038.OwningProcess -Force
    Start-Sleep -Seconds 2
}
Write-Host "✅ Порт 5038 свободен" -ForegroundColor Green

# Создаем директории для логов
Write-Host "📁 Создание директорий для логов..." -ForegroundColor Yellow
if (!(Test-Path "logs\crm")) { New-Item -ItemType Directory -Path "logs\crm" -Force }
if (!(Test-Path "logs\asterisk")) { New-Item -ItemType Directory -Path "logs\asterisk" -Force }
Write-Host "✅ Директории созданы" -ForegroundColor Green

# Устанавливаем зависимости CRM сервера
Write-Host "📦 Установка зависимостей CRM сервера..." -ForegroundColor Yellow
Set-Location "server\crm-calls-server"
if (!(Test-Path "node_modules")) {
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Ошибка установки зависимостей CRM сервера" -ForegroundColor Red
        exit 1
    }
}
Write-Host "✅ Зависимости CRM сервера установлены" -ForegroundColor Green

# Устанавливаем зависимости Asterisk сервера
Write-Host "📦 Установка зависимостей Asterisk сервера..." -ForegroundColor Yellow
Set-Location "..\asterisk_server"
if (!(Test-Path "node_modules")) {
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Ошибка установки зависимостей Asterisk сервера" -ForegroundColor Red
        exit 1
    }
}
Write-Host "✅ Зависимости Asterisk сервера установлены" -ForegroundColor Green

# Возвращаемся в корневую директорию
Set-Location "..\.."

# Запускаем CRM сервер в фоне
Write-Host "🚀 Запуск CRM сервера..." -ForegroundColor Yellow
Set-Location "server\crm-calls-server"
Start-Process -FilePath "npm" -ArgumentList "start" -RedirectStandardOutput "..\..\logs\crm\server.log" -RedirectStandardError "..\..\logs\crm\server.log" -WindowStyle Hidden
$CRM_PID = Get-Process | Where-Object { $_.ProcessName -eq "node" -and $_.CommandLine -like "*crm-calls-server*" } | Select-Object -First 1 -ExpandProperty Id
Write-Host "✅ CRM сервер запущен (PID: $CRM_PID)" -ForegroundColor Green

# Ждем запуска CRM сервера
Write-Host "⏳ Ожидание запуска CRM сервера..." -ForegroundColor Yellow
Start-Sleep -Seconds 5

# Проверяем, что CRM сервер запустился
try {
    $response = Invoke-WebRequest -Uri "http://localhost:5004/health" -TimeoutSec 10 -ErrorAction Stop
    if ($response.StatusCode -eq 200) {
        Write-Host "✅ CRM сервер успешно запущен" -ForegroundColor Green
    } else {
        throw "Неверный статус ответа"
    }
} catch {
    Write-Host "❌ CRM сервер не запустился" -ForegroundColor Red
    Write-Host "Проверьте логи: logs\crm\server.log" -ForegroundColor Yellow
    exit 1
}

# Возвращаемся в корневую директорию
Set-Location "..\.."

# Запускаем Asterisk сервер в фоне
Write-Host "🚀 Запуск Asterisk сервера..." -ForegroundColor Yellow
Set-Location "server\asterisk_server"
Start-Process -FilePath "npm" -ArgumentList "start" -RedirectStandardOutput "..\..\logs\asterisk\server.log" -RedirectStandardError "..\..\logs\asterisk\server.log" -WindowStyle Hidden
$ASTERISK_PID = Get-Process | Where-Object { $_.ProcessName -eq "node" -and $_.CommandLine -like "*asterisk_server*" } | Select-Object -First 1 -ExpandProperty Id
Write-Host "✅ Asterisk сервер запущен (PID: $ASTERISK_PID)" -ForegroundColor Green

# Возвращаемся в корневую директорию
Set-Location "..\.."

# Ждем запуска Asterisk сервера
Write-Host "⏳ Ожидание запуска Asterisk сервера..." -ForegroundColor Yellow
Start-Sleep -Seconds 5

# Проверяем статус серверов
Write-Host "📊 Проверка статуса серверов..." -ForegroundColor Yellow

try {
    $crmResponse = Invoke-WebRequest -Uri "http://localhost:5004/health" -TimeoutSec 5 -ErrorAction Stop
    if ($crmResponse.StatusCode -eq 200) {
        Write-Host "✅ CRM сервер работает (http://localhost:5004)" -ForegroundColor Green
    } else {
        Write-Host "❌ CRM сервер не отвечает" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ CRM сервер не отвечает" -ForegroundColor Red
}

$port5038Check = Get-NetTCPConnection -LocalPort 5038 -ErrorAction SilentlyContinue
if ($port5038Check) {
    Write-Host "✅ Asterisk сервер работает (порт 5038)" -ForegroundColor Green
} else {
    Write-Host "❌ Asterisk сервер не отвечает" -ForegroundColor Red
}

# Создаем файл с PID процессов для остановки
$CRM_PID | Out-File -FilePath ".crm-calls-server.pid" -Encoding ASCII
$ASTERISK_PID | Out-File -FilePath ".asterisk-server.pid" -Encoding ASCII

Write-Host ""
Write-Host "🎉 CRM система звонков успешно запущена!" -ForegroundColor Green
Write-Host ""
Write-Host "📱 CRM сервер: http://localhost:5004" -ForegroundColor Cyan
Write-Host "🔌 Asterisk сервер: порт 5038" -ForegroundColor Cyan
Write-Host "📊 Логи CRM: logs\crm\server.log" -ForegroundColor Cyan
Write-Host "📊 Логи Asterisk: logs\asterisk\server.log" -ForegroundColor Cyan
Write-Host ""
Write-Host "Для остановки системы выполните: .\stop-crm-system.ps1" -ForegroundColor Yellow
Write-Host "Для просмотра логов: Get-Content logs\crm\server.log -Wait" -ForegroundColor Yellow
Write-Host ""
Write-Host "🚀 Система готова к работе!" -ForegroundColor Green
