import React, { useState } from 'react'
import { Box, Tabs, Tab, Typography } from '@mui/material'
import MissedCall from './missedCall/MissedCall'
import AcceptedCalls from './acceptedCalls/AcceptedCalls'
import ProcessedCalls from './processedCalls/ProcessedCalls'
import CrmCallsSystem from '../../components/asterisk/CrmCallsSystem'

// Пример интеграции CRM системы в существующий компонент asterisk
const AsteriskCallsExample = () => {
  const [activeTab, setActiveTab] = useState(0)
  const [crmEnabled, setCrmEnabled] = useState(true) // Флаг для включения/отключения CRM

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue)
  }

  return (
    <Box className="asterisk-calls-container">
      {/* Заголовок с возможностью отключения CRM */}
      <Box className="asterisk-header">
        <Typography variant="h4" className="header-title">
          Система управления звонками
        </Typography>

        {/* Переключатель CRM системы */}
        <Box className="crm-toggle">
          <label className="toggle-label">
            <input
              type="checkbox"
              checked={crmEnabled}
              onChange={(e) => setCrmEnabled(e.target.checked)}
              className="toggle-input"
            />
            <span className="toggle-slider"></span>
            CRM система
          </label>
        </Box>
      </Box>

      {/* CRM система (отображается только когда включена) */}
      {crmEnabled && (
        <Box className="crm-section">
          <CrmCallsSystem />
        </Box>
      )}

      {/* Существующие вкладки */}
      <Box className="tabs-section">
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="fullWidth"
          className="asterisk-tabs"
        >
          <Tab label="Пропущенные звонки" />
          <Tab label="Принятые звонки" />
          <Tab label="Обработанные звонки" />
        </Tabs>

        {/* Содержимое вкладок */}
        <Box className="tab-content">
          {activeTab === 0 && (
            <Box className="tab-panel">
              <MissedCall />
            </Box>
          )}

          {activeTab === 1 && (
            <Box className="tab-panel">
              <AcceptedCalls />
            </Box>
          )}

          {activeTab === 2 && (
            <Box className="tab-panel">
              <ProcessedCalls />
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  )
}

export default AsteriskCallsExample
