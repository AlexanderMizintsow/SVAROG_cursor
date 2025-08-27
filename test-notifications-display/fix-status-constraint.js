const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

async function fixStatusConstraint() {
  try {
    console.log('🔧 Исправление ограничения статуса звонков...')

    // 1. Удаляем старое ограничение
    console.log('\n🗑️ 1. Удаление старого ограничения...')

    try {
      await pool.query(`
        ALTER TABLE calls 
        DROP CONSTRAINT IF EXISTS calls_status_check
      `)
      console.log('✅ Старое ограничение удалено')
    } catch (e) {
      console.log('ℹ️ Ограничение уже удалено или ошибка:', e.message)
    }

    // 2. Создаем новое расширенное ограничение
    console.log('\n✅ 2. Создание нового расширенного ограничения...')

    try {
      await pool.query(`
        ALTER TABLE calls 
        ADD CONSTRAINT calls_status_check 
        CHECK (status IN ('missed', 'accepted', 'processed', 'incoming', 'answered', 'ended', 'ringing', 'active'))
      `)
      console.log('✅ Новое ограничение создано')
    } catch (e) {
      console.log('ℹ️ Ограничение уже существует или ошибка:', e.message)
    }

    // 3. Проверяем, что ограничение создано
    console.log('\n🔍 3. Проверка нового ограничения...')

    const constraintResult = await pool.query(`
      SELECT 
        conname as constraint_name,
        pg_get_constraintdef(oid) as constraint_definition
      FROM pg_constraint 
      WHERE conrelid = 'calls'::regclass 
      AND conname = 'calls_status_check'
    `)

    if (constraintResult.rows.length > 0) {
      console.log('✅ Новое ограничение:')
      console.log(`   ${constraintResult.rows[0].constraint_definition}`)
    } else {
      console.log('❌ Ограничение не найдено')
    }

    console.log('\n🎉 Ограничение статуса звонков исправлено!')
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
  } finally {
    await pool.end()
  }
}

fixStatusConstraint()
