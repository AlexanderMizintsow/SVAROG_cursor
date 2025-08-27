const { spawn } = require('child_process')
const path = require('path')

// Конфигурация тестов
const TESTS = [
  {
    name: 'Комплексное тестирование CRM системы',
    file: 'comprehensive-crm-test.js',
    description: 'Проверка всех компонентов CRM системы',
  },
  {
    name: 'Интеграция с Asterisk',
    file: 'asterisk-integration-test.js',
    description: 'Проверка интеграции CRM с Asterisk сервером',
  },
  {
    name: 'Клиентская часть CRM',
    file: 'client-crm-test.js',
    description: 'Проверка клиентской части и React компонентов',
  },
]

// Цвета для вывода
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
}

const log = (color, message) => {
  console.log(`${color}${message}${colors.reset}`)
}

const logHeader = (title) => {
  console.log('\n' + '='.repeat(80))
  log(colors.bright + colors.magenta, `🚀 ${title}`)
  console.log('='.repeat(80))
}

const logSection = (title) => {
  console.log('\n' + '-'.repeat(60))
  log(colors.bright + colors.cyan, `📋 ${title}`)
  console.log('-'.repeat(60))
}

const logResult = (test, passed, details = '') => {
  const status = passed ? '✅' : '❌'
  const color = passed ? colors.green : colors.red
  log(color, `${status} ${test}`)
  if (details) {
    log(colors.cyan, `   ${details}`)
  }
}

// Класс для запуска всех тестов
class CrmTestRunner {
  constructor() {
    this.testResults = []
    this.currentTestIndex = 0
  }

  async runAllTests() {
    logHeader('ЗАПУСК ПОЛНОГО ТЕСТИРОВАНИЯ CRM СИСТЕМЫ ЗВОНКОВ')

    console.log('\n🎯 Цель тестирования:')
    log(colors.yellow, '• Проверить полную работоспособность CRM системы звонков')
    log(colors.yellow, '• Убедиться в корректности интеграции с Asterisk')
    log(colors.yellow, '• Проверить логику уведомлений и отображения')
    log(colors.yellow, '• Убедиться в корректности всех компонентов')

    console.log('\n📋 План тестирования:')
    TESTS.forEach((test, index) => {
      log(colors.cyan, `${index + 1}. ${test.name}`)
      log(colors.yellow, `   ${test.description}`)
    })

    console.log('\n' + '='.repeat(80))

    // Запускаем тесты последовательно
    for (let i = 0; i < TESTS.length; i++) {
      const test = TESTS[i]
      this.currentTestIndex = i

      logSection(`ТЕСТ ${i + 1}/${TESTS.length}: ${test.name.toUpperCase()}`)

      try {
        const result = await this.runTest(test)
        this.testResults.push({
          name: test.name,
          file: test.file,
          passed: result.passed,
          error: result.error,
          duration: result.duration,
        })

        if (result.passed) {
          log(colors.green, `✅ Тест "${test.name}" пройден успешно за ${result.duration}мс`)
        } else {
          log(colors.red, `❌ Тест "${test.name}" провален: ${result.error}`)
        }
      } catch (error) {
        log(colors.red, `❌ Критическая ошибка в тесте "${test.name}": ${error.message}`)
        this.testResults.push({
          name: test.name,
          file: test.file,
          passed: false,
          error: error.message,
          duration: 0,
        })
      }

      // Пауза между тестами
      if (i < TESTS.length - 1) {
        console.log('\n⏳ Пауза между тестами...')
        await this.sleep(2000)
      }
    }

    // Генерируем итоговый отчет
    this.generateFinalReport()
  }

  async runTest(test) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now()
      const testPath = path.join(__dirname, test.file)

      log(colors.cyan, `🔄 Запуск теста: ${test.file}`)
      log(colors.yellow, `📝 Описание: ${test.description}`)

      const child = spawn('node', [testPath], {
        stdio: 'pipe',
        cwd: __dirname,
      })

      let stdout = ''
      let stderr = ''

      child.stdout.on('data', (data) => {
        stdout += data.toString()
      })

      child.stderr.on('data', (data) => {
        stderr += data.toString()
      })

      child.on('close', (code) => {
        const duration = Date.now() - startTime

        if (code === 0) {
          resolve({
            passed: true,
            error: null,
            duration: duration,
          })
        } else {
          resolve({
            passed: false,
            error: stderr || `Код выхода: ${code}`,
            duration: duration,
          })
        }
      })

      child.on('error', (error) => {
        const duration = Date.now() - startTime
        resolve({
          passed: false,
          error: error.message,
          duration: duration,
        })
      })

      // Таймаут для теста (5 минут)
      setTimeout(() => {
        child.kill('SIGTERM')
        const duration = Date.now() - startTime
        resolve({
          passed: false,
          error: 'Тест превысил время выполнения (5 минут)',
          duration: duration,
        })
      }, 5 * 60 * 1000)
    })
  }

  generateFinalReport() {
    logHeader('ИТОГОВЫЙ ОТЧЕТ ПОЛНОГО ТЕСТИРОВАНИЯ CRM СИСТЕМЫ')

    const totalTests = this.testResults.length
    const passedTests = this.testResults.filter((t) => t.passed).length
    const failedTests = totalTests - passedTests

    console.log('\n📊 Общая статистика тестирования:')
    log(colors.green, `✅ Успешно пройдено: ${passedTests}`)
    log(colors.red, `❌ Провалено: ${failedTests}`)
    log(colors.cyan, `📋 Всего тестов: ${totalTests}`)

    const successRate = Math.round((passedTests / totalTests) * 100)
    log(colors.bright, `📈 Общий процент успеха: ${successRate}%`)

    console.log('\n📋 Детальные результаты:')
    this.testResults.forEach((result, index) => {
      const status = result.passed ? '✅' : '❌'
      const color = result.passed ? colors.green : colors.red
      const duration = result.duration > 0 ? ` (${result.duration}мс)` : ''

      log(color, `${status} ${index + 1}. ${result.name}${duration}`)

      if (!result.passed && result.error) {
        log(colors.red, `   Ошибка: ${result.error}`)
      }
    })

    if (failedTests > 0) {
      console.log('\n❌ Проваленные тесты:')
      this.testResults
        .filter((t) => !t.passed)
        .forEach((t) => {
          log(colors.red, `   - ${t.name}: ${t.error}`)
        })

      console.log('\n🔧 Рекомендации по исправлению:')
      log(colors.yellow, '1. Проверьте, что все сервисы запущены:')
      log(colors.cyan, '   • PostgreSQL база данных')
      log(colors.cyan, '   • CRM сервер: node server/crm-calls-server/index.js')
      log(colors.cyan, '   • Asterisk сервер: node server/asterisk_server/index.js')
      log(colors.cyan, '   • Клиентское приложение: npm start')

      log(colors.yellow, '2. Выполните SQL скрипты для создания CRM таблиц:')
      log(colors.cyan, '   • crm_calls_system.sql')
      log(colors.cyan, '   • crm_missing_tables.sql')

      log(colors.yellow, '3. Проверьте настройки подключения к базе данных')
      log(colors.yellow, '4. Убедитесь в корректности конфигурации портов')
    } else {
      console.log('\n🎉 ВСЕ ТЕСТЫ ПРОЙДЕНЫ УСПЕШНО!')
      log(colors.green, 'CRM система звонков полностью готова к работе')
      log(colors.green, 'Все компоненты функционируют корректно')
      log(colors.green, 'Интеграция с Asterisk работает стабильно')
    }

    console.log('\n' + '='.repeat(80))

    // Выводим итоговую оценку
    if (successRate >= 90) {
      log(colors.bright + colors.green, '🏆 ОТЛИЧНО! CRM система работает превосходно')
    } else if (successRate >= 70) {
      log(colors.bright + colors.yellow, '⚠️ ХОРОШО! Есть незначительные проблемы')
    } else if (successRate >= 50) {
      log(colors.bright + colors.yellow, '⚠️ УДОВЛЕТВОРИТЕЛЬНО! Требует доработки')
    } else {
      log(colors.bright + colors.red, '❌ КРИТИЧНО! Система требует серьезного исправления')
    }

    console.log('\n' + '='.repeat(80))
  }

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }
}

// Запуск тестирования
async function main() {
  try {
    const runner = new CrmTestRunner()
    await runner.runAllTests()

    console.log('\n🎯 Тестирование завершено!')
    console.log('📧 Для получения дополнительной помощи обратитесь к документации')
  } catch (error) {
    log(colors.red, `❌ Критическая ошибка запуска тестирования: ${error.message}`)
    console.error(error)
    process.exit(1)
  }
}

// Обработка сигналов завершения
process.on('SIGINT', () => {
  console.log('\n\n⚠️ Тестирование прервано пользователем')
  process.exit(0)
})

process.on('SIGTERM', () => {
  console.log('\n\n⚠️ Тестирование остановлено системой')
  process.exit(0)
})

// Запуск
main().catch((error) => {
  log(colors.red, `❌ Ошибка запуска: ${error.message}`)
  process.exit(1)
})
