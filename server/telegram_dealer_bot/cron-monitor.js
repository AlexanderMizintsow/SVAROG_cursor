#!/usr/bin/env node

/**
 * Скрипт для мониторинга CRON задач Telegram бота
 * Запускается как отдельный процесс для проверки состояния CRON задач
 */

const axios = require('axios')
const fs = require('fs')
const path = require('path')

// Конфигурация
const CONFIG = {
  serverUrl: 'http://localhost:5778',
  checkInterval: 5 * 60 * 1000, // 5 минут
  logFile: path.join(__dirname, 'logs', 'cron-monitor.log'),
  maxRetries: 3,
  retryDelay: 1000, // 1 секунда
}

// Создаем папку для логов если её нет
const logDir = path.dirname(CONFIG.logFile)
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true })
}

// Функция логирования
function log(message, level = 'INFO') {
  const timestamp = new Date().toISOString()
  const logMessage = `[${timestamp}] [${level}] ${message}`

  console.log(logMessage)

  // Записываем в файл
  fs.appendFileSync(CONFIG.logFile, logMessage + '\n')
}

// Функция для выполнения HTTP запросов с повторными попытками
async function makeRequest(url, options = {}, retries = CONFIG.maxRetries) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await axios({
        url,
        timeout: 10000, // 10 секунд таймаут
        ...options,
      })
      return response.data
    } catch (error) {
      if (i === retries - 1) throw error

      log(`Попытка ${i + 1} не удалась: ${error.message}`, 'WARN')
      await new Promise((resolve) => setTimeout(resolve, CONFIG.retryDelay * (i + 1)))
    }
  }
}

// Функция проверки статуса CRON задач
async function checkCronStatus() {
  try {
    log('Проверка статуса CRON задач...')

    const status = await makeRequest(`${CONFIG.serverUrl}/api/cron/status`)

    if (status.success) {
      const { data } = status
      log(`Статус CRON задач получен. Всего задач: ${data.stats.totalJobs}`)

      // Проверяем здоровье БД
      if (data.stats.dbHealthy) {
        log('База данных доступна', 'INFO')
      } else {
        log('База данных недоступна!', 'ERROR')
      }

      // Проверяем статус каждой задачи
      for (const [jobName, jobStatus] of Object.entries(data.status)) {
        const { lastRun, lastSuccess, lastError, errorCount, consecutiveFailures } = jobStatus

        if (consecutiveFailures > 0) {
          log(`Задача ${jobName}: ${consecutiveFailures} последовательных ошибок`, 'WARN')
        }

        if (lastError && !lastSuccess) {
          log(`Задача ${jobName}: последний запуск завершился ошибкой`, 'WARN')
        }

        if (lastRun) {
          const lastRunTime = new Date(lastRun)
          const now = new Date()
          const timeSinceLastRun = now.getTime() - lastRunTime.getTime()

          // Если задача не запускалась более часа, логируем предупреждение
          if (timeSinceLastRun > 60 * 60 * 1000) {
            log(
              `Задача ${jobName}: не запускалась ${Math.round(
                timeSinceLastRun / (60 * 1000)
              )} минут`,
              'WARN'
            )
          }
        }
      }

      // Если есть проблемы, запускаем диагностику
      if (data.stats.failedJobs > 0 || !data.stats.dbHealthy) {
        log('Обнаружены проблемы, запуск диагностики...', 'WARN')

        try {
          const diagnoseResult = await makeRequest(`${CONFIG.serverUrl}/api/cron/diagnose`, {
            method: 'POST',
          })

          if (diagnoseResult.success) {
            log(`Диагностика завершена. Выполнено действий: ${diagnoseResult.data.actions.length}`)
            diagnoseResult.data.actions.forEach((action) => log(`  - ${action}`))
          }
        } catch (diagnoseError) {
          log(`Ошибка диагностики: ${diagnoseError.message}`, 'ERROR')
        }
      }
    } else {
      log('Не удалось получить статус CRON задач', 'ERROR')
    }
  } catch (error) {
    log(`Ошибка проверки статуса: ${error.message}`, 'ERROR')

    // Если сервер недоступен, логируем это
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      log('Сервер Telegram бота недоступен', 'ERROR')
    }
  }
}

// Основная функция
async function main() {
  log('Монитор CRON задач запущен')
  log(`Проверка каждые ${CONFIG.checkInterval / (60 * 1000)} минут`)
  log(`Сервер: ${CONFIG.serverUrl}`)

  // Первая проверка сразу при запуске
  await checkCronStatus()

  // Запускаем периодическую проверку
  setInterval(checkCronStatus, CONFIG.checkInterval)

  // Обработка сигналов завершения
  process.on('SIGINT', () => {
    log('Получен сигнал SIGINT, завершение работы...')
    process.exit(0)
  })

  process.on('SIGTERM', () => {
    log('Получен сигнал SIGTERM, завершение работы...')
    process.exit(0)
  })

  // Обработка необработанных ошибок
  process.on('uncaughtException', (error) => {
    log(`Необработанная ошибка: ${error.message}`, 'ERROR')
    log(error.stack, 'ERROR')
  })

  process.on('unhandledRejection', (reason, promise) => {
    log(`Необработанное отклонение промиса: ${reason}`, 'ERROR')
  })
}

// Запуск
if (require.main === module) {
  main().catch((error) => {
    log(`Критическая ошибка: ${error.message}`, 'ERROR')
    log(error.stack, 'ERROR')
    process.exit(1)
  })
}

module.exports = { checkCronStatus, makeRequest }
