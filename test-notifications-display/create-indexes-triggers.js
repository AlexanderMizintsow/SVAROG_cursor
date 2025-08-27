const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

async function createIndexesAndTriggers() {
  try {
    console.log('🔧 Создание индексов и триггеров...')

    // 1. Создаем индексы для таблицы calls
    console.log('\n📊 1. Создание индексов для calls...')

    const callsIndexes = [
      'CREATE INDEX IF NOT EXISTS idx_calls_receiver_user_id ON calls(receiver_user_id)',
      'CREATE INDEX IF NOT EXISTS idx_calls_asterisk_unique_id ON calls(asterisk_unique_id)',
      'CREATE INDEX IF NOT EXISTS idx_calls_created_at ON calls(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_calls_status ON calls(status)',
      'CREATE INDEX IF NOT EXISTS idx_calls_caller_number ON calls(caller_number)',
      'CREATE INDEX IF NOT EXISTS idx_calls_receiver_number ON calls(receiver_number)',
    ]

    for (const index of callsIndexes) {
      try {
        await pool.query(index)
        console.log('✅ Индекс создан')
      } catch (e) {
        console.log('ℹ️ Индекс уже существует или ошибка:', e.message)
      }
    }

    // 2. Создаем индексы для таблицы active_calls
    console.log('\n📱 2. Создание индексов для active_calls...')

    const activeCallsIndexes = [
      'CREATE INDEX IF NOT EXISTS idx_active_calls_call_id ON active_calls(call_id)',
      'CREATE INDEX IF NOT EXISTS idx_active_calls_asterisk_unique_id ON active_calls(asterisk_unique_id)',
      'CREATE INDEX IF NOT EXISTS idx_active_calls_receiver_user_id ON active_calls(receiver_user_id)',
      'CREATE INDEX IF NOT EXISTS idx_active_calls_call_status ON active_calls(call_status)',
    ]

    for (const index of activeCallsIndexes) {
      try {
        await pool.query(index)
        console.log('✅ Индекс создан')
      } catch (e) {
        console.log('ℹ️ Индекс уже существует или ошибка:', e.message)
      }
    }

    // 3. Создаем индексы для таблицы asterisk_events
    console.log('\n🔔 3. Создание индексов для asterisk_events...')

    const asteriskEventsIndexes = [
      'CREATE INDEX IF NOT EXISTS idx_asterisk_events_unique_id ON asterisk_events(asterisk_unique_id)',
      'CREATE INDEX IF NOT EXISTS idx_asterisk_events_event_type ON asterisk_events(event_type)',
      'CREATE INDEX IF NOT EXISTS idx_asterisk_events_created_at ON asterisk_events(created_at)',
    ]

    for (const index of asteriskEventsIndexes) {
      try {
        await pool.query(index)
        console.log('✅ Индекс создан')
      } catch (e) {
        console.log('ℹ️ Индекс уже существует или ошибка:', e.message)
      }
    }

    // 4. Создаем индексы для таблицы call_notifications
    console.log('\n🔔 4. Создание индексов для call_notifications...')

    const callNotificationsIndexes = [
      'CREATE INDEX IF NOT EXISTS idx_call_notifications_call_id ON call_notifications(call_id)',
      'CREATE INDEX IF NOT EXISTS idx_call_notifications_user_id ON call_notifications(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_call_notifications_notification_type ON call_notifications(notification_type)',
      'CREATE INDEX IF NOT EXISTS idx_call_notifications_is_read ON call_notifications(is_read)',
    ]

    for (const index of callNotificationsIndexes) {
      try {
        await pool.query(index)
        console.log('✅ Индекс создан')
      } catch (e) {
        console.log('ℹ️ Индекс уже существует или ошибка:', e.message)
      }
    }

    // 5. Создаем триггер для обновления updated_at в calls
    console.log('\n⚡ 5. Создание триггера для updated_at...')

    try {
      await pool.query(`
        CREATE OR REPLACE FUNCTION update_calls_updated_at()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = NOW();
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql
      `)
      console.log('✅ Функция триггера создана')

      await pool.query(`
        DROP TRIGGER IF EXISTS update_calls_updated_at_trigger ON calls
      `)
      console.log('✅ Старый триггер удален')

      await pool.query(`
        CREATE TRIGGER update_calls_updated_at_trigger
        BEFORE UPDATE ON calls
        FOR EACH ROW EXECUTE FUNCTION update_calls_updated_at()
      `)
      console.log('✅ Триггер для updated_at создан')
    } catch (e) {
      console.log('ℹ️ Триггер уже существует или ошибка:', e.message)
    }

    console.log('\n🎉 Все индексы и триггеры созданы!')
  } catch (error) {
    console.error('❌ Ошибка:', error.message)
  } finally {
    await pool.end()
  }
}

createIndexesAndTriggers()
