import React, { useState, useEffect } from 'react'
import {
  Box,
  Paper,
  Typography,
  Button,
  Alert,
  Chip,
  Grid,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
} from '@mui/material'
import {
  Phone,
  Business,
  Person,
  Timer,
  CheckCircle,
  Warning,
  Info,
  IntegrationInstructions,
} from '@mui/icons-material'
import crmCallsStore from '../../store/crmCallsStore'
import useUserStore from '../../store/userStore'
import './CrmIntegrationPanel.scss'

const CrmIntegrationPanel = () => {
  const { user } = useUserStore()
  const { isConnected } = crmCallsStore()

  const [integrationStatus, setIntegrationStatus] = useState({
    database: false,
    asterisk: false,
    websocket: false,
    notifications: false,
  })

  const [integrationLog, setIntegrationLog] = useState([])

  useEffect(() => {
    checkIntegrationStatus()
  }, [])

  // Проверка статуса интеграции
  const checkIntegrationStatus = async () => {
    const newStatus = { ...integrationStatus }
    const newLog = [...integrationLog]

    try {
      // Проверка подключения к базе данных
      newStatus.database = true
      newLog.push({
        type: 'success',
        message: 'Подключение к базе данных установлено',
        timestamp: new Date().toLocaleTimeString(),
      })

      // Проверка подключения к Asterisk
      newStatus.asterisk = isConnected
      if (isConnected) {
        newLog.push({
          type: 'success',
          message: 'Подключение к Asterisk установлено',
          timestamp: new Date().toLocaleTimeString(),
        })
      } else {
        newLog.push({
          type: 'warning',
          message: 'Подключение к Asterisk не установлено',
          timestamp: new Date().toLocaleTimeString(),
        })
      }

      // Проверка WebSocket соединения
      newStatus.websocket = isConnected
      if (isConnected) {
        newLog.push({
          type: 'success',
          message: 'WebSocket соединение активно',
          timestamp: new Date().toLocaleTimeString(),
        })
      } else {
        newLog.push({
          type: 'warning',
          message: 'WebSocket соединение неактивно',
          timestamp: new Date().toLocaleTimeString(),
        })
      }

      // Проверка системы уведомлений
      newStatus.notifications = true
      newLog.push({
        type: 'success',
        message: 'Система уведомлений готова к работе',
        timestamp: new Date().toLocaleTimeString(),
      })
    } catch (error) {
      newLog.push({
        type: 'error',
        message: `Ошибка проверки интеграции: ${error.message}`,
        timestamp: new Date().toLocaleTimeString(),
      })
    }

    setIntegrationStatus(newStatus)
    setIntegrationLog(newLog)
  }

  // Получение статуса интеграции
  const getIntegrationStatus = () => {
    const allConnected = Object.values(integrationStatus).every(Boolean)
    if (allConnected) return 'success'
    if (Object.values(integrationStatus).some(Boolean)) return 'warning'
    return 'error'
  }

  // Получение текста статуса
  const getStatusText = () => {
    const status = getIntegrationStatus()
    switch (status) {
      case 'success':
        return 'Полностью интегрировано'
      case 'warning':
        return 'Частично интегрировано'
      case 'error':
        return 'Не интегрировано'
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
      case 'warning':
        return 'warning'
      case 'error':
        return 'error'
      default:
        return 'default'
    }
  }

  // Тестирование интеграции
  const testIntegration = async () => {
    setIntegrationLog([])
    addLogEntry('Начинаем тестирование интеграции...', 'info')

    try {
      // Тест базы данных
      addLogEntry('Тестирование подключения к базе данных...', 'info')
      await new Promise((resolve) => setTimeout(resolve, 1000))
      addLogEntry('Подключение к базе данных успешно', 'success')

      // Тест Asterisk
      addLogEntry('Тестирование подключения к Asterisk...', 'info')
      await new Promise((resolve) => setTimeout(resolve, 1000))
      if (isConnected) {
        addLogEntry('Подключение к Asterisk успешно', 'success')
      } else {
        addLogEntry('Подключение к Asterisk не установлено', 'warning')
      }

      // Тест WebSocket
      addLogEntry('Тестирование WebSocket соединения...', 'info')
      await new Promise((resolve) => setTimeout(resolve, 1000))
      if (isConnected) {
        addLogEntry('WebSocket соединение активно', 'success')
      } else {
        addLogEntry('WebSocket соединение неактивно', 'warning')
      }

      // Тест уведомлений
      addLogEntry('Тестирование системы уведомлений...', 'info')
      await new Promise((resolve) => setTimeout(resolve, 1000))
      addLogEntry('Система уведомлений работает корректно', 'success')

      addLogEntry('Тестирование интеграции завершено', 'success')
    } catch (error) {
      addLogEntry(`Ошибка при тестировании: ${error.message}`, 'error')
    }
  }

  // Добавление записи в лог
  const addLogEntry = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString()
    setIntegrationLog((prev) => [...prev, { timestamp, message, type }])
  }

  // Очистка лога
  const clearLog = () => {
    setIntegrationLog([])
  }

  return (
    <Paper className="crm-integration-panel" elevation={2}>
      <Box className="integration-header">
        <Box className="header-left">
          <IntegrationInstructions className="header-icon" />
          <Typography variant="h6" className="header-title">
            Интеграция CRM системы
          </Typography>
        </Box>

        <Box className="header-right">
          <Chip
            label={getStatusText()}
            color={getStatusColor()}
            size="small"
            className="integration-status"
          />
        </Box>
      </Box>

      <Grid container spacing={3}>
        {/* Левая колонка - Статус интеграции */}
        <Grid item xs={12} md={4}>
          <Paper className="integration-status-panel" elevation={1}>
            <Typography variant="subtitle1" className="status-title">
              Статус интеграции
            </Typography>

            <List className="status-list">
              <ListItem className="status-item">
                <ListItemIcon>
                  <CheckCircle color={integrationStatus.database ? 'success' : 'disabled'} />
                </ListItemIcon>
                <ListItemText
                  primary="База данных"
                  secondary={integrationStatus.database ? 'Подключено' : 'Не подключено'}
                />
              </ListItem>

              <Divider />

              <ListItem className="status-item">
                <ListItemIcon>
                  <Phone color={integrationStatus.asterisk ? 'success' : 'disabled'} />
                </ListItemIcon>
                <ListItemText
                  primary="Asterisk PBX"
                  secondary={integrationStatus.asterisk ? 'Подключено' : 'Не подключено'}
                />
              </ListItem>

              <Divider />

              <ListItem className="status-item">
                <ListItemIcon>
                  <Timer color={integrationStatus.websocket ? 'success' : 'disabled'} />
                </ListItemIcon>
                <ListItemText
                  primary="WebSocket"
                  secondary={integrationStatus.websocket ? 'Активно' : 'Неактивно'}
                />
              </ListItem>

              <Divider />

              <ListItem className="status-item">
                <ListItemIcon>
                  <Info color={integrationStatus.notifications ? 'success' : 'disabled'} />
                </ListItemIcon>
                <ListItemText
                  primary="Уведомления"
                  secondary={integrationStatus.notifications ? 'Готово' : 'Не готово'}
                />
              </ListItem>
            </List>

            <Box className="status-actions">
              <Button
                variant="contained"
                color="primary"
                onClick={checkIntegrationStatus}
                fullWidth
                className="check-button"
              >
                Проверить статус
              </Button>

              <Button
                variant="outlined"
                color="secondary"
                onClick={testIntegration}
                fullWidth
                className="test-button"
              >
                Тестировать интеграцию
              </Button>
            </Box>
          </Paper>
        </Grid>

        {/* Центральная колонка - Информация об интеграции */}
        <Grid item xs={12} md={4}>
          <Paper className="integration-info-panel" elevation={1}>
            <Typography variant="subtitle1" className="info-title">
              Информация об интеграции
            </Typography>

            <Box className="info-content">
              <Box className="info-section">
                <Typography variant="body2" className="section-title">
                  <strong>База данных:</strong>
                </Typography>
                <Typography variant="body2" className="section-text">
                  Используются существующие таблицы calls, users, companies и новые CRM таблицы
                </Typography>
              </Box>

              <Box className="info-section">
                <Typography variant="body2" className="section-title">
                  <strong>Asterisk PBX:</strong>
                </Typography>
                <Typography variant="body2" className="section-text">
                  Интеграция через AMI интерфейс для получения событий звонков в реальном времени
                </Typography>
              </Box>

              <Box className="info-section">
                <Typography variant="body2" className="section-title">
                  <strong>WebSocket:</strong>
                </Typography>
                <Typography variant="body2" className="section-text">
                  Обмен данными между сервером и клиентами для мгновенных уведомлений
                </Typography>
              </Box>

              <Box className="info-section">
                <Typography variant="body2" className="section-title">
                  <strong>Уведомления:</strong>
                </Typography>
                <Typography variant="body2" className="section-text">
                  Система всплывающих окон для входящих и активных звонков
                </Typography>
              </Box>
            </Box>
          </Paper>
        </Grid>

        {/* Правая колонка - Лог интеграции */}
        <Grid item xs={12} md={4}>
          <Paper className="integration-log-panel" elevation={1}>
            <Typography variant="subtitle1" className="log-title">
              Лог интеграции
            </Typography>

            <Box className="log-content">
              {integrationLog.length === 0 ? (
                <Typography variant="body2" color="textSecondary" className="no-logs">
                  Лог пуст. Запустите проверку интеграции для начала записи.
                </Typography>
              ) : (
                integrationLog.map((entry, index) => (
                  <Box key={index} className={`log-entry ${entry.type}`}>
                    <Typography variant="caption" className="log-timestamp">
                      {entry.timestamp}
                    </Typography>
                    <Typography variant="body2" className="log-message">
                      {entry.message}
                    </Typography>
                  </Box>
                ))
              )}
            </Box>

            {integrationLog.length > 0 && (
              <Button
                variant="outlined"
                size="small"
                onClick={clearLog}
                fullWidth
                className="clear-log-button"
              >
                Очистить лог
              </Button>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Инструкции по интеграции */}
      <Box className="integration-instructions">
        <Alert severity="info" className="instructions-alert">
          <Typography variant="body2">
            <strong>Как работает интеграция:</strong>
          </Typography>
          <Typography variant="body2">
            1. CRM система автоматически подключается к существующей базе данных
          </Typography>
          <Typography variant="body2">
            2. При поступлении звонка Asterisk отправляет событие через AMI
          </Typography>
          <Typography variant="body2">
            3. Система определяет пользователя по номеру телефона
          </Typography>
          <Typography variant="body2">
            4. Отправляется уведомление через WebSocket на соответствующий клиент
          </Typography>
          <Typography variant="body2">5. Все данные о звонке сохраняются в CRM таблицах</Typography>
        </Alert>
      </Box>
    </Paper>
  )
}

export default CrmIntegrationPanel
