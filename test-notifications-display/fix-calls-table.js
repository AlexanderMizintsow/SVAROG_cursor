const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

async function fixCallsTable() {
  try {
    console.log('🔧 Исправление таблицы calls...')

    // Проверяем текущую структуру
    console.log('\n📊 Текущая структура таблицы calls:')
    const structureResult = await pool.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_name = 'calls'
      ORDER BY ordinal_position
    `)

    structureResult.rows.forEach((row) => {
      console.log(`   ${row.column_name}: ${row.data_type}`)
    })

    // Добавляем недостающие колонки по очереди
    console.log('\n📞 Добавление недостающих колонок...')

    // 1. receiver_user_id
    try {
      await pool.query(`
        ALTER TABLE calls 
        ADD COLUMN IF NOT EXISTS receiver_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL
      `)
      console.log('✅ receiver_user_id добавлена')
    } catch (e) {
      console.log('ℹ️ receiver_user_id уже существует или ошибка:', e.message)
    }

    // 2. created_at
    try {
      await pool.query(`
        ALTER TABLE calls 
        ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
      `)
      console.log('✅ created_at добавлена')
    } catch (e) {
      console.log('ℹ️ created_at уже существует или ошибка:', e.message)
    }

    // 3. updated_at
    try {
      await pool.query(`
        ALTER TABLE calls 
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
      `)
      console.log('✅ updated_at добавлена')
    } catch (e) {
      console.log('ℹ️ updated_at уже существует или ошибка:', e.message)
    }

    // 4. asterisk_unique_id
    try {
      await pool.query(`
        ALTER TABLE calls 
        ADD COLUMN IF NOT EXISTS asterisk_unique_id VARCHAR(100)
      `)
      console.log('✅ asterisk_unique_id добавлена')
    } catch (e) {
      console.log('ℹ️ asterisk_unique_id уже существует или ошибка:', e.message)
    }

    console.log('\n🎉 Таблица calls исправлена!')
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
  } finally {
    await pool.end()
  }
}

fixCallsTable()
