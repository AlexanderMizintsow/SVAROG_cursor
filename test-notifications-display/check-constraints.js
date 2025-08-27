const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

async function checkConstraints() {
  try {
    console.log('🔍 Проверка ограничений таблицы calls...')

    // Проверяем ограничения таблицы calls
    const constraintsResult = await pool.query(`
      SELECT 
        conname as constraint_name,
        pg_get_constraintdef(oid) as constraint_definition
      FROM pg_constraint 
      WHERE conrelid = 'calls'::regclass
    `)

    console.log('\n📊 Ограничения таблицы calls:')
    if (constraintsResult.rows.length > 0) {
      constraintsResult.rows.forEach((row) => {
        console.log(`   ${row.constraint_name}: ${row.constraint_definition}`)
      })
    } else {
      console.log('   Нет ограничений')
    }

    // Проверяем текущие значения в колонке status
    const statusValuesResult = await pool.query(`
      SELECT DISTINCT status, COUNT(*) as count
      FROM calls 
      GROUP BY status
      ORDER BY status
    `)

    console.log('\n📊 Текущие значения в колонке status:')
    statusValuesResult.rows.forEach((row) => {
      console.log(`   ${row.status}: ${row.count} записей`)
    })

    // Проверяем, какие значения разрешены
    const allowedStatuses = ['missed', 'accepted', 'processed', 'incoming', 'answered', 'ended']

    console.log('\n🔍 Проверка разрешенных значений:')
    allowedStatuses.forEach((status) => {
      const exists = statusValuesResult.rows.some((row) => row.status === status)
      if (exists) {
        console.log(`   ✅ ${status} - используется`)
      } else {
        console.log(`   ❌ ${status} - не используется`)
      }
    })
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
  } finally {
    await pool.end()
  }
}

checkConstraints()
