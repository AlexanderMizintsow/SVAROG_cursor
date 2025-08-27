#!/bin/bash

# Скрипт для остановки CRM системы звонков
# Автор: Svarog Team
# Дата: 2024-12-19

echo "🛑 Остановка CRM системы звонков..."

# Останавливаем CRM сервер
if [ -f ".crm-calls-server.pid" ]; then
    CRM_PID=$(cat .crm-calls-server.pid)
    if kill -0 $CRM_PID 2>/dev/null; then
        echo "🛑 Остановка CRM сервера (PID: $CRM_PID)..."
        kill $CRM_PID
        sleep 2
        
        # Принудительно останавливаем, если не остановился
        if kill -0 $CRM_PID 2>/dev/null; then
            echo "⚠️ Принудительная остановка CRM сервера..."
            kill -9 $CRM_PID
        fi
        echo "✅ CRM сервер остановлен"
    else
        echo "ℹ️ CRM сервер уже остановлен"
    fi
    rm -f .crm-calls-server.pid
else
    echo "ℹ️ PID файл CRM сервера не найден"
fi

# Останавливаем Asterisk сервер
if [ -f ".asterisk-server.pid" ]; then
    ASTERISK_PID=$(cat .asterisk-server.pid)
    if kill -0 $ASTERISK_PID 2>/dev/null; then
        echo "🛑 Остановка Asterisk сервера (PID: $ASTERISK_PID)..."
        kill $ASTERISK_PID
        sleep 2
        
        # Принудительно останавливаем, если не остановился
        if kill -0 $ASTERISK_PID 2>/dev/null; then
            echo "⚠️ Принудительная остановка Asterisk сервера..."
            kill -9 $ASTERISK_PID
        fi
        echo "✅ Asterisk сервер остановлен"
    else
        echo "ℹ️ Asterisk сервер уже остановлен"
    fi
    rm -f .asterisk-server.pid
else
    echo "ℹ️ PID файл Asterisk сервера не найден"
fi

# Проверяем, что порты освобождены
echo "🔌 Проверка освобождения портов..."

if lsof -Pi :5004 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "⚠️ Порт 5004 все еще занят. Принудительно освобождаем..."
    lsof -ti:5004 | xargs kill -9
    sleep 1
fi

if lsof -Pi :5038 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "⚠️ Порт 5038 все еще занят. Принудительно освобождаем..."
    lsof -ti:5038 | xargs kill -9
    sleep 1
fi

# Финальная проверка
if ! lsof -Pi :5004 -sTCP:LISTEN -t >/dev/null 2>&1 && ! lsof -Pi :5038 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "✅ Все порты освобождены"
else
    echo "⚠️ Некоторые порты все еще заняты"
fi

echo ""
echo "🎉 CRM система звонков остановлена!"
echo ""
echo "Для запуска системы выполните: ./start-crm-system.sh"
