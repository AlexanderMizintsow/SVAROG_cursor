const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

async function checkTables() {
  try {
    console.log('🔍 Проверка таблиц CRM системы...')

    const tables = [
      'calls',
      'call_notifications',
      'active_calls',
      'call_tags',
      'call_customers',
      'call_reminders',
    ]

    for (const table of tables) {
      try {
        const result = await pool.query(`SELECT COUNT(*) FROM ${table}`)
        console.log(`✅ Таблица ${table} существует, записей: ${result.rows[0].count}`)
      } catch (e) {
        console.log(`❌ Таблица ${table} не существует: ${e.message}`)
      }
    }
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
  } finally {
    await pool.end()
  }
}

checkTables()

