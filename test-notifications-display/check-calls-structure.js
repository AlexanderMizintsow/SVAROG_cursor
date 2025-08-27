const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

async function checkCallsStructure() {
  try {
    console.log('🔍 Проверка структуры таблицы calls...')

    // Проверяем структуру таблицы calls
    const structureResult = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_name = 'calls'
      ORDER BY ordinal_position
    `)

    console.log('\n📊 Структура таблицы calls:')
    structureResult.rows.forEach((row) => {
      console.log(
        `   ${row.column_name}: ${row.data_type} ${
          row.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'
        } ${row.column_default ? `DEFAULT ${row.column_default}` : ''}`
      )
    })

    // Проверяем, есть ли нужные колонки для CRM
    const neededColumns = ['receiver_user_id', 'call_start_time', 'created_at', 'updated_at']

    console.log('\n🔍 Проверка необходимых колонок для CRM:')
    const existingColumns = structureResult.rows.map((row) => row.column_name)

    neededColumns.forEach((column) => {
      if (existingColumns.includes(column)) {
        console.log(`   ✅ ${column} - есть`)
      } else {
        console.log(`   ❌ ${column} - отсутствует`)
      }
    })

    // Проверяем количество записей
    const countResult = await pool.query('SELECT COUNT(*) FROM calls')
    console.log(`\n📊 Количество записей в таблице calls: ${countResult.rows[0].count}`)
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
  } finally {
    await pool.end()
  }
}

checkCallsStructure()
