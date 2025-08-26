module.exports = {
  apps: [
    {
      name: 'asterisk-server',
      script: './server/asterisk_server/asterisk.js',
      cron_restart: '30 7 * * *',
    },
    {
      name: 'aw-server',
      script: './server/AW/index.js',
      cron_restart: '30 7 * * *',
    },
    {
      name: 'CRM-server',
      script: './server/CRM-server/index.js',
      cron_restart: '30 7 * * *',
    },
    {
      name: 'dealer-server',
      script: './server/dealer-server/index.js',
      cron_restart: '30 7 * * *',
    },
    {
      name: 'register-service',
      script: './server/register/index.js',
      cron_restart: '30 7 * * *',
    },
    {
      name: 'telegram_dealer_bot-server',
      script: './server/telegram_dealer_bot/index.js',
      cron_restart: '30 7 * * *',
    },
    {
      name: 'tg-bot-server',
      script: './server/tg-bot-server/index.js',
      cron_restart: '30 7 * * *',
    },
    {
      name: 'email-service',
      script: './server/email-service/index.js',
      cron_restart: '30 7 * * *',
    },
    {
      name: 'SVAROG',
      script: 'pm2',
      args: 'serve dist 5173 --spa',
      cron_restart: '30 7 * * *',
    },
  ],
}
