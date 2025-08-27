const { Pool } = require('pg')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

async function addMissingCrmTables() {
  try {
    console.log('🔧 Добавление недостающих таблиц и колонок CRM системы...')

    // 1. Добавляем недостающие колонки в таблицу calls
    console.log('\n📞 1. Расширение таблицы calls...')

    const alterCallsResult = await pool.query(`
      ALTER TABLE calls 
      ADD COLUMN IF NOT EXISTS receiver_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS asterisk_unique_id VARCHAR(100)
    `)
    console.log('✅ Колонки добавлены в таблицу calls')

    // 2. Создаем таблицу active_calls
    console.log('\n📱 2. Создание таблицы active_calls...')

    const createActiveCallsResult = await pool.query(`
      CREATE TABLE IF NOT EXISTS active_calls (
        id SERIAL PRIMARY KEY,
        call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE,
        asterisk_channel VARCHAR(100) NOT NULL,
        asterisk_unique_id VARCHAR(100) UNIQUE NOT NULL,
        caller_number VARCHAR(20) NOT NULL,
        receiver_number VARCHAR(20) NOT NULL,
        receiver_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        call_status VARCHAR(20) DEFAULT 'ringing' CHECK (call_status IN ('ringing', 'answered', 'active', 'ended')),
        call_start_time TIMESTAMP WITHOUT TIME ZONE,
        last_event_time TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
      )
    `)
    console.log('✅ Таблица active_calls создана')

    // 3. Создаем таблицу asterisk_events
    console.log('\n🔔 3. Создание таблицы asterisk_events...')

    const createAsteriskEventsResult = await pool.query(`
      CREATE TABLE IF NOT EXISTS asterisk_events (
        id SERIAL PRIMARY KEY,
        event_type VARCHAR(50) NOT NULL,
        asterisk_unique_id VARCHAR(100) NOT NULL,
        channel VARCHAR(100),
        caller_number VARCHAR(20),
        receiver_number VARCHAR(20),
        context VARCHAR(100),
        extension VARCHAR(20),
        event_data JSONB,
        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
      )
    `)
    console.log('✅ Таблица asterisk_events создана')

    // 4. Создаем таблицу call_notifications
    console.log('\n🔔 4. Создание таблицы call_notifications...')

    const createCallNotificationsResult = await pool.query(`
      CREATE TABLE IF NOT EXISTS call_notifications (
        id SERIAL PRIMARY KEY,
        call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        notification_type VARCHAR(50) NOT NULL CHECK (notification_type IN ('incoming', 'answered', 'ended')),
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
      )
    `)
    console.log('✅ Таблица call_notifications создана')

    // 5. Создаем индексы для оптимизации
    console.log('\n📊 5. Создание индексов...')

    const createIndexesResult = await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_calls_receiver_user_id ON calls(receiver_user_id);
      CREATE INDEX IF NOT EXISTS idx_calls_asterisk_unique_id ON calls(asterisk_unique_id);
      CREATE INDEX IF NOT EXISTS idx_calls_created_at ON calls(created_at);
      CREATE INDEX IF NOT EXISTS idx_active_calls_call_id ON active_calls(call_id);
      CREATE INDEX IF NOT EXISTS idx_active_calls_asterisk_unique_id ON active_calls(asterisk_unique_id);
      CREATE INDEX IF NOT EXISTS idx_active_calls_receiver_user_id ON active_calls(receiver_user_id);
      CREATE INDEX IF NOT EXISTS idx_asterisk_events_unique_id ON asterisk_events(asterisk_unique_id);
      CREATE INDEX IF NOT EXISTS idx_call_notifications_call_id ON call_notifications(call_id);
      CREATE INDEX IF NOT EXISTS idx_call_notifications_user_id ON call_notifications(user_id);
    `)
    console.log('✅ Индексы созданы')

    // 6. Создаем триггер для обновления updated_at
    console.log('\n⚡ 6. Создание триггера для updated_at...')

    const createTriggerResult = await pool.query(`
      CREATE OR REPLACE FUNCTION update_calls_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
          NEW.updated_at = NOW();
          RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
      
      DROP TRIGGER IF EXISTS update_calls_updated_at_trigger ON calls;
      CREATE TRIGGER update_calls_updated_at_trigger
      BEFORE UPDATE ON calls
      FOR EACH ROW EXECUTE FUNCTION update_calls_updated_at();
    `)
    console.log('✅ Триггер для updated_at создан')

    console.log('\n🎉 Все недостающие таблицы и колонки CRM системы успешно добавлены!')
  } catch (error) {
    console.error('❌ Ошибка при добавлении таблиц:', error.message)
  } finally {
    await pool.end()
  }
}

addMissingCrmTables()
