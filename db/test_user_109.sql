-- Тестовые данные для пользователя с номером 109
-- Автор: Svarog Team
-- Дата: 2024-12-19

-- Добавляем тестового пользователя с номером 109
INSERT INTO users (
    id, role_id, first_name, middle_name, last_name, 
    username, password, email, status
) VALUES (
    109, 1, 'Тестовый', 'Тестович', 'Пользователь',
    'testuser109', '$2b$10$test.hash.for.testing', 'test109@example.com', 'online'
) ON CONFLICT (id) DO UPDATE SET
    first_name = EXCLUDED.first_name,
    middle_name = EXCLUDED.middle_name,
    last_name = EXCLUDED.last_name,
    username = EXCLUDED.username,
    email = EXCLUDED.email,
    status = EXCLUDED.status;

-- Добавляем номер телефона 109 для пользователя
INSERT INTO user_phones (
    user_id, phone_number, phone_type, is_active, priority
) VALUES (
    109, '109', 'рабочий', true, 1
) ON CONFLICT (user_id, phone_number) DO UPDATE SET
    phone_type = EXCLUDED.phone_type,
    is_active = EXCLUDED.is_active,
    priority = EXCLUDED.priority;

-- Добавляем настройки уведомлений для пользователя
INSERT INTO calls_settings_users (
    user_id, showMissedCallsEmployee, showAcceptedCallsEmployee, 
    showCallMissedTg, showRemindersCalls, showOverdueNotification, showOverdueImplementer
) VALUES (
    109, true, true, false, true, true, false
) ON CONFLICT (user_id) DO UPDATE SET
    showMissedCallsEmployee = EXCLUDED.showMissedCallsEmployee,
    showAcceptedCallsEmployee = EXCLUDED.showAcceptedCallsEmployee,
    showCallMissedTg = EXCLUDED.showCallMissedTg,
    showRemindersCalls = EXCLUDED.showRemindersCalls,
    showOverdueNotification = EXCLUDED.showOverdueNotification,
    showOverdueImplementer = EXCLUDED.showOverdueImplementer;

-- Восстанавливаем последовательность для users
SELECT setval('users_id_seq', (SELECT COALESCE(MAX(id), 0) FROM users));

-- Проверяем, что данные добавлены
SELECT 
    u.id,
    u.first_name,
    u.last_name,
    u.username,
    u.status,
    up.phone_number,
    up.phone_type,
    up.is_active,
    up.priority,
    csu.showMissedCallsEmployee,
    csu.showAcceptedCallsEmployee
FROM users u
LEFT JOIN user_phones up ON u.id = up.user_id
LEFT JOIN calls_settings_users csu ON u.id = csu.user_id
WHERE u.id = 109;
