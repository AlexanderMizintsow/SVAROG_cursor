require('dotenv').config()
const net = require('net')
const { Pool } = require('pg')
const path = require('path')

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'Svarog',
  password: 'postgres',
  port: 5432,
})

const amiHost = '192.168.57.165' // IP-адрес Asterisk сервера
const amiPort = 5038
const amiUser = 'ats'
const amiPassword = 'S2s14q98svf32a'

// Создание клиента для подключения к Asterisk AMI
const client = new net.Socket()
let currentCall = {}

// Определение пути к рабочему столу
const desktopPath = path.join(process.env.HOME || process.env.USERPROFILE, 'Desktop')

// Функция для определения пользователя по номеру телефона
async function getUserByPhoneNumber(phoneNumber) {
  try {
    const result = await pool.query(
      `SELECT up.user_id, u.first_name, u.last_name, u.username
       FROM user_phones up
       JOIN users u ON up.user_id = u.id
       WHERE up.phone_number = $1 AND up.is_active = TRUE
       ORDER BY up.priority ASC
       LIMIT 1`,
      [phoneNumber]
    )
    return result.rows[0] || null
  } catch (error) {
    console.error('Ошибка при поиске пользователя по номеру:', error)
    return null
  }
}

// Функция для создания уведомления о звонке
async function createCallNotification(callId, userId, notificationType, title, message) {
  try {
    // Создаем уведомление в базе данных
    await pool.query(
      `INSERT INTO call_notifications (call_id, user_id, notification_type, title, message)
       VALUES ($1, $2, $3, $4, $5)`,
      [callId, userId, notificationType, title, message]
    )
    console.log(`✅ Уведомление создано: ${notificationType} для пользователя ${userId}`)

    // Отправляем уведомление в CRM сервер
    try {
      const response = await fetch('http://localhost:5004/api/asterisk/notification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          call_id: callId,
          user_id: userId,
          notification_type: notificationType,
          title: title,
          message: message,
        }),
      })

      if (response.ok) {
        console.log(`🔔 Уведомление отправлено в CRM сервер: ${notificationType}`)
      } else {
        console.warn(`⚠️ Ошибка при отправке уведомления в CRM сервер: ${response.status}`)
      }
    } catch (crmError) {
      console.warn(`⚠️ CRM сервер недоступен: ${crmError.message}`)
    }
  } catch (error) {
    console.error('Ошибка при создании уведомления:', error)
  }
}

// Функция для обновления статуса звонка
async function updateCallStatus(callId, status, additionalData = {}) {
  try {
    let query = 'UPDATE calls SET status = $1, updated_at = NOW()'
    let params = [status, callId]
    let paramIndex = 3

    if (additionalData.call_start_time) {
      query += `, call_start_time = $${paramIndex}`
      params.push(additionalData.call_start_time)
      paramIndex++
    }

    if (additionalData.call_end_time) {
      query += `, call_end_time = $${paramIndex}`
      params.push(additionalData.call_end_time)
      paramIndex++
    }

    if (additionalData.call_duration) {
      query += `, call_duration = $${paramIndex}`
      params.push(additionalData.call_duration)
      paramIndex++
    }

    query += ' WHERE id = $2 RETURNING *'

    const result = await pool.query(query, params)
    console.log(`✅ Статус звонка обновлен: ${status}`)

    // Отправляем обновление статуса в CRM сервер
    try {
      const response = await fetch('http://localhost:5004/api/asterisk/call-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          call_id: callId,
          status: status,
          additional_data: additionalData,
        }),
      })

      if (response.ok) {
        console.log(`🔔 Статус звонка отправлен в CRM сервер: ${status}`)
      } else {
        console.warn(`⚠️ Ошибка при отправке статуса в CRM сервер: ${response.status}`)
      }
    } catch (crmError) {
      console.warn(`⚠️ CRM сервер недоступен: ${crmError.message}`)
    }

    return result.rows[0]
  } catch (error) {
    console.error('Ошибка при обновлении статуса звонка:', error)
    return null
  }
}

// Функция для записи события Asterisk
async function logAsteriskEvent(
  eventType,
  uniqueId,
  channel,
  callerNumber,
  receiverNumber,
  context,
  extension,
  eventData
) {
  try {
    await pool.query(
      `INSERT INTO asterisk_events (event_type, asterisk_unique_id, channel, caller_number, receiver_number, context, extension, event_data)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        eventType,
        uniqueId,
        channel,
        callerNumber,
        receiverNumber,
        context,
        extension,
        JSON.stringify(eventData),
      ]
    )
    console.log(`📝 Событие Asterisk записано: ${eventType}`)
  } catch (error) {
    console.error('Ошибка при записи события Asterisk:', error)
  }
}

// Функция для создания записи активного звонка
async function createActiveCall(
  callId,
  channel,
  uniqueId,
  callerNumber,
  receiverNumber,
  receiverUserId
) {
  try {
    await pool.query(
      `INSERT INTO active_calls (call_id, asterisk_channel, asterisk_unique_id, caller_number, receiver_number, receiver_user_id, call_status)
       VALUES ($1, $2, $3, $4, $5, $6, 'ringing')
       ON CONFLICT (asterisk_unique_id) DO UPDATE SET
       call_status = 'ringing',
       updated_at = NOW()`,
      [callId, channel, uniqueId, callerNumber, receiverNumber, receiverUserId]
    )
    console.log(`✅ Активный звонок создан: ${uniqueId}`)
  } catch (error) {
    console.error('Ошибка при создании активного звонка:', error)
  }
}

// Функция для обновления статуса активного звонка
async function updateActiveCallStatus(uniqueId, status) {
  try {
    await pool.query(
      `UPDATE active_calls SET call_status = $1, last_event_time = NOW(), updated_at = NOW()
       WHERE asterisk_unique_id = $2`,
      [status, uniqueId]
    )
    console.log(`✅ Статус активного звонка обновлен: ${uniqueId} -> ${status}`)
  } catch (error) {
    console.error('Ошибка при обновлении статуса активного звонка:', error)
  }
}

client.connect(amiPort, amiHost, () => {
  console.log('🔌 Подключение к Asterisk AMI установлено')
  client.write(`Action: Login\r\nUsername: ${amiUser}\r\nSecret: ${amiPassword}\r\n\r\n`)
})

client.on('data', async (data) => {
  const response = data.toString().split('\r\n')
  console.log('📡 Получены данные от Asterisk:', response.length, 'строк')

  for (const line of response) {
    if (line.startsWith('Event: Newchannel')) {
      // Начало нового звонка
      currentCall.channel = line.split(': ')[1]
      console.log(`🔔 Новый звонок обнаружен на канале: ${currentCall.channel}`)

      // Записываем событие
      await logAsteriskEvent(
        'NewChannel',
        currentCall.channel,
        currentCall.channel,
        null,
        null,
        null,
        null,
        { channel: currentCall.channel }
      )
    } else if (line.startsWith('Uniqueid:')) {
      // Уникальный ID события
      currentCall.uniqueId = line.split(': ')[1]
      console.log(`🆔 Уникальный ID события: ${currentCall.uniqueId}`)
    } else if (line.startsWith('CallerIDNum:')) {
      // Номер звонящего
      currentCall.callerNumber = line.split(': ')[1]
      console.log(`📞 Номер звонящего: ${currentCall.callerNumber}`)
    } else if (line.startsWith('Exten:')) {
      // Номер, на который звонят
      currentCall.receiverNumber = line.split(': ')[1]
      console.log(`📱 Номер получателя: ${currentCall.receiverNumber}`)
    } else if (line.startsWith('Context:')) {
      // Контекст Asterisk
      currentCall.context = line.split(': ')[1]
      console.log(`🏢 Контекст: ${currentCall.context}`)
    } else if (line.startsWith('Event: Dial')) {
      // Событие Dial для получения номера получателя
      const match = line.match(/Exten: (\d+)/)
      if (match) {
        currentCall.receiverNumber = match[1]
        console.log(`📱 Номер получателя из события Dial: ${currentCall.receiverNumber}`)
      }
    } else if (line.startsWith('Event: Answer')) {
      // Трубка поднята
      console.log(`✅ Трубка поднята для звонка: ${currentCall.uniqueId}`)

      if (currentCall.uniqueId) {
        // Обновляем статус активного звонка
        await updateActiveCallStatus(currentCall.uniqueId, 'answered')

        // Обновляем статус в таблице calls
        const activeCall = await pool.query(
          'SELECT call_id FROM active_calls WHERE asterisk_unique_id = $1',
          [currentCall.uniqueId]
        )

        if (activeCall.rows[0]) {
          await updateCallStatus(activeCall.rows[0].call_id, 'accepted', {
            call_start_time: new Date().toISOString(),
          })

          // Создаем уведомление о том, что трубка поднята
          const callData = await pool.query(
            'SELECT receiver_user_id FROM active_calls WHERE asterisk_unique_id = $1',
            [currentCall.uniqueId]
          )

          if (callData.rows[0]?.receiver_user_id) {
            await createCallNotification(
              activeCall.rows[0].call_id,
              callData.rows[0].receiver_user_id,
              'answered',
              'Звонок принят',
              `Трубка поднята. Звонок от ${currentCall.callerNumber}`
            )
          }
        }
      }
    } else if (line.startsWith('Event: Hangup')) {
      // Конец звонка
      console.log(`📴 Звонок завершен: ${currentCall.uniqueId}`)

      if (currentCall.uniqueId) {
        // Обновляем статус активного звонка
        await updateActiveCallStatus(currentCall.uniqueId, 'ended')

        // Получаем информацию о звонке
        const activeCall = await pool.query(
          'SELECT call_id, call_start_time FROM active_calls WHERE asterisk_unique_id = $1',
          [currentCall.uniqueId]
        )

        if (activeCall.rows[0]) {
          const callStartTime = activeCall.rows[0].call_start_time
          const callEndTime = new Date()
          const callDuration = callStartTime
            ? Math.floor((callEndTime - new Date(callStartTime)) / 1000)
            : 0

          // Обновляем статус в таблице calls
          await updateCallStatus(activeCall.rows[0].call_id, 'ended', {
            call_end_time: callEndTime.toISOString(),
            call_duration: callDuration,
          })

          // Создаем уведомление о завершении звонка
          const callData = await pool.query(
            'SELECT receiver_user_id FROM active_calls WHERE asterisk_unique_id = $1',
            [currentCall.uniqueId]
          )

          if (callData.rows[0]?.receiver_user_id) {
            await createCallNotification(
              activeCall.rows[0].call_id,
              callData.rows[0].receiver_user_id,
              'ended',
              'Звонок завершен',
              `Звонок от ${currentCall.callerNumber} завершен. Длительность: ${Math.floor(
                callDuration / 60
              )}:${(callDuration % 60).toString().padStart(2, '0')}`
            )
          }
        }
      }

      // Очищаем текущие данные о звонке
      currentCall = {}
    } else if (line.startsWith('Event: Newstate')) {
      // Новое состояние канала
      const stateMatch = line.match(/ChannelState: (\d+)/)
      if (stateMatch) {
        const state = stateMatch[1]
        console.log(`🔄 Новое состояние канала: ${state}`)

        // State 6 = Up (звонок активен)
        if (state === '6' && currentCall.uniqueId) {
          await updateActiveCallStatus(currentCall.uniqueId, 'active')
        }
      }
    }
  }

  // Если у нас есть полная информация о звонке, создаем запись
  if (
    currentCall.callerNumber &&
    currentCall.receiverNumber &&
    currentCall.uniqueId &&
    !currentCall.processed
  ) {
    try {
      console.log('📝 Создание записи о звонке в БД')

      // Определяем пользователя, которому звонили
      const receiverUser = await getUserByPhoneNumber(currentCall.receiverNumber)

      if (receiverUser) {
        console.log(`👤 Найден пользователь: ${receiverUser.first_name} ${receiverUser.last_name}`)

        // Вставляем запись в базу данных
        const result = await pool.query(
          `INSERT INTO calls (caller_number, receiver_number, accepted_at, status, asterisk_channel, asterisk_unique_id, asterisk_context, receiver_user_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
          [
            currentCall.callerNumber,
            currentCall.receiverNumber,
            new Date().toISOString(),
            'incoming',
            currentCall.channel,
            currentCall.uniqueId,
            currentCall.context,
            receiverUser.user_id,
          ]
        )

        const newCallId = result.rows[0].id
        console.log(`✅ Звонок записан в БД с ID: ${newCallId}`)

        // Создаем активный звонок
        await createActiveCall(
          newCallId,
          currentCall.channel,
          currentCall.uniqueId,
          currentCall.callerNumber,
          currentCall.receiverNumber,
          receiverUser.user_id
        )

        // Создаем уведомление о входящем звонке
        await createCallNotification(
          newCallId,
          receiverUser.user_id,
          'incoming',
          'Входящий звонок',
          `Входящий звонок от ${currentCall.callerNumber}. Необходимо взять трубку.`
        )

        // Отправляем уведомление через PostgreSQL NOTIFY
        await pool.query(`NOTIFY new_call_channel, '${newCallId.toString()}'`)
        console.log(`🔔 Уведомление отправлено для пользователя: ${receiverUser.user_id}`)

        // Помечаем звонок как обработанный
        currentCall.processed = true
      } else {
        console.log(`⚠️ Пользователь с номером ${currentCall.receiverNumber} не найден`)

        // Создаем запись без привязки к пользователю
        const result = await pool.query(
          `INSERT INTO calls (caller_number, receiver_number, accepted_at, status, asterisk_channel, asterisk_unique_id, asterisk_context)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
          [
            currentCall.callerNumber,
            currentCall.receiverNumber,
            new Date().toISOString(),
            'incoming',
            currentCall.channel,
            currentCall.uniqueId,
            currentCall.context,
          ]
        )

        console.log(`✅ Звонок записан в БД без привязки к пользователю, ID: ${result.rows[0].id}`)
        currentCall.processed = true
      }
    } catch (err) {
      console.error('❌ Ошибка при создании записи о звонке:', err.message)
    }
  }
})

client.on('error', (err) => {
  console.error('❌ Ошибка соединения:', err.message)
})

client.on('end', () => {
  console.log('🔌 Соединение завершено')
})

client.on('close', () => {
  console.log('🔄 Соединение закрыто. Переподключение через 5 секунд...')
  setTimeout(() => client.connect(amiPort, amiHost), 5000)
})

// Обработка завершения процесса
process.on('SIGINT', () => {
  console.log('🛑 Получен сигнал SIGINT, завершение работы...')
  client.end()
  pool.end()
  process.exit(0)
})

process.on('SIGTERM', () => {
  console.log('🛑 Получен сигнал SIGTERM, завершение работы...')
  client.end()
  pool.end()
  process.exit(0)
})

console.log('🚀 Сервер Asterisk CRM запущен')
console.log(`📍 Подключение к ${amiHost}:${amiPort}`)
console.log('👤 Пользователь AMI:', amiUser)
console.log('📊 База данных: Svarog')
console.log('⏳ Ожидание событий Asterisk...')
