const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

async function checkUser2() {
  try {
    console.log('🔍 Проверка пользователя с ID = 2...')

    // Проверяем пользователя с ID = 2
    const userResult = await pool.query(`
      SELECT 
        u.id,
        u.first_name,
        u.last_name,
        u.username,
        u.email
      FROM users u
      WHERE u.id = 2
    `)

    if (userResult.rows.length > 0) {
      const user = userResult.rows[0]
      console.log('✅ Пользователь найден:', user)
    } else {
      console.log('❌ Пользователь с ID = 2 не найден')
      return
    }

    // Проверяем номера телефонов пользователя с ID = 2
    const phonesResult = await pool.query(`
      SELECT 
        up.id,
        up.user_id,
        up.phone_number,
        up.phone_type
      FROM user_phones up
      WHERE up.user_id = 2
    `)

    console.log('\n📱 Номера телефонов пользователя:')
    if (phonesResult.rows.length > 0) {
      phonesResult.rows.forEach((phone) => {
        console.log(`   ID: ${phone.id}, Номер: ${phone.phone_number}, Тип: ${phone.phone_type}`)
      })
    } else {
      console.log('   Нет номеров телефонов')
    }

    // Проверяем, есть ли номер 109
    const phone109Result = await pool.query(`
      SELECT 
        up.user_id,
        u.first_name,
        u.last_name,
        up.phone_number
      FROM user_phones up
      JOIN users u ON up.user_id = u.id
      WHERE up.phone_number = '109'
    `)

    console.log('\n🔍 Поиск номера 109:')
    if (phone109Result.rows.length > 0) {
      phone109Result.rows.forEach((row) => {
        console.log(
          `   Номер 109 принадлежит пользователю ${row.user_id}: ${row.first_name} ${row.last_name}`
        )
      })
    } else {
      console.log('   Номер 109 не найден')
    }
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
  } finally {
    await pool.end()
  }
}

checkUser2()

