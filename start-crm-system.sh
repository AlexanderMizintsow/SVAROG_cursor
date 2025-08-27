#!/bin/bash

# Скрипт для запуска CRM системы звонков
# Автор: Svarog Team
# Дата: 2024-12-19

echo "🚀 Запуск CRM системы звонков..."

# Проверяем, что PostgreSQL запущен
echo "📊 Проверка PostgreSQL..."
if ! pg_isready -U postgres -d Svarog > /dev/null 2>&1; then
    echo "❌ PostgreSQL не запущен или недоступен"
    echo "Запустите PostgreSQL и попробуйте снова"
    exit 1
fi
echo "✅ PostgreSQL доступен"

# Проверяем, что порт 5004 свободен
echo "🔌 Проверка порта 5004..."
if lsof -Pi :5004 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "⚠️ Порт 5004 уже занят. Останавливаем существующий процесс..."
    lsof -ti:5004 | xargs kill -9
    sleep 2
fi
echo "✅ Порт 5004 свободен"

# Проверяем, что порт 5038 свободен
echo "🔌 Проверка порта 5038..."
if lsof -Pi :5038 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "⚠️ Порт 5038 уже занят. Останавливаем существующий процесс..."
    lsof -ti:5038 | xargs kill -9
    sleep 2
fi
echo "✅ Порт 5038 свободен"

# Создаем директории для логов
echo "📁 Создание директорий для логов..."
mkdir -p logs/crm logs/asterisk
echo "✅ Директории созданы"

# Устанавливаем зависимости CRM сервера
echo "📦 Установка зависимостей CRM сервера..."
cd server/crm-calls-server
if [ ! -d "node_modules" ]; then
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Ошибка установки зависимостей CRM сервера"
        exit 1
    fi
fi
echo "✅ Зависимости CRM сервера установлены"

# Устанавливаем зависимости Asterisk сервера
echo "📦 Установка зависимостей Asterisk сервера..."
cd ../asterisk_server
if [ ! -d "node_modules" ]; then
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ Ошибка установки зависимостей Asterisk сервера"
        exit 1
    fi
fi
echo "✅ Зависимости Asterisk сервера установлены"

# Возвращаемся в корневую директорию
cd ../..

# Запускаем CRM сервер в фоне
echo "🚀 Запуск CRM сервера..."
cd server/crm-calls-server
nohup npm start > ../../logs/crm/server.log 2>&1 &
CRM_PID=$!
echo "✅ CRM сервер запущен (PID: $CRM_PID)"

# Ждем запуска CRM сервера
echo "⏳ Ожидание запуска CRM сервера..."
sleep 5

# Проверяем, что CRM сервер запустился
if ! curl -s http://localhost:5004/health > /dev/null; then
    echo "❌ CRM сервер не запустился"
    echo "Проверьте логи: logs/crm/server.log"
    exit 1
fi
echo "✅ CRM сервер успешно запущен"

# Возвращаемся в корневую директорию
cd ../..

# Запускаем Asterisk сервер в фоне
echo "🚀 Запуск Asterisk сервера..."
cd server/asterisk_server
nohup npm start > ../../logs/asterisk/server.log 2>&1 &
ASTERISK_PID=$!
echo "✅ Asterisk сервер запущен (PID: $ASTERISK_PID)"

# Возвращаемся в корневую директорию
cd ../..

# Ждем запуска Asterisk сервера
echo "⏳ Ожидание запуска Asterisk сервера..."
sleep 5

# Проверяем статус серверов
echo "📊 Проверка статуса серверов..."

if curl -s http://localhost:5004/health > /dev/null; then
    echo "✅ CRM сервер работает (http://localhost:5004)"
else
    echo "❌ CRM сервер не отвечает"
fi

if lsof -Pi :5038 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "✅ Asterisk сервер работает (порт 5038)"
else
    echo "❌ Asterisk сервер не отвечает"
fi

# Создаем файл с PID процессов для остановки
echo "$CRM_PID" > .crm-calls-server.pid
echo "$ASTERISK_PID" > .asterisk-server.pid

echo ""
echo "🎉 CRM система звонков успешно запущена!"
echo ""
echo "📱 CRM сервер: http://localhost:5004"
echo "🔌 Asterisk сервер: порт 5038"
echo "📊 Логи CRM: logs/crm/server.log"
echo "📊 Логи Asterisk: logs/asterisk/server.log"
echo ""
echo "Для остановки системы выполните: ./stop-crm-system.sh"
echo "Для просмотра логов: tail -f logs/crm/server.log"
echo ""
echo "🚀 Система готова к работе!"
