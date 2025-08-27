const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

async function checkDatabase() {
  try {
    console.log('🔌 Проверка подключения к БД...')
    const result = await pool.query('SELECT NOW() as current_time')
    console.log(`✅ Подключение к БД успешно: ${result.rows[0].current_time}`)

    console.log('\n📋 Проверка таблиц...')

    // Проверяем таблицу calls
    try {
      const callsResult = await pool.query('SELECT COUNT(*) FROM calls')
      console.log(`✅ Таблица calls существует, записей: ${callsResult.rows[0].count}`)
    } catch (e) {
      console.log(`❌ Таблица calls не существует: ${e.message}`)
    }

    // Проверяем таблицу user_phones
    try {
      const phonesResult = await pool.query('SELECT COUNT(*) FROM user_phones')
      console.log(`✅ Таблица user_phones существует, записей: ${phonesResult.rows[0].count}`)
    } catch (e) {
      console.log(`❌ Таблица user_phones не существует: ${e.message}`)
    }

    // Проверяем структуру user_phones
    try {
      const structureResult = await pool.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'user_phones'
        ORDER BY ordinal_position
      `)
      console.log('\n📊 Структура таблицы user_phones:')
      structureResult.rows.forEach((row) => {
        console.log(`   ${row.column_name}: ${row.data_type}`)
      })
    } catch (e) {
      console.log(`❌ Ошибка при проверке структуры: ${e.message}`)
    }

    // Проверяем пользователя 109
    try {
      const userResult = await pool.query('SELECT * FROM users WHERE id = 109')
      if (userResult.rows.length > 0) {
        console.log('\n✅ Пользователь 109 найден:', userResult.rows[0])
      } else {
        console.log('\n❌ Пользователь 109 не найден')
      }
    } catch (e) {
      console.log(`❌ Ошибка при поиске пользователя: ${e.message}`)
    }
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
  } finally {
    await pool.end()
  }
}

checkDatabase()

