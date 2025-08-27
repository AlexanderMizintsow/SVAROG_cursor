const { Pool } = require('pg')
const fetch = require('node-fetch')

// Конфигурация
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

const TEST_CONFIG = {
  CRM_SERVER_URL: 'http://localhost:5004',
  ASTERISK_SERVER_URL: 'http://localhost:5003',
  TEST_USER_ID: 2,
  TEST_PHONE_109: '109',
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
  cyan: '\x1b[36m',
}

const log = (color, message) => {
  console.log(`${color}${message}${colors.reset}`)
}

const logHeader = (title) => {
  console.log('\n' + '='.repeat(60))
  log(colors.bright + colors.cyan, `🔌 ${title}`)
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

// Класс тестирования интеграции с Asterisk
class AsteriskIntegrationTest {
  constructor() {
    this.testResults = []
  }

  async runAllTests() {
    logHeader('ТЕСТИРОВАНИЕ ИНТЕГРАЦИИ CRM С ASTERISK')

    try {
      // Тест 1: Проверка Asterisk сервера
      await this.testAsteriskServer()

      // Тест 2: Проверка CRM сервера
      await this.testCrmServer()

      // Тест 3: Симуляция события Asterisk
      await this.testAsteriskEventSimulation()

      // Тест 4: Проверка обработки уведомлений
      await this.testNotificationProcessing()

      // Тест 5: Проверка WebSocket соединений
      await this.testWebSocketConnections()

      // Итоговый отчет
      this.generateFinalReport()
    } catch (error) {
      log(colors.red, `❌ Критическая ошибка тестирования: ${error.message}`)
      console.error(error)
    } finally {
      await pool.end()
    }
  }

  async testAsteriskServer() {
    logSection('ПРОВЕРКА ASTERISK СЕРВЕРА')

    try {
      // Проверяем доступность Asterisk сервера
      const response = await fetch(`${TEST_CONFIG.ASTERISK_SERVER_URL}/health`, {
        method: 'GET',
        timeout: 5000,
      })

      if (response.ok) {
        logResult('Asterisk сервер доступен', true, 'HTTP 200 OK')
        this.testResults.push({ test: 'Asterisk Server Health', passed: true })
      } else {
        logResult('Asterisk сервер недоступен', false, `HTTP ${response.status}`)
        this.testResults.push({ test: 'Asterisk Server Health', passed: false })
      }
    } catch (error) {
      logResult('Asterisk сервер недоступен', false, error.message)
      this.testResults.push({ test: 'Asterisk Server Health', passed: false })
      log(colors.yellow, '⚠️ Asterisk сервер не запущен или недоступен')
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

  async testAsteriskEventSimulation() {
    logSection('СИМУЛЯЦИЯ СОБЫТИЙ ASTERISK')

    try {
      // Симулируем событие входящего звонка
      const asteriskEvent = {
        event_type: 'NewChannel',
        asterisk_unique_id: `unique_${Date.now()}`,
        channel: 'SIP/test-123',
        caller_number: TEST_CONFIG.TEST_CALLER_PHONE,
        receiver_number: TEST_CONFIG.TEST_PHONE_109,
        context: 'from-internal',
        extension: TEST_CONFIG.TEST_PHONE_109,
        event_data: {
          timestamp: new Date().toISOString(),
          priority: 1,
        },
      }

      // Отправляем событие в CRM сервер
      const response = await fetch(`${TEST_CONFIG.CRM_SERVER_URL}/api/asterisk/notification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(asteriskEvent),
        timeout: 10000,
      })

      if (response.ok) {
        const result = await response.json()
        logResult('Отправка события Asterisk', true, `Ответ: ${JSON.stringify(result)}`)
        this.testResults.push({ test: 'Asterisk Event Simulation', passed: true })
      } else {
        logResult('Отправка события Asterisk', false, `HTTP ${response.status}`)
        this.testResults.push({ test: 'Asterisk Event Simulation', passed: false })
      }
    } catch (error) {
      logResult('Симуляция событий Asterisk', false, error.message)
      this.testResults.push({ test: 'Asterisk Event Simulation', passed: false })
    }
  }

  async testNotificationProcessing() {
    logSection('ПРОВЕРКА ОБРАБОТКИ УВЕДОМЛЕНИЙ')

    try {
      // Проверяем, что уведомление было создано в БД
      const notificationResult = await pool.query(
        `
        SELECT cn.*, c.caller_number, c.receiver_number
        FROM call_notifications cn
        JOIN calls c ON cn.call_id = c.id
        WHERE cn.user_id = $1 
        AND cn.notification_type = 'incoming'
        ORDER BY cn.created_at DESC
        LIMIT 1
      `,
        [TEST_CONFIG.TEST_USER_ID]
      )

      if (notificationResult.rows.length > 0) {
        const notification = notificationResult.rows[0]
        logResult('Уведомление создано в БД', true, `ID: ${notification.id}`)
        logResult('Тип уведомления', true, notification.notification_type)
        logResult('Заголовок', true, notification.title)
        logResult('Сообщение', true, notification.message)

        this.testResults.push({ test: 'Notification Creation', passed: true })
        this.testResults.push({ test: 'Notification Content', passed: true })
      } else {
        logResult('Уведомление создано в БД', false, 'уведомление не найдено')
        this.testResults.push({ test: 'Notification Creation', passed: false })
      }

      // Проверяем, что звонок был создан
      const callResult = await pool.query(
        `
        SELECT id, caller_number, receiver_number, status, receiver_user_id
        FROM calls
        WHERE receiver_user_id = $1 
        AND status = 'incoming'
        ORDER BY created_at DESC
        LIMIT 1
      `,
        [TEST_CONFIG.TEST_USER_ID]
      )

      if (callResult.rows.length > 0) {
        const call = callResult.rows[0]
        logResult('Звонок создан в БД', true, `ID: ${call.id}`)
        logResult('Статус звонка', true, call.status)
        logResult('Номер звонящего', true, call.caller_number)
        logResult('Номер получателя', true, call.receiver_number)

        this.testResults.push({ test: 'Call Creation', passed: true })
        this.testResults.push({ test: 'Call Data', passed: true })
      } else {
        logResult('Звонок создан в БД', false, 'звонок не найден')
        this.testResults.push({ test: 'Call Creation', passed: false })
      }
    } catch (error) {
      logResult('Проверка обработки уведомлений', false, error.message)
      this.testResults.push({ test: 'Notification Processing', passed: false })
    }
  }

  async testWebSocketConnections() {
    logSection('ПРОВЕРКА WEBSOCKET СОЕДИНЕНИЙ')

    try {
      // Проверяем, что WebSocket endpoint доступен
      const response = await fetch(`${TEST_CONFIG.CRM_SERVER_URL}/socket.io/`, {
        method: 'GET',
        timeout: 5000,
      })

      if (response.ok) {
        logResult('WebSocket endpoint доступен', true, 'HTTP 200 OK')
        this.testResults.push({ test: 'WebSocket Endpoint', passed: true })
      } else {
        logResult('WebSocket endpoint недоступен', false, `HTTP ${response.status}`)
        this.testResults.push({ test: 'WebSocket Endpoint', passed: false })
      }

      // Проверяем, что Socket.IO работает
      const socketResponse = await fetch(`${TEST_CONFIG.CRM_SERVER_URL}/socket.io/socket.io.js`, {
        method: 'GET',
        timeout: 5000,
      })

      if (socketResponse.ok) {
        logResult('Socket.IO клиент доступен', true, 'HTTP 200 OK')
        this.testResults.push({ test: 'Socket.IO Client', passed: true })
      } else {
        logResult('Socket.IO клиент недоступен', false, `HTTP ${response.status}`)
        this.testResults.push({ test: 'Socket.IO Client', passed: false })
      }
    } catch (error) {
      logResult('Проверка WebSocket соединений', false, error.message)
      this.testResults.push({ test: 'WebSocket Connections', passed: false })
    }
  }

  generateFinalReport() {
    logHeader('ИТОГОВЫЙ ОТЧЕТ ТЕСТИРОВАНИЯ ИНТЕГРАЦИИ')

    const totalTests = this.testResults.length
    const passedTests = this.testResults.filter((t) => t.passed).length
    const failedTests = totalTests - passedTests

    console.log('\n📊 Статистика тестирования интеграции:')
    log(colors.green, `✅ Успешно: ${passedTests}`)
    log(colors.red, `❌ Провалено: ${failedTests}`)
    log(colors.cyan, `📋 Всего: ${totalTests}`)

    const successRate = Math.round((passedTests / totalTests) * 100)
    log(colors.bright, `📈 Процент успеха: ${successRate}%`)

    if (failedTests > 0) {
      console.log('\n❌ Проваленные тесты:')
      this.testResults.filter((t) => !t.passed).forEach((t) => log(colors.red, `   - ${t.test}`))

      console.log('\n🔧 Рекомендации по исправлению:')
      log(colors.yellow, '1. Запустите Asterisk сервер: node server/asterisk_server/index.js')
      log(colors.yellow, '2. Запустите CRM сервер: node server/crm-calls-server/index.js')
      log(colors.yellow, '3. Проверьте настройки портов и URL')
      log(colors.yellow, '4. Убедитесь, что все сервисы запущены')
    } else {
      console.log('\n🎉 Все тесты интеграции пройдены успешно!')
      log(colors.green, 'Интеграция CRM с Asterisk работает корректно')
    }

    console.log('\n' + '='.repeat(60))
  }
}

// Запуск тестирования
async function main() {
  const test = new AsteriskIntegrationTest()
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
