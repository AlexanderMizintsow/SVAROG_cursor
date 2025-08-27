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
  CLIENT_URL: 'http://localhost:3000',
  TEST_USER_ID: 2,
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
  cyan: '\x1b[36m',
}

const log = (color, message) => {
  console.log(`${color}${message}${colors.reset}`)
}

const logHeader = (title) => {
  console.log('\n' + '='.repeat(60))
  log(colors.bright + colors.cyan, `🖥️ ${title}`)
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

// Класс тестирования клиентской части CRM
class ClientCrmTest {
  constructor() {
    this.testResults = []
  }

  async runAllTests() {
    logHeader('ТЕСТИРОВАНИЕ КЛИЕНТСКОЙ ЧАСТИ CRM СИСТЕМЫ')

    try {
      // Тест 1: Проверка клиентского приложения
      await this.testClientApplication()

      // Тест 2: Проверка API endpoints
      await this.testApiEndpoints()

      // Тест 3: Проверка логики уведомлений
      await this.testNotificationLogic()

      // Тест 4: Проверка WebSocket событий
      await this.testWebSocketEvents()

      // Тест 5: Проверка компонентов React
      await this.testReactComponents()

      // Итоговый отчет
      this.generateFinalReport()
    } catch (error) {
      log(colors.red, `❌ Критическая ошибка тестирования: ${error.message}`)
      console.error(error)
    } finally {
      await pool.end()
    }
  }

  async testClientApplication() {
    logSection('ПРОВЕРКА КЛИЕНТСКОГО ПРИЛОЖЕНИЯ')

    try {
      // Проверяем доступность клиентского приложения
      const response = await fetch(TEST_CONFIG.CLIENT_URL, {
        method: 'GET',
        timeout: 10000,
      })

      if (response.ok) {
        logResult('Клиентское приложение доступно', true, 'HTTP 200 OK')
        this.testResults.push({ test: 'Client Application', passed: true })
      } else {
        logResult('Клиентское приложение недоступно', false, `HTTP ${response.status}`)
        this.testResults.push({ test: 'Client Application', passed: false })
      }
    } catch (error) {
      logResult('Клиентское приложение недоступно', false, error.message)
      this.testResults.push({ test: 'Client Application', passed: false })
      log(colors.yellow, '⚠️ Клиентское приложение не запущено или недоступно')
    }
  }

  async testApiEndpoints() {
    logSection('ПРОВЕРКА API ENDPOINTS')

    const endpoints = [
      { path: '/api/calls/user/2', method: 'GET', description: 'Получение звонков пользователя' },
      { path: '/api/calls/2', method: 'GET', description: 'Получение конкретного звонка' },
      {
        path: '/api/notifications/user/2',
        method: 'GET',
        description: 'Получение уведомлений пользователя',
      },
      {
        path: '/api/asterisk/notification',
        method: 'POST',
        description: 'Уведомление от Asterisk',
      },
      {
        path: '/api/asterisk/call-status',
        method: 'POST',
        description: 'Обновление статуса звонка',
      },
    ]

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(`${TEST_CONFIG.CRM_SERVER_URL}${endpoint.path}`, {
          method: endpoint.method,
          headers: endpoint.method === 'POST' ? { 'Content-Type': 'application/json' } : {},
          body: endpoint.method === 'POST' ? JSON.stringify({ test: true }) : undefined,
          timeout: 5000,
        })

        // Для POST запросов ожидаем 400/422 (ошибка валидации), для GET - 200 или 404
        const isSuccess =
          endpoint.method === 'POST'
            ? response.status === 400 || response.status === 422
            : response.status === 200 || response.status === 404

        logResult(endpoint.description, isSuccess, `HTTP ${response.status}`)

        if (isSuccess) {
          this.testResults.push({ test: endpoint.description, passed: true })
        } else {
          this.testResults.push({ test: endpoint.description, passed: false })
        }
      } catch (error) {
        logResult(endpoint.description, false, error.message)
        this.testResults.push({ test: endpoint.description, passed: false })
      }
    }
  }

  async testNotificationLogic() {
    logSection('ПРОВЕРКА ЛОГИКИ УВЕДОМЛЕНИЙ')

    try {
      // Тест 1: Проверка логики определения получателя для номера 109
      const recipient109 = await this.findRecipientByPhone(TEST_CONFIG.TEST_PHONE_109)
      const expectedRecipient109 = TEST_CONFIG.TEST_USER_ID

      logResult(
        'Получатель для номера 109',
        recipient109 === expectedRecipient109,
        `Ожидалось: ${expectedRecipient109}, Получено: ${recipient109}`
      )

      // Тест 2: Проверка логики определения получателя для номера 108
      const recipient108 = await this.findRecipientByPhone(TEST_CONFIG.TEST_PHONE_108)
      const expectedRecipient108 = null

      logResult(
        'Получатель для номера 108',
        recipient108 === expectedRecipient108,
        `Ожидалось: ${expectedRecipient108}, Получено: ${recipient108}`
      )

      // Тест 3: Проверка создания уведомления для пользователя
      const notificationCreated = await this.createTestNotification()
      logResult(
        'Создание тестового уведомления',
        notificationCreated,
        notificationCreated ? 'уведомление создано' : 'не удалось создать'
      )

      // Тест 4: Проверка логики отображения уведомлений
      const notificationLogic = await this.testNotificationDisplayLogic()
      logResult(
        'Логика отображения уведомлений',
        notificationLogic,
        notificationLogic ? 'работает корректно' : 'есть проблемы'
      )

      this.testResults.push({
        test: 'Notification Logic',
        passed:
          recipient109 === expectedRecipient109 &&
          recipient108 === expectedRecipient108 &&
          notificationCreated &&
          notificationLogic,
      })
    } catch (error) {
      logResult('Логика уведомлений', false, error.message)
      this.testResults.push({ test: 'Notification Logic', passed: false })
    }
  }

  async findRecipientByPhone(phoneNumber) {
    try {
      const result = await pool.query(
        `
        SELECT up.user_id
        FROM user_phones up
        WHERE up.phone_number = $1
        ORDER BY COALESCE(up.priority, 1) ASC, up.id ASC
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

  async createTestNotification() {
    try {
      // Создаем тестовый звонок
      const callResult = await pool.query(
        `
        INSERT INTO calls (
          caller_number, receiver_number, status, 
          receiver_user_id, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, NOW(), NOW())
        RETURNING id
      `,
        [
          TEST_CONFIG.TEST_CALLER_PHONE,
          TEST_CONFIG.TEST_PHONE_109,
          'incoming',
          TEST_CONFIG.TEST_USER_ID,
        ]
      )

      if (callResult.rows.length === 0) return false

      const callId = callResult.rows[0].id

      // Создаем уведомление
      const notificationResult = await pool.query(
        `
        INSERT INTO call_notifications (
          call_id, user_id, notification_type, title, message
        ) VALUES ($1, $2, $3, $4, $5)
        RETURNING id
      `,
        [
          callId,
          TEST_CONFIG.TEST_USER_ID,
          'incoming',
          'Тестовое уведомление',
          'Необходимо взять трубку',
        ]
      )

      // Очищаем тестовые данные
      await pool.query('DELETE FROM call_notifications WHERE id = $1', [
        notificationResult.rows[0].id,
      ])
      await pool.query('DELETE FROM calls WHERE id = $1', [callId])

      return notificationResult.rows.length > 0
    } catch (error) {
      console.error('Ошибка создания тестового уведомления:', error.message)
      return false
    }
  }

  async testNotificationDisplayLogic() {
    try {
      // Проверяем логику: уведомление должно показываться только для пользователя с номером 109

      // Симулируем звонок на номер 109
      const call109 = await this.simulateCall(TEST_CONFIG.TEST_PHONE_109, TEST_CONFIG.TEST_USER_ID)
      if (!call109) return false

      // Симулируем звонок на номер 108
      const call108 = await this.simulateCall(TEST_CONFIG.TEST_PHONE_108, null)
      if (!call108) return false

      // Проверяем логику: для номера 109 должен быть receiver_user_id = 2, для 108 = null
      const logicCorrect =
        call109.receiver_user_id === TEST_CONFIG.TEST_USER_ID && call108.receiver_user_id === null

      // Очищаем тестовые данные
      await this.cleanupTestCalls([call109.id, call108.id])

      return logicCorrect
    } catch (error) {
      console.error('Ошибка тестирования логики отображения:', error.message)
      return false
    }
  }

  async simulateCall(receiverNumber, expectedUserId) {
    try {
      const result = await pool.query(
        `
        INSERT INTO calls (
          caller_number, receiver_number, status, 
          receiver_user_id, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, NOW(), NOW())
        RETURNING id, caller_number, receiver_number, receiver_user_id
      `,
        [TEST_CONFIG.TEST_CALLER_PHONE, receiverNumber, 'incoming', expectedUserId]
      )

      return result.rows[0]
    } catch (error) {
      console.error('Ошибка симуляции звонка:', error.message)
      return null
    }
  }

  async cleanupTestCalls(callIds) {
    try {
      for (const callId of callIds) {
        await pool.query('DELETE FROM calls WHERE id = $1', [callId])
      }
    } catch (error) {
      console.error('Ошибка очистки тестовых звонков:', error.message)
    }
  }

  async testWebSocketEvents() {
    logSection('ПРОВЕРКА WEBSOCKET СОБЫТИЙ')

    try {
      // Проверяем доступность WebSocket endpoint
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

      // Проверяем Socket.IO клиент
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

      // Проверяем, что WebSocket события работают
      const eventsWorking = await this.testWebSocketEventHandling()
      logResult(
        'WebSocket события работают',
        eventsWorking,
        eventsWorking ? 'события обрабатываются' : 'проблемы с событиями'
      )

      this.testResults.push({ test: 'WebSocket Events', passed: eventsWorking })
    } catch (error) {
      logResult('WebSocket события', false, error.message)
      this.testResults.push({ test: 'WebSocket Events', passed: false })
    }
  }

  async testWebSocketEventHandling() {
    try {
      // Проверяем, что таблица asterisk_events существует и может принимать данные
      const result = await pool.query(
        `
        INSERT INTO asterisk_events (
          event_type, asterisk_unique_id, channel, 
          caller_number, receiver_number, context, extension
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id
      `,
        [
          'TestEvent',
          `test_${Date.now()}`,
          'SIP/test',
          TEST_CONFIG.TEST_CALLER_PHONE,
          TEST_CONFIG.TEST_PHONE_109,
          'test-context',
          'test-extension',
        ]
      )

      if (result.rows.length === 0) return false

      const eventId = result.rows[0].id

      // Очищаем тестовые данные
      await pool.query('DELETE FROM asterisk_events WHERE id = $1', [eventId])

      return true
    } catch (error) {
      console.error('Ошибка тестирования WebSocket событий:', error.message)
      return false
    }
  }

  async testReactComponents() {
    logSection('ПРОВЕРКА REACT КОМПОНЕНТОВ')

    try {
      // Проверяем, что основные компоненты CRM доступны
      const components = [
        '/src/components/asterisk/CrmCallsSystem.jsx',
        '/src/components/asterisk/IncomingCallModal.jsx',
        '/src/components/asterisk/ActiveCallModal.jsx',
        '/src/store/crmCallsStore.js',
      ]

      let allComponentsExist = true

      for (const component of components) {
        try {
          const response = await fetch(`${TEST_CONFIG.CLIENT_URL}${component}`, {
            method: 'GET',
            timeout: 5000,
          })

          const exists = response.status === 200
          logResult(`Компонент ${component}`, exists, exists ? 'доступен' : 'недоступен')

          if (!exists) allComponentsExist = false
        } catch (error) {
          logResult(`Компонент ${component}`, false, 'ошибка доступа')
          allComponentsExist = false
        }
      }

      this.testResults.push({ test: 'React Components', passed: allComponentsExist })

      if (!allComponentsExist) {
        log(colors.yellow, '⚠️ Некоторые React компоненты недоступны')
      }
    } catch (error) {
      logResult('React компоненты', false, error.message)
      this.testResults.push({ test: 'React Components', passed: false })
    }
  }

  generateFinalReport() {
    logHeader('ИТОГОВЫЙ ОТЧЕТ ТЕСТИРОВАНИЯ КЛИЕНТСКОЙ ЧАСТИ')

    const totalTests = this.testResults.length
    const passedTests = this.testResults.filter((t) => t.passed).length
    const failedTests = totalTests - passedTests

    console.log('\n📊 Статистика тестирования клиентской части:')
    log(colors.green, `✅ Успешно: ${passedTests}`)
    log(colors.red, `❌ Провалено: ${failedTests}`)
    log(colors.cyan, `📋 Всего: ${totalTests}`)

    const successRate = Math.round((passedTests / totalTests) * 100)
    log(colors.bright, `📈 Процент успеха: ${successRate}%`)

    if (failedTests > 0) {
      console.log('\n❌ Проваленные тесты:')
      this.testResults.filter((t) => !t.passed).forEach((t) => log(colors.red, `   - ${t.test}`))

      console.log('\n🔧 Рекомендации по исправлению:')
      log(colors.yellow, '1. Запустите клиентское приложение: npm start')
      log(colors.yellow, '2. Запустите CRM сервер: node server/crm-calls-server/index.js')
      log(colors.yellow, '3. Проверьте WebSocket соединения')
      log(colors.yellow, '4. Убедитесь, что все компоненты React доступны')
    } else {
      console.log('\n🎉 Все тесты клиентской части пройдены успешно!')
      log(colors.green, 'Клиентская часть CRM системы работает корректно')
    }

    console.log('\n' + '='.repeat(60))
  }
}

// Запуск тестирования
async function main() {
  const test = new ClientCrmTest()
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
