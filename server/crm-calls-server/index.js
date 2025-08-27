const express = require('express')
const http = require('http')
const socketIo = require('socket.io')
const { Pool } = require('pg')
const cors = require('cors')
require('dotenv').config()

const app = express()
const server = http.createServer(app)
const io = socketIo(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
})

// Middleware
app.use(cors())
app.use(express.json())

// Подключение к базе данных
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

// Проверка подключения к БД
pool.on('connect', () => {
  console.log('✅ Подключение к базе данных установлено')
})

pool.on('error', (err) => {
  console.error('❌ Ошибка подключения к базе данных:', err)
})

// Хранение активных соединений пользователей
const userConnections = new Map()

// WebSocket соединения
io.on('connection', (socket) => {
  console.log('🔌 Новое WebSocket соединение:', socket.id)

  // Обработка подключения пользователя
  socket.on('user_connect', (data) => {
    const { userId } = data
    if (userId) {
      userConnections.set(userId, socket.id)
      socket.userId = userId
      console.log(`👤 Пользователь ${userId} подключен к WebSocket`)

      // Отправляем подтверждение подключения
      socket.emit('connected', { message: 'Подключение установлено', userId })
    }
  })

  // Обработка отключения
  socket.on('disconnect', () => {
    if (socket.userId) {
      userConnections.delete(socket.userId)
      console.log(`👤 Пользователь ${socket.userId} отключен от WebSocket`)
    }
    console.log('🔌 WebSocket соединение закрыто:', socket.id)
  })

  // Обработка ошибок
  socket.on('error', (error) => {
    console.error('❌ WebSocket ошибка:', error)
  })
})

// Функция для отправки уведомления пользователю
const sendNotificationToUser = (userId, event, data) => {
  const socketId = userConnections.get(userId)
  if (socketId) {
    io.to(socketId).emit(event, data)
    console.log(`🔔 Уведомление отправлено пользователю ${userId}:`, event)
    return true
  }
  console.log(`⚠️ Пользователь ${userId} не подключен к WebSocket`)
  return false
}

// Функция для отправки уведомления всем подключенным пользователям
const broadcastToAllUsers = (event, data) => {
  io.emit(event, data)
  console.log(`📢 Широковещательное уведомление:`, event)
}

// API маршруты

// Получение звонков пользователя
app.get('/api/calls/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params
    const { status, limit = 50, offset = 0 } = req.query

    let query = `
      SELECT c.*, 
             cc.customer_name, cc.customer_email, cc.customer_company, 
             cc.customer_address, cc.customer_phone, cc.customer_notes,
             array_agg(DISTINCT ct.tag_name) as tags
      FROM calls c
      LEFT JOIN call_customers cc ON c.id = cc.call_id
      LEFT JOIN call_tags ct ON c.id = ct.call_id
      WHERE c.receiver_user_id = $1
    `
    const params = [userId]

    if (status) {
      query += ` AND c.status = $2`
      params.push(status)
    }

    query += ` GROUP BY c.id, cc.customer_name, cc.customer_email, cc.customer_company, cc.customer_address, cc.customer_phone, cc.customer_notes`
    query += ` ORDER BY c.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`
    params.push(limit, offset)

    const result = await pool.query(query, params)
    res.json(result.rows)
  } catch (error) {
    console.error('❌ Ошибка при получении звонков пользователя:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Получение звонка по ID
app.get('/api/calls/:callId', async (req, res) => {
  try {
    const { callId } = req.params

    const query = `
      SELECT c.*, 
             cc.customer_name, cc.customer_email, cc.customer_company, 
             cc.customer_address, cc.customer_phone, cc.customer_notes,
             array_agg(DISTINCT ct.tag_name) as tags
      FROM calls c
      LEFT JOIN call_customers cc ON c.id = cc.call_id
      LEFT JOIN call_tags ct ON c.id = ct.call_id
      WHERE c.id = $1
      GROUP BY c.id, cc.customer_name, cc.customer_email, cc.customer_company, cc.customer_address, cc.customer_phone, cc.customer_notes
    `

    const result = await pool.query(query, [callId])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Звонок не найден' })
    }

    res.json(result.rows[0])
  } catch (error) {
    console.error('❌ Ошибка при получении звонка:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Обновление звонка
app.put('/api/calls/:callId', async (req, res) => {
  try {
    const { callId } = req.params
    const updateData = req.body

    // Обновляем основную информацию о звонке
    const callUpdateQuery = `
      UPDATE calls 
      SET call_notes = COALESCE($1, call_notes),
          call_priority = COALESCE($2, call_priority),
          call_purpose = COALESCE($3, call_purpose),
          next_contact_date = COALESCE($4, next_contact_date),
          updated_at = NOW()
      WHERE id = $5
      RETURNING *
    `

    const callResult = await pool.query(callUpdateQuery, [
      updateData.call_notes,
      updateData.call_priority,
      updateData.call_purpose,
      updateData.next_contact_date,
      callId,
    ])

    if (callResult.rows.length === 0) {
      return res.status(404).json({ error: 'Звонок не найден' })
    }

    // Обновляем информацию о клиенте, если она предоставлена
    if (updateData.customer_name || updateData.customer_email) {
      const customerQuery = `
        INSERT INTO call_customers (call_id, customer_name, customer_email, customer_company, customer_address, customer_phone, customer_notes)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (call_id) DO UPDATE SET
          customer_name = EXCLUDED.customer_name,
          customer_email = EXCLUDED.customer_email,
          customer_company = EXCLUDED.customer_company,
          customer_address = EXCLUDED.customer_address,
          customer_phone = EXCLUDED.customer_phone,
          customer_notes = EXCLUDED.customer_notes,
          updated_at = NOW()
        RETURNING *
      `

      await pool.query(customerQuery, [
        callId,
        updateData.customer_name,
        updateData.customer_email,
        updateData.customer_company,
        updateData.customer_address,
        updateData.customer_phone,
        updateData.customer_notes,
      ])
    }

    // Получаем обновленный звонок с полной информацией
    const fullCallQuery = `
      SELECT c.*, 
             cc.customer_name, cc.customer_email, cc.customer_company, 
             cc.customer_address, cc.customer_phone, cc.customer_notes,
             array_agg(DISTINCT ct.tag_name) as tags
      FROM calls c
      LEFT JOIN call_customers cc ON c.id = cc.call_id
      LEFT JOIN call_tags ct ON c.id = ct.call_id
      WHERE c.id = $1
      GROUP BY c.id, cc.customer_name, cc.customer_email, cc.customer_company, cc.customer_address, cc.customer_phone, cc.customer_notes
    `

    const fullResult = await pool.query(fullCallQuery, [callId])
    const updatedCall = fullResult.rows[0]

    // Отправляем уведомление об обновлении через WebSocket
    if (updatedCall.receiver_user_id) {
      sendNotificationToUser(updatedCall.receiver_user_id, 'call_updated', updatedCall)
    }

    res.json(updatedCall)
  } catch (error) {
    console.error('❌ Ошибка при обновлении звонка:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Завершение звонка
app.put('/api/calls/:callId/end', async (req, res) => {
  try {
    const { callId } = req.params
    const endData = req.body

    const query = `
      UPDATE calls 
      SET status = 'ended',
          call_end_time = COALESCE($1, NOW()),
          call_duration = COALESCE($2, call_duration),
          call_notes = COALESCE($3, call_notes),
          call_priority = COALESCE($4, call_priority),
          call_purpose = COALESCE($5, call_purpose),
          next_contact_date = COALESCE($6, next_contact_date),
          updated_at = NOW()
      WHERE id = $7
      RETURNING *
    `

    const result = await pool.query(query, [
      endData.call_end_time,
      endData.call_duration,
      endData.call_notes,
      endData.call_priority,
      endData.call_purpose,
      endData.next_contact_date,
      callId,
    ])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Звонок не найден' })
    }

    const endedCall = result.rows[0]

    // Обновляем статус в таблице active_calls
    await pool.query(
      'UPDATE active_calls SET call_status = $1, updated_at = NOW() WHERE call_id = $2',
      ['ended', callId]
    )

    // Отправляем уведомление о завершении звонка
    if (endedCall.receiver_user_id) {
      sendNotificationToUser(endedCall.receiver_user_id, 'call_ended', endedCall)
    }

    res.json(endedCall)
  } catch (error) {
    console.error('❌ Ошибка при завершении звонка:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Добавление тега к звонку
app.post('/api/calls/:callId/tags', async (req, res) => {
  try {
    const { callId } = req.params
    const { tag_name, tag_color } = req.body

    const query = `
      INSERT INTO call_tags (call_id, tag_name, tag_color)
      VALUES ($1, $2, $3)
      RETURNING *
    `

    const result = await pool.query(query, [callId, tag_name, tag_color])
    res.json(result.rows[0])
  } catch (error) {
    console.error('❌ Ошибка при добавлении тега:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Удаление тега звонка
app.delete('/api/calls/:callId/tags/:tagId', async (req, res) => {
  try {
    const { callId, tagId } = req.params

    const query = 'DELETE FROM call_tags WHERE id = $1 AND call_id = $2 RETURNING *'
    const result = await pool.query(query, [tagId, callId])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Тег не найден' })
    }

    res.json({ message: 'Тег удален' })
  } catch (error) {
    console.error('❌ Ошибка при удалении тега:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Обновление информации о клиенте
app.put('/api/calls/:callId/customer', async (req, res) => {
  try {
    const { callId } = req.params
    const customerData = req.body

    const query = `
      INSERT INTO call_customers (call_id, customer_name, customer_email, customer_company, customer_address, customer_phone, customer_notes)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (call_id) DO UPDATE SET
        customer_name = EXCLUDED.customer_name,
        customer_email = EXCLUDED.customer_email,
        customer_company = EXCLUDED.customer_company,
        customer_address = EXCLUDED.customer_address,
        customer_phone = EXCLUDED.customer_phone,
        customer_notes = EXCLUDED.customer_notes,
        updated_at = NOW()
      RETURNING *
    `

    const result = await pool.query(query, [
      callId,
      customerData.customer_name,
      customerData.customer_email,
      customerData.customer_company,
      customerData.customer_address,
      customerData.customer_phone,
      customerData.customer_notes,
    ])

    res.json(result.rows[0])
  } catch (error) {
    console.error('❌ Ошибка при обновлении информации о клиенте:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Создание напоминания по звонку
app.post('/api/calls/:callId/reminders', async (req, res) => {
  try {
    const { callId } = req.params
    const reminderData = req.body

    const query = `
      INSERT INTO call_reminders (call_id, reminder_text, reminder_date, reminder_type)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `

    const result = await pool.query(query, [
      callId,
      reminderData.reminder_text,
      reminderData.reminder_date,
      reminderData.reminder_type,
    ])

    res.json(result.rows[0])
  } catch (error) {
    console.error('❌ Ошибка при создании напоминания:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Получение уведомлений пользователя
app.get('/api/notifications/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params
    const { is_read, limit = 50, offset = 0 } = req.query

    let query = `
      SELECT cn.*, c.caller_number, c.receiver_number, c.status as call_status
      FROM call_notifications cn
      JOIN calls c ON cn.call_id = c.id
      WHERE cn.user_id = $1
    `
    const params = [userId]

    if (is_read !== undefined) {
      query += ` AND cn.is_read = $2`
      params.push(is_read === 'true')
    }

    query += ` ORDER BY cn.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`
    params.push(limit, offset)

    const result = await pool.query(query, params)
    res.json(result.rows)
  } catch (error) {
    console.error('❌ Ошибка при получении уведомлений:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Отметка уведомления как прочитанного
app.put('/api/notifications/:notificationId/read', async (req, res) => {
  try {
    const { notificationId } = req.params

    const query = `
      UPDATE call_notifications 
      SET is_read = TRUE 
      WHERE id = $1 
      RETURNING *
    `

    const result = await pool.query(query, [notificationId])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Уведомление не найдено' })
    }

    res.json(result.rows[0])
  } catch (error) {
    console.error('❌ Ошибка при отметке уведомления:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Получение настроек уведомлений пользователя
app.get('/api/notifications/settings/:userId', async (req, res) => {
  try {
    const { userId } = req.params

    const query = 'SELECT * FROM calls_settings_users WHERE user_id = $1'
    const result = await pool.query(query, [userId])

    if (result.rows.length === 0) {
      // Создаем настройки по умолчанию
      const defaultSettings = {
        user_id: userId,
        showMissedCallsEmployee: true,
        showAcceptedCallsEmployee: true,
        showCallMissedTg: false,
        showRemindersCalls: true,
        showOverdueNotification: true,
        showOverdueImplementer: false,
      }

      const insertQuery = `
        INSERT INTO calls_settings_users (user_id, showMissedCallsEmployee, showAcceptedCallsEmployee, showCallMissedTg, showRemindersCalls, showOverdueNotification, showOverdueImplementer)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `

      const insertResult = await pool.query(insertQuery, [
        defaultSettings.user_id,
        defaultSettings.showMissedCallsEmployee,
        defaultSettings.showAcceptedCallsEmployee,
        defaultSettings.showCallMissedTg,
        defaultSettings.showRemindersCalls,
        defaultSettings.showOverdueNotification,
        defaultSettings.showOverdueImplementer,
      ])

      res.json(insertResult.rows[0])
    } else {
      res.json(result.rows[0])
    }
  } catch (error) {
    console.error('❌ Ошибка при получении настроек уведомлений:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Интеграция с существующими звонками
app.get('/api/calls/integrate', async (req, res) => {
  try {
    // Здесь можно добавить логику интеграции с существующими звонками
    res.json({ message: 'Интеграция завершена', status: 'success' })
  } catch (error) {
    console.error('❌ Ошибка при интеграции:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Получение статистики звонков
app.get('/api/calls/statistics/:userId', async (req, res) => {
  try {
    const { userId } = req.params
    const { range = 'week' } = req.query

    let dateFilter = ''
    switch (range) {
      case 'day':
        dateFilter = 'AND c.created_at >= CURRENT_DATE'
        break
      case 'week':
        dateFilter = "AND c.created_at >= CURRENT_DATE - INTERVAL '7 days'"
        break
      case 'month':
        dateFilter = "AND c.created_at >= CURRENT_DATE - INTERVAL '1 month'"
        break
      default:
        dateFilter = "AND c.created_at >= CURRENT_DATE - INTERVAL '7 days'"
    }

    const query = `
      SELECT 
        c.status,
        COUNT(*) as count,
        AVG(COALESCE(c.call_duration, 0)) as avg_duration
      FROM calls c
      WHERE c.receiver_user_id = $1 ${dateFilter}
      GROUP BY c.status
    `

    const result = await pool.query(query, [userId])

    const statistics = {
      total_calls: result.rows.reduce((sum, row) => sum + parseInt(row.count), 0),
      by_status: result.rows.reduce((acc, row) => {
        acc[row.status] = {
          count: parseInt(row.count),
          avg_duration: Math.round(parseFloat(row.avg_duration) || 0),
        }
        return acc
      }, {}),
      period: range,
    }

    res.json(statistics)
  } catch (error) {
    console.error('❌ Ошибка при получении статистики:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Обработка уведомлений от Asterisk (через POST)
app.post('/api/asterisk/notification', async (req, res) => {
  try {
    const notificationData = req.body
    const { call_id, user_id, notification_type, title, message } = notificationData

    // Создаем уведомление в базе данных
    const query = `
      INSERT INTO call_notifications (call_id, user_id, notification_type, title, message)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `

    const result = await pool.query(query, [call_id, user_id, notification_type, title, message])
    const notification = result.rows[0]

    // Отправляем уведомление через WebSocket
    if (user_id) {
      sendNotificationToUser(user_id, 'asterisk_call_notification', notification)
    }

    res.json({ success: true, notification })
  } catch (error) {
    console.error('❌ Ошибка при обработке уведомления от Asterisk:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Обработка обновления статуса звонка от Asterisk
app.post('/api/asterisk/call-status', async (req, res) => {
  try {
    const { call_id, status, additional_data } = req.body

    // Обновляем статус звонка
    let query = 'UPDATE calls SET status = $1, updated_at = NOW()'
    let params = [status, call_id]
    let paramIndex = 3

    if (additional_data?.call_start_time) {
      query += `, call_start_time = $${paramIndex}`
      params.push(additional_data.call_start_time)
      paramIndex++
    }

    if (additional_data?.call_end_time) {
      query += `, call_end_time = $${paramIndex}`
      params.push(additional_data.call_end_time)
      paramIndex++
    }

    if (additional_data?.call_duration) {
      query += `, call_duration = $${paramIndex}`
      params.push(additional_data.call_duration)
      paramIndex++
    }

    query += ' WHERE id = $2 RETURNING *'

    const result = await pool.query(query, params)

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Звонок не найден' })
    }

    const updatedCall = result.rows[0]

    // Отправляем уведомление об обновлении статуса
    if (updatedCall.receiver_user_id) {
      sendNotificationToUser(updatedCall.receiver_user_id, 'call_status_update', {
        call_id: updatedCall.id,
        status: updatedCall.status,
        additional_data,
      })
    }

    res.json(updatedCall)
  } catch (error) {
    console.error('❌ Ошибка при обновлении статуса звонка:', error)
    res.status(500).json({ error: 'Внутренняя ошибка сервера' })
  }
})

// Проверка здоровья сервера
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    connections: userConnections.size,
    uptime: process.uptime(),
  })
})

// Обработка ошибок
app.use((err, req, res, next) => {
  console.error('❌ Необработанная ошибка:', err)
  res.status(500).json({ error: 'Внутренняя ошибка сервера' })
})

// Обработка 404
app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не найден' })
})

// Запуск сервера
const PORT = process.env.PORT || 5004

server.listen(PORT, () => {
  console.log(`🚀 CRM Calls Server запущен на порту ${PORT}`)
  console.log(`📡 WebSocket доступен на ws://localhost:${PORT}`)
  console.log(`🌐 HTTP API доступен на http://localhost:${PORT}`)
})

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('🛑 Получен сигнал SIGINT, завершение работы...')
  server.close(() => {
    console.log('✅ HTTP сервер закрыт')
    pool.end(() => {
      console.log('✅ Соединения с базой данных закрыты')
      process.exit(0)
    })
  })
})

process.on('SIGTERM', () => {
  console.log('🛑 Получен сигнал SIGTERM, завершение работы...')
  server.close(() => {
    console.log('✅ HTTP сервер закрыт')
    pool.end(() => {
      console.log('✅ Соединения с базой данных закрыты')
      process.exit(0)
    })
  })
})
