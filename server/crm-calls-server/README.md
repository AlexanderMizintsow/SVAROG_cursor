# CRM Calls Server

Сервер для управления звонками с интеграцией Asterisk PBX.

## Описание

CRM Calls Server - это Node.js приложение, которое обеспечивает:

- REST API для управления звонками
- WebSocket соединения для уведомлений в реальном времени
- Интеграцию с Asterisk через HTTP API
- Управление клиентами, тегами и напоминаниями
- Статистику и аналитику звонков

## Быстрый старт

### Предварительные требования

- Node.js 16+
- PostgreSQL 12+
- Asterisk PBX

### Установка

1. Клонируйте репозиторий
2. Установите зависимости:

```bash
npm install
```

3. Создайте файл `.env`:

```env
PORT=5004
DB_HOST=localhost
DB_PORT=5432
DB_NAME=Svarog
DB_USER=postgres
DB_PASSWORD=postgres
```

4. Запустите сервер:

```bash
npm start
```

### Docker

```bash
docker build -t crm-calls-server .
docker run -p 5004:5004 crm-calls-server
```

## API Endpoints

### Звонки

- `GET /api/calls/user/:userId` - получение звонков пользователя
- `GET /api/calls/:callId` - получение звонка по ID
- `PUT /api/calls/:callId` - обновление звонка
- `PUT /api/calls/:callId/end` - завершение звонка

### Теги

- `POST /api/calls/:callId/tags` - добавление тега
- `DELETE /api/calls/:callId/tags/:tagId` - удаление тега

### Клиенты

- `PUT /api/calls/:callId/customer` - обновление информации о клиенте

### Напоминания

- `POST /api/calls/:callId/reminders` - создание напоминания

### Уведомления

- `GET /api/notifications/user/:userId` - получение уведомлений пользователя
- `PUT /api/notifications/:notificationId/read` - отметка как прочитанного

### Asterisk интеграция

- `POST /api/asterisk/notification` - получение уведомлений от Asterisk
- `POST /api/asterisk/call-status` - обновление статуса звонка

## WebSocket события

### Клиент -> Сервер

- `user_connect` - подключение пользователя

### Сервер -> Клиент

- `asterisk_call_notification` - уведомление о звонке
- `call_status_update` - обновление статуса
- `call_updated` - обновление данных звонка
- `call_ended` - завершение звонка

## Структура проекта

```
server/crm-calls-server/
├── index.js              # Основной файл сервера
├── package.json          # Зависимости
├── Dockerfile           # Docker конфигурация
└── README.md            # Документация
```

## Конфигурация

### Переменные окружения

| Переменная | Описание | По умолчанию |
|------------|----------|--------------|
| `PORT` | Порт сервера | 5004 |
| `DB_HOST` | Хост базы данных | localhost |
| `DB_PORT` | Порт базы данных | 5432 |
| `DB_NAME` | Имя базы данных | Svarog |
| `DB_USER` | Пользователь БД | postgres |
| `DB_PASSWORD` | Пароль БД | postgres |

### База данных

Сервер автоматически создает необходимые таблицы при первом запуске. Убедитесь, что у пользователя БД есть права на создание таблиц.

## Мониторинг

### Health Check

```bash
curl http://localhost:5004/health
```

### Логи

Сервер выводит подробные логи в консоль:

- 🔌 WebSocket соединения
- 🔔 Уведомления
- 📞 События звонков
- ❌ Ошибки

## Разработка

### Запуск в режиме разработки

```bash
npm run dev
```

### Тестирование

```bash
npm test
```

## Безопасность

- Все API endpoints защищены валидацией входных данных
- WebSocket соединения привязаны к пользователям
- SQL injection защищен через параметризованные запросы

## Поддержка

При возникновении проблем:

1. Проверьте логи сервера
2. Убедитесь, что база данных доступна
3. Проверьте настройки Asterisk
4. Обратитесь к документации

## Лицензия

MIT
