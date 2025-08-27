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

// Конфигурация тестирования
const TEST_CONFIG = {
  CRM_SERVER_URL: 'http://localhost:5004',
  TEST_USER_ID: 2, // Пользователь с номером 109
  TEST_PHONE_109: '109',
  TEST_PHONE_108: '108',
  TEST_CALLER_PHONE: '+7 (999) 123-45-67',
}

// Цвета для вывода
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

const log = (color, message) => {
  console.log(`${color}${message}${colors.reset}`)
}

const logHeader = (title) => {
  console.log('\n' + '='.repeat(60))
  log(colors.bright + colors.cyan, `🧪 ${title}`)
  console.log('='.repeat(60))
}

const logSection = (title) => {
  console.log('\n' + '-'.repeat(40))
  log(colors.yellow, `📋 ${title}`)
  console.log('-'.repeat(40))
}

const logResult = (test, passed, details = '') => {
  const status = passed ? '✅' : '❌'
  const color = passed ? colors.green : colors.red
  log(color, `${status} ${test}`)
  if (details) {
    log(colors.cyan, `   ${details}`)
  }
}

// Основной класс тестирования
class ComprehensiveCrmTest {
  constructor() {
    this.testResults = []
    this.currentTest = ''
  }

  async runAllTests() {
    logHeader('КОМПЛЕКСНОЕ ТЕСТИРОВАНИЕ CRM СИСТЕМЫ ЗВОНКОВ')

    try {
      // Тест 1: Проверка подключения к БД
      await this.testDatabaseConnection()

      // Тест 2: Проверка существующих таблиц
      await this.testExistingTables()

      // Тест 3: Проверка CRM таблиц
      await this.testCrmTables()

      // Тест 4: Проверка пользователей и телефонов
      await this.testUsersAndPhones()

      // Тест 5: Проверка логики определения получателей
      await this.testRecipientLogic()

      // Тест 6: Проверка CRM сервера
      await this.testCrmServer()

      // Тест 7: Симуляция полного цикла звонка
      await this.testFullCallCycle()

      // Итоговый отчет
      this.generateFinalReport()
    } catch (error) {
      log(colors.red, `❌ Критическая ошибка тестирования: ${error.message}`)
      console.error(error)
    } finally {
      await pool.end()
    }
  }

  async testDatabaseConnection() {
    logSection('ПРОВЕРКА ПОДКЛЮЧЕНИЯ К БАЗЕ ДАННЫХ')

    try {
      const client = await pool.connect()
      const result = await client.query('SELECT version()')
      client.release()

      logResult('Подключение к PostgreSQL', true, `Версия: ${result.rows[0].version.split(' ')[0]}`)
      this.testResults.push({ test: 'Database Connection', passed: true })
    } catch (error) {
      logResult('Подключение к PostgreSQL', false, error.message)
      this.testResults.push({ test: 'Database Connection', passed: false })
      throw error
    }
  }

  async testExistingTables() {
    logSection('ПРОВЕРКА СУЩЕСТВУЮЩИХ ТАБЛИЦ')

    const requiredTables = ['users', 'calls', 'user_phones', 'call_processing_logs']
    const existingTables = []

    for (const table of requiredTables) {
      try {
        const result = await pool.query(
          `
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = $1
          )
        `,
          [table]
        )

        const exists = result.rows[0].exists
        existingTables.push({ table, exists })

        logResult(`Таблица ${table}`, exists, exists ? 'существует' : 'отсутствует')
      } catch (error) {
        logResult(`Таблица ${table}`, false, error.message)
        existingTables.push({ table, exists: false })
      }
    }

    const allExist = existingTables.every((t) => t.exists)
    this.testResults.push({ test: 'Existing Tables', passed: allExist })

    if (!allExist) {
      log(colors.yellow, '⚠️ Некоторые базовые таблицы отсутствуют')
    }
  }

  async testCrmTables() {
    logSection('ПРОВЕРКА CRM ТАБЛИЦ')

    const crmTables = [
      'active_calls',
      'asterisk_events',
      'call_notifications',
      'call_tags',
      'call_customers',
      'call_reminders',
    ]

    const crmTableResults = []

    for (const table of crmTables) {
      try {
        const result = await pool.query(
          `
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = $1
          )
        `,
          [table]
        )

        const exists = result.rows[0].exists
        crmTableResults.push({ table, exists })

        logResult(`CRM таблица ${table}`, exists, exists ? 'существует' : 'отсутствует')
      } catch (error) {
        logResult(`CRM таблица ${table}`, false, error.message)
        crmTableResults.push({ table, exists: false })
      }
    }

    const allCrmExist = crmTableResults.every((t) => t.exists)
    this.testResults.push({ test: 'CRM Tables', passed: allCrmExist })

    if (!allCrmExist) {
      log(colors.yellow, '⚠️ Некоторые CRM таблицы отсутствуют - нужно выполнить SQL скрипты')
      log(colors.cyan, '   Выполните: crm_calls_system.sql и crm_missing_tables.sql')
    }
  }

  async testUsersAndPhones() {
    logSection('ПРОВЕРКА ПОЛЬЗОВАТЕЛЕЙ И ТЕЛЕФОНОВ')

    try {
      // Проверяем пользователя с ID 2
      const userResult = await pool.query(
        `
        SELECT id, first_name, last_name, email 
        FROM users 
        WHERE id = $1
      `,
        [TEST_CONFIG.TEST_USER_ID]
      )

      if (userResult.rows.length === 0) {
        logResult('Пользователь с ID 2', false, 'не найден')
        this.testResults.push({ test: 'User ID 2', passed: false })
        return
      }

      const user = userResult.rows[0]
      logResult('Пользователь с ID 2', true, `${user.first_name} ${user.last_name} (${user.email})`)

      // Проверяем телефоны пользователя
      const phonesResult = await pool.query(
        `
        SELECT phone_number, phone_type 
        FROM user_phones 
        WHERE user_id = $1
      `,
        [TEST_CONFIG.TEST_USER_ID]
      )

      if (phonesResult.rows.length === 0) {
        logResult('Телефоны пользователя', false, 'не найдены')
        this.testResults.push({ test: 'User Phones', passed: false })
        return
      }

      const phones = phonesResult.rows
      logResult('Телефоны пользователя', true, `${phones.length} номеров найдено`)

      // Проверяем наличие номера 109
      const hasPhone109 = phones.some((p) => p.phone_number === TEST_CONFIG.TEST_PHONE_109)
      logResult('Номер телефона 109', hasPhone109, hasPhone109 ? 'найден' : 'не найден')

      this.testResults.push({ test: 'User ID 2', passed: true })
      this.testResults.push({ test: 'User Phones', passed: true })
      this.testResults.push({ test: 'Phone 109', passed: hasPhone109 })
    } catch (error) {
      logResult('Проверка пользователей и телефонов', false, error.message)
      this.testResults.push({ test: 'Users and Phones', passed: false })
    }
  }

  async testRecipientLogic() {
    logSection('ПРОВЕРКА ЛОГИКИ ОПРЕДЕЛЕНИЯ ПОЛУЧАТЕЛЕЙ')

    try {
      // Тест 1: Звонок на номер 109 (должен найти пользователя)
      const recipient109 = await this.findRecipientByPhone(TEST_CONFIG.TEST_PHONE_109)
      const expectedRecipient109 = TEST_CONFIG.TEST_USER_ID

      logResult(
        'Получатель для номера 109',
        recipient109 === expectedRecipient109,
        `Ожидалось: ${expectedRecipient109}, Получено: ${recipient109}`
      )

      // Тест 2: Звонок на номер 108 (не должен найти пользователя)
      const recipient108 = await this.findRecipientByPhone(TEST_CONFIG.TEST_PHONE_108)
      const expectedRecipient108 = null

      logResult(
        'Получатель для номера 108',
        recipient108 === expectedRecipient108,
        `Ожидалось: ${expectedRecipient108}, Получено: ${recipient108}`
      )

      // Тест 3: Проверка логики определения владельца номера
      const owner109 = await this.findPhoneOwner(TEST_CONFIG.TEST_PHONE_109)
      logResult(
        'Владелец номера 109',
        owner109 === TEST_CONFIG.TEST_USER_ID,
        `Ожидалось: ${TEST_CONFIG.TEST_USER_ID}, Получено: ${owner109}`
      )

      this.testResults.push({
        test: 'Recipient Logic',
        passed:
          recipient109 === expectedRecipient109 &&
          recipient108 === expectedRecipient108 &&
          owner109 === TEST_CONFIG.TEST_USER_ID,
      })
    } catch (error) {
      logResult('Логика определения получателей', false, error.message)
      this.testResults.push({ test: 'Recipient Logic', passed: false })
    }
  }

  async findRecipientByPhone(phoneNumber) {
    try {
      const result = await pool.query(
        `
        SELECT up.user_id
        FROM user_phones up
        WHERE up.phone_number = $1
        ORDER BY up.priority ASC, up.id ASC
        LIMIT 1
      `,
        [phoneNumber]
      )

      return result.rows.length > 0 ? result.rows[0].user_id : null
    } catch (error) {
      console.error(`Ошибка поиска получателя для номера ${phoneNumber}:`, error.message)
      return null
    }
  }

  async findPhoneOwner(phoneNumber) {
    try {
      const result = await pool.query(
        `
        SELECT up.user_id
        FROM user_phones up
        WHERE up.phone_number = $1
        ORDER BY up.priority ASC, up.id ASC
        LIMIT 1
      `,
        [phoneNumber]
      )

      return result.rows.length > 0 ? result.rows[0].user_id : null
    } catch (error) {
      console.error(`Ошибка поиска владельца номера ${phoneNumber}:`, error.message)
      return null
    }
  }

  async testCrmServer() {
    logSection('ПРОВЕРКА CRM СЕРВЕРА')

    try {
      // Проверяем доступность CRM сервера
      const response = await fetch(`${TEST_CONFIG.CRM_SERVER_URL}/api/health`, {
        method: 'GET',
        timeout: 5000,
      })

      if (response.ok) {
        logResult('CRM сервер доступен', true, 'HTTP 200 OK')
        this.testResults.push({ test: 'CRM Server Health', passed: true })
      } else {
        logResult('CRM сервер недоступен', false, `HTTP ${response.status}`)
        this.testResults.push({ test: 'CRM Server Health', passed: false })
      }
    } catch (error) {
      logResult('CRM сервер недоступен', false, error.message)
      this.testResults.push({ test: 'CRM Server Health', passed: false })
      log(colors.yellow, '⚠️ CRM сервер не запущен или недоступен')
    }
  }

  async testFullCallCycle() {
    logSection('СИМУЛЯЦИЯ ПОЛНОГО ЦИКЛА ЗВОНКА')

    try {
      // Шаг 1: Создание входящего звонка
      const incomingCall = await this.createIncomingCall()
      if (!incomingCall) {
        logResult('Создание входящего звонка', false, 'не удалось создать звонок')
        this.testResults.push({ test: 'Full Call Cycle', passed: false })
        return
      }

      logResult('Создание входящего звонка', true, `ID: ${incomingCall.id}`)

      // Шаг 2: Создание активного звонка
      const activeCall = await this.createActiveCall(incomingCall.id)
      if (!activeCall) {
        logResult('Создание активного звонка', false, 'не удалось создать активный звонок')
        this.testResults.push({ test: 'Full Call Cycle', passed: false })
        return
      }

      logResult('Создание активного звонка', true, `ID: ${activeCall.id}`)

      // Шаг 3: Создание уведомления
      const notification = await this.createCallNotification(incomingCall.id)
      if (!notification) {
        logResult('Создание уведомления', false, 'не удалось создать уведомление')
        this.testResults.push({ test: 'Full Call Cycle', passed: false })
        return
      }

      logResult('Создание уведомления', true, `ID: ${notification.id}`)

      // Шаг 4: Обновление статуса звонка
      const updatedCall = await this.updateCallStatus(incomingCall.id, 'answered')
      if (!updatedCall) {
        logResult('Обновление статуса звонка', false, 'не удалось обновить статус')
        this.testResults.push({ test: 'Full Call Cycle', passed: false })
        return
      }

      logResult('Обновление статуса звонка', true, `Статус: ${updatedCall.status}`)

      // Шаг 5: Завершение звонка
      const completedCall = await this.updateCallStatus(incomingCall.id, 'ended')
      if (!completedCall) {
        logResult('Завершение звонка', false, 'не удалось завершить звонок')
        this.testResults.push({ test: 'Full Call Cycle', passed: false })
        return
      }

      logResult('Завершение звонка', true, `Статус: ${completedCall.status}`)

      // Очистка тестовых данных
      await this.cleanupTestData(incomingCall.id)

      this.testResults.push({ test: 'Full Call Cycle', passed: true })
    } catch (error) {
      logResult('Полный цикл звонка', false, error.message)
      this.testResults.push({ test: 'Full Call Cycle', passed: false })
    }
  }

  async createIncomingCall() {
    try {
      const result = await pool.query(
        `
        INSERT INTO calls (
          caller_number, receiver_number, status, 
          receiver_user_id, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, NOW(), NOW())
        RETURNING id, caller_number, receiver_number, status, receiver_user_id
      `,
        [
          TEST_CONFIG.TEST_CALLER_PHONE,
          TEST_CONFIG.TEST_PHONE_109,
          'incoming',
          TEST_CONFIG.TEST_USER_ID,
        ]
      )

      return result.rows[0]
    } catch (error) {
      console.error('Ошибка создания входящего звонка:', error.message)
      return null
    }
  }

  async createActiveCall(callId) {
    try {
      const result = await pool.query(
        `
        INSERT INTO active_calls (
          call_id, asterisk_channel, asterisk_unique_id,
          caller_number, receiver_number, receiver_user_id,
          call_status, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
        RETURNING id, call_id, call_status
      `,
        [
          callId,
          'SIP/test-123',
          `unique_${Date.now()}`,
          TEST_CONFIG.TEST_CALLER_PHONE,
          TEST_CONFIG.TEST_PHONE_109,
          TEST_CONFIG.TEST_USER_ID,
          'ringing',
        ]
      )

      return result.rows[0]
    } catch (error) {
      console.error('Ошибка создания активного звонка:', error.message)
      return null
    }
  }

  async createCallNotification(callId) {
    try {
      const result = await pool.query(
        `
        INSERT INTO call_notifications (
          call_id, user_id, notification_type, title, message
        ) VALUES ($1, $2, $3, $4, $5)
        RETURNING id, call_id, user_id, notification_type
      `,
        [callId, TEST_CONFIG.TEST_USER_ID, 'incoming', 'Входящий звонок', 'Необходимо взять трубку']
      )

      return result.rows[0]
    } catch (error) {
      console.error('Ошибка создания уведомления:', error.message)
      return null
    }
  }

  async updateCallStatus(callId, newStatus) {
    try {
      const result = await pool.query(
        `
        UPDATE calls 
        SET status = $1, updated_at = NOW()
        WHERE id = $2
        RETURNING id, status, updated_at
      `,
        [newStatus, callId]
      )

      return result.rows[0]
    } catch (error) {
      console.error('Ошибка обновления статуса звонка:', error.message)
      return null
    }
  }

  async cleanupTestData(callId) {
    try {
      // Удаляем тестовые данные в обратном порядке
      await pool.query('DELETE FROM call_notifications WHERE call_id = $1', [callId])
      await pool.query('DELETE FROM active_calls WHERE call_id = $1', [callId])
      await pool.query('DELETE FROM calls WHERE id = $1', [callId])

      log(colors.cyan, '🧹 Тестовые данные очищены')
    } catch (error) {
      console.error('Ошибка очистки тестовых данных:', error.message)
    }
  }

  generateFinalReport() {
    logHeader('ИТОГОВЫЙ ОТЧЕТ ТЕСТИРОВАНИЯ')

    const totalTests = this.testResults.length
    const passedTests = this.testResults.filter((t) => t.passed).length
    const failedTests = totalTests - passedTests

    console.log('\n📊 Статистика тестирования:')
    log(colors.green, `✅ Успешно: ${passedTests}`)
    log(colors.red, `❌ Провалено: ${failedTests}`)
    log(colors.cyan, `📋 Всего: ${totalTests}`)

    const successRate = Math.round((passedTests / totalTests) * 100)
    log(colors.bright, `📈 Процент успеха: ${successRate}%`)

    if (failedTests > 0) {
      console.log('\n❌ Проваленные тесты:')
      this.testResults.filter((t) => !t.passed).forEach((t) => log(colors.red, `   - ${t.test}`))

      console.log('\n🔧 Рекомендации по исправлению:')
      log(colors.yellow, '1. Выполните SQL скрипты crm_calls_system.sql и crm_missing_tables.sql')
      log(colors.yellow, '2. Запустите CRM сервер: node server/crm-calls-server/index.js')
      log(colors.yellow, '3. Проверьте подключение к базе данных')
    } else {
      console.log('\n🎉 Все тесты пройдены успешно!')
      log(colors.green, 'CRM система готова к работе')
    }

    console.log('\n' + '='.repeat(60))
  }
}

// Запуск тестирования
async function main() {
  const test = new ComprehensiveCrmTest()
  await test.runAllTests()
}

// Обработка ошибок
process.on('unhandledRejection', (reason, promise) => {
  log(colors.red, `❌ Необработанная ошибка: ${reason}`)
  process.exit(1)
})

process.on('uncaughtException', (error) => {
  log(colors.red, `❌ Критическая ошибка: ${error.message}`)
  process.exit(1)
})

// Запуск
main().catch((error) => {
  log(colors.red, `❌ Ошибка запуска: ${error.message}`)
  process.exit(1)
})
