import React, { useState, useEffect } from 'react'
import { Box, Paper, Typography, Grid, Chip, Button, Tabs, Tab, Alert } from '@mui/material'
import {
  Business,
  Science,
  Timer,
  Phone,
  PhoneDisabled,
  Timer as TimerIcon,
  CheckCircle,
} from '@mui/icons-material'
import crmCallsStore from '../../store/crmCallsStore'
import useUserStore from '../../store/userStore'
import CallTestPanel from './CallTestPanel'
import CrmIntegrationPanel from './CrmIntegrationPanel'
import IncomingCallModal from './IncomingCallModal'
import ActiveCallModal from './ActiveCallModal'
import './CrmCallsSystem.scss'

const CrmCallsSystem = () => {
  const { user } = useUserStore()
  const {
    isConnected,
    integrateWithExistingCalls,
    fetchRealCallData,
    initializeSocket,
    disconnectSocket,
  } = crmCallsStore()

  const [activeTab, setActiveTab] = useState(0)
  const [isEnabled, setIsEnabled] = useState(true)
  const [realCallData, setRealCallData] = useState([]) // Инициализируем как пустой массив
  const [integrationStatus, setIntegrationStatus] = useState('pending')

  // Загружаем настройки при монтировании
  useEffect(() => {
    // Настройки загружаются автоматически при инициализации
  }, [])

  // Инициализируем WebSocket соединение
  useEffect(() => {
    if (isEnabled && user?.id) {
      console.log('Инициализация CRM системы для пользователя:', user.id)
      initializeSocket(user.id)

      // Интегрируем с существующими звонками
      integrateWithExistingCalls()

      // Загружаем реальные данные о звонках
      loadRealCallData()
    }
    return () => {
      console.log('Отключение CRM системы')
      disconnectSocket()
    }
  }, [isEnabled, user?.id])

  // Загрузка реальных данных о звонках
  const loadRealCallData = async () => {
    if (user?.id) {
      console.log('Загрузка данных о звонках для пользователя:', user.id)
      try {
        const callData = await fetchRealCallData(user.id)
        console.log('Полученные данные о звонках:', callData)

        // Убеждаемся, что callData является массивом
        if (Array.isArray(callData)) {
          console.log('Данные успешно загружены, количество звонков:', callData.length)
          setRealCallData(callData)
          setIntegrationStatus('success')
        } else {
          console.warn(
            'Полученные данные не являются массивом, используем пустой массив:',
            callData
          )
          setRealCallData([])
          setIntegrationStatus('error')
        }
      } catch (error) {
        console.error('Ошибка при загрузке данных о звонках:', error)
        // Устанавливаем демо данные для демонстрации
        const demoData = [
          { id: 1, status: 'incoming', caller_number: '+7 (999) 123-45-67' },
          { id: 2, status: 'active', caller_number: '+7 (999) 987-65-43' },
          { id: 3, status: 'completed', caller_number: '+7 (999) 555-44-33' },
        ]
        console.log('Устанавливаем демо данные:', demoData)
        setRealCallData(demoData)
        setIntegrationStatus('demo')
        console.log('CRM система переключена в демо режим')
      }
    }
  }

  // Безопасное получение данных о звонках
  const getSafeCallData = () => {
    if (!Array.isArray(realCallData)) {
      console.warn('realCallData не является массивом:', realCallData)
      return []
    }
    console.log('Безопасные данные о звонках:', realCallData)
    return realCallData
  }

  // Получение количества звонков по статусу
  const getCallCountByStatus = (status) => {
    const safeData = getSafeCallData()
    const count = safeData.filter((call) => call.status === status).length
    console.log(`Количество звонков со статусом '${status}':`, count)
    return count
  }

  // Получение общего количества звонков
  const getTotalCallCount = () => {
    const safeData = getSafeCallData()
    const total = safeData.length
    console.log('Общее количество звонков:', total)
    return total
  }

  // Получение статуса интеграции
  const getIntegrationStatus = () => {
    if (integrationStatus === 'demo') return 'demo'
    if (integrationStatus === 'success') return 'success'
    if (integrationStatus === 'error') return 'error'
    return 'pending'
  }

  // Получение текста статуса
  const getStatusText = () => {
    const status = getIntegrationStatus()
    switch (status) {
      case 'success':
        return 'Полностью интегрировано'
      case 'demo':
        return 'Демо режим'
      case 'error':
        return 'Ошибка интеграции'
      case 'pending':
        return 'Проверяется...'
      default:
        return 'Статус неизвестен'
    }
  }

  // Получение цвета статуса
  const getStatusColor = () => {
    const status = getIntegrationStatus()
    switch (status) {
      case 'success':
        return 'success'
      case 'demo':
        return 'warning'
      case 'error':
        return 'error'
      case 'pending':
        return 'default'
      default:
        return 'default'
    }
  }

  // Обработка изменения вкладки
  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue)
  }

  // Отключение CRM системы
  const disableCrmSystem = () => {
    setIsEnabled(false)
    disconnectSocket()
    // Здесь можно добавить логику для скрытия CRM компонентов
  }

  // Тестирование входящего звонка
  const testIncomingCall = () => {
    if (!user?.id) {
      console.warn('Пользователь не авторизован')
      return
    }

    console.log('🧪 Тестирование входящего звонка для пользователя:', user.id)

    // Создаем тестовый входящий звонок
    const testCallData = {
      id: `test_${Date.now()}`,
      caller_number: '+7 (999) 123-45-67',
      receiver_number: '109', // Фиксированный номер для тестирования
      receiver_user_id: user.id, // Добавляем receiver_user_id
      accepted_at: new Date().toISOString(),
      status: 'incoming',
      company_name: 'Тестовая компания',
      customer_name: 'Тестовый клиент',
      channel: 'SIP/test',
      unique_id: `test_${Date.now()}`,
      context: 'test',
      extension: '100',
    }

    // Имитируем входящий звонок через store
    const { setIncomingCall } = crmCallsStore.getState()
    setIncomingCall(testCallData)

    console.log('✅ Тестовый входящий звонок создан:', testCallData)
  }

  // Включение CRM системы
  const enableCrmSystem = () => {
    setIsEnabled(true)
    if (user?.id) {
      initializeSocket(user.id)
      integrateWithExistingCalls()
      loadRealCallData()
    }
  }

  if (!isEnabled) {
    return (
      <Paper className="crm-disabled-panel" elevation={2}>
        <Box className="disabled-content">
          <PhoneDisabled className="disabled-icon" />
          <Typography variant="h5" className="disabled-title">
            CRM система отключена
          </Typography>
          <Typography variant="body1" className="disabled-description">
            CRM система управления звонками в данный момент отключена. Для включения нажмите кнопку
            ниже.
          </Typography>
          <Button
            variant="contained"
            color="primary"
            onClick={enableCrmSystem}
            className="enable-button"
          >
            Включить CRM систему
          </Button>
        </Box>
      </Paper>
    )
  }

  return (
    <div className="crm-calls-system">
      {/* Заголовок системы */}
      <Paper className="crm-header" elevation={3}>
        <Box className="header-content">
          <Box className="header-left">
            <Business className="header-icon" />
            <Typography variant="h4" className="header-title">
              CRM система управления звонками
            </Typography>
          </Box>
          <Box className="header-right">
            <Chip
              label={getStatusText()}
              color={getStatusColor()}
              size="small"
              className="connection-status"
            />
            {integrationStatus === 'demo' && (
              <Chip
                label="ДЕМО"
                color="warning"
                size="small"
                variant="outlined"
                className="demo-indicator"
              />
            )}
            <button
              onClick={disableCrmSystem}
              className="disable-button"
              title="Отключить CRM систему"
            >
              Отключить
            </button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Phone />}
              onClick={() => testIncomingCall()}
              className="test-call-button"
              title="Тестировать входящий звонок"
            >
              Тест звонка
            </Button>
          </Box>
        </Box>
      </Paper>

      {/* Вкладки системы */}
      <Paper className="crm-tabs" elevation={1}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="fullWidth"
          className="system-tabs"
        >
          <Tab label="Обзор системы" icon={<Business />} />
          <Tab label="Тестирование" icon={<Science />} />
          <Tab label="Статистика" icon={<Timer />} />
        </Tabs>
        <Box className="tab-content">
          {activeTab === 0 && (
            <Box className="tab-panel">
              {/* Сетка статуса */}
              <Grid container spacing={3} className="status-grid">
                {integrationStatus === 'demo' && (
                  <Grid item xs={12}>
                    <Alert severity="warning" className="demo-alert">
                      <Typography variant="body2">
                        <strong>Демо режим:</strong> Отображаются тестовые данные. Для работы с
                        реальными данными настройте API сервер.
                      </Typography>
                    </Alert>
                  </Grid>
                )}
                <Grid item xs={12} md={4}>
                  <Paper className="status-card" elevation={2}>
                    <Box className="status-content">
                      <Phone className="status-icon incoming" />
                      <Box className="status-info">
                        <Typography variant="h6" className="status-title">
                          Входящие звонки
                        </Typography>
                        <Typography variant="h4" className="status-value">
                          {getCallCountByStatus('incoming')}
                        </Typography>
                      </Box>
                    </Box>
                  </Paper>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Paper className="status-card" elevation={2}>
                    <Box className="status-content">
                      <Phone className="status-icon active" />
                      <Box className="status-info">
                        <Typography variant="h6" className="status-title">
                          Активные звонки
                        </Typography>
                        <Typography variant="h4" className="status-value">
                          {getCallCountByStatus('active')}
                        </Typography>
                      </Box>
                    </Box>
                  </Paper>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Paper className="status-card" elevation={2}>
                    <Box className="status-content">
                      <TimerIcon className="status-icon timer" />
                      <Box className="status-info">
                        <Typography variant="h6" className="status-title">
                          Всего звонков
                        </Typography>
                        <Typography variant="h4" className="status-value">
                          {getTotalCallCount()}
                        </Typography>
                      </Box>
                    </Box>
                  </Paper>
                </Grid>
              </Grid>

              {/* Информация о системе */}
              <Paper className="system-info" elevation={2}>
                <Typography variant="h5" className="info-title">
                  Информация о системе
                </Typography>
                <Grid container spacing={3} className="info-grid">
                  <Grid item xs={12} md={6}>
                    <Box className="info-section">
                      <Typography variant="h6" className="section-title">
                        Основные возможности
                      </Typography>
                      <ul className="features-list">
                        <li>Автоматическое отображение входящих звонков</li>
                        <li>Управление активными звонками</li>
                        <li>Ведение клиентской базы</li>
                        <li>Система тегов и напоминаний</li>
                        <li>Аналитика и статистика</li>
                        <li>Интеграция с существующей системой</li>
                      </ul>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Box className="info-section">
                      <Typography variant="h6" className="section-title">
                        Текущие настройки
                      </Typography>
                      <div className="settings-list">
                        <div className="setting-item">
                          <span className="setting-label">Интервал автосохранения:</span>
                          <span>Отключено</span>
                        </div>
                        <div className="setting-item">
                          <span className="setting-label">Приоритет по умолчанию:</span>
                          <span>Обычный</span>
                        </div>
                        <div className="setting-item">
                          <span className="setting-label">Цель по умолчанию:</span>
                          <span>Консультация</span>
                        </div>
                        <div className="setting-item">
                          <span className="setting-label">Показывать информацию о звонящем:</span>
                          <span>Да</span>
                        </div>
                      </div>
                    </Box>
                  </Grid>
                </Grid>
              </Paper>

              {/* Панель интеграции */}
              <CrmIntegrationPanel />
            </Box>
          )}
          {activeTab === 1 && (
            <Box className="tab-panel">
              <CallTestPanel />
            </Box>
          )}
          {activeTab === 2 && (
            <Box className="tab-panel">
              <Paper className="statistics-panel" elevation={1}>
                <Typography variant="h6" className="statistics-title">
                  Статистика звонков
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Статистика будет доступна после настройки интеграции с базой данных
                </Typography>
                {/* Здесь можно добавить компонент статистики */}
              </Paper>
            </Box>
          )}
        </Box>
      </Paper>

      {/* Модальные окна для звонков */}
      <IncomingCallModal />
      <ActiveCallModal />
    </div>
  )
}

export default CrmCallsSystem
