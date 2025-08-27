const express = require('express')
const http = require('http')
const socketIo = require('socket.io')
const cors = require('cors')
const { Pool } = require('pg')
const ami = require('asterisk-ami-client')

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

// Конфигурация базы данных
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'svarog',
  password: process.env.DB_PASSWORD || 'password',
  port: process.env.DB_PORT || 5432,
})

// Конфигурация Asterisk AMI
const amiConfig = {
  host: process.env.ASTERISK_HOST || 'localhost',
  port: process.env.ASTERISK_PORT || 5038,
  username: process.env.ASTERISK_USERNAME || 'admin',
  password: process.env.ASTERISK_PASSWORD || 'password',
  reconnect: true,
  keepAlive: true,
}

// Подключение к Asterisk AMI
let amiClient = null
let isConnected = false

const connectToAsterisk = async () => {
  try {
    console.log('🔌 Подключение к Asterisk AMI...')

    amiClient = new ami(amiConfig)

    amiClient.connect((err) => {
      if (err) {
        console.error('❌ Ошибка подключения к Asterisk AMI:', err)
        return
      }

      console.log('✅ Подключение к Asterisk AMI установлено')
      isConnected = true

      // Подписываемся на события
      subscribeToEvents()
    })

    amiClient.on('error', (err) => {
      console.error('❌ Ошибка Asterisk AMI:', err)
      isConnected = false
    })

    amiClient.on('close', () => {
      console.log('🔌 Соединение с Asterisk AMI закрыто')
      isConnected = false
    })
  } catch (error) {
    console.error('❌ Ошибка при подключении к Asterisk AMI:', error)
  }
}

// Подписка на события Asterisk
const subscribeToEvents = () => {
  if (!amiClient || !isConnected) return

  console.log('📡 Подписка на события Asterisk...')

  // Событие нового канала (входящий звонок)
  amiClient.on('NewChannel', (event) => {
    console.log('🔔 Новый канал:', event)
    handleNewChannel(event)
  })

  // Событие ответа на звонок
  amiClient.on('Answer', (event) => {
    console.log('📞 Ответ на звонок:', event)
    handleAnswer(event)
  })

  // Событие завершения звонка
  amiClient.on('Hangup', (event) => {
    console.log('📴 Завершение звонка:', event)
    handleHangup(event)
  })

  // Событие изменения состояния канала
  amiClient.on('ChannelStateChange', (event) => {
    console.log('🔄 Изменение состояния канала:', event)
    handleChannelStateChange(event)
  })
}

// Обработка нового канала (входящий звонок)
const handleNewChannel = async (event) => {
  try {
    const callData = {
      channel: event.channel,
      unique_id: event.uniqueid,
      caller_number: event.calleridnum || event.callerid,
      receiver_number: event.extension,
      context: event.context,
      event_type: 'NewChannel',
      timestamp: new Date(),
    }

    console.log('📝 Сохранение данных о новом звонке:', callData)

    // Сохраняем событие в базу данных
    const eventResult = await pool.query(
      `INSERT INTO asterisk_events (event_type, event_data, channel, unique_id, caller_number, receiver_number, timestamp)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        callData.event_type,
        JSON.stringify(callData),
        callData.channel,
        callData.unique_id,
        callData.caller_number,
        callData.receiver_number,
        callData.timestamp,
      ]
    )

    const eventId = eventResult.rows[0].id

    // Создаем запись о звонке
    const callResult = await pool.query(
      `INSERT INTO calls (caller_number, receiver_number, status, accepted_at, channel, unique_id, context, asterisk_event_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        callData.caller_number,
        callData.receiver_number,
        'incoming',
        callData.timestamp,
        callData.channel,
        callData.unique_id,
        callData.context,
        eventId,
      ]
    )

    const callId = callResult.rows[0].id

    // Логируем событие
    await pool.query(
      `INSERT INTO asterisk_integration_logs (log_level, log_message, log_data)
       VALUES ($1, $2, $3)`,
      [
        'info',
        `Новый входящий звонок: ${callData.caller_number} -> ${callData.receiver_number}`,
        JSON.stringify({ call_id: callId, event_id: eventId }),
      ]
    )

    // Отправляем уведомление через WebSocket
    io.emit('new_call', {
      type: 'incoming',
      call_id: callId,
      caller_number: callData.caller_number,
      receiver_number: callData.receiver_number,
      channel: callData.channel,
      unique_id: callData.unique_id,
      timestamp: callData.timestamp,
    })

    console.log('✅ Новый звонок обработан:', callId)
  } catch (error) {
    console.error('❌ Ошибка при обработке нового канала:', error)

    // Логируем ошибку
    try {
      await pool.query(
        `INSERT INTO asterisk_integration_logs (log_level, log_message, log_data)
         VALUES ($1, $2, $3)`,
        [
          'error',
          `Ошибка обработки нового канала: ${error.message}`,
          JSON.stringify({ event: event, error: error.message }),
        ]
      )
    } catch (logError) {
      console.error('❌ Ошибка логирования:', logError)
    }
  }
}

// Обработка ответа на звонок
const handleAnswer = async (event) => {
  try {
    console.log('📞 Обработка ответа на звонок:', event)

    // Обновляем статус звонка
    const result = await pool.query(
      `UPDATE calls SET status = 'active', call_start_time = $1
       WHERE unique_id = $2 RETURNING id`,
      [new Date(), event.uniqueid]
    )

    if (result.rows.length > 0) {
      const callId = result.rows[0].id

      // Логируем событие
      await pool.query(
        `INSERT INTO asterisk_integration_logs (log_level, log_message, log_data)
         VALUES ($1, $2, $3)`,
        [
          'info',
          `Звонок принят: ${event.uniqueid}`,
          JSON.stringify({ call_id: callId, unique_id: event.uniqueid }),
        ]
      )

      // Отправляем уведомление через WebSocket
      io.emit('call_answered', {
        call_id: callId,
        unique_id: event.uniqueid,
        timestamp: new Date(),
      })

      console.log('✅ Звонок принят:', callId)
    }
  } catch (error) {
    console.error('❌ Ошибка при обработке ответа на звонок:', error)
  }
}

// Обработка завершения звонка
const handleHangup = async (event) => {
  try {
    console.log('📴 Обработка завершения звонка:', event)

    // Получаем информацию о звонке
    const callResult = await pool.query(
      `SELECT id, call_start_time FROM calls WHERE unique_id = $1`,
      [event.uniqueid]
    )

    if (callResult.rows.length > 0) {
      const call = callResult.rows[0]
      const endTime = new Date()
      const duration = call.call_start_time
        ? Math.floor((endTime - call.call_start_time) / 1000)
        : 0

      // Обновляем статус и длительность звонка
      await pool.query(
        `UPDATE calls SET status = 'completed', call_end_time = $1, call_duration = $2
         WHERE id = $3`,
        [endTime, duration, call.id]
      )

      // Логируем событие
      await pool.query(
        `INSERT INTO asterisk_integration_logs (log_level, log_message, log_data)
         VALUES ($1, $2, $3)`,
        [
          'info',
          `Звонок завершен: ${event.uniqueid}, длительность: ${duration}с`,
          JSON.stringify({ call_id: call.id, unique_id: event.uniqueid, duration }),
        ]
      )

      // Отправляем уведомление через WebSocket
      io.emit('call_ended', {
        call_id: call.id,
        unique_id: event.uniqueid,
        duration: duration,
        timestamp: endTime,
      })

      console.log('✅ Звонок завершен:', call.id, 'Длительность:', duration, 'с')
    }
  } catch (error) {
    console.error('❌ Ошибка при обработке завершения звонка:', error)
  }
}

// Обработка изменения состояния канала
const handleChannelStateChange = async (event) => {
  try {
    console.log('🔄 Изменение состояния канала:', event)

    // Логируем изменение состояния
    await pool.query(
      `INSERT INTO asterisk_integration_logs (log_level, log_message, log_data)
       VALUES ($1, $2, $3)`,
      [
        'info',
        `Изменение состояния канала: ${event.channel} -> ${event.channelstate}`,
        JSON.stringify(event),
      ]
    )
  } catch (error) {
    console.error('❌ Ошибка при обработке изменения состояния канала:', error)
  }
}

// WebSocket соединения
io.on('connection', (socket) => {
  console.log('🔌 Новое WebSocket соединение:', socket.id)

  // Отправляем статус подключения
  socket.emit('connection_status', {
    status: 'connected',
    asterisk_connected: isConnected,
    timestamp: new Date(),
  })

  // Обработка отключения
  socket.on('disconnect', () => {
    console.log('🔌 WebSocket соединение закрыто:', socket.id)
  })

  // Запрос статуса
  socket.on('get_status', () => {
    socket.emit('status_update', {
      asterisk_connected: isConnected,
      timestamp: new Date(),
    })
  })
})

// API эндпоинты
app.get('/api/status', (req, res) => {
  res.json({
    status: 'running',
    asterisk_connected: isConnected,
    timestamp: new Date(),
    uptime: process.uptime(),
  })
})

// Получение списка звонков
app.get('/api/calls', async (req, res) => {
  try {
    const { user_id, status, limit = 100, offset = 0 } = req.query

    let query = `
      SELECT c.*, 
             cc.customer_name, cc.customer_company,
             array_agg(DISTINCT ct.tag_name) FILTER (WHERE ct.tag_name IS NOT NULL) as tags
      FROM calls c
      LEFT JOIN call_customers cc ON c.id = cc.call_id
      LEFT JOIN call_tags ct ON c.id = ct.call_id
    `

    const params = []
    let whereClause = []

    if (user_id) {
      whereClause.push(`c.assigned_user_id = $${params.length + 1}`)
      params.push(user_id)
    }

    if (status) {
      whereClause.push(`c.status = $${params.length + 1}`)
      params.push(status)
    }

    if (whereClause.length > 0) {
      query += ` WHERE ${whereClause.join(' AND ')}`
    }

    query += ` GROUP BY c.id, cc.customer_name, cc.customer_company
               ORDER BY c.accepted_at DESC
               LIMIT $${params.length + 1} OFFSET $${params.length + 2}`

    params.push(limit, offset)

    const result = await pool.query(query, params)

    res.json({
      success: true,
      data: result.rows,
      total: result.rows.length,
      limit: parseInt(limit),
      offset: parseInt(offset),
    })
  } catch (error) {
    console.error('❌ Ошибка при получении звонков:', error)
    res.status(500).json({
      success: false,
      error: 'Ошибка при получении звонков',
      details: error.message,
    })
  }
})

// Получение звонка по ID
app.get('/api/calls/:id', async (req, res) => {
  try {
    const { id } = req.params

    const result = await pool.query(
      `
      SELECT c.*, 
             cc.customer_name, cc.customer_email, cc.customer_company, cc.customer_address, cc.customer_phone, cc.customer_notes,
             array_agg(DISTINCT ct.tag_name) FILTER (WHERE ct.tag_name IS NOT NULL) as tags
      FROM calls c
      LEFT JOIN call_customers cc ON c.id = cc.call_id
      LEFT JOIN call_tags ct ON c.id = ct.call_id
      WHERE c.id = $1
      GROUP BY c.id, cc.customer_name, cc.customer_email, cc.customer_company, cc.customer_address, cc.customer_phone, cc.customer_notes
    `,
      [id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Звонок не найден',
      })
    }

    res.json({
      success: true,
      data: result.rows[0],
    })
  } catch (error) {
    console.error('❌ Ошибка при получении звонка:', error)
    res.status(500).json({
      success: false,
      error: 'Ошибка при получении звонка',
      details: error.message,
    })
  }
})

// Обновление звонка
app.put('/api/calls/:id', async (req, res) => {
  try {
    const { id } = req.params
    const updateData = req.body

    // Обновляем основную информацию о звонке
    const callUpdateFields = []
    const callUpdateValues = []
    let paramIndex = 1

    if (updateData.call_notes !== undefined) {
      callUpdateFields.push(`call_notes = $${paramIndex++}`)
      callUpdateValues.push(updateData.call_notes)
    }

    if (updateData.call_priority !== undefined) {
      callUpdateFields.push(`call_priority = $${paramIndex++}`)
      callUpdateValues.push(updateData.call_priority)
    }

    if (updateData.call_purpose !== undefined) {
      callUpdateFields.push(`call_purpose = $${paramIndex++}`)
      callUpdateValues.push(updateData.call_purpose)
    }

    if (updateData.next_contact_date !== undefined) {
      callUpdateFields.push(`next_contact_date = $${paramIndex++}`)
      callUpdateValues.push(updateData.next_contact_date)
    }

    if (callUpdateFields.length > 0) {
      callUpdateValues.push(id)
      await pool.query(
        `UPDATE calls SET ${callUpdateFields.join(
          ', '
        )}, updated_at = NOW() WHERE id = $${paramIndex}`,
        callUpdateValues
      )
    }

    // Обновляем информацию о клиенте
    if (updateData.customer) {
      const customerData = updateData.customer
      await pool.query(
        `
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
      `,
        [
          id,
          customerData.customer_name,
          customerData.customer_email,
          customerData.customer_company,
          customerData.customer_address,
          customerData.customer_phone,
          customerData.customer_notes,
        ]
      )
    }

    // Обновляем теги
    if (updateData.tags && Array.isArray(updateData.tags)) {
      // Удаляем старые теги
      await pool.query(`DELETE FROM call_tags WHERE call_id = $1`, [id])

      // Добавляем новые теги
      for (const tag of updateData.tags) {
        await pool.query(
          `INSERT INTO call_tags (call_id, tag_name, tag_color) VALUES ($1, $2, $3)`,
          [id, tag.name, tag.color || '#007bff']
        )
      }
    }

    // Логируем изменения
    await pool.query(
      `INSERT INTO call_history (call_id, action_type, action_description, new_value)
       VALUES ($1, $2, $3, $4)`,
      [id, 'update', 'Обновление данных звонка', JSON.stringify(updateData)]
    )

    res.json({
      success: true,
      message: 'Звонок успешно обновлен',
    })
  } catch (error) {
    console.error('❌ Ошибка при обновлении звонка:', error)
    res.status(500).json({
      success: false,
      error: 'Ошибка при обновлении звонка',
      details: error.message,
    })
  }
})

// Интеграция с существующими звонками
app.get('/api/calls/integrate-crm', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT COUNT(*) as total_calls,
             COUNT(CASE WHEN status = 'incoming' THEN 1 END) as incoming_calls,
             COUNT(CASE WHEN status = 'active' THEN 1 END) as active_calls,
             COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_calls,
             COUNT(CASE WHEN status = 'missed' THEN 1 END) as missed_calls
      FROM calls
    `)

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Интеграция с существующими звонками выполнена',
    })
  } catch (error) {
    console.error('❌ Ошибка при интеграции с существующими звонками:', error)
    res.status(500).json({
      success: false,
      error: 'Ошибка при интеграции',
      details: error.message,
    })
  }
})

// Получение звонков для конкретного пользователя
app.get('/api/calls/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params

    // Получаем номера телефонов пользователя
    const phoneResult = await pool.query(
      `SELECT phone_number FROM user_phones WHERE user_id = $1`,
      [userId]
    )

    if (phoneResult.rows.length === 0) {
      return res.json({
        success: true,
        data: [],
        message: 'У пользователя нет номеров телефонов',
      })
    }

    const phoneNumbers = phoneResult.rows.map((row) => row.phone_number)

    // Получаем звонки для номеров пользователя
    const callsResult = await pool.query(
      `
      SELECT c.*, 
             cc.customer_name, cc.customer_company,
             array_agg(DISTINCT ct.tag_name) FILTER (WHERE ct.tag_name IS NOT NULL) as tags
      FROM calls c
      LEFT JOIN call_customers cc ON c.id = cc.call_id
      LEFT JOIN call_tags ct ON c.id = ct.call_id
      WHERE c.receiver_number = ANY($1)
      GROUP BY c.id, cc.customer_name, cc.customer_company
      ORDER BY c.accepted_at DESC
    `,
      [phoneNumbers]
    )

    res.json({
      success: true,
      data: callsResult.rows,
      total: callsResult.rows.length,
      user_phones: phoneNumbers,
    })
  } catch (error) {
    console.error('❌ Ошибка при получении звонков пользователя:', error)
    res.status(500).json({
      success: false,
      error: 'Ошибка при получении звонков пользователя',
      details: error.message,
    })
  }
})

// Запуск сервера
const PORT = process.env.PORT || 5004

server.listen(PORT, async () => {
  console.log(`🚀 Сервер Asterisk CRM запущен на порту ${PORT}`)

  // Подключаемся к базе данных
  try {
    await pool.query('SELECT NOW()')
    console.log('✅ Подключение к базе данных установлено')
  } catch (error) {
    console.error('❌ Ошибка подключения к базе данных:', error)
    process.exit(1)
  }

  // Подключаемся к Asterisk AMI
  await connectToAsterisk()
})

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🔄 Получен сигнал SIGTERM, завершение работы...')

  if (amiClient && isConnected) {
    amiClient.disconnect()
  }

  server.close(() => {
    console.log('✅ Сервер закрыт')
    pool.end()
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  console.log('🔄 Получен сигнал SIGINT, завершение работы...')

  if (amiClient && isConnected) {
    amiClient.disconnect()
  }

  server.close(() => {
    console.log('✅ Сервер закрыт')
    pool.end()
    process.exit(0)
  })
})
