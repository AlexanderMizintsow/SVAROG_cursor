import React, { useState, useEffect, useCallback } from 'react'
import {
  Modal,
  Box,
  Typography,
  Button,
  IconButton,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  Divider,
  Grid,
  Paper,
  Alert,
  Snackbar,
} from '@mui/material'
import {
  Phone,
  Close,
  Timer,
  Business,
  Person,
  Save,
  AttachFile,
  Tag,
  Schedule,
  PriorityHigh,
  Mic,
  MicOff,
  VolumeUp,
  VolumeOff,
  SwapHoriz,
  CallEnd,
  Pause,
  PlayArrow,
} from '@mui/icons-material'
import crmCallsStore from '../../store/crmCallsStore'
import useUserStore from '../../store/userStore'
import './ActiveCallModal.scss'

const ActiveCallModal = () => {
  const {
    activeCall,
    isActiveCallModalOpen,
    closeActiveCallModal,
    endCall,
    updateCallData,
    addCallTag,
    removeCallTag,
    updateCallCustomer,
    createCallReminder,
  } = crmCallsStore()

  const { user } = useUserStore()

  // Состояние для CRM данных
  const [callData, setCallData] = useState({
    call_notes: '',
    call_priority: 'normal',
    call_purpose: 'consultation',
    next_contact_date: '',
  })

  // Состояние для клиента
  const [customerData, setCustomerData] = useState({
    customer_name: '',
    customer_email: '',
    customer_company: '',
    customer_address: '',
    customer_phone: '',
    customer_notes: '',
  })

  // Состояние для тегов
  const [newTag, setNewTag] = useState('')
  const [newTagColor, setNewTagColor] = useState('#007bff')

  // Состояние для напоминания
  const [reminderData, setReminderData] = useState({
    reminder_text: '',
    reminder_date: '',
    reminder_type: 'follow_up',
  })

  // Состояние для таймера
  const [callDuration, setCallDuration] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isCallEnded, setIsCallEnded] = useState(false)

  // Состояние для уведомлений
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  })

  // Цвета для тегов
  const tagColors = [
    '#007bff',
    '#28a745',
    '#ffc107',
    '#dc3545',
    '#6f42c1',
    '#fd7e14',
    '#20c997',
    '#e83e8c',
    '#6c757d',
    '#17a2b8',
  ]

  // Приоритеты звонков
  const priorities = [
    { value: 'low', label: 'Низкий', color: '#28a745' },
    { value: 'normal', label: 'Обычный', color: '#007bff' },
    { value: 'high', label: 'Высокий', color: '#ffc107' },
    { value: 'urgent', label: 'Срочный', color: '#dc3545' },
  ]

  // Цели звонков
  const purposes = [
    { value: 'sales', label: 'Продажи' },
    { value: 'support', label: 'Поддержка' },
    { value: 'consultation', label: 'Консультация' },
    { value: 'complaint', label: 'Жалоба' },
    { value: 'other', label: 'Другое' },
  ]

  // Типы напоминаний
  const reminderTypes = [
    { value: 'follow_up', label: 'Последующий контакт' },
    { value: 'callback', label: 'Обратный звонок' },
    { value: 'meeting', label: 'Встреча' },
    { value: 'deadline', label: 'Срок выполнения' },
  ]

  useEffect(() => {
    if (activeCall) {
      // Инициализируем данные из активного звонка
      setCallData({
        call_notes: activeCall.call_notes || '',
        call_priority: activeCall.call_priority || 'normal',
        call_purpose: activeCall.call_purpose || 'consultation',
        next_contact_date: activeCall.next_contact_date || '',
      })

      // Инициализируем данные клиента
      if (activeCall.customer_name) {
        setCustomerData({
          customer_name: activeCall.customer_name || '',
          customer_email: activeCall.customer_email || '',
          customer_company: activeCall.customer_company || '',
          customer_address: activeCall.customer_address || '',
          customer_phone: activeCall.customer_phone || activeCall.caller_number || '',
          customer_notes: activeCall.customer_notes || '',
        })
      }

      // Проверяем, завершен ли звонок
      if (activeCall.status === 'completed' || activeCall.status === 'ended') {
        setIsCallEnded(true)
      } else {
        setIsCallEnded(false)
      }

      // Запускаем таймер звонка
      startCallTimer()
    }
  }, [activeCall])

  // Отдельный useEffect для отслеживания изменений статуса
  useEffect(() => {
    if (activeCall?.status) {
      console.log('🔄 Статус звонка изменился:', activeCall.status)
      if (activeCall.status === 'completed' || activeCall.status === 'ended') {
        console.log('✅ Устанавливаем isCallEnded = true')
        setIsCallEnded(true)
      } else {
        console.log('🔄 Устанавливаем isCallEnded = false')
        setIsCallEnded(false)
      }
    }
  }, [activeCall?.status])

  // Логирование изменений isCallEnded
  useEffect(() => {
    console.log('🎨 isCallEnded изменился:', isCallEnded)
    console.log('📊 Текущий статус звонка:', activeCall?.status)
  }, [isCallEnded, activeCall?.status])

  const startCallTimer = () => {
    const startTime = activeCall.call_start_time || new Date()
    const updateTimer = () => {
      const now = new Date()
      const duration = Math.floor((now - new Date(startTime)) / 1000)
      setCallDuration(duration)
    }

    updateTimer()
    const interval = setInterval(updateTimer, 1000)

    return () => clearInterval(interval)
  }

  const formatDuration = (seconds) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const remainingSeconds = seconds % 60

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${remainingSeconds
        .toString()
        .padStart(2, '0')}`
    }
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const handleSaveCallData = async () => {
    try {
      await saveCallData()
      showSnackbar('Данные сохранены', 'success')
    } catch (error) {
      showSnackbar('Ошибка при сохранении', 'error')
    }
  }

  const saveCallData = async () => {
    if (!activeCall) return

    // Сохраняем основные данные звонка
    await updateCallData(activeCall.id, callData)

    // Сохраняем данные клиента
    if (customerData.customer_name || customerData.customer_email) {
      await updateCallCustomer(activeCall.id, customerData)
    }
  }

  const handleEndCall = async () => {
    try {
      console.log('🔄 Начинаем завершение звонка...')
      console.log('📊 Текущий статус:', activeCall.status)
      console.log('⏱️ Длительность звонка:', callDuration)

      // Сначала сохраняем все данные
      await saveCallData()
      console.log('✅ Данные сохранены')

      // Завершаем звонок
      await endCall(activeCall.id, {
        ...callData,
        call_end_time: new Date().toISOString(),
        call_duration: callDuration,
        status: 'ended',
      })
      console.log('✅ Звонок завершен в store')

      // Обновляем локальное состояние для изменения UI
      setIsCallEnded(true)
      console.log('✅ isCallEnded установлен в true')

      // Обновляем активный звонок с новым статусом
      const updatedCall = { ...activeCall, status: 'ended' }
      console.log('📊 Обновленный звонок:', updatedCall)
      // Здесь можно вызвать функцию для обновления activeCall в store

      showSnackbar('Звонок завершен', 'success')
      console.log('🎉 Завершение звонка успешно')
    } catch (error) {
      console.error('❌ Ошибка при завершении звонка:', error)
      showSnackbar('Ошибка при завершении звонка', 'error')
    }
  }

  const handleAddTag = async () => {
    if (!newTag.trim()) return

    try {
      await addCallTag(activeCall.id, newTag.trim(), newTagColor)
      setNewTag('')
      showSnackbar('Тег добавлен', 'success')
    } catch (error) {
      showSnackbar('Ошибка при добавлении тега', 'error')
    }
  }

  const handleCreateReminder = async () => {
    if (!reminderData.reminder_text || !reminderData.reminder_date) {
      showSnackbar('Заполните все поля напоминания', 'warning')
      return
    }

    try {
      await createCallReminder(activeCall.id, reminderData)
      setReminderData({
        reminder_text: '',
        reminder_date: '',
        reminder_type: 'follow_up',
      })
      showSnackbar('Напоминание создано', 'success')
    } catch (error) {
      showSnackbar('Ошибка при создании напоминания', 'error')
    }
  }

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity })
  }

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false })
  }

  if (!activeCall || !isActiveCallModalOpen) {
    return null
  }

  return (
    <>
      <Modal
        open={isActiveCallModalOpen}
        onClose={closeActiveCallModal}
        aria-labelledby="active-call-modal"
        className="active-call-modal"
        maxWidth="lg"
        fullWidth
      >
        <Box className="active-call-content">
          {/* Заголовок */}
          <Box className={`active-call-header ${isCallEnded ? 'call-ended' : ''}`}>
            <Box className="call-status">
              <Phone className={`phone-icon ${isCallEnded ? 'ended' : 'active'}`} />
              <Typography variant="h6" className="status-text">
                {isCallEnded ? 'Завершенный звонок' : 'Активный звонок'}
              </Typography>
              <Chip
                label={formatDuration(callDuration)}
                color={isCallEnded ? 'default' : 'primary'}
                className="call-timer"
                icon={<Timer />}
              />
            </Box>

            <Box className="call-controls">
              {!isCallEnded && (
                <IconButton
                  onClick={() => setIsPaused(!isPaused)}
                  className={`pause-button ${isPaused ? 'paused' : ''}`}
                >
                  {isPaused ? <PlayArrow /> : <Pause />}
                </IconButton>
              )}

              {isCallEnded && (
                <Button
                  variant="outlined"
                  size="small"
                  onClick={closeActiveCallModal}
                  className="close-completed-button"
                  startIcon={<Close />}
                >
                  Закрыть
                </Button>
              )}

              <IconButton onClick={closeActiveCallModal} className="close-button" size="small">
                <Close />
              </IconButton>
            </Box>
          </Box>

          <Box className="active-call-body">
            <Grid container spacing={3}>
              {/* Левая колонка - Информация о звонящем */}
              <Grid item xs={12} md={4}>
                <Paper className="call-info-panel" elevation={2}>
                  <Typography variant="h6" className="panel-title">
                    Информация о звонящем
                  </Typography>

                  <Box className="call-info">
                    <Typography variant="body2" className="caller-number">
                      Звонящий: {activeCall.caller_number}
                    </Typography>
                    <Typography variant="body2" className="receiver-number">
                      Получатель: {activeCall.receiver_number}
                    </Typography>
                    {activeCall.company_name && (
                      <Typography variant="body2" className="company-name">
                        Компания: {activeCall.company_name}
                      </Typography>
                    )}
                    {activeCall.customer_name && (
                      <Typography variant="body2" className="customer-name">
                        Клиент: {activeCall.customer_name}
                      </Typography>
                    )}
                  </Box>

                  <Box className="call-timer">
                    <Typography variant="h6" className="timer-text">
                      Длительность: {formatDuration(callDuration)}
                    </Typography>
                  </Box>
                </Paper>
              </Grid>

              {/* Центральная колонка - Основные данные */}
              <Grid item xs={12} md={4}>
                <Paper className="call-data-panel" elevation={2}>
                  <Typography variant="h6" className="panel-title">
                    Основные данные
                  </Typography>

                  <FormControl fullWidth margin="normal">
                    <InputLabel>Приоритет</InputLabel>
                    <Select
                      value={callData.call_priority}
                      onChange={(e) => setCallData({ ...callData, call_priority: e.target.value })}
                      label="Приоритет"
                    >
                      {priorities.map((priority) => (
                        <MenuItem key={priority.value} value={priority.value}>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Box
                              width={12}
                              height={12}
                              borderRadius="50%"
                              bgcolor={priority.color}
                            />
                            {priority.label}
                          </Box>
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl fullWidth margin="normal">
                    <InputLabel>Цель звонка</InputLabel>
                    <Select
                      value={callData.call_purpose}
                      onChange={(e) => setCallData({ ...callData, call_purpose: e.target.value })}
                      label="Цель звонка"
                    >
                      {purposes.map((purpose) => (
                        <MenuItem key={purpose.value} value={purpose.value}>
                          {purpose.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Дата следующего контакта"
                    type="datetime-local"
                    value={callData.next_contact_date}
                    onChange={(e) =>
                      setCallData({ ...callData, next_contact_date: e.target.value })
                    }
                    InputLabelProps={{ shrink: true }}
                  />

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Заметки о разговоре"
                    multiline
                    rows={4}
                    value={callData.call_notes}
                    onChange={(e) => setCallData({ ...callData, call_notes: e.target.value })}
                    placeholder="Введите ключевые моменты разговора..."
                  />

                  <Button
                    variant="contained"
                    startIcon={<Save />}
                    onClick={handleSaveCallData}
                    className="save-button"
                    fullWidth
                  >
                    Сохранить
                  </Button>
                </Paper>
              </Grid>

              {/* Правая колонка - Клиент и теги */}
              <Grid item xs={12} md={4}>
                <Paper className="customer-panel" elevation={2}>
                  <Typography variant="h6" className="panel-title">
                    Информация о клиенте
                  </Typography>

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Имя клиента"
                    value={customerData.customer_name}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, customer_name: e.target.value })
                    }
                  />

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Email"
                    type="email"
                    value={customerData.customer_email}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, customer_email: e.target.value })
                    }
                  />

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Компания"
                    value={customerData.customer_company}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, customer_company: e.target.value })
                    }
                  />

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Адрес"
                    value={customerData.customer_address}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, customer_address: e.target.value })
                    }
                  />

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Телефон"
                    value={customerData.customer_phone}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, customer_phone: e.target.value })
                    }
                  />

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Дополнительные заметки"
                    multiline
                    rows={2}
                    value={customerData.customer_notes}
                    onChange={(e) =>
                      setCustomerData({ ...customerData, customer_notes: e.target.value })
                    }
                  />
                </Paper>

                {/* Панель тегов */}
                <Paper className="tags-panel" elevation={2} style={{ marginTop: 16 }}>
                  <Typography variant="h6" className="panel-title">
                    Теги
                  </Typography>

                  <Box className="add-tag-section">
                    <TextField
                      size="small"
                      label="Новый тег"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleAddTag()}
                    />

                    <Box className="tag-colors">
                      {tagColors.map((color) => (
                        <Box
                          key={color}
                          className={`color-option ${newTagColor === color ? 'selected' : ''}`}
                          bgcolor={color}
                          onClick={() => setNewTagColor(color)}
                        />
                      ))}
                    </Box>

                    <Button
                      variant="outlined"
                      size="small"
                      onClick={handleAddTag}
                      startIcon={<Tag />}
                    >
                      Добавить
                    </Button>
                  </Box>

                  <Box className="tags-list">
                    {activeCall.tags &&
                      activeCall.tags.map((tag, index) => (
                        <Chip
                          key={index}
                          label={tag}
                          className="tag-chip"
                          onDelete={() => removeCallTag(activeCall.id, tag.id)}
                          size="small"
                        />
                      ))}
                  </Box>
                </Paper>

                {/* Панель напоминаний */}
                <Paper className="reminders-panel" elevation={2} style={{ marginTop: 16 }}>
                  <Typography variant="h6" className="panel-title">
                    Напоминание
                  </Typography>

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Текст напоминания"
                    multiline
                    rows={2}
                    value={reminderData.reminder_text}
                    onChange={(e) =>
                      setReminderData({ ...reminderData, reminder_text: e.target.value })
                    }
                  />

                  <FormControl fullWidth margin="normal">
                    <InputLabel>Тип</InputLabel>
                    <Select
                      value={reminderData.reminder_type}
                      onChange={(e) =>
                        setReminderData({ ...reminderData, reminder_type: e.target.value })
                      }
                      label="Тип"
                    >
                      {reminderTypes.map((type) => (
                        <MenuItem key={type.value} value={type.value}>
                          {type.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <TextField
                    fullWidth
                    margin="normal"
                    label="Дата и время"
                    type="datetime-local"
                    value={reminderData.reminder_date}
                    onChange={(e) =>
                      setReminderData({ ...reminderData, reminder_date: e.target.value })
                    }
                    InputLabelProps={{ shrink: true }}
                  />

                  <Button
                    variant="outlined"
                    startIcon={<Schedule />}
                    onClick={handleCreateReminder}
                    className="reminder-button"
                    fullWidth
                  >
                    Создать напоминание
                  </Button>
                </Paper>
              </Grid>
            </Grid>
          </Box>
        </Box>
      </Modal>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  )
}

export default ActiveCallModal
