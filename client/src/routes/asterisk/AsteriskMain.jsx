import React, { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Box, Tabs, Tab, Switch, FormControlLabel, Typography, Paper, Alert } from '@mui/material'
import MissedCall from './missedCall/MissedCall'
import AcceptedCalls from './acceptedCalls/AcceptedCalls'
import ProcessedCalls from './processedCalls/ProcessedCalls'
import CallsSettingsUsers from './callsSettingsUsers/CallsSettingsUsers'
import CrmCallsSystem from '../../components/asterisk/CrmCallsSystem'
import './AsteriskMain.scss'

function TabPanel({ children, value, index, ...other }) {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`asterisk-tabpanel-${index}`}
      aria-labelledby={`asterisk-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  )
}

function a11yProps(index) {
  return {
    id: `asterisk-tab-${index}`,
    'aria-controls': `asterisk-tabpanel-${index}`,
  }
}

const AsteriskMain = () => {
  const [tabValue, setTabValue] = useState(0)
  const [crmEnabled, setCrmEnabled] = useState(true)
  const [error, setError] = useState(null)
  const location = useLocation()
  const navigate = useNavigate()

  // Загружаем состояние CRM из localStorage
  useEffect(() => {
    try {
      const savedCrmEnabled = localStorage.getItem('asterisk-crm-enabled')
      if (savedCrmEnabled !== null) {
        setCrmEnabled(JSON.parse(savedCrmEnabled))
      }
    } catch (err) {
      setError('Ошибка загрузки настроек CRM системы')
      console.error('Error loading CRM settings:', err)
    }
  }, [])

  // Автоматически переключаемся на вкладку пропущенных звонков при переходе по уведомлению
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search)
    if (searchParams.get('tab') === 'missed') {
      setTabValue(0)
    }
  }, [location])

  const handleTabChange = (event, newValue) => {
    // Если CRM отключена и пытаемся перейти на CRM вкладку, переключаемся на первую вкладку
    if (!crmEnabled && newValue === 4) {
      setTabValue(0)
      return
    }
    setTabValue(newValue)
  }

  const handleCrmToggle = (event) => {
    try {
      const newCrmEnabled = event.target.checked
      setCrmEnabled(newCrmEnabled)

      // Сохраняем состояние в localStorage
      localStorage.setItem('asterisk-crm-enabled', JSON.stringify(newCrmEnabled))

      // Если CRM отключается и текущая вкладка - CRM, переключаемся на первую вкладку
      if (!newCrmEnabled && tabValue === 4) {
        setTabValue(0)
      }

      // Очищаем ошибку при успешном переключении
      setError(null)
    } catch (err) {
      setError('Ошибка сохранения настроек CRM системы')
      console.error('Error saving CRM settings:', err)
    }
  }

  return (
    <div className="asterisk-main">
      <Paper elevation={3} className="asterisk-header">
        <Typography variant="h4" component="h1" className="asterisk-title">
          Телефония (Asterisk)
        </Typography>
        <FormControlLabel
          control={
            <Switch
              checked={crmEnabled}
              onChange={handleCrmToggle}
              color="primary"
              className="crm-toggle"
            />
          }
          label="CRM система"
          className="crm-toggle-label"
        />
      </Paper>

      {error && (
        <Alert severity="error" className="error-alert" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {crmEnabled && (
        <Paper elevation={2} className="crm-status-panel">
          <CrmCallsSystem />
        </Paper>
      )}

      <Box sx={{ borderBottom: 1, borderColor: 'divider' }} className="asterisk-tabs">
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          aria-label="asterisk tabs"
          variant="scrollable"
          scrollButtons="auto"
          className="asterisk-tabs-container"
        >
          <Tab label="Пропущенные звонки" {...a11yProps(0)} />
          <Tab label="Принятые звонки" {...a11yProps(1)} />
          <Tab label="Обработанные звонки" {...a11yProps(2)} />
          <Tab label="Настройки" {...a11yProps(3)} />
          {crmEnabled && <Tab label="CRM" {...a11yProps(4)} />}
        </Tabs>
      </Box>

      <TabPanel value={tabValue} index={0}>
        <MissedCall />
      </TabPanel>

      <TabPanel value={tabValue} index={1}>
        <AcceptedCalls />
      </TabPanel>

      <TabPanel value={tabValue} index={2}>
        <ProcessedCalls />
      </TabPanel>

      <TabPanel value={tabValue} index={3}>
        <CallsSettingsUsers />
      </TabPanel>

      {crmEnabled && (
        <TabPanel value={tabValue} index={4}>
          <div className="crm-tab-content">
            <Typography variant="h5" component="h2" className="crm-tab-title">
              CRM система управления звонками
            </Typography>
            <Typography variant="body1" className="crm-tab-description">
              Здесь вы можете управлять входящими и активными звонками, вести клиентскую базу,
              устанавливать напоминания и анализировать статистику звонков.
            </Typography>
            <div className="crm-features">
              <div className="crm-feature">
                <Typography variant="h6">Входящие звонки</Typography>
                <Typography variant="body2">
                  Автоматическое отображение входящих звонков с информацией о звонящем
                </Typography>
              </div>
              <div className="crm-feature">
                <Typography variant="h6">Активные звонки</Typography>
                <Typography variant="body2">
                  Управление активными звонками с возможностью добавления заметок и клиентской
                  информации
                </Typography>
              </div>
              <div className="crm-feature">
                <Typography variant="h6">Клиентская база</Typography>
                <Typography variant="body2">
                  Сохранение информации о клиентах, тегирование и установка напоминаний
                </Typography>
              </div>
              <div className="crm-feature">
                <Typography variant="h6">Статистика</Typography>
                <Typography variant="body2">
                  Анализ звонков, производительности и эффективности работы
                </Typography>
              </div>
            </div>
          </div>
        </TabPanel>
      )}
    </div>
  )
}

export default AsteriskMain
