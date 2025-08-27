/**
 * Упрощенный тест логики отображения уведомлений
 * Работает только с существующими таблицами
 */

const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

// Тестовые данные
const TEST_USER_ID = 2 // Пользователь Александр Мизинцов
const TEST_PHONE_109 = '109'
const TEST_PHONE_108 = '108'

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
        up.phone_number
      FROM users u
      LEFT JOIN user_phones up ON u.id = up.user_id
      WHERE u.id = $1
    `,
      [2]
    )

    if (user109Result.rows.length > 0) {
      const user = user109Result.rows[0]
      log(`✅ Пользователь с ID = 2 найден:`, 'green')
      log(`   ID: ${user.id}`, 'cyan')
      log(`   Имя: ${user.first_name} ${user.last_name}`, 'cyan')
      log(`   Телефон: ${user.phone_number}`, 'cyan')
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
        up.phone_number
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
    } else {
      log(`ℹ️ Пользователь 108 не найден (это нормально для теста)`, 'yellow')
    }

    return true
  } catch (error) {
    log(`❌ Ошибка при поиске пользователей: ${error.message}`, 'red')
    return false
  }
}

// Функция для тестирования логики определения получателя
async function testRecipientLogic() {
  log('\n🧠 Тест логики определения получателя уведомлений...', 'blue')

  try {
    // Проверяем, как система определяет получателя по номеру телефона
    const recipientResult = await pool.query(
      `
      SELECT 
        up.user_id,
        up.phone_number,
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

    // Проверяем логику: звонок на 109 должен показать уведомление пользователю 2
    const shouldShowFor109 = recipientResult.rows.some(
      (row) => row.phone_number === TEST_PHONE_109 && row.user_id === TEST_USER_ID
    )

    if (shouldShowFor109) {
      log(`✅ Логика корректна: звонок на 109 покажет уведомление пользователю с ID = 2`, 'green')
    } else {
      log(`❌ Ошибка логики: звонок на 109 НЕ покажет уведомление пользователю с ID = 2`, 'red')
    }

    // Проверяем логику: звонок на 108 НЕ должен показать уведомление пользователю 2
    const shouldShowFor108 = recipientResult.rows.some(
      (row) => row.phone_number === TEST_PHONE_108 && row.user_id === TEST_USER_ID
    )

    if (!shouldShowFor108) {
      log(
        `✅ Логика корректна: звонок на 108 НЕ покажет уведомление пользователю с ID = 2`,
        'green'
      )
    } else {
      log(`❌ Ошибка логики: звонок на 108 покажет уведомление пользователю с ID = 2`, 'red')
    }

    return { success: true, shouldShowFor109, shouldShowFor108: !shouldShowFor108 }
  } catch (error) {
    log(`❌ Ошибка при проверке логики: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Функция для симуляции логики CRM системы
async function simulateCrmLogic() {
  log('\n💼 Симуляция логики CRM системы...', 'blue')

  try {
    // Симулируем входящий звонок на номер 109
    log('📞 Симуляция: входящий звонок на номер 109', 'cyan')

    // Определяем получателя по номеру
    const recipientResult = await pool.query(
      `
      SELECT user_id FROM user_phones WHERE phone_number = $1 LIMIT 1
    `,
      [TEST_PHONE_109]
    )

    if (recipientResult.rows.length > 0) {
      const recipientUserId = recipientResult.rows[0].user_id
      log(`✅ Получатель определен: пользователь с ID = ${recipientUserId}`, 'green')

      if (recipientUserId === TEST_USER_ID) {
        log(`✅ Логика работает: звонок на 109 → уведомление пользователю с ID = 2`, 'green')
      } else {
        log(
          `❌ Ошибка логики: звонок на 109 → уведомление пользователю с ID = ${recipientUserId}`,
          'red'
        )
      }
    } else {
      log(`❌ Получатель для номера 109 не найден`, 'red')
    }

    // Симулируем входящий звонок на номер 108
    log('\n📞 Симуляция: входящий звонок на номер 108', 'cyan')

    const recipient108Result = await pool.query(
      `
      SELECT user_id FROM user_phones WHERE phone_number = $1 LIMIT 1
    `,
      [TEST_PHONE_108]
    )

    if (recipient108Result.rows.length > 0) {
      const recipientUserId = recipient108Result.rows[0].user_id
      log(`✅ Получатель определен: пользователь с ID = ${recipientUserId}`, 'green')

      if (recipientUserId !== TEST_USER_ID) {
        log(`✅ Логика работает: звонок на 108 → уведомление НЕ пользователю с ID = 2`, 'green')
      } else {
        log(`❌ Ошибка логики: звонок на 108 → уведомление пользователю с ID = 2`, 'red')
      }
    } else {
      log(`ℹ️ Получатель для номера 108 не найден (это нормально)`, 'yellow')
    }

    return { success: true }
  } catch (error) {
    log(`❌ Ошибка при симуляции CRM логики: ${error.message}`, 'red')
    return { success: false, error: error.message }
  }
}

// Основная функция тестирования
async function runSimpleLogicTests() {
  log('\n🚀 Запуск упрощенного тестирования логики', 'magenta')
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

  // Тест 3: Проверка логики определения получателя
  const logicResult = await testRecipientLogic()
  if (!logicResult.success) {
    log('\n⚠️ Ошибка при проверке логики', 'yellow')
  }

  // Тест 4: Симуляция CRM логики
  const crmResult = await simulateCrmLogic()
  if (!crmResult.success) {
    log('\n⚠️ Ошибка при симуляции CRM логики', 'yellow')
  }

  // Итоговый отчет
  log('\n📊 ИТОГОВЫЙ ОТЧЕТ:', 'magenta')
  log('=' * 60, 'magenta')

  if (logicResult.shouldShowFor109 && !logicResult.shouldShowFor108) {
    log(`✅ Логика определения получателя работает корректно`, 'green')
  } else {
    log(`❌ Логика определения получателя работает некорректно`, 'red')
  }

  log('\n🎉 Упрощенное тестирование логики завершено!', 'green')
  log('=' * 60, 'green')
}

// Запуск тестирования
if (require.main === module) {
  runSimpleLogicTests()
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
  testRecipientLogic,
  simulateCrmLogic,
  runSimpleLogicTests,
}

