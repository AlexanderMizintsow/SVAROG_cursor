import { create } from 'zustand'
import { io } from 'socket.io-client'
import { API_BASE_URL } from '../../config'

const crmCallsStore = create((set, get) => ({
  // Состояние для входящих звонков
  incomingCall: null,
  isIncomingCallModalOpen: false,

  // Состояние для активного звонка
  activeCall: null,
  isActiveCallModalOpen: false,

  // Состояние для CRM данных
  callCustomers: [],
  callTags: [],
  callTemplates: [],

  // Состояние для статистики
  callStatistics: null,

  // Состояние для WebSocket соединения
  socket: null,
  isConnected: false,

  // Новое состояние для уведомлений о звонках
  callNotifications: [],
  unreadNotifications: 0,

  // Состояние для настроек уведомлений пользователя
  userNotificationSettings: null,

  // Действия для входящих звонков
  setIncomingCall: (call) => {
    set({
      incomingCall: call,
      isIncomingCallModalOpen: !!call,
    })
  },

  closeIncomingCallModal: () => {
    set({
      isIncomingCallModalOpen: false,
      incomingCall: null,
    })
  },

  // Действия для активного звонка
  setActiveCall: (call) => {
    set({
      activeCall: call,
      isActiveCallModalOpen: !!call,
    })
  },

  closeActiveCallModal: () => {
    set({
      isActiveCallModalOpen: false,
      activeCall: null,
    })
  },

  // Действия для WebSocket соединения
  initializeSocket: (userId) => {
    if (get().socket) {
      get().socket.disconnect()
    }

    // Подключаемся к CRM серверу звонков
    const socket = io(`${API_BASE_URL}5004`, {
      query: { userId },
    })

    socket.on('connect', () => {
      set({ isConnected: true })
      console.log('CRM WebSocket подключен')
      
      // Отправляем информацию о пользователе
      socket.emit('user_connect', { userId })
    })

    socket.on('disconnect', () => {
      set({ isConnected: false })
      console.log('CRM WebSocket отключен')
    })

    // Обработка входящих звонков
    socket.on('incoming_call', (callData) => {
      get().setIncomingCall(callData)
    })

    // Обработка обновлений статуса звонка
    socket.on('call_status_update', (updateData) => {
      const { activeCall } = get()
      if (activeCall && activeCall.id === updateData.call_id) {
        set({
          activeCall: { ...activeCall, ...updateData },
        })
      }
    })

    // Обработка завершения звонка
    socket.on('call_ended', (callData) => {
      const { activeCall } = get()
      if (activeCall && activeCall.id === callData.id) {
        set({
          activeCall: { ...activeCall, ...callData, status: 'ended' },
        })
      }
    })

    // Новые обработчики для Asterisk интеграции
    socket.on('asterisk_call_notification', (notificationData) => {
      console.log('🔔 Получено уведомление от Asterisk:', notificationData)
      get().handleAsteriskNotification(notificationData)
    })

    socket.on('call_answered', (callData) => {
      console.log('📞 Звонок принят:', callData)
      get().handleCallAnswered(callData)
    })

    socket.on('call_hangup', (callData) => {
      console.log('📴 Звонок завершен:', callData)
      get().handleCallHangup(callData)
    })

    // Обработка обновления звонка
    socket.on('call_updated', (callData) => {
      console.log('🔄 Звонок обновлен:', callData)
      const { activeCall } = get()
      if (activeCall && activeCall.id === callData.id) {
        set({ activeCall: callData })
      }
    })

    set({ socket })
  },

  disconnectSocket: () => {
    const { socket } = get()
    if (socket) {
      socket.disconnect()
      set({ socket: null, isConnected: false })
    }
  },

  // Новые функции для работы с Asterisk интеграцией

  // Обработка уведомления от Asterisk
  handleAsteriskNotification: async (notificationData) => {
    try {
      const { notification_type, call_id, title, message } = notificationData
      
      if (notification_type === 'incoming') {
        // Получаем полные данные о звонке
        const callData = await get().fetchCallById(call_id)
        if (callData) {
          get().setIncomingCall(callData)
          console.log('🔔 Входящий звонок установлен:', callData)
        }
      } else if (notification_type === 'answered') {
        // Звонок принят - показываем активное уведомление
        const callData = await get().fetchCallById(call_id)
        if (callData) {
          get().setActiveCall(callData)
          console.log('📞 Активный звонок установлен:', callData)
        }
      } else if (notification_type === 'ended') {
        // Звонок завершен - обновляем активный звонок
        const { activeCall } = get()
        if (activeCall && activeCall.id === call_id) {
          const updatedCall = { ...activeCall, status: 'ended' }
          set({ activeCall: updatedCall })
          console.log('📴 Звонок завершен, обновлен статус:', updatedCall)
        }
      }
    } catch (error) {
      console.error('❌ Ошибка при обработке уведомления Asterisk:', error)
    }
  },

  // Обработка принятия звонка
  handleCallAnswered: async (callData) => {
    try {
      // Закрываем модальное окно входящего звонка
      get().closeIncomingCallModal()
      
      // Показываем активное уведомление
      get().setActiveCall(callData)
      
      console.log('✅ Звонок принят, показано активное уведомление')
    } catch (error) {
      console.error('❌ Ошибка при обработке принятия звонка:', error)
    }
  },

  // Обработка завершения звонка
  handleCallHangup: async (callData) => {
    try {
      const { activeCall } = get()
      if (activeCall && activeCall.id === callData.id) {
        // Обновляем статус на 'ended', но не закрываем модальное окно
        const updatedCall = { ...activeCall, status: 'ended' }
        set({ activeCall: updatedCall })
        console.log('📴 Звонок завершен, модальное окно остается открытым для CRM')
      }
    } catch (error) {
      console.error('❌ Ошибка при обработке завершения звонка:', error)
    }
  },

  // Функция для получения звонка по ID
  fetchCallById: async (callId) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/calls/${callId}`)
      if (response.ok) {
        const callData = await response.json()
        return callData
      }
      return null
    } catch (error) {
      console.error('❌ Ошибка при получении звонка:', error)
      return null
    }
  },

  // Функция для получения уведомлений пользователя
  fetchUserNotifications: async (userId) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/notifications/user/${userId}`)
      if (response.ok) {
        const notifications = await response.json()
        set({ callNotifications: notifications })
        set({ unreadNotifications: notifications.filter(n => !n.is_read).length })
        return notifications
      }
      return []
    } catch (error) {
      console.error('❌ Ошибка при получении уведомлений:', error)
      return []
    }
  },

  // Функция для получения настроек уведомлений пользователя
  fetchUserNotificationSettings: async (userId) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/notifications/settings/${userId}`)
      if (response.ok) {
        const settings = await response.json()
        set({ userNotificationSettings: settings })
        return settings
      }
      return null
    } catch (error) {
      console.error('❌ Ошибка при получении настроек уведомлений:', error)
      return null
    }
  },

  // Функция для отметки уведомления как прочитанного
  markNotificationAsRead: async (notificationId) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/notifications/${notificationId}/read`, {
        method: 'PUT'
      })
      if (response.ok) {
        // Обновляем локальное состояние
        const { callNotifications } = get()
        const updatedNotifications = callNotifications.map(n => 
          n.id === notificationId ? { ...n, is_read: true } : n
        )
        set({ 
          callNotifications: updatedNotifications,
          unreadNotifications: updatedNotifications.filter(n => !n.is_read).length
        })
        return true
      }
      return false
    } catch (error) {
      console.error('❌ Ошибка при отметке уведомления как прочитанного:', error)
      return false
    }
  },

  // Функция для интеграции с существующими звонками
  integrateWithExistingCalls: async () => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/calls/integrate`)
      if (response.ok) {
        const result = await response.json()
        console.log('✅ Интеграция с существующими звонками завершена:', result)
        return result
      }
      return null
    } catch (error) {
      console.error('❌ Ошибка при интеграции с существующими звонками:', error)
      return null
    }
  },

  // Функция для загрузки реальных данных о звонках
  fetchRealCallData: async (userId) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/calls/user/${userId}`)
      if (response.ok) {
        const callData = await response.json()
        console.log('✅ Реальные данные о звонках загружены:', callData)
        return callData
      }
      return []
    } catch (error) {
      console.error('❌ Ошибка при загрузке реальных данных о звонках:', error)
      return []
    }
  },

  // Функция для завершения звонка
  endCall: async (callId, callData) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/calls/${callId}/end`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(callData),
      })

      if (response.ok) {
        const updatedCall = await response.json()
        console.log('✅ Звонок завершен:', updatedCall)
        return updatedCall
      }
      return null
    } catch (error) {
      console.error('❌ Ошибка при завершении звонка:', error)
      throw error
    }
  },

  // Функция для обновления данных звонка
  updateCallData: async (callId, callData) => {
    try {
      console.log('🔄 Обновляем данные звонка:', { callId, callData })

      const response = await fetch(`${API_BASE_URL}5004/api/calls/${callId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(callData),
      })

      if (response.ok) {
        const updatedCall = await response.json()
        console.log('✅ Данные звонка обновлены на сервере:', updatedCall)

        // Обновляем локальное состояние
        const { activeCall } = get()
        if (activeCall && activeCall.id === callId) {
          const newActiveCall = { ...activeCall, ...callData }
          console.log('🔄 Обновляем activeCall в store:', newActiveCall)
          set({ activeCall: newActiveCall })
        }

        return updatedCall
      } else {
        console.error('❌ Ошибка при обновлении звонка:', response.status, response.statusText)
      }
    } catch (error) {
      console.error('❌ Ошибка при обновлении данных звонка:', error)
      throw error
    }
  },

  // Функция для прямого обновления activeCall (для тестирования)
  updateActiveCallStatus: (newStatus, additionalData = {}) => {
    const { activeCall } = get()
    if (activeCall) {
      const updatedActiveCall = {
        ...activeCall,
        status: newStatus,
        ...additionalData
      }
      console.log('🔄 Прямое обновление activeCall:', updatedActiveCall)
      set({ activeCall: updatedActiveCall })
      return updatedActiveCall
    }
    return null
  },

  // Функция для сброса состояния теста
  resetTestState: () => {
    set({
      incomingCall: null,
      isIncomingCallModalOpen: false,
      activeCall: null,
      isActiveCallModalOpen: false,
    })
  },

  // Симуляция входящего звонка (для тестирования)
  simulateIncomingCall: (callData) => {
    set({
      incomingCall: callData,
      isIncomingCallModalOpen: true,
    })
  },

  // Симуляция активного звонка (для тестирования)
  simulateActiveCall: (callData) => {
    set({
      activeCall: callData,
      isActiveCallModalOpen: true,
    })
  },

  // Функции для работы с CRM данными
  addCallTag: async (callId, tagName, tagColor) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/calls/${callId}/tags`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tag_name: tagName, tag_color: tagColor }),
      })

      if (response.ok) {
        const newTag = await response.json()
        console.log('✅ Тег добавлен:', newTag)
        return newTag
      }
      return null
    } catch (error) {
      console.error('❌ Ошибка при добавлении тега:', error)
      throw error
    }
  },

  removeCallTag: async (callId, tagId) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/calls/${callId}/tags/${tagId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        console.log('✅ Тег удален')
        return true
      }
      return false
    } catch (error) {
      console.error('❌ Ошибка при удалении тега:', error)
      throw error
    }
  },

  updateCallCustomer: async (callId, customerData) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/calls/${callId}/customer`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(customerData),
      })

      if (response.ok) {
        const updatedCustomer = await response.json()
        console.log('✅ Данные клиента обновлены:', updatedCustomer)
        return updatedCustomer
      }
      return null
    } catch (error) {
      console.error('❌ Ошибка при обновлении данных клиента:', error)
      throw error
    }
  },

  createCallReminder: async (callId, reminderData) => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/calls/${callId}/reminders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reminderData),
      })

      if (response.ok) {
        const newReminder = await response.json()
        console.log('✅ Напоминание создано:', newReminder)
        return newReminder
      }
      return null
    } catch (error) {
      console.error('❌ Ошибка при создании напоминания:', error)
      throw error
    }
  },

  // Функция для получения статистики звонков
  fetchCallStatistics: async (userId, dateRange = 'week') => {
    try {
      const response = await fetch(`${API_BASE_URL}5004/api/calls/statistics/${userId}?range=${dateRange}`)
      if (response.ok) {
        const statistics = await response.json()
        set({ callStatistics: statistics })
        return statistics
      }
      return null
    } catch (error) {
      console.error('❌ Ошибка при получении статистики:', error)
      return null
    }
  },
}))

export default crmCallsStore
