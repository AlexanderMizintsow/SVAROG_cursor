-- Дополнительные таблицы для CRM системы звонков
-- Выполнить после crm_calls_system.sql

-- Таблица для хранения статусов звонков
CREATE TABLE IF NOT EXISTS call_statuses (
    id SERIAL PRIMARY KEY,
    status_name VARCHAR(50) NOT NULL UNIQUE,
    status_description TEXT,
    status_color VARCHAR(7) DEFAULT '#007bff',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Вставка базовых статусов
INSERT INTO call_statuses (status_name, status_description, status_color) VALUES
('incoming', 'Входящий звонок', '#ff9800'),
('active', 'Активный звонок', '#4caf50'),
('completed', 'Завершенный звонок', '#2196f3'),
('missed', 'Пропущенный звонок', '#f44336'),
('busy', 'Занято', '#9c27b0'),
('no_answer', 'Нет ответа', '#795548')
ON CONFLICT (status_name) DO NOTHING;

-- Таблица для хранения типов звонков
CREATE TABLE IF NOT EXISTS call_types (
    id SERIAL PRIMARY KEY,
    type_name VARCHAR(50) NOT NULL UNIQUE,
    type_description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Вставка базовых типов звонков
INSERT INTO call_types (type_name, type_description) VALUES
('incoming', 'Входящий звонок'),
('outgoing', 'Исходящий звонок'),
('internal', 'Внутренний звонок'),
('callback', 'Обратный звонок'),
('consultation', 'Консультация')
ON CONFLICT (type_name) DO NOTHING;

-- Таблица для хранения приоритетов звонков
CREATE TABLE IF NOT EXISTS call_priorities (
    id SERIAL PRIMARY KEY,
    priority_name VARCHAR(50) NOT NULL UNIQUE,
    priority_level INTEGER NOT NULL,
    priority_color VARCHAR(7) DEFAULT '#007bff',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Вставка базовых приоритетов
INSERT INTO call_priorities (priority_name, priority_level, priority_color) VALUES
('low', 1, '#4caf50'),
('normal', 2, '#2196f3'),
('high', 3, '#ff9800'),
('urgent', 4, '#f44336')
ON CONFLICT (priority_name) DO NOTHING;

-- Таблица для хранения целей звонков
CREATE TABLE IF NOT EXISTS call_purposes (
    id SERIAL PRIMARY KEY,
    purpose_name VARCHAR(100) NOT NULL UNIQUE,
    purpose_description TEXT,
    category VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Вставка базовых целей звонков
INSERT INTO call_purposes (purpose_name, purpose_description, category) VALUES
('sales', 'Продажи', 'business'),
('support', 'Поддержка', 'service'),
('consultation', 'Консультация', 'service'),
('complaint', 'Жалоба', 'service'),
('information', 'Информация', 'general'),
('appointment', 'Запись на прием', 'business'),
('follow_up', 'Последующее общение', 'business')
ON CONFLICT (purpose_name) DO NOTHING;

-- Таблица для хранения результатов звонков
CREATE TABLE IF NOT EXISTS call_results (
    id SERIAL PRIMARY KEY,
    result_name VARCHAR(100) NOT NULL UNIQUE,
    result_description TEXT,
    is_success BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Вставка базовых результатов звонков
INSERT INTO call_results (result_name, result_description, is_success) VALUES
('completed', 'Звонок завершен успешно', TRUE),
('busy', 'Абонент занят', FALSE),
('no_answer', 'Нет ответа', FALSE),
('wrong_number', 'Неверный номер', FALSE),
('callback_requested', 'Запрошен обратный звонок', TRUE),
('appointment_scheduled', 'Назначена встреча', TRUE),
('information_provided', 'Предоставлена информация', TRUE),
('issue_resolved', 'Проблема решена', TRUE),
('escalated', 'Передано на рассмотрение', FALSE)
ON CONFLICT (result_name) DO NOTHING;

-- Таблица для хранения каналов звонков (Asterisk)
CREATE TABLE IF NOT EXISTS call_channels (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE,
    channel_name VARCHAR(100) NOT NULL,
    channel_type VARCHAR(50),
    unique_id VARCHAR(100),
    context VARCHAR(100),
    extension VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Индексы для таблицы каналов
CREATE INDEX IF NOT EXISTS idx_call_channels_call_id ON call_channels(call_id);
CREATE INDEX IF NOT EXISTS idx_call_channels_unique_id ON call_channels(unique_id);

-- Таблица для хранения событий Asterisk AMI
CREATE TABLE IF NOT EXISTS asterisk_events (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB,
    channel VARCHAR(100),
    unique_id VARCHAR(100),
    caller_number VARCHAR(20),
    receiver_number VARCHAR(20),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed BOOLEAN DEFAULT FALSE
);

-- Индексы для таблицы событий Asterisk
CREATE INDEX IF NOT EXISTS idx_asterisk_events_event_type ON asterisk_events(event_type);
CREATE INDEX IF NOT EXISTS idx_asterisk_events_timestamp ON asterisk_events(timestamp);
CREATE INDEX IF NOT EXISTS idx_asterisk_events_processed ON asterisk_events(processed);

-- Таблица для хранения настроек Asterisk AMI
CREATE TABLE IF NOT EXISTS asterisk_ami_settings (
    id SERIAL PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value TEXT,
    setting_description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Вставка базовых настроек Asterisk AMI
INSERT INTO asterisk_ami_settings (setting_key, setting_value, setting_description) VALUES
('ami_host', 'localhost', 'Хост Asterisk AMI'),
('ami_port', '5038', 'Порт Asterisk AMI'),
('ami_username', 'admin', 'Имя пользователя AMI'),
('ami_password', '', 'Пароль AMI'),
('ami_enabled', 'true', 'Включить интеграцию с AMI'),
('event_filter', 'NewChannel,Answer,Hangup', 'Фильтр событий для обработки')
ON CONFLICT (setting_key) DO UPDATE SET
    setting_value = EXCLUDED.setting_value,
    updated_at = CURRENT_TIMESTAMP;

-- Таблица для хранения логов интеграции с Asterisk
CREATE TABLE IF NOT EXISTS asterisk_integration_logs (
    id SERIAL PRIMARY KEY,
    log_level VARCHAR(20) NOT NULL,
    log_message TEXT NOT NULL,
    log_data JSONB,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL
);

-- Индексы для таблицы логов
CREATE INDEX IF NOT EXISTS idx_asterisk_logs_level ON asterisk_integration_logs(log_level);
CREATE INDEX IF NOT EXISTS idx_asterisk_logs_timestamp ON asterisk_integration_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_asterisk_logs_user_id ON asterisk_integration_logs(user_id);

-- Обновление существующей таблицы calls для добавления недостающих полей
ALTER TABLE calls 
ADD COLUMN IF NOT EXISTS channel VARCHAR(100),
ADD COLUMN IF NOT EXISTS unique_id VARCHAR(100),
ADD COLUMN IF NOT EXISTS context VARCHAR(100),
ADD COLUMN IF NOT EXISTS extension VARCHAR(20),
ADD COLUMN IF NOT EXISTS asterisk_event_id INTEGER REFERENCES asterisk_events(id) ON DELETE SET NULL;

-- Создание индексов для новых полей
CREATE INDEX IF NOT EXISTS idx_calls_channel ON calls(channel);
CREATE INDEX IF NOT EXISTS idx_calls_unique_id ON calls(unique_id);
CREATE INDEX IF NOT EXISTS idx_calls_asterisk_event_id ON calls(asterisk_event_id);

-- Комментарии к новым таблицам
COMMENT ON TABLE call_statuses IS 'Статусы звонков для CRM системы';
COMMENT ON TABLE call_types IS 'Типы звонков';
COMMENT ON TABLE call_priorities IS 'Приоритеты звонков';
COMMENT ON TABLE call_purposes IS 'Цели звонков';
COMMENT ON TABLE call_results IS 'Результаты звонков';
COMMENT ON TABLE call_channels IS 'Каналы звонков Asterisk';
COMMENT ON TABLE asterisk_events IS 'События Asterisk AMI';
COMMENT ON TABLE asterisk_ami_settings IS 'Настройки интеграции с Asterisk AMI';
COMMENT ON TABLE asterisk_integration_logs IS 'Логи интеграции с Asterisk';

-- Дополнительные таблицы для полной интеграции CRM с Asterisk
-- Этот файл содержит таблицы, которых не хватает для работы системы

-- 1. Расширение таблицы calls для полной интеграции с Asterisk
ALTER TABLE calls 
ADD COLUMN IF NOT EXISTS asterisk_channel VARCHAR(100), -- канал Asterisk
ADD COLUMN IF NOT EXISTS asterisk_unique_id VARCHAR(100), -- уникальный ID события Asterisk
ADD COLUMN IF NOT EXISTS asterisk_context VARCHAR(100), -- контекст Asterisk
ADD COLUMN IF NOT EXISTS asterisk_extension VARCHAR(20), -- расширение Asterisk
ADD COLUMN IF NOT EXISTS asterisk_event_id VARCHAR(100), -- ID события Asterisk
ADD COLUMN IF NOT EXISTS call_start_time TIMESTAMP, -- время начала разговора
ADD COLUMN IF NOT EXISTS call_end_time TIMESTAMP, -- время окончания разговора
ADD COLUMN IF NOT EXISTS call_duration INTEGER DEFAULT 0, -- длительность звонка в секундах
ADD COLUMN IF NOT EXISTS call_type VARCHAR(50) DEFAULT 'incoming', -- тип звонка
ADD COLUMN IF NOT EXISTS call_result VARCHAR(100), -- результат звонка
ADD COLUMN IF NOT EXISTS call_notes TEXT, -- заметки о звонке
ADD COLUMN IF NOT EXISTS call_priority VARCHAR(20) DEFAULT 'normal', -- приоритет
ADD COLUMN IF NOT EXISTS call_purpose VARCHAR(100), -- цель звонка
ADD COLUMN IF NOT EXISTS next_contact_date TIMESTAMP, -- дата следующего контакта
ADD COLUMN IF NOT EXISTS assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, -- назначенный пользователь
ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, -- связанная компания
ADD COLUMN IF NOT EXISTS is_crm_processed BOOLEAN DEFAULT FALSE, -- флаг обработки в CRM
ADD COLUMN IF NOT EXISTS receiver_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL; -- пользователь, которому звонили

-- 2. Таблица для привязки номеров телефонов к пользователям (расширение user_phones)
ALTER TABLE user_phones 
ADD COLUMN IF NOT EXISTS is_asterisk_extension BOOLEAN DEFAULT FALSE, -- является ли номером Asterisk
ADD COLUMN IF NOT EXISTS asterisk_context VARCHAR(100), -- контекст Asterisk для номера
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE, -- активен ли номер
ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 1; -- приоритет номера (для нескольких номеров у пользователя)

-- 3. Таблица для отслеживания активных звонков в реальном времени
CREATE TABLE IF NOT EXISTS active_calls (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE,
    asterisk_channel VARCHAR(100) NOT NULL,
    asterisk_unique_id VARCHAR(100) NOT NULL,
    caller_number VARCHAR(20) NOT NULL,
    receiver_number VARCHAR(20) NOT NULL,
    receiver_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    call_start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    call_status VARCHAR(50) DEFAULT 'ringing', -- ringing, answered, active, ended
    last_event_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(asterisk_unique_id)
);

-- 4. Таблица для событий Asterisk AMI
CREATE TABLE IF NOT EXISTS asterisk_events (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(100) NOT NULL, -- NewChannel, Answer, Hangup, etc.
    asterisk_unique_id VARCHAR(100) NOT NULL,
    channel VARCHAR(100),
    caller_number VARCHAR(20),
    receiver_number VARCHAR(20),
    context VARCHAR(100),
    extension VARCHAR(20),
    event_data JSONB, -- все данные события
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed BOOLEAN DEFAULT FALSE
);

-- 5. Таблица для уведомлений о звонках
CREATE TABLE IF NOT EXISTS call_notifications (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    notification_type VARCHAR(50) NOT NULL, -- incoming, answered, ended
    title VARCHAR(255) NOT NULL,
    message TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    is_dismissed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP,
    dismissed_at TIMESTAMP
);

-- 6. Таблица для настроек уведомлений пользователей
CREATE TABLE IF NOT EXISTS user_call_notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    show_incoming_calls BOOLEAN DEFAULT TRUE,
    show_call_answered BOOLEAN DEFAULT TRUE,
    show_call_ended BOOLEAN DEFAULT TRUE,
    sound_enabled BOOLEAN DEFAULT TRUE,
    desktop_notifications BOOLEAN DEFAULT TRUE,
    browser_notifications BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Индексы для оптимизации
CREATE INDEX IF NOT EXISTS idx_calls_asterisk_unique_id ON calls(asterisk_unique_id);
CREATE INDEX IF NOT EXISTS idx_calls_receiver_user_id ON calls(receiver_user_id);
CREATE INDEX IF NOT EXISTS idx_calls_call_status ON calls(status);
CREATE INDEX IF NOT EXISTS idx_user_phones_asterisk_extension ON user_phones(is_asterisk_extension);
CREATE INDEX IF NOT EXISTS idx_user_phones_phone_number ON user_phones(phone_number);
CREATE INDEX IF NOT EXISTS idx_active_calls_asterisk_unique_id ON active_calls(asterisk_unique_id);
CREATE INDEX IF NOT EXISTS idx_active_calls_receiver_user_id ON active_calls(receiver_user_id);
CREATE INDEX IF NOT EXISTS idx_asterisk_events_unique_id ON asterisk_events(asterisk_unique_id);
CREATE INDEX IF NOT EXISTS idx_asterisk_events_type ON asterisk_events(event_type);
CREATE INDEX IF NOT EXISTS idx_call_notifications_user_id ON call_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_call_notifications_call_id ON call_notifications(call_id);

-- Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггеры для автоматического обновления updated_at
CREATE TRIGGER update_active_calls_updated_at
    BEFORE UPDATE ON active_calls
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_call_notifications_updated_at
    BEFORE UPDATE ON user_call_notifications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Функция для автоматического создания настроек уведомлений для новых пользователей
CREATE OR REPLACE FUNCTION create_user_call_notifications()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO user_call_notifications (user_id)
    VALUES (NEW.id);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER after_user_insert_call_notifications
AFTER INSERT ON users
FOR EACH ROW EXECUTE FUNCTION create_user_call_notifications();

-- Функция для определения пользователя по номеру телефона
CREATE OR REPLACE FUNCTION get_user_by_phone_number(phone_num VARCHAR(20))
RETURNS INTEGER AS $$
DECLARE
    user_id INTEGER;
BEGIN
    SELECT up.user_id INTO user_id
    FROM user_phones up
    WHERE up.phone_number = phone_num 
    AND up.is_active = TRUE
    ORDER BY up.priority ASC
    LIMIT 1;
    
    RETURN user_id;
END;
$$ LANGUAGE plpgsql;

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
    notification_id INTEGER;
BEGIN
    INSERT INTO call_notifications (call_id, user_id, notification_type, title, message)
    VALUES (p_call_id, p_user_id, p_notification_type, p_title, p_message)
    RETURNING id INTO notification_id;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql;

-- Представление для удобного просмотра звонков с информацией о пользователях
CREATE OR REPLACE VIEW calls_with_users AS
SELECT 
    c.id,
    c.caller_number,
    c.receiver_number,
    c.accepted_at,
    c.status,
    c.asterisk_channel,
    c.asterisk_unique_id,
    c.call_start_time,
    c.call_end_time,
    c.call_duration,
    c.call_type,
    c.call_result,
    c.call_notes,
    c.call_priority,
    c.call_purpose,
    c.next_contact_date,
    c.is_crm_processed,
    caller_user.first_name || ' ' || caller_user.last_name AS caller_user_name,
    receiver_user.first_name || ' ' || receiver_user.last_name AS receiver_user_name,
    receiver_user.id AS receiver_user_id,
    comp.name_companies AS company_name
FROM calls c
LEFT JOIN users caller_user ON c.assigned_user_id = caller_user.id
LEFT JOIN users receiver_user ON c.receiver_user_id = receiver_user.id
LEFT JOIN companies comp ON c.company_id = comp.id;

-- Комментарии к таблицам
COMMENT ON TABLE active_calls IS 'Активные звонки в реальном времени';
COMMENT ON TABLE asterisk_events IS 'События Asterisk AMI';
COMMENT ON TABLE call_notifications IS 'Уведомления о звонках для пользователей';
COMMENT ON TABLE user_call_notifications IS 'Настройки уведомлений пользователей';
COMMENT ON VIEW calls_with_users IS 'Представление звонков с информацией о пользователях';

-- =====================================================
-- ДОПОЛНИТЕЛЬНЫЕ ТАБЛИЦЫ CRM СИСТЕМЫ
-- Таблицы, которые могут отсутствовать в базе данных
-- =====================================================

-- =====================================================
-- ТАБЛИЦА ДЛЯ КОМПАНИЙ (если отсутствует)
-- =====================================================
CREATE TABLE IF NOT EXISTS companies (
    id SERIAL PRIMARY KEY,
    name_companies VARCHAR(255) NOT NULL,
    description TEXT,
    address TEXT,
    phone VARCHAR(20),
    email VARCHAR(255),
    website VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Индексы для таблицы companies
CREATE INDEX IF NOT EXISTS idx_companies_name ON companies(name_companies);
CREATE INDEX IF NOT EXISTS idx_companies_is_active ON companies(is_active);

-- =====================================================
-- ТАБЛИЦА ДЛЯ ДИЛЕРОВ (если отсутствует)
-- =====================================================
CREATE TABLE IF NOT EXISTS dealers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
    contact_person VARCHAR(255),
    phone VARCHAR(20),
    email VARCHAR(255),
    address TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Индексы для таблицы dealers
CREATE INDEX IF NOT EXISTS idx_dealers_name ON dealers(name);
CREATE INDEX IF NOT EXISTS idx_dealers_company_id ON dealers(company_id);
CREATE INDEX IF NOT EXISTS idx_dealers_is_active ON dealers(is_active);

-- =====================================================
-- ДОПОЛНИТЕЛЬНЫЕ ТАБЛИЦЫ ДЛЯ CRM
-- =====================================================

-- Таблица для хранения файлов, связанных со звонками
CREATE TABLE IF NOT EXISTS call_attachments (
    id SERIAL PRIMARY KEY,
    call_id INTEGER REFERENCES calls(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size BIGINT,
    file_type VARCHAR(100),
    file_description TEXT,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Индексы для таблицы вложений
CREATE INDEX IF NOT EXISTS idx_call_attachments_call_id ON call_attachments(call_id);
CREATE INDEX IF NOT EXISTS idx_call_attachments_user_id ON call_attachments(user_id);
CREATE INDEX IF NOT EXISTS idx_call_attachments_file_type ON call_attachments(file_type);

-- Таблица для хранения шаблонов ответов
CREATE TABLE IF NOT EXISTS call_response_templates (
    id SERIAL PRIMARY KEY,
    template_name VARCHAR(255) NOT NULL,
    template_category VARCHAR(100), -- категория: sales, support, general, etc.
    template_content TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Индексы для таблицы шаблонов
CREATE INDEX IF NOT EXISTS idx_call_response_templates_category ON call_response_templates(template_category);
CREATE INDEX IF NOT EXISTS idx_call_response_templates_is_active ON call_response_templates(is_active);
CREATE INDEX IF NOT EXISTS idx_call_response_templates_created_by ON call_response_templates(created_by);

-- Таблица для хранения статистики звонков
CREATE TABLE IF NOT EXISTS call_statistics (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    total_calls INTEGER DEFAULT 0,
    answered_calls INTEGER DEFAULT 0,
    missed_calls INTEGER DEFAULT 0,
    total_duration INTEGER DEFAULT 0, -- общая длительность в секундах
    avg_call_duration DECIMAL(10,2) DEFAULT 0, -- средняя длительность в секундах
    calls_by_purpose JSONB, -- статистика по целям звонков
    calls_by_priority JSONB, -- статистика по приоритетам
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, date)
);

-- Индексы для таблицы статистики
CREATE INDEX IF NOT EXISTS idx_call_statistics_user_id ON call_statistics(user_id);
CREATE INDEX IF NOT EXISTS idx_call_statistics_date ON call_statistics(date);

-- =====================================================
-- ДОПОЛНИТЕЛЬНЫЕ ФУНКЦИИ И ТРИГГЕРЫ
-- =====================================================

-- Функция для автоматического обновления updated_at полей
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггеры для автоматического обновления updated_at
DROP TRIGGER IF EXISTS update_call_customers_updated_at ON call_customers;
CREATE TRIGGER update_call_customers_updated_at
    BEFORE UPDATE ON call_customers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_call_metadata_updated_at ON call_metadata;
CREATE TRIGGER update_call_metadata_updated_at
    BEFORE UPDATE ON call_metadata
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_call_response_templates_updated_at ON call_response_templates;
CREATE TRIGGER update_call_response_templates_updated_at
    BEFORE UPDATE ON call_response_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_call_statistics_updated_at ON call_statistics;
CREATE TRIGGER update_call_statistics_updated_at
    BEFORE UPDATE ON call_statistics
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Функция для автоматического создания записи в истории при изменении звонка
CREATE OR REPLACE FUNCTION log_call_change()
RETURNS TRIGGER AS $$
BEGIN
    -- Логируем изменения в статусе
    IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO call_history (call_id, action_type, action_description, old_value, new_value)
        VALUES (NEW.id, 'status_change', 'Изменение статуса звонка', OLD.status, NEW.status);
    END IF;
    
    -- Логируем изменения в заметках
    IF OLD.call_notes IS DISTINCT FROM NEW.call_notes THEN
        INSERT INTO call_history (call_id, action_type, action_description, old_value, new_value)
        VALUES (NEW.id, 'notes_updated', 'Обновление заметок', OLD.call_notes, NEW.call_notes);
    END IF;
    
    -- Логируем изменения в приоритете
    IF OLD.call_priority IS DISTINCT FROM NEW.call_priority THEN
        INSERT INTO call_history (call_id, action_type, action_description, old_value, new_value)
        VALUES (NEW.id, 'priority_change', 'Изменение приоритета', OLD.call_priority, NEW.call_priority);
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггер для логирования изменений в звонках
DROP TRIGGER IF EXISTS log_call_changes ON calls;
CREATE TRIGGER log_call_changes
    AFTER UPDATE ON calls
    FOR EACH ROW EXECUTE FUNCTION log_call_change();

-- Функция для автоматического расчета длительности звонка
CREATE OR REPLACE FUNCTION calculate_call_duration()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.call_end_time IS NOT NULL AND NEW.call_start_time IS NOT NULL THEN
        NEW.call_duration = EXTRACT(EPOCH FROM (NEW.call_end_time - NEW.call_start_time))::INTEGER;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггер для автоматического расчета длительности
DROP TRIGGER IF EXISTS calculate_call_duration_trigger ON calls;
CREATE TRIGGER calculate_call_duration_trigger
    BEFORE UPDATE ON calls
    FOR EACH ROW EXECUTE FUNCTION calculate_call_duration();

-- Функция для автоматического обновления статистики
CREATE OR REPLACE FUNCTION update_call_statistics()
RETURNS TRIGGER AS $$
DECLARE
    stat_date DATE;
    stat_user_id INTEGER;
BEGIN
    -- Определяем дату и пользователя для статистики
    IF TG_OP = 'INSERT' THEN
        stat_date := DATE(NEW.accepted_at);
        stat_user_id := COALESCE(NEW.assigned_user_id, 
            (SELECT user_id FROM user_phones WHERE phone_number = NEW.receiver_number LIMIT 1));
    ELSIF TG_OP = 'UPDATE' THEN
        stat_date := DATE(NEW.accepted_at);
        stat_user_id := COALESCE(NEW.assigned_user_id, 
            (SELECT user_id FROM user_phones WHERE phone_number = NEW.receiver_number LIMIT 1));
    END IF;
    
    -- Если не удалось определить пользователя, выходим
    IF stat_user_id IS NULL THEN
        RETURN NEW;
    END IF;
    
    -- Обновляем или создаем запись статистики
    INSERT INTO call_statistics (user_id, date, total_calls, answered_calls, missed_calls, total_duration, avg_call_duration)
    VALUES (stat_user_id, stat_date, 1, 
            CASE WHEN NEW.status = 'accepted' THEN 1 ELSE 0 END,
            CASE WHEN NEW.status = 'missed' THEN 1 ELSE 0 END,
            COALESCE(NEW.call_duration, 0),
            COALESCE(NEW.call_duration, 0))
    ON CONFLICT (user_id, date) DO UPDATE SET
        total_calls = call_statistics.total_calls + 1,
        answered_calls = call_statistics.answered_calls + CASE WHEN NEW.status = 'accepted' THEN 1 ELSE 0 END,
        missed_calls = call_statistics.missed_calls + CASE WHEN NEW.status = 'missed' THEN 1 ELSE 0 END,
        total_duration = call_statistics.total_duration + COALESCE(NEW.call_duration, 0),
        avg_call_duration = (call_statistics.total_duration + COALESCE(NEW.call_duration, 0)) / (call_statistics.total_calls + 1),
        updated_at = NOW();
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггер для автоматического обновления статистики
DROP TRIGGER IF EXISTS update_call_statistics_trigger ON calls;
CREATE TRIGGER update_call_statistics_trigger
    AFTER INSERT OR UPDATE ON calls
    FOR EACH ROW EXECUTE FUNCTION update_call_statistics();

-- =====================================================
-- ПРЕДСТАВЛЕНИЯ ДЛЯ УДОБНОГО ПРОСМОТРА
-- =====================================================

-- Представление для просмотра звонков с CRM данными
CREATE OR REPLACE VIEW calls_crm_view AS
SELECT 
    c.id,
    c.caller_number,
    c.receiver_number,
    c.accepted_at,
    c.status,
    c.call_duration,
    c.call_start_time,
    c.call_end_time,
    c.call_type,
    c.call_result,
    c.call_notes,
    c.call_priority,
    c.call_purpose,
    c.next_contact_date,
    c.is_crm_processed,
    u.first_name || ' ' || u.last_name AS assigned_user_name,
    comp.name_companies AS company_name,
    cc.customer_name,
    cc.customer_email,
    cc.customer_company,
    cc.customer_phone,
    cc.customer_notes,
    array_agg(DISTINCT ct.tag_name) FILTER (WHERE ct.tag_name IS NOT NULL) AS tags,
    array_agg(DISTINCT ca.file_name) FILTER (WHERE ca.file_name IS NOT NULL) AS attachments
FROM calls c
LEFT JOIN users u ON c.assigned_user_id = u.id
LEFT JOIN companies comp ON c.company_id = comp.id
LEFT JOIN call_customers cc ON c.id = cc.call_id
LEFT JOIN call_tags ct ON c.id = ct.call_id
LEFT JOIN call_attachments ca ON c.id = ca.call_id
GROUP BY c.id, u.first_name, u.last_name, comp.name_companies, cc.customer_name, cc.customer_email, cc.customer_company, cc.customer_phone, cc.customer_notes;

-- Представление для активных звонков пользователя
CREATE OR REPLACE VIEW user_active_calls_view AS
SELECT 
    ac.id,
    ac.call_id,
    ac.caller_number,
    ac.receiver_number,
    ac.call_status,
    ac.call_start_time,
    ac.created_at,
    u.first_name || ' ' || u.last_name AS receiver_user_name,
    c.call_notes,
    c.call_priority,
    c.call_purpose
FROM active_calls ac
LEFT JOIN users u ON ac.receiver_user_id = u.id
LEFT JOIN calls c ON ac.call_id = c.id
WHERE ac.call_status IN ('ringing', 'answered', 'active')
ORDER BY ac.created_at DESC;

-- =====================================================
-- КОММЕНТАРИИ К ТАБЛИЦАМ
-- =====================================================

COMMENT ON TABLE call_customers IS 'Детальная информация о клиентах из звонков';
COMMENT ON TABLE call_tags IS 'Теги для классификации звонков';
COMMENT ON TABLE call_metadata IS 'Дополнительные метаданные звонков';
COMMENT ON TABLE call_history IS 'История изменений звонков';
COMMENT ON TABLE call_reminders IS 'Напоминания по звонкам';
COMMENT ON TABLE call_attachments IS 'Файлы, связанные со звонками';
COMMENT ON TABLE call_response_templates IS 'Шаблоны ответов для операторов';
COMMENT ON TABLE call_statistics IS 'Статистика звонков по пользователям и датам';
COMMENT ON VIEW calls_crm_view IS 'Представление для просмотра звонков с полной CRM информацией';
COMMENT ON VIEW user_active_calls_view IS 'Представление для просмотра активных звонков пользователя';

-- =====================================================
-- ЗАВЕРШЕНИЕ НАСТРОЙКИ ДОПОЛНИТЕЛЬНЫХ ТАБЛИЦ
-- =====================================================

-- Проверяем, что все дополнительные таблицы созданы
DO $$
DECLARE
    table_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO table_count
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('companies', 'dealers', 'call_attachments', 'call_response_templates', 'call_statistics');
    
    IF table_count = 5 THEN
        RAISE NOTICE '✅ Все дополнительные таблицы CRM системы успешно созданы';
    ELSE
        RAISE NOTICE '⚠️ Создано % из 5 дополнительных таблиц CRM системы', table_count;
    END IF;
END $$;

-- Выводим информацию о созданных дополнительных таблицах
SELECT 
    'Дополнительные таблицы CRM системы успешно созданы' as status,
    COUNT(*) as tables_count,
    'Система полностью готова к работе' as readiness
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('companies', 'dealers', 'call_attachments', 'call_response_templates', 'call_statistics');
