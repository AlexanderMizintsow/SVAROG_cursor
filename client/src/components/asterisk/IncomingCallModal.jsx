import React, { useState, useEffect } from 'react'
import { Modal, Box, Typography, Button, IconButton, Chip } from '@mui/material'
import { Phone, Close, Timer, Business, Person } from '@mui/icons-material'
import crmCallsStore from '../../store/crmCallsStore'
import useUserStore from '../../store/userStore'
import './IncomingCallModal.scss'

const IncomingCallModal = () => {
  const { incomingCall, isIncomingCallModalOpen, closeIncomingCallModal, answerCall } =
    crmCallsStore()
  const { user } = useUserStore()
  const [callDuration, setCallDuration] = useState(0)
  const [companyInfo, setCompanyInfo] = useState(null)

  // Проверяем, что номер принадлежит текущему пользователю
  const isCallForCurrentUser =
    user &&
    incomingCall &&
    incomingCall.receiver_user_id === user.id

  useEffect(() => {
    let interval
    if (isIncomingCallModalOpen && incomingCall) {
      // Запускаем таймер для отсчета времени ожидания
      interval = setInterval(() => {
        setCallDuration((prev) => prev + 1)
      }, 1000)

      // Загружаем информацию о компании по номеру звонящего
      if (incomingCall.caller_number) {
        fetchCompanyInfo(incomingCall.caller_number)
      }
    }

    return () => {
      if (interval) {
        clearInterval(interval)
      }
    }
  }, [isIncomingCallModalOpen, incomingCall])

  useEffect(() => {
    if (incomingCall) {
      setCallDuration(0)
    }
  }, [incomingCall])

  const fetchCompanyInfo = async (phoneNumber) => {
    try {
      // Здесь можно добавить API запрос для получения информации о компании
      // Пока используем заглушку
      setCompanyInfo({
        name: 'Компания не определена',
        type: 'unknown',
      })
    } catch (error) {
      console.error('Ошибка при получении информации о компании:', error)
    }
  }

  const formatDuration = (seconds) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const handleAnswerCall = async () => {
    if (!isCallForCurrentUser) {
      alert('Этот звонок не предназначен для вас')
      return
    }

    try {
      await answerCall(incomingCall.id)
    } catch (error) {
      console.error('Ошибка при принятии звонка:', error)
      alert('Не удалось принять звонок')
    }
  }

  const handleRejectCall = () => {
    // Здесь можно добавить логику отклонения звонка
    closeIncomingCallModal()
  }

  if (!incomingCall || !isIncomingCallModalOpen) {
    return null
  }

  return (
    <Modal
      open={isIncomingCallModalOpen}
      onClose={closeIncomingCallModal}
      aria-labelledby="incoming-call-modal"
      className="incoming-call-modal"
    >
      <Box className="incoming-call-content">
        {/* Заголовок */}
        <Box className="incoming-call-header">
          <Box className="call-status">
            <Phone className="phone-icon incoming" />
            <Typography variant="h6" className="status-text">
              Входящий звонок
            </Typography>
          </Box>
          <IconButton onClick={closeIncomingCallModal} className="close-button" size="small">
            <Close />
          </IconButton>
        </Box>

        {/* Основная информация о звонке */}
        <Box className="call-info">
          {/* Номер звонящего */}
          <Box className="caller-info">
            <Person className="info-icon" />
            <Typography variant="h4" className="caller-number">
              {incomingCall.caller_number}
            </Typography>
          </Box>

          {/* Информация о компании */}
          {companyInfo && (
            <Box className="company-info">
              <Business className="info-icon" />
              <Typography variant="body1" className="company-name">
                {companyInfo.name}
              </Typography>
            </Box>
          )}

          {/* Номер получателя */}
          <Box className="receiver-info">
            <Typography variant="body2" className="receiver-label">
              На номер:
            </Typography>
            <Typography variant="body1" className="receiver-number">
              {incomingCall.receiver_number}
            </Typography>
          </Box>

          {/* Таймер ожидания */}
          <Box className="waiting-timer">
            <Timer className="timer-icon" />
            <Typography variant="h6" className="timer-text">
              Ожидание: {formatDuration(callDuration)}
            </Typography>
          </Box>
        </Box>

        {/* Кнопки действий */}
        <Box className="call-actions">
          <Button
            variant="contained"
            color="success"
            size="large"
            onClick={handleAnswerCall}
            disabled={!isCallForCurrentUser}
            className="answer-button"
            startIcon={<Phone />}
          >
            Ответить
          </Button>

          <Button
            variant="outlined"
            color="error"
            size="large"
            onClick={handleRejectCall}
            className="reject-button"
          >
            Отклонить
          </Button>
        </Box>

        {/* Дополнительная информация */}
        <Box className="additional-info">
          <Typography variant="body2" className="info-text">
            Время поступления: {new Date(incomingCall.accepted_at).toLocaleString()}
          </Typography>

          {!isCallForCurrentUser && (
            <Chip label="Звонок не для вас" color="warning" size="small" className="warning-chip" />
          )}
        </Box>
      </Box>
    </Modal>
  )
}

export default IncomingCallModal
