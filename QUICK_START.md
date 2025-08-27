# 🚀 Быстрый запуск CRM системы звонков

## 📋 Предварительные требования

- ✅ PostgreSQL запущен и доступен
- ✅ Node.js 16+ установлен
- ✅ Asterisk PBX настроен и работает

## 🚀 Запуск системы

### Windows (PowerShell)

```powershell
# Запуск системы
.\start-crm-system.ps1

# Остановка системы
.\stop-crm-system.ps1
```

### Linux/Mac (Bash)

```bash
# Сделать скрипты исполняемыми
chmod +x start-crm-system.sh stop-crm-system.sh

# Запуск системы
./start-crm-system.sh

# Остановка системы
./stop-crm-system.sh
```

## 🔧 Ручной запуск

### 1. Создание таблиц БД

```bash
psql -U postgres -d Svarog -f db/crm_calls_system.sql
```

### 2. Запуск CRM сервера

```bash
cd server/crm-calls-server
npm install
npm start
```

### 3. Запуск Asterisk сервера

```bash
cd server/asterisk_server
npm install
npm start
```

## 🌐 Проверка работы

### CRM сервер

```bash
curl http://localhost:5004/health
```

### Asterisk сервер

```bash
# Проверка порта 5038
netstat -an | grep 5038
```

## 📊 Логи

- **CRM сервер**: `logs/crm/server.log`
- **Asterisk сервер**: `logs/asterisk/server.log`

## 🔍 Устранение неполадок

### Порт 5004 занят

```bash
# Windows
netstat -ano | findstr :5004
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:5004 | xargs kill -9
```

### Порт 5038 занят

```bash
# Windows
netstat -ano | findstr :5038
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:5038 | xargs kill -9
```

## 📱 Тестирование

1. Откройте браузер: `http://localhost:5004/health`
2. В клиентском приложении нажмите "Тест звонка"
3. Проверьте логи на наличие ошибок

## 🆘 Поддержка

При проблемах:

1. Проверьте логи серверов
2. Убедитесь, что PostgreSQL доступен
3. Проверьте настройки Asterisk
4. Обратитесь к полной документации: `CRM_CALLS_SETUP.md`

---

**🎉 Система готова к работе!**
