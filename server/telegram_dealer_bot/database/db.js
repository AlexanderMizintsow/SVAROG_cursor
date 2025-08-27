//db.js
const { Pool } = require('pg')
require('dotenv').config()

const dbPool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
  // Добавляем настройки для стабильности соединений
  max: 20, // максимальное количество соединений в пуле
  idleTimeoutMillis: 30000, // время жизни неактивного соединения
  connectionTimeoutMillis: 2000, // таймаут установки соединения
  maxUses: 7500, // максимальное количество использований соединения
})

// Обработка ошибок пула
dbPool.on('error', (err, client) => {
  console.error('[DB_POOL] Неожиданная ошибка клиента:', err)
})

// Обработка ошибок соединения
dbPool.on('connect', (client) => {
  console.log('[DB_POOL] Новое соединение установлено')

  client.on('error', (err) => {
    console.error('[DB_CONNECTION] Ошибка соединения:', err)
  })

  client.on('end', () => {
    console.log('[DB_CONNECTION] Соединение закрыто')
  })
})

// Функция для проверки состояния пула
async function checkPoolHealth() {
  try {
    const client = await dbPool.connect()
    await client.query('SELECT 1')
    client.release()
    return true
  } catch (error) {
    console.error('[DB_POOL] Ошибка проверки здоровья пула:', error.message)
    return false
  }
}

// Функция для безопасного выполнения запросов с переподключением
async function executeQuery(query, params = []) {
  let retries = 3
  let lastError

  while (retries > 0) {
    try {
      const result = await dbPool.query(query, params)
      return result
    } catch (error) {
      lastError = error
      retries--

      if (error.code === 'ECONNRESET' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
        console.warn(`[DB_QUERY] Ошибка соединения, попытка ${3 - retries}/3:`, error.message)
        await new Promise((resolve) => setTimeout(resolve, 1000 * (3 - retries))) // экспоненциальная задержка
        continue
      }

      // Для других ошибок не повторяем
      break
    }
  }

  throw lastError
}

// Экспортируем улучшенные функции
module.exports = {
  pool: dbPool,
  query: dbPool.query.bind(dbPool),
  executeQuery,
  checkPoolHealth,
  end: dbPool.end.bind(dbPool),
}
