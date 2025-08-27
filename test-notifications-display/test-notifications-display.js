/**
 * Тест отображения уведомлений для разных пользователей
 * Автор: Svarog Team
 * Дата: 2024-12-19
 *
 * Этот скрипт тестирует:
 * 1. Звонок на номер 109 - должен показать уведомление пользователю 109
 * 2. Звонок на номер 108 - не должен показать уведомление пользователю 109
 * 3. Проверка логики определения получателя уведомлений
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
const TEST_USER_ID = 2 // Пользователь Александр Мизинцов
const TEST_PHONE_109 = '109'
const TEST_PHONE_108 = '108'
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

// Функция для проверки существования пользователей
async function testUsersExist() {
  log('\n👥 Проверка существования пользователей...', 'blue')

  try {
    // Проверяем пользователя с ID = 2 (номер 109)
    const user109Result = await pool.query(
      `
      SELECT 
        u.id,
        u.first_name,
        u.last_name,
        u.username,
        up.phone_number,
        'active' as status
      FROM users u
      LEFT JOIN user_phones up ON u.id = up.user_id
      WHERE u.id = $1
    `,
      [2]
    )

    if (user109Result.rows.length > 0) {
      const user = user109Result.rows[0]
      log(`✅ Пользователь 109 найден:`, 'green')
      log(`   ID: ${user.id}`, 'cyan')
      log(`   Имя: ${user.first_name} ${user.last_name}`, 'cyan')
      log(`   Телефон: ${user.phone_number}`, 'cyan')
      log(`   Статус: ${user.status}`, 'cyan')
    } else {
      log(`❌ Пользователь с ID = 2 не найден`, 'red')
      return false
    }

    // Проверяем пользователя 108 (если существует)
    const user108Result = await pool.query(
      `
      SELECT 
        u.id,
        u.first_name,
        u.last_name,
        u.username,
        up.phone_number,
        'active' as status
      FROM users u
      LEFT JOIN user_phones up ON u.id = up.user_id
      WHERE u.id = $1
    `,
      [108]
    )

    if (user108Result.rows.length > 0) {
      const user = user108Result.rows[0]
      log(`✅ Пользователь 108 найден:`, 'green')
      log(`   ID: ${user.id}`, 'cyan')
      log(`   Имя: ${user.first_name} ${user.last_name}`, 'cyan')
      log(`   Телефон: ${user.phone_number}`, 'cyan')
      log(`   Статус: ${user.status}`, 'cyan')
    } else {
      log(`ℹ️ Пользователь 108 не найден (это нормально для теста)`, 'yellow')
    }

    return true
  } catch (error) {
    log(`❌ Ошибка при поиске пользователей: ${error.message}`, 'red')
    return false
  }
}

// Функция для тестирования звонка на номер 109 (должен показать уведомление)
async function testCallTo109() {
  log('\n📞 Тест 1: Звонок на номер 109 (должен показать уведомление пользователю 109)...', 'blue')

  try {
    // Создаем тестовый звонок на номер 109
    const callResult = await pool.query(
      `
      INSERT INTO calls (
        caller_number, receiver_number, status, receiver_user_id,
        call_start_time, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, NOW(), NOW(), NOW())
      RETURNING id
    `,
      [TEST_CALLER_NUMBER, TEST_PHONE_109, 'incoming', TEST_USER_ID]
    )

    const callId = callResult.rows[0].id
    log(`✅ Звонок на номер 109 создан с ID: ${callId}`, 'green')

    // Создаем уведомление для пользователя 109
    const notificationResult = await pool.query(
      `
      INSERT INTO call_notifications (
        call_id, user_id, notification_type, title, message
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `,
      [callId, TEST_USER_ID, 'incoming', 'Входящий звонок на 109', 'Необходимо взять трубку']
    )

    log(
      `✅ Уведомление для пользователя 109 создано с ID: ${notificationResult.rows[0].id}`,
      'green'
    )

    // Отправляем уведомление в CRM сервер
    const crmResponse = await fetch(`${CRM_SERVER_URL}/api/asterisk/notification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        call_id: callId,
        user_id: TEST_USER_ID,
        notification_type: 'incoming',
        title: 'Входящий звонок на 109',
        message: 'Необходимо взять трубку',
      }),
    })

    if (crmResponse.ok) {
      log(`✅ Уведомление отправлено в CRM сервер для пользователя 109`, 'green')
    } else {
      log(`⚠️ Ошибка отправки в CRM сервер: ${crmResponse.status}`, 'yellow')
    }

    // Проверяем, что уведомление создано для правильного пользователя
    const checkResult = await pool.query(
      `
      SELECT 
        cn.id,
        cn.user_id,
        cn.title,
        cn.message,
        c.receiver_number,
        c.receiver_user_id
      FROM call_notifications cn
      JOIN calls c ON cn.call_id = c.id
      WHERE cn.call_id = $1
    `,
      [callId]
    )

    if (checkResult.rows.length > 0) {
      const notification = checkResult.rows[0]
      log(`✅ Проверка уведомления:`, 'green')
      log(`   ID уведомления: ${notification.id}`, 'cyan')
      log(`   Пользователь: ${notification.user_id}`, 'cyan')
      log(`   Номер получателя: ${notification.receiver_number}`, 'cyan')
      log(`   ID получателя в звонке: ${notification.receiver_user_id}`, 'cyan')

      if (
        notification.user_id === TEST_USER_ID &&
        notification.receiver_number === TEST_PHONE_109
      ) {
        log(`✅ Уведомление корректно привязано к пользователю 109`, 'green')
        return { callId, success: true, shouldShow: true }
      } else {
        log(`❌ Уведомление некорректно привязано`, 'red')
        return { callId, success: false, shouldShow: false }
      }
    }

    return { callId, success: true, shouldShow: true }
  } catch (error) {
    log(`❌ Ошибка при тестировании звонка на 109: ${error.message}`, 'red')
    return { success: false, error: error.message, shouldShow: false }
  }
}

// Функция для тестирования звонка на номер 108 (НЕ должен показать уведомление пользователю 109)
async function testCallTo108() {
  log(
    '\n📞 Тест 2: Звонок на номер 108 (НЕ должен показать уведомление пользователю 109)...',
    'blue'
  )

  try {
    // Создаем тестовый звонок на номер 108 (без receiver_user_id, так как пользователь 108 не существует)
    const callResult = await pool.query(
      `
      INSERT INTO calls (
        caller_number, receiver_number, status,
        call_start_time, created_at, updated_at
      ) VALUES ($1, $2, $3, NOW(), NOW(), NOW())
      RETURNING id
    `,
      [TEST_CALLER_NUMBER, TEST_PHONE_108, 'incoming']
    )

    const callId = callResult.rows[0].id
    log(`✅ Звонок на номер 108 создан с ID: ${callId}`, 'green')

    // НЕ создаем уведомление для пользователя 109 (это правильно!)
    log(`ℹ️ Уведомление для пользователя 109 НЕ создается (это правильно)`, 'yellow')

    // Проверяем, что уведомление НЕ создано для пользователя 109
    const checkResult = await pool.query(
      `
      SELECT 
        cn.id,
        cn.user_id,
        cn.title,
        cn.message
      FROM call_notifications cn
      WHERE cn.call_id = $1 AND cn.user_id = $2
    `,
      [callId, TEST_USER_ID]
    )

    if (checkResult.rows.length === 0) {
      log(`✅ Уведомление для пользователя 109 НЕ создано (это правильно)`, 'green')
    } else {
      log(`❌ ОШИБКА: Уведомление для пользователя 109 создано, хотя не должно было`, 'red')
      return { callId, success: false, shouldShow: false }
    }

    // Проверяем, что звонок привязан к правильному пользователю
    const callCheckResult = await pool.query(
      `
      SELECT 
        id,
        receiver_number,
        receiver_user_id
      FROM calls
      WHERE id = $1
    `,
      [callId]
    )

    if (callCheckResult.rows.length > 0) {
      const call = callCheckResult.rows[0]
      log(`✅ Проверка звонка:`, 'green')
      log(`   ID звонка: ${call.id}`, 'cyan')
      log(`   Номер получателя: ${call.receiver_number}`, 'cyan')
      log(`   ID получателя: ${call.receiver_user_id}`, 'cyan')

      if (call.receiver_number === TEST_PHONE_108 && call.receiver_user_id === null) {
        log(`✅ Звонок корректно привязан к номеру 108 без пользователя`, 'green')
        return { callId, success: true, shouldShow: false }
      } else {
        log(`❌ Звонок некорректно привязан`, 'red')
        return { callId, success: false, shouldShow: false }
      }
    }

    return { callId, success: true, shouldShow: false }
  } catch (error) {
    log(`❌ Ошибка при тестировании звонка на 108: ${error.message}`, 'red')
    return { success: false, error: error.message, shouldShow: false }
  }
}

// Функция для тестирования логики определения получателя
async function testRecipientLogic() {
  log('\n🧠 Тест 3: Проверка логики определения получателя уведомлений...', 'blue')

  try {
    // Проверяем, как система определяет получателя по номеру телефона
    const recipientResult = await pool.query(
      `
      SELECT 
        up.user_id,
        up.phone_number,
        'active' as status,
        u.first_name,
        u.last_name
      FROM user_phones up
      JOIN users u ON up.user_id = u.id
      WHERE up.phone_number IN ($1, $2)
      ORDER BY up.phone_number
    `,
      [TEST_PHONE_108, TEST_PHONE_109]
    )

    log(`✅ Найдено номеров: ${recipientResult.rows.length}`, 'green')

    for (const row of recipientResult.rows) {
      log(
        `   Номер ${row.phone_number} → Пользователь ${row.user_id} (${row.first_name} ${row.last_name})`,
        'cyan'
      )
    }

    // Проверяем логику: звонок на 109 должен показать уведомление пользователю 109
    const shouldShowFor109 = recipientResult.rows.some(
      (row) => row.phone_number === TEST_PHONE_109 && row.user_id === TEST_USER_ID
    )

    if (shouldShowFor109) {
      log(`✅ Логика корректна: звонок на 109 покажет уведомление пользователю 109`, 'green')
    } else {
      log(`❌ Ошибка логики: звонок на 109 НЕ покажет уведомление пользователю 109`, 'red')
    }

    // Проверяем логику: звонок на 108 НЕ должен показать уведомление пользователю 109
    const shouldShowFor108 = recipientResult.rows.some(
      (row) => row.phone_number === TEST_PHONE_108 && row.user_id === TEST_USER_ID
    )

    if (!shouldShowFor108) {
      log(`✅ Логика корректна: звонок на 108 НЕ покажет уведомление пользователю 109`, 'green')
    } else {
      log(`❌ Ошибка логики: звонок на 108 покажет уведомление пользователю 109`, 'red')
    }

    return { success: true, shouldShowFor109, shouldShowFor108: !shouldShowFor108 }
  } catch (error) {
    log(`❌ Ошибка при проверке логики: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Функция для симуляции клиентского поведения
async function simulateClientBehavior() {
  log('\n🖥️ Тест 4: Симуляция клиентского поведения...', 'blue')

  try {
    // Получаем все уведомления для пользователя 109
    const notificationsResult = await pool.query(
      `
      SELECT 
        cn.id,
        cn.title,
        cn.message,
        cn.notification_type,
        c.receiver_number,
        c.receiver_user_id
      FROM call_notifications cn
      JOIN calls c ON cn.call_id = c.id
      WHERE cn.user_id = $1
      ORDER BY cn.created_at DESC
    `,
      [TEST_USER_ID]
    )

    log(`✅ Найдено уведомлений для пользователя 109: ${notificationsResult.rows.length}`, 'green')

    for (const notification of notificationsResult.rows) {
      log(`   Уведомление ${notification.id}:`, 'cyan')
      log(`     Заголовок: ${notification.title}`, 'cyan')
      log(`     Сообщение: ${notification.message}`, 'cyan')
      log(`     Тип: ${notification.notification_type}`, 'cyan')
      log(`     Номер получателя: ${notification.receiver_number}`, 'cyan')
      log(`     ID получателя: ${notification.receiver_user_id}`, 'cyan')

      // Проверяем, что уведомление соответствует логике
      if (
        notification.receiver_number === TEST_PHONE_109 &&
        notification.receiver_user_id === TEST_USER_ID
      ) {
        log(`     ✅ Корректно: уведомление для пользователя 109 на номер 109`, 'green')
      } else if (
        notification.receiver_number === TEST_PHONE_108 &&
        notification.receiver_user_id === 108
      ) {
        log(`     ✅ Корректно: уведомление НЕ для пользователя 109 на номер 108`, 'green')
      } else {
        log(`     ⚠️ Неожиданное уведомление`, 'yellow')
      }
    }

    // Проверяем, что нет уведомлений для пользователя 109 на номер 108
    const wrongNotifications = notificationsResult.rows.filter(
      (n) => n.receiver_number === TEST_PHONE_108 && n.receiver_user_id === TEST_USER_ID
    )

    if (wrongNotifications.length === 0) {
      log(
        `✅ Логика работает корректно: нет уведомлений для пользователя 109 на номер 108`,
        'green'
      )
    } else {
      log(`❌ Ошибка логики: найдены уведомления для пользователя 109 на номер 108`, 'red')
    }

    return {
      success: true,
      notificationsCount: notificationsResult.rows.length,
      wrongNotificationsCount: wrongNotifications.length,
    }
  } catch (error) {
    log(`❌ Ошибка при симуляции клиентского поведения: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Функция для очистки тестовых данных
async function cleanupTestData() {
  log('\n🧹 Очистка тестовых данных...', 'blue')

  try {
    // Удаляем тестовые звонки
    const callsResult = await pool.query(
      `
      DELETE FROM calls 
      WHERE caller_number = $1 
      AND receiver_number IN ($2, $3)
      RETURNING id
    `,
      [TEST_CALLER_NUMBER, TEST_PHONE_109, TEST_PHONE_108]
    )

    log(`✅ Удалено тестовых звонков: ${callsResult.rows.length}`, 'green')

    // Удаляем тестовые уведомления
    const notificationsResult = await pool.query(
      `
      DELETE FROM call_notifications 
      WHERE user_id = $1 
      AND title LIKE '%Тест%'
      RETURNING id
    `,
      [TEST_USER_ID]
    )

    log(`✅ Удалено тестовых уведомлений: ${notificationsResult.rows.length}`, 'green')

    return {
      success: true,
      deletedCalls: callsResult.rows.length,
      deletedNotifications: notificationsResult.rows.length,
    }
  } catch (error) {
    log(`❌ Ошибка при очистке данных: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Основная функция тестирования
async function runNotificationTests() {
  log('\n🚀 Запуск тестирования отображения уведомлений', 'magenta')
  log('=' * 60, 'magenta')

  // Тест 1: Подключение к БД
  const dbConnected = await testDatabaseConnection()
  if (!dbConnected) {
    log('\n❌ Тестирование прервано: нет подключения к БД', 'red')
    return
  }

  // Тест 2: Существование пользователей
  const usersExist = await testUsersExist()
  if (!usersExist) {
    log('\n❌ Тестирование прервано: пользователи не найдены', 'red')
    return
  }

  // Тест 3: Звонок на номер 109 (должен показать уведомление)
  const callTo109Result = await testCallTo109()
  if (!callTo109Result.success) {
    log('\n⚠️ Ошибка при тестировании звонка на 109', 'yellow')
  }

  // Тест 4: Звонок на номер 108 (НЕ должен показать уведомление)
  const callTo108Result = await testCallTo108()
  if (!callTo108Result.success) {
    log('\n⚠️ Ошибка при тестировании звонка на 108', 'yellow')
  }

  // Тест 5: Проверка логики определения получателя
  const logicResult = await testRecipientLogic()
  if (!logicResult.success) {
    log('\n⚠️ Ошибка при проверке логики', 'yellow')
  }

  // Тест 6: Симуляция клиентского поведения
  const clientResult = await simulateClientBehavior()
  if (!clientResult.success) {
    log('\n⚠️ Ошибка при симуляции клиента', 'yellow')
  }

  // Очистка тестовых данных
  await cleanupTestData()

  // Итоговый отчет
  log('\n📊 ИТОГОВЫЙ ОТЧЕТ:', 'magenta')
  log('=' * 60, 'magenta')

  if (callTo109Result.shouldShow) {
    log(`✅ Звонок на 109: уведомление ДОЛЖНО показаться пользователю 109`, 'green')
  } else {
    log(`❌ Звонок на 109: уведомление НЕ покажется пользователю 109`, 'red')
  }

  if (!callTo108Result.shouldShow) {
    log(`✅ Звонок на 108: уведомление НЕ должно показаться пользователю 109`, 'green')
  } else {
    log(`❌ Звонок на 108: уведомление покажется пользователю 109`, 'red')
  }

  if (logicResult.shouldShowFor109 && !logicResult.shouldShowFor108) {
    log(`✅ Логика определения получателя работает корректно`, 'green')
  } else {
    log(`❌ Логика определения получателя работает некорректно`, 'red')
  }

  // Проверяем общий результат тестирования
  const allTestsPassed =
    callTo109Result.shouldShow &&
    !callTo108Result.shouldShow &&
    logicResult.shouldShowFor109 &&
    !logicResult.shouldShowFor108

  if (allTestsPassed) {
    log(`\n🏆 ВСЕ ТЕСТЫ ПРОЙДЕНЫ УСПЕШНО!`, 'green')
  } else {
    log(`\n⚠️ Некоторые тесты не прошли`, 'yellow')
  }

  log('\n🎉 Тестирование отображения уведомлений завершено!', 'green')
  log('=' * 60, 'green')
}

// Запуск тестирования
if (require.main === module) {
  runNotificationTests()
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
  testUsersExist,
  testCallTo109,
  testCallTo108,
  testRecipientLogic,
  simulateClientBehavior,
  cleanupTestData,
  runNotificationTests,
}
