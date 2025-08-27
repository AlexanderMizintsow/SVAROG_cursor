-- =====================================================
-- CRM СИСТЕМА ДЛЯ УПРАВЛЕНИЯ ЗВОНКАМИ
-- Полная структура для интеграции с Asterisk
-- =====================================================

-- Расширение таблицы calls для CRM функциональности
ALTER TABLE calls 
ADD COLUMN IF NOT EXISTS call_duration INTEGER DEFAULT 0, -- длительность звонка в секундах
ADD COLUMN IF NOT EXISTS call_start_time TIMESTAMP, -- время начала разговора
ADD COLUMN IF NOT EXISTS call_end_time TIMESTAMP, -- время окончания разговора
ADD COLUMN IF NOT EXISTS call_type VARCHAR(50) DEFAULT 'incoming', -- тип звонка: incoming, outgoing, internal
ADD COLUMN IF NOT EXISTS call_result VARCHAR(100), -- результат звонка: completed, busy, no_answer, etc.
ADD COLUMN IF NOT EXISTS call_notes TEXT, -- заметки о звонке
ADD COLUMN IF NOT EXISTS call_priority VARCHAR(20) DEFAULT 'normal', -- приоритет: low, normal, high, urgent
ADD COLUMN IF NOT EXISTS call_purpose VARCHAR(100), -- цель звонка: sales, support, consultation, complaint, other
ADD COLUMN IF NOT EXISTS next_contact_date TIMESTAMP, -- дата следующего контакта
ADD COLUMN IF NOT EXISTS assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, -- назначенный пользователь
ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, -- связанная компания
ADD COLUMN IF NOT EXISTS is_crm_processed BOOLEAN DEFAULT FALSE, -- флаг обработки в CRM
ADD COLUMN IF NOT EXISTS receiver_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, -- ID получателя звонка
ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(), -- время создания записи
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(), -- время обновления записи
ADD COLUMN IF NOT EXISTS asterisk_unique_id VARCHAR(100); -- уникальный ID события Asterisk

-- Создание индексов для оптимизации таблицы calls
CREATE INDEX IF NOT EXISTS idx_calls_assigned_user_id ON calls(assigned_user_id);
CREATE INDEX IF NOT EXISTS idx_calls_company_id ON calls(company_id);
CREATE INDEX IF NOT EXISTS idx_calls_call_type ON calls(call_type);
CREATE INDEX IF NOT EXISTS idx_calls_call_result ON calls(call_result);
CREATE INDEX IF NOT EXISTS idx_calls_call_priority ON calls(call_priority);
CREATE INDEX IF NOT EXISTS idx_calls_call_purpose ON calls(call_purpose);
CREATE INDEX IF NOT EXISTS idx_calls_is_crm_processed ON calls(is_crm_processed);
CREATE INDEX IF NOT EXISTS idx_calls_receiver_user_id ON calls(receiver_user_id);
CREATE INDEX IF NOT EXISTS idx_calls_asterisk_unique_id ON calls(asterisk_unique_id);
CREATE INDEX IF NOT EXISTS idx_calls_created_at ON calls(created_at);
CREATE INDEX IF NOT EXISTS idx_calls_status ON calls(status);
CREATE INDEX IF NOT EXISTS idx_calls_caller_number ON calls(caller_number);
CREATE INDEX IF NOT EXISTS idx_calls_receiver_number ON calls(receiver_number);

-- =====================================================
-- ТАБЛИЦА ДЛЯ АКТИВНЫХ ЗВОНКОВ
-- =====================================================
CREATE TABLE IF NOT EXISTS active_calls (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE, -- Связь с основным звонком
    asterisk_channel VARCHAR(100) NOT NULL, -- Канал Asterisk
    asterisk_unique_id VARCHAR(100) UNIQUE NOT NULL, -- Уникальный ID события Asterisk
    caller_number VARCHAR(20) NOT NULL, -- Номер звонящего
    receiver_number VARCHAR(20) NOT NULL, -- Номер получателя
    receiver_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, -- Пользователь, которому звонили
    call_status VARCHAR(20) DEFAULT 'ringing' CHECK (call_status IN ('ringing', 'answered', 'active', 'ended')), -- Статус активного звонка
    call_start_time TIMESTAMP WITHOUT TIME ZONE, -- Время начала разговора
    last_event_time TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(), -- Время последнего события
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Индексы для таблицы active_calls
CREATE INDEX IF NOT EXISTS idx_active_calls_call_id ON active_calls(call_id);
CREATE INDEX IF NOT EXISTS idx_active_calls_asterisk_unique_id ON active_calls(asterisk_unique_id);
CREATE INDEX IF NOT EXISTS idx_active_calls_receiver_user_id ON active_calls(receiver_user_id);
CREATE INDEX IF NOT EXISTS idx_active_calls_call_status ON active_calls(call_status);

-- =====================================================
-- ТАБЛИЦА ДЛЯ СОБЫТИЙ ASTERISK
-- =====================================================
CREATE TABLE IF NOT EXISTS asterisk_events (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(50) NOT NULL, -- Тип события (NewChannel, Dial, Answer, Hangup, etc.)
    asterisk_unique_id VARCHAR(100) NOT NULL, -- Уникальный ID события Asterisk
    channel VARCHAR(100), -- Канал Asterisk
    caller_number VARCHAR(20), -- Номер звонящего
    receiver_number VARCHAR(20), -- Номер получателя
    context VARCHAR(100), -- Контекст Asterisk
    extension VARCHAR(20), -- Внутренний номер
    event_data JSONB, -- Дополнительные данные события
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Индексы для таблицы asterisk_events
CREATE INDEX IF NOT EXISTS idx_asterisk_events_unique_id ON asterisk_events(asterisk_unique_id);
CREATE INDEX IF NOT EXISTS idx_asterisk_events_event_type ON asterisk_events(event_type);
CREATE INDEX IF NOT EXISTS idx_asterisk_events_created_at ON asterisk_events(created_at);

-- =====================================================
-- ТАБЛИЦА ДЛЯ УВЕДОМЛЕНИЙ О ЗВОНКАХ
-- =====================================================
CREATE TABLE IF NOT EXISTS call_notifications (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE, -- Связь с звонком
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, -- Пользователь, которому адресовано уведомление
    notification_type VARCHAR(50) NOT NULL CHECK (notification_type IN ('incoming', 'answered', 'ended')), -- Тип уведомления
    title VARCHAR(255) NOT NULL, -- Заголовок уведомления
    message TEXT NOT NULL, -- Текст уведомления
    is_read BOOLEAN DEFAULT FALSE, -- Прочитано ли уведомление
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Индексы для таблицы call_notifications
CREATE INDEX IF NOT EXISTS idx_call_notifications_call_id ON call_notifications(call_id);
CREATE INDEX IF NOT EXISTS idx_call_notifications_user_id ON call_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_call_notifications_notification_type ON call_notifications(notification_type);
CREATE INDEX IF NOT EXISTS idx_call_notifications_is_read ON call_notifications(is_read);

-- =====================================================
-- ТАБЛИЦА ДЛЯ ТЕГОВ ЗВОНКОВ
-- =====================================================
CREATE TABLE IF NOT EXISTS call_tags (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE, -- Связь с звонком
    tag_name VARCHAR(100) NOT NULL, -- Название тега
    tag_color VARCHAR(7) DEFAULT '#007bff', -- Цвет тега в HEX формате
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Индексы для таблицы call_tags
CREATE INDEX IF NOT EXISTS idx_call_tags_call_id ON call_tags(call_id);
CREATE INDEX IF NOT EXISTS idx_call_tags_tag_name ON call_tags(tag_name);

-- =====================================================
-- ТАБЛИЦА ДЛЯ ИНФОРМАЦИИ О КЛИЕНТАХ
-- =====================================================
CREATE TABLE IF NOT EXISTS call_customers (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE, -- Связь с звонком
    customer_name VARCHAR(255), -- Имя клиента
    customer_email VARCHAR(255), -- Email клиента
    customer_company VARCHAR(255), -- Компания клиента
    customer_address TEXT, -- Адрес клиента
    customer_phone VARCHAR(20), -- Телефон клиента
    customer_notes TEXT, -- Дополнительные заметки
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Индексы для таблицы call_customers
CREATE INDEX IF NOT EXISTS idx_call_customers_call_id ON call_customers(call_id);
CREATE INDEX IF NOT EXISTS idx_call_customers_customer_phone ON call_customers(customer_phone);
CREATE INDEX IF NOT EXISTS idx_call_customers_customer_email ON call_customers(customer_email);

-- =====================================================
-- ТАБЛИЦА ДЛЯ НАПОМИНАНИЙ ПО ЗВОНКАМ
-- =====================================================
CREATE TABLE IF NOT EXISTS call_reminders (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE, -- Связь с звонком
    reminder_text TEXT NOT NULL, -- Текст напоминания
    reminder_date TIMESTAMP WITHOUT TIME ZONE NOT NULL, -- Дата и время напоминания
    reminder_type VARCHAR(50) DEFAULT 'follow_up' CHECK (reminder_type IN ('follow_up', 'callback', 'meeting', 'deadline')), -- Тип напоминания
    is_completed BOOLEAN DEFAULT FALSE, -- Выполнено ли напоминание
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Индексы для таблицы call_reminders
CREATE INDEX IF NOT EXISTS idx_call_reminders_call_id ON call_reminders(call_id);

-- =====================================================
-- ТАБЛИЦА ДЛЯ МЕТАДАННЫХ ЗВОНКОВ
-- =====================================================
CREATE TABLE IF NOT EXISTS call_metadata (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE,
    metadata_key VARCHAR(100) NOT NULL,
    metadata_value TEXT,
    metadata_type VARCHAR(50) DEFAULT 'string', -- тип данных: string, number, boolean, json
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Индексы для таблицы метаданных
CREATE INDEX IF NOT EXISTS idx_call_metadata_call_id ON call_metadata(call_id);
CREATE INDEX IF NOT EXISTS idx_call_metadata_key ON call_metadata(metadata_key);

-- =====================================================
-- ТАБЛИЦА ДЛЯ ИСТОРИИ ИЗМЕНЕНИЙ ЗВОНКОВ
-- =====================================================
CREATE TABLE IF NOT EXISTS call_history (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action_type VARCHAR(100) NOT NULL, -- тип действия: status_change, note_added, customer_updated, etc.
    action_description TEXT, -- описание действия
    old_value TEXT, -- старое значение
    new_value TEXT, -- новое значение
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Индексы для таблицы истории
CREATE INDEX IF NOT EXISTS idx_call_history_call_id ON call_history(call_id);
CREATE INDEX IF NOT EXISTS idx_call_history_user_id ON call_history(user_id);
CREATE INDEX IF NOT EXISTS idx_call_history_action_type ON call_history(action_type);
CREATE INDEX IF NOT EXISTS idx_call_history_created_at ON call_history(created_at);

-- =====================================================
-- ТРИГГЕРЫ ДЛЯ АВТОМАТИЧЕСКОГО ОБНОВЛЕНИЯ
-- =====================================================

-- Триггер для автоматического обновления поля updated_at в таблице calls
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

-- Триггер для автоматического обновления поля updated_at в active_calls
CREATE OR REPLACE FUNCTION update_active_calls_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_active_calls_updated_at_trigger ON active_calls;
CREATE TRIGGER update_active_calls_updated_at_trigger
BEFORE UPDATE ON active_calls
FOR EACH ROW EXECUTE FUNCTION update_active_calls_updated_at();

-- Триггер для автоматического обновления поля updated_at в call_customers
CREATE OR REPLACE FUNCTION update_call_customers_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_call_customers_updated_at_trigger ON call_customers;
CREATE TRIGGER update_call_customers_updated_at_trigger
BEFORE UPDATE ON call_customers
FOR EACH ROW EXECUTE FUNCTION update_call_customers_updated_at();

-- =====================================================
-- РАСШИРЕНИЕ ТАБЛИЦЫ USER_PHONES
-- =====================================================

-- Добавляем колонки для приоритета и активности номеров
ALTER TABLE user_phones 
ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 1, -- приоритет номера (1 - основной, 2 - дополнительный)
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE; -- активен ли номер

-- Создаем индекс для оптимизации поиска активных номеров
CREATE INDEX IF NOT EXISTS idx_user_phones_active ON user_phones(is_active);
CREATE INDEX IF NOT EXISTS idx_user_phones_priority ON user_phones(priority);

-- =====================================================
-- ФУНКЦИИ ДЛЯ РАБОТЫ С CRM
-- =====================================================

-- Функция для создания уведомления о звонке
CREATE OR REPLACE FUNCTION create_call_notification(
    p_call_id INTEGER,
    p_user_id INTEGER,
    p_notification_type VARCHAR(50),
    p_title VARCHAR(255),
    p_message TEXT
)
RETURNS INTEGER AS $$
DECLARE
    v_notification_id INTEGER;
BEGIN
    INSERT INTO call_notifications (
        call_id, user_id, notification_type, title, message
    ) VALUES (
        p_call_id, p_user_id, p_notification_type, p_title, p_message
    ) RETURNING id INTO v_notification_id;
    
    RETURN v_notification_id;
END;
$$ LANGUAGE plpgsql;

-- Функция для получения активных звонков пользователя
CREATE OR REPLACE FUNCTION get_user_active_calls(p_user_id INTEGER)
RETURNS TABLE (
    call_id INTEGER,
    caller_number VARCHAR(20),
    receiver_number VARCHAR(20),
    call_status VARCHAR(20),
    call_start_time TIMESTAMP,
    created_at TIMESTAMP
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ac.call_id,
        ac.caller_number,
        ac.receiver_number,
        ac.call_status,
        ac.call_start_time,
        ac.created_at
    FROM active_calls ac
    WHERE ac.receiver_user_id = p_user_id
    AND ac.call_status IN ('ringing', 'answered', 'active')
    ORDER BY ac.created_at DESC;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- ИСПРАВЛЕНИЕ ОГРАНИЧЕНИЙ СТАТУСА ЗВОНКОВ
-- =====================================================

-- Удаляем старое ограничение calls_status_check если оно существует
ALTER TABLE calls 
DROP CONSTRAINT IF EXISTS calls_status_check;

-- Создаем новое расширенное ограничение для статуса звонков
-- Это ограничение разрешает все необходимые статусы для CRM системы
ALTER TABLE calls 
ADD CONSTRAINT calls_status_check 
CHECK (status IN ('missed', 'accepted', 'processed', 'incoming', 'answered', 'ended', 'ringing', 'active'));

-- Комментарий к ограничению
COMMENT ON CONSTRAINT calls_status_check ON calls IS 'Разрешенные статусы звонков для CRM системы: missed, accepted, processed, incoming, answered, ended, ringing, active';

-- =====================================================
-- ЗАВЕРШЕНИЕ НАСТРОЙКИ CRM СИСТЕМЫ
-- =====================================================

-- Проверяем, что все таблицы созданы
DO $$
DECLARE
    table_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO table_count
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('active_calls', 'asterisk_events', 'call_notifications', 'call_tags', 'call_customers', 'call_reminders');
    
    IF table_count = 6 THEN
        RAISE NOTICE '✅ Все таблицы CRM системы успешно созданы';
    ELSE
        RAISE NOTICE '⚠️ Создано % из 6 таблиц CRM системы', table_count;
    END IF;
END $$;

-- Выводим информацию о созданной системе
SELECT 
    'CRM система звонков успешно настроена' as status,
    COUNT(*) as tables_count,
    'Готова к интеграции с Asterisk' as readiness
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('active_calls', 'asterisk_events', 'call_notifications', 'call_tags', 'call_customers', 'call_reminders');
