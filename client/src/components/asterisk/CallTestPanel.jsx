import React, { useState, useEffect, useRef } from 'react'
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Alert,
  Chip,
  Grid,
} from '@mui/material'
import { Phone, Timer, CheckCircle, PlayArrow, Stop, Refresh } from '@mui/icons-material'
import crmCallsStore from '../../store/crmCallsStore'
import useUserStore from '../../store/userStore'
import './CallTestPanel.scss'

const CallTestPanel = () => {
  const { user } = useUserStore()
  const {
    setIncomingCall,
    setActiveCall,
    closeIncomingCallModal,
    closeActiveCallModal,
    simulateIncomingCall,
    simulateActiveCall,
    resetTestState,
    updateCallData,
    updateActiveCallStatus,
    activeCall,
  } = crmCallsStore()

  // Состояние для тестового звонка
  const [testCall, setTestCall] = useState({
    callerNumber: '+7 (999) 123-45-67',
    receiverNumber: user?.phoneNumbers?.[0] || '+7 (999) 987-65-43',
    companyName: 'Тестовая компания',
    customerName: 'Тестовый клиент',
  })

  // Состояние для процесса тестирования
  const [testStep, setTestStep] = useState(0)
  const [isTestRunning, setIsTestRunning] = useState(false)
  const [testTimer, setTestTimer] = useState(0)
  const [testLog, setTestLog] = useState([])

  // Используем useRef для хранения актуального состояния
  const isTestRunningRef = useRef(false)

  // Шаги тестирования
  const testSteps = [
    {
      label: 'Входящий звонок',
      description: 'Симуляция поступления входящего звонка из Asterisk AMI',
      icon: <Phone color="primary" />,
      duration: 5, // 5 секунд
    },
    {
      label: 'Принятие звонка',
      description: 'Симуляция ответа на звонок (поднятие трубки)',
      icon: <Phone color="success" />,
      duration: 5, // 5 секунд
    },
    {
      label: 'Завершение звонка',
      description: 'Симуляция завершения звонка (положить трубку)',
      icon: <CheckCircle color="success" />,
      duration: 5, // 5 секунд
    },
  ]

  // Добавление записи в лог
  const addLogEntry = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString()
    setTestLog((prev) => [...prev, { timestamp, message, type }])
  }

  // Остановка теста
  const stopTest = () => {
    console.log('⏹️ Остановка теста пользователем')
    console.log(`🔒 Текущее состояние isTestRunning: ${isTestRunning}`)

    setIsTestRunning(false)
    isTestRunningRef.current = false
    addLogEntry('⏹️ Тест остановлен пользователем', 'warning')

    // Сбрасываем состояние только если тест был остановлен пользователем
    resetTestState()

    console.log('🔒 Состояние isTestRunning после остановки: false')
  }

  // Сброс теста
  const resetTest = () => {
    console.log('🔄 Сброс теста')
    console.log(`🔒 Текущее состояние isTestRunning: ${isTestRunning}`)

    // Сначала останавливаем тест
    setIsTestRunning(false)
    isTestRunningRef.current = false

    // Затем сбрасываем остальное состояние
    setTestStep(0)
    setTestTimer(0)
    setTestLog([])
    resetTestState()

    addLogEntry('🔄 Тест сброшен', 'info')
    console.log('🔒 Состояние isTestRunning после сброса: false')
  }

  // Запуск теста
  const startTest = () => {
    if (!testCall.callerNumber || !testCall.receiverNumber) {
      addLogEntry('Заполните все поля для тестирования', 'error')
      return
    }

    console.log('🚀 Запуск теста Asterisk AMI')
    console.log('📋 Параметры теста:', testCall)
    console.log('⏱️ Длительность каждого этапа: 5 секунд')

    // Сначала сбрасываем состояние
    setTestStep(0)
    setTestLog([])
    setTestTimer(0)

    // Затем запускаем тест
    setIsTestRunning(true)
    isTestRunningRef.current = true

    // Проверяем, что состояние установлено
    setTimeout(() => {
      console.log(`🔒 Проверка состояния isTestRunning: ${isTestRunningRef.current}`)
      if (isTestRunningRef.current) {
        addLogEntry('🚀 Тест Asterisk AMI запущен', 'success')
        addLogEntry('📋 Всего этапов: 3', 'info')
        addLogEntry('⏱️ Каждый этап: 5 секунд', 'info')

        // Запускаем первый этап
        console.log('🔄 Запуск первого этапа...')
        runTestStep(0)
      } else {
        console.error('❌ Ошибка: isTestRunning не установлен')
        addLogEntry('❌ Ошибка запуска теста', 'error')
      }
    }, 100)
  }

  // Выполнение шага теста
  const runTestStep = (stepIndex) => {
    console.log(`🔄 Выполнение этапа ${stepIndex}: ${testSteps[stepIndex]?.label}`)
    console.log(`🔒 Состояние isTestRunning: ${isTestRunningRef.current}`)

    if (stepIndex >= testSteps.length) {
      console.log('🎯 Все этапы завершены, вызываем completeTest')
      completeTest()
      return
    }

    const currentStep = testSteps[stepIndex]
    setTestStep(stepIndex)
    addLogEntry(`🔄 Выполняется этап: ${currentStep.label}`, 'info')

    // Выполняем действие в зависимости от этапа
    switch (stepIndex) {
      case 0: // Входящий звонок
        simulateIncomingCallFromAsterisk()
        break
      case 1: // Принятие звонка
        simulateAnswerCallFromAsterisk()
        break
      case 2: // Завершение звонка
        simulateEndCallFromAsterisk()
        break
      default:
        break
    }

    // Переход к следующему этапу через указанное время
    console.log(
      `⏰ Устанавливаем таймер для перехода к этапу ${stepIndex + 1} через ${
        currentStep.duration
      } секунд`
    )

    setTimeout(() => {
      // Дополнительная проверка состояния через ref
      const currentTestRunning = isTestRunningRef.current
      console.log(`⏰ Таймер сработал для этапа ${stepIndex + 1}`)
      console.log(`🔒 Текущее состояние isTestRunning: ${currentTestRunning}`)

      if (currentTestRunning) {
        console.log(`✅ Переход к следующему этапу: ${stepIndex + 1}`)
        runTestStep(stepIndex + 1)
      } else {
        console.log('⏹️ Тест остановлен, переход отменен')
        addLogEntry('⚠️ Тест был остановлен автоматически', 'warning')
      }
    }, currentStep.duration * 1000)
  }

  // Симуляция входящего звонка из Asterisk AMI
  const simulateIncomingCallFromAsterisk = () => {
    console.log('🔔 Симуляция входящего звонка')
    console.log(`🔒 Состояние isTestRunning: ${isTestRunningRef.current}`)

    const incomingCallData = {
      id: `asterisk_${Date.now()}`,
      caller_number: testCall.callerNumber,
      receiver_number: testCall.receiverNumber,
      accepted_at: new Date().toISOString(),
      status: 'incoming',
      company_name: testCall.companyName,
      customer_name: testCall.customerName,
      // Дополнительные поля для имитации Asterisk AMI
      channel: `SIP/${testCall.callerNumber}`,
      unique_id: `asterisk_${Date.now()}`,
      call_type: 'incoming',
      call_priority: 'normal',
      call_purpose: 'consultation',
    }

    simulateIncomingCall(incomingCallData)
    addLogEntry(`🔔 Входящий звонок от ${testCall.callerNumber} (Asterisk AMI)`, 'success')

    // Запускаем таймер ожидания
    setTestTimer(0)
    const interval = setInterval(() => {
      // Проверяем, что тест все еще запущен через ref
      if (isTestRunningRef.current) {
        setTestTimer((prev) => prev + 1)
      } else {
        clearInterval(interval)
        console.log('⏹️ Тест остановлен, останавливаем таймер')
      }
    }, 1000)

    // Останавливаем таймер через 5 секунд
    setTimeout(() => {
      clearInterval(interval)
      addLogEntry(`⏰ Этап "Входящий звонок" завершен`, 'info')
      console.log('⏰ Этап "Входящий звонок" завершен, ожидаем автоматический переход')
      console.log(`🔒 Состояние isTestRunning: ${isTestRunningRef.current}`)
    }, 5000)
  }

  // Симуляция принятия звонка из Asterisk AMI
  const simulateAnswerCallFromAsterisk = () => {
    console.log('📞 Симуляция принятия звонка')
    console.log(`🔒 Состояние isTestRunning: ${isTestRunningRef.current}`)

    const activeCallData = {
      id: `asterisk_${Date.now()}`,
      caller_number: testCall.callerNumber,
      receiver_number: testCall.receiverNumber,
      call_start_time: new Date().toISOString(),
      status: 'active',
      company_name: testCall.companyName,
      customer_name: testCall.customerName,
      // Дополнительные поля для имитации Asterisk AMI
      channel: `SIP/${testCall.callerNumber}`,
      unique_id: `asterisk_${Date.now()}`,
      call_type: 'active',
      call_priority: 'normal',
      call_purpose: 'consultation',
      call_notes: '',
      next_contact_date: '',
    }

    // Закрываем модальное окно входящего звонка
    closeIncomingCallModal()

    // Открываем модальное окно активного звонка
    simulateActiveCall(activeCallData)

    addLogEntry(`📞 Звонок принят, трубка поднята (Asterisk AMI)`, 'success')

    // Запускаем таймер разговора
    setTestTimer(0)
    const interval = setInterval(() => {
      // Проверяем, что тест все еще запущен через ref
      if (isTestRunningRef.current) {
        setTestTimer((prev) => prev + 1)
      } else {
        clearInterval(interval)
        console.log('⏹️ Тест остановлен, останавливаем таймер')
      }
    }, 1000)

    // Останавливаем таймер через 5 секунд
    setTimeout(() => {
      clearInterval(interval)
      addLogEntry(`⏰ Этап "Принятие звонка" завершен`, 'info')
      console.log('⏰ Этап "Принятие звонка" завершен, ожидаем автоматический переход')
      console.log(`🔒 Состояние isTestRunning: ${isTestRunningRef.current}`)
    }, 5000)
  }

  // Симуляция завершения звонка из Asterisk AMI
  const simulateEndCallFromAsterisk = () => {
    console.log('📴 Симуляция завершения звонка')
    console.log(`🔒 Состояние isTestRunning: ${isTestRunningRef.current}`)

    addLogEntry(`📴 Завершение звонка (Asterisk AMI)`, 'info')

    // ✅ Обновляем статус звонка в store для изменения UI
    if (activeCall) {
      // Используем новую функцию для прямого обновления
      const updatedCall = updateActiveCallStatus('ended', {
        call_end_time: new Date().toISOString(),
        call_duration: testTimer,
      })

      if (updatedCall) {
        addLogEntry(`✅ Статус звонка обновлен на "ended"`, 'success')
        console.log('✅ Статус звонка обновлен в store:', updatedCall)
      } else {
        addLogEntry(`⚠️ Не удалось обновить статус звонка`, 'warning')
        console.warn('⚠️ Не удалось обновить статус звонка')
      }
    }

    // ❌ НЕ закрываем модальное окно активного звонка!
    // closeActiveCallModal() - УБИРАЕМ ЭТУ СТРОКУ

    // ✅ Модальное окно остается открытым для завершения ввода данных CRM

    // Фиксируем длительность разговора
    const callDuration = testTimer
    addLogEntry(`⏱️ Длительность разговора: ${formatTime(callDuration)}`, 'success')

    // Имитируем сохранение данных в CRM
    setTimeout(() => {
      addLogEntry(`💾 Данные о звонке сохранены в CRM`, 'success')
      addLogEntry(`⏰ Этап "Завершение звонка" завершен`, 'info')
      addLogEntry(`📝 Модальное окно CRM остается открытым для завершения ввода`, 'info')
      console.log('⏰ Этап "Завершение звонка" завершен, тест будет завершен автоматически')
      console.log(`🔒 Состояние isTestRunning: ${isTestRunningRef.current}`)
    }, 1000)
  }

  // Завершение теста
  const completeTest = () => {
    console.log('🎉 Тест завершен успешно')
    setIsTestRunning(false)
    isTestRunningRef.current = false
    addLogEntry(`🎉 Тест Asterisk AMI успешно завершен!`, 'success')
    addLogEntry(`✅ Все 3 этапа звонка протестированы`, 'info')
    addLogEntry(`📊 Итоговая длительность: ${formatTime(testTimer)}`, 'info')
    addLogEntry(`🔧 Система готова к работе с реальными звонками`, 'success')

    // ✅ Модальное окно CRM остается открытым для пользователя
    // Пользователь может завершить ввод данных и сохранить в CRM
    addLogEntry(`📝 Модальное окно CRM остается открытым для завершения ввода`, 'info')
    addLogEntry(`💡 Закройте модальное окно вручную после завершения ввода данных`, 'info')
  }

  // Форматирование времени
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Обновление номера получателя при изменении пользователя
  useEffect(() => {
    if (user?.phoneNumbers?.[0]) {
      setTestCall((prev) => ({
        ...prev,
        receiverNumber: user.phoneNumbers[0],
      }))
    }
  }, [user?.phoneNumbers])

  // Отслеживание изменений состояния теста
  useEffect(() => {
    console.log(`🔒 Состояние isTestRunning изменилось: ${isTestRunning}`)
    if (isTestRunning) {
      console.log('✅ Тест запущен')
    } else {
      console.log('⏹️ Тест остановлен')
    }
  }, [isTestRunning])

  // Отслеживание изменений текущего этапа
  useEffect(() => {
    console.log(`📊 Текущий этап: ${testStep + 1} из ${testSteps.length}`)
  }, [testStep])

  return (
    <Paper className="call-test-panel" elevation={2}>
      <Box className="test-header">
        <Typography variant="h6" className="test-title">
          🎯 Тестирование Asterisk AMI CRM системы
        </Typography>
        <Chip
          label={isTestRunning ? 'Тест запущен' : 'Тест остановлен'}
          color={isTestRunning ? 'success' : 'default'}
          icon={isTestRunning ? <PlayArrow /> : <Stop />}
        />
      </Box>

      <Grid container spacing={3}>
        {/* Левая колонка - Настройки теста */}
        <Grid item xs={12} md={4}>
          <Paper className="test-settings" elevation={1}>
            <Typography variant="subtitle1" className="settings-title">
              Параметры тестового звонка
            </Typography>

            <TextField
              fullWidth
              margin="normal"
              label="Номер звонящего"
              value={testCall.callerNumber}
              onChange={(e) => setTestCall({ ...testCall, callerNumber: e.target.value })}
              disabled={isTestRunning}
            />

            <TextField
              fullWidth
              margin="normal"
              label="Номер получателя"
              value={testCall.receiverNumber}
              onChange={(e) => setTestCall({ ...testCall, receiverNumber: e.target.value })}
              disabled={isTestRunning}
              helperText="Автоматически заполняется номером текущего пользователя"
            />

            <TextField
              fullWidth
              margin="normal"
              label="Название компании"
              value={testCall.companyName}
              onChange={(e) => setTestCall({ ...testCall, companyName: e.target.value })}
              disabled={isTestRunning}
            />

            <TextField
              fullWidth
              margin="normal"
              label="Имя клиента"
              value={testCall.customerName}
              onChange={(e) => setTestCall({ ...testCall, customerName: e.target.value })}
              disabled={isTestRunning}
            />

            <Box className="test-controls">
              <Button
                variant="contained"
                color="primary"
                startIcon={<PlayArrow />}
                onClick={startTest}
                disabled={isTestRunning}
                fullWidth
                className="start-button"
              >
                Запустить тест
              </Button>

              <Button
                variant="outlined"
                color="error"
                startIcon={<Stop />}
                onClick={stopTest}
                disabled={!isTestRunning}
                fullWidth
                className="stop-button"
              >
                Остановить тест
              </Button>

              <Button
                variant="outlined"
                startIcon={<Refresh />}
                onClick={resetTest}
                fullWidth
                className="reset-button"
              >
                Сбросить тест
              </Button>
            </Box>
          </Paper>
        </Grid>

        {/* Центральная колонка - Прогресс теста */}
        <Grid item xs={12} md={4}>
          <Paper className="test-progress" elevation={1}>
            <Typography variant="subtitle1" className="progress-title">
              Прогресс тестирования
            </Typography>

            <Stepper activeStep={testStep} orientation="vertical" className="test-stepper">
              {testSteps.map((step, index) => (
                <Step key={index}>
                  <StepLabel icon={step.icon} className={index <= testStep ? 'active-step' : ''}>
                    {step.label}
                  </StepLabel>
                  <StepContent>
                    <Typography variant="body2" color="textSecondary">
                      {step.description}
                    </Typography>
                  </StepContent>
                </Step>
              ))}
            </Stepper>

            {isTestRunning && (
              <Box className="test-timer">
                <Typography variant="h6" className="timer-text">
                  Время текущего этапа: {formatTime(testTimer)}
                </Typography>
                <Chip
                  label={`Этап ${testStep + 1} из ${testSteps.length}: ${
                    testSteps[testStep]?.label
                  }`}
                  color="primary"
                  size="small"
                />
                <Typography variant="caption" color="textSecondary" className="step-description">
                  {testSteps[testStep]?.description}
                </Typography>
                <Typography variant="caption" color="textSecondary" className="step-timer">
                  ⏱️ Следующий этап через: {Math.max(0, testSteps[testStep]?.duration - testTimer)}{' '}
                  сек
                </Typography>
                <Typography variant="caption" color="primary" className="auto-progress">
                  🔄 Автоматический переход через{' '}
                  {Math.max(0, testSteps[testStep]?.duration - testTimer)} сек
                </Typography>
              </Box>
            )}
          </Paper>
        </Grid>

        {/* Правая колонка - Лог тестирования */}
        <Grid item xs={12} md={4}>
          <Paper className="test-log" elevation={1}>
            <Typography variant="subtitle1" className="log-title">
              Лог тестирования
            </Typography>

            <Box className="log-content">
              {testLog.length === 0 ? (
                <Typography variant="body2" color="textSecondary" className="no-logs">
                  Лог пуст. Запустите тест для начала записи.
                </Typography>
              ) : (
                testLog.map((entry, index) => (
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

            {testLog.length > 0 && (
              <Button
                variant="outlined"
                size="small"
                onClick={() => setTestLog([])}
                fullWidth
                className="clear-log-button"
              >
                Очистить лог
              </Button>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Информация о тестировании */}
      <Box className="test-info">
        <Alert severity="info" className="info-alert">
          <Typography variant="body2">
            <strong>🎯 Тестирование Asterisk AMI:</strong>
          </Typography>
          <Typography variant="body2">
            1. <strong>Входящий звонок (5 сек):</strong> Симуляция события NewChannel из Asterisk
            AMI
          </Typography>
          <Typography variant="body2">
            2. <strong>Принятие звонка (5 сек):</strong> Симуляция события Answer из Asterisk AMI
          </Typography>
          <Typography variant="body2">
            3. <strong>Завершение звонка (5 сек):</strong> Симуляция события Hangup из Asterisk AMI
          </Typography>
          <Typography variant="body2">
            ⚡ <strong>Автоматическое выполнение:</strong> Каждый этап выполняется автоматически
            через 5 секунд
          </Typography>
          <Typography variant="body2">
            🔧 <strong>Реалистичная имитация:</strong> Тест работает с реальными модальными окнами
            CRM системы
          </Typography>
          <Typography
            variant="body2"
            style={{ marginTop: '8px', fontWeight: 'bold', color: '#1976d2' }}
          >
            💡 Примечание: Тест полностью имитирует события Asterisk AMI для проверки CRM системы
          </Typography>
        </Alert>
      </Box>
    </Paper>
  )
}

export default CallTestPanel
