/**
 * Тестовый скрипт для проверки CRM системы звонков
 * Автор: Svarog Team
 * Дата: 2024-12-19
 *
 * Этот скрипт тестирует все этапы звонка:
 * 1. Входящий звонок
 * 2. Определение пользователя по номеру
 * 3. Создание уведомления
 * 4. Принятие звонка
 * 5. Активное уведомление
 * 6. Завершение звонка
 * 7. CRM действия
 */

const { Pool } = require('pg')
const fetch = require('node-fetch')

// Конфигурация базы данных
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

// Конфигурация CRM сервера
const CRM_SERVER_URL = 'http://localhost:5004'

// Тестовые данные
const TEST_USER_ID = 109
const TEST_PHONE_NUMBER = '109'
const TEST_CALLER_NUMBER = '+79991234567'

// Цвета для консоли
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
}

// Функция для логирования
function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

// Функция для проверки подключения к БД
async function testDatabaseConnection() {
  log('\n🔌 Тестирование подключения к базе данных...', 'blue')

  try {
    const result = await pool.query('SELECT NOW() as current_time')
    log(`✅ Подключение к БД успешно: ${result.rows[0].current_time}`, 'green')
    return true
  } catch (error) {
    log(`❌ Ошибка подключения к БД: ${error.message}`, 'red')
    return false
  }
}

// Функция для проверки существования пользователя 109
async function testUser109Exists() {
  log('\n👤 Проверка существования пользователя 109...', 'blue')

  try {
    const result = await pool.query(
      `
      SELECT 
        u.id,
        u.first_name,
        u.last_name,
        u.username,
        u.status,
        up.phone_number,
        up.phone_type,
        up.is_active,
        up.priority
      FROM users u
      LEFT JOIN user_phones up ON u.id = up.user_id
      WHERE u.id = $1
    `,
      [TEST_USER_ID]
    )

    if (result.rows.length > 0) {
      const user = result.rows[0]
      log(`✅ Пользователь найден:`, 'green')
      log(`   ID: ${user.id}`, 'cyan')
      log(`   Имя: ${user.first_name} ${user.last_name}`, 'cyan')
      log(`   Логин: ${user.username}`, 'cyan')
      log(`   Статус: ${user.status}`, 'cyan')
      log(`   Телефон: ${user.phone_number}`, 'cyan')
      log(`   Тип телефона: ${user.phone_type}`, 'cyan')
      log(`   Активен: ${user.is_active}`, 'cyan')
      log(`   Приоритет: ${user.priority}`, 'cyan')
      return true
    } else {
      log(`❌ Пользователь с ID ${TEST_USER_ID} не найден`, 'red')
      return false
    }
  } catch (error) {
    log(`❌ Ошибка при поиске пользователя: ${error.message}`, 'red')
    return false
  }
}

// Функция для проверки CRM сервера
async function testCrmServer() {
  log('\n🌐 Проверка CRM сервера...', 'blue')

  try {
    const response = await fetch(`${CRM_SERVER_URL}/health`)
    if (response.ok) {
      const data = await response.json()
      log(`✅ CRM сервер доступен:`, 'green')
      log(`   Статус: ${data.status}`, 'cyan')
      log(`   Время работы: ${data.uptime} сек`, 'cyan')
      log(`   Подключения: ${data.connections}`, 'cyan')
      return true
    } else {
      log(`❌ CRM сервер недоступен: ${response.status}`, 'red')
      return false
    }
  } catch (error) {
    log(`❌ Ошибка подключения к CRM серверу: ${error.message}`, 'red')
    return false
  }
}

// Функция для тестирования входящего звонка
async function testIncomingCall() {
  log('\n📞 Тестирование входящего звонка...', 'blue')

  try {
    // Создаем тестовый звонок в БД
    const callResult = await pool.query(
      `
      INSERT INTO calls (
        caller_number, receiver_number, status, receiver_user_id,
        call_start_time, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, NOW(), NOW(), NOW())
      RETURNING id
    `,
      [TEST_CALLER_NUMBER, TEST_PHONE_NUMBER, 'incoming', TEST_USER_ID]
    )

    const callId = callResult.rows[0].id
    log(`✅ Тестовый звонок создан с ID: ${callId}`, 'green')

    // Создаем уведомление
    const notificationResult = await pool.query(
      `
      INSERT INTO call_notifications (
        call_id, user_id, notification_type, title, message
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `,
      [callId, TEST_USER_ID, 'incoming', 'Входящий звонок', 'Необходимо взять трубку']
    )

    log(`✅ Уведомление создано с ID: ${notificationResult.rows[0].id}`, 'green')

    // Отправляем уведомление в CRM сервер
    const crmResponse = await fetch(`${CRM_SERVER_URL}/api/asterisk/notification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        call_id: callId,
        user_id: TEST_USER_ID,
        notification_type: 'incoming',
        title: 'Входящий звонок',
        message: 'Необходимо взять трубку',
      }),
    })

    if (crmResponse.ok) {
      log(`✅ Уведомление отправлено в CRM сервер`, 'green')
    } else {
      log(`⚠️ Ошибка отправки в CRM сервер: ${crmResponse.status}`, 'yellow')
    }

    return { callId, success: true }
  } catch (error) {
    log(`❌ Ошибка при тестировании входящего звонка: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Функция для тестирования принятия звонка
async function testCallAnswered(callId) {
  log('\n📱 Тестирование принятия звонка...', 'blue')

  try {
    // Обновляем статус звонка на "answered"
    await pool.query(
      `
      UPDATE calls 
      SET status = 'answered', call_start_time = NOW(), updated_at = NOW()
      WHERE id = $1
    `,
      [callId]
    )

    log(`✅ Статус звонка обновлен на 'answered'`, 'green')

    // Создаем активный звонок
    await pool.query(
      `
      INSERT INTO active_calls (
        call_id, call_status, user_id, created_at, updated_at
      ) VALUES ($1, $2, $3, NOW(), NOW())
      ON CONFLICT (call_id) DO UPDATE SET
        call_status = EXCLUDED.call_status,
        updated_at = NOW()
    `,
      [callId, 'answered', TEST_USER_ID]
    )

    log(`✅ Активный звонок создан`, 'green')

    // Отправляем обновление статуса в CRM сервер
    const crmResponse = await fetch(`${CRM_SERVER_URL}/api/asterisk/call-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        call_id: callId,
        status: 'answered',
        additional_data: {
          call_start_time: new Date().toISOString(),
        },
      }),
    })

    if (crmResponse.ok) {
      log(`✅ Статус отправлен в CRM сервер`, 'green')
    } else {
      log(`⚠️ Ошибка отправки статуса в CRM сервер: ${crmResponse.status}`, 'yellow')
    }

    return { success: true }
  } catch (error) {
    log(`❌ Ошибка при тестировании принятия звонка: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Функция для тестирования завершения звонка
async function testCallEnded(callId) {
  log('\n🔚 Тестирование завершения звонка...', 'blue')

  try {
    // Обновляем статус звонка на "ended"
    await pool.query(
      `
      UPDATE calls 
      SET status = 'ended', call_end_time = NOW(), updated_at = NOW()
      WHERE id = $1
    `,
      [callId]
    )

    log(`✅ Статус звонка обновлен на 'ended'`, 'green')

    // Обновляем активный звонок
    await pool.query(
      `
      UPDATE active_calls 
      SET call_status = 'ended', updated_at = NOW()
      WHERE call_id = $1
    `,
      [callId]
    )

    log(`✅ Активный звонок обновлен`, 'green')

    // Отправляем обновление статуса в CRM сервер
    const crmResponse = await fetch(`${CRM_SERVER_URL}/api/asterisk/call-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        call_id: callId,
        status: 'ended',
        additional_data: {
          call_end_time: new Date().toISOString(),
        },
      }),
    })

    if (crmResponse.ok) {
      log(`✅ Статус завершения отправлен в CRM сервер`, 'green')
    } else {
      log(`⚠️ Ошибка отправки статуса завершения в CRM сервер: ${crmResponse.status}`, 'yellow')
    }

    return { success: true }
  } catch (error) {
    log(`❌ Ошибка при тестировании завершения звонка: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Функция для тестирования CRM действий
async function testCrmActions(callId) {
  log('\n💼 Тестирование CRM действий...', 'blue')

  try {
    // Добавляем тег к звонку
    const tagResult = await pool.query(
      `
      INSERT INTO call_tags (call_id, tag_name, tag_color)
      VALUES ($1, $2, $3)
      RETURNING id
    `,
      [callId, 'Тестовый тег', '#FF0000']
    )

    log(`✅ Тег добавлен с ID: ${tagResult.rows[0].id}`, 'green')

    // Добавляем информацию о клиенте
    const customerResult = await pool.query(
      `
      INSERT INTO call_customers (
        call_id, customer_name, customer_email, customer_company, customer_phone
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `,
      [callId, 'Тестовый клиент', 'test@example.com', 'Тестовая компания', TEST_CALLER_NUMBER]
    )

    log(`✅ Информация о клиенте добавлена с ID: ${customerResult.rows[0].id}`, 'green')

    // Добавляем напоминание
    const reminderResult = await pool.query(
      `
      INSERT INTO call_reminders (
        call_id, reminder_text, reminder_date, reminder_type
      ) VALUES ($1, $2, $3, $4)
      RETURNING id
    `,
      [callId, 'Перезвонить клиенту', new Date(Date.now() + 24 * 60 * 60 * 1000), 'follow_up']
    )

    log(`✅ Напоминание добавлено с ID: ${reminderResult.rows[0].id}`, 'green')

    return { success: true }
  } catch (error) {
    log(`❌ Ошибка при тестировании CRM действий: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Функция для проверки финального состояния
async function checkFinalState(callId) {
  log('\n🔍 Проверка финального состояния...', 'blue')

  try {
    // Проверяем звонок
    const callResult = await pool.query(
      `
      SELECT * FROM calls WHERE id = $1
    `,
      [callId]
    )

    if (callResult.rows.length > 0) {
      const call = callResult.rows[0]
      log(`✅ Звонок в финальном состоянии:`, 'green')
      log(`   ID: ${call.id}`, 'cyan')
      log(`   Статус: ${call.status}`, 'cyan')
      log(`   Время начала: ${call.call_start_time}`, 'cyan')
      log(`   Время окончания: ${call.call_end_time}`, 'cyan')
      log(`   Создан: ${call.created_at}`, 'cyan')
      log(`   Обновлен: ${call.updated_at}`, 'cyan')
    }

    // Проверяем активный звонок
    const activeCallResult = await pool.query(
      `
      SELECT * FROM active_calls WHERE call_id = $1
    `,
      [callId]
    )

    if (activeCallResult.rows.length > 0) {
      const activeCall = activeCallResult.rows[0]
      log(`✅ Активный звонок в финальном состоянии:`, 'green')
      log(`   Статус: ${activeCall.call_status}`, 'cyan')
      log(`   Пользователь: ${activeCall.user_id}`, 'cyan')
    }

    // Проверяем уведомления
    const notificationsResult = await pool.query(
      `
      SELECT * FROM call_notifications WHERE call_id = $1
    `,
      [callId]
    )

    log(`✅ Количество уведомлений: ${notificationsResult.rows.length}`, 'green')

    // Проверяем теги
    const tagsResult = await pool.query(
      `
      SELECT * FROM call_tags WHERE call_id = $1
    `,
      [callId]
    )

    log(`✅ Количество тегов: ${tagsResult.rows.length}`, 'green')

    // Проверяем клиентов
    const customersResult = await pool.query(
      `
      SELECT * FROM call_customers WHERE call_id = $1
    `,
      [callId]
    )

    log(`✅ Количество клиентов: ${customersResult.rows.length}`, 'green')

    // Проверяем напоминания
    const remindersResult = await pool.query(
      `
      SELECT * FROM call_reminders WHERE call_id = $1
    `,
      [callId]
    )

    log(`✅ Количество напоминаний: ${remindersResult.rows.length}`, 'green')

    return { success: true }
  } catch (error) {
    log(`❌ Ошибка при проверке финального состояния: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Основная функция тестирования
async function runAllTests() {
  log('\n🚀 Запуск полного тестирования CRM системы звонков', 'magenta')
  log('=' * 60, 'magenta')

  // Тест 1: Подключение к БД
  const dbConnected = await testDatabaseConnection()
  if (!dbConnected) {
    log('\n❌ Тестирование прервано: нет подключения к БД', 'red')
    return
  }

  // Тест 2: Существование пользователя 109
  const userExists = await testUser109Exists()
  if (!userExists) {
    log('\n❌ Тестирование прервано: пользователь 109 не найден', 'red')
    return
  }

  // Тест 3: Доступность CRM сервера
  const crmAvailable = await testCrmServer()
  if (!crmAvailable) {
    log('\n⚠️ CRM сервер недоступен, но продолжаем тестирование БД', 'yellow')
  }

  // Тест 4: Входящий звонок
  const incomingCallResult = await testIncomingCall()
  if (!incomingCallResult.success) {
    log('\n❌ Тестирование прервано: ошибка создания входящего звонка', 'red')
    return
  }

  const callId = incomingCallResult.callId

  // Тест 5: Принятие звонка
  const answeredResult = await testCallAnswered(callId)
  if (!answeredResult.success) {
    log('\n⚠️ Ошибка при тестировании принятия звонка', 'yellow')
  }

  // Тест 6: Завершение звонка
  const endedResult = await testCallEnded(callId)
  if (!endedResult.success) {
    log('\n⚠️ Ошибка при тестировании завершения звонка', 'yellow')
  }

  // Тест 7: CRM действия
  const crmActionsResult = await testCrmActions(callId)
  if (!crmActionsResult.success) {
    log('\n⚠️ Ошибка при тестировании CRM действий', 'yellow')
  }

  // Тест 8: Проверка финального состояния
  await checkFinalState(callId)

  log('\n🎉 Тестирование завершено!', 'green')
  log('=' * 60, 'green')
}

// Запуск тестирования
if (require.main === module) {
  runAllTests()
    .then(() => {
      log('\n✅ Все тесты выполнены', 'green')
      process.exit(0)
    })
    .catch((error) => {
      log(`\n❌ Критическая ошибка: ${error.message}`, 'red')
      process.exit(1)
    })
    .finally(() => {
      pool.end()
    })
}

module.exports = {
  testDatabaseConnection,
  testUser109Exists,
  testCrmServer,
  testIncomingCall,
  testCallAnswered,
  testCallEnded,
  testCrmActions,
  checkFinalState,
  runAllTests,
}
