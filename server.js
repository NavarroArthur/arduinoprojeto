require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const express = require('express');

const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });
const app = express();
app.use(express.json());

const ALLOWED = process.env.ALLOWED_CHAT_IDS.split(',').map(Number);

// estado mock do "arduino"
const state = {
  led: false,
  temp: 23.5,
  lastUpdate: Date.now()
};

const auth = (chatId) => ALLOWED.includes(chatId);

// ===== Telegram handlers =====
bot.onText(/\/start/, (msg) => {
  bot.sendMessage(msg.chat.id, `Chat ID: ${msg.chat.id}\nComandos: /status /led_on /led_off /temp`);
});

bot.onText(/\/status/, (msg) => {
  if (!auth(msg.chat.id)) return bot.sendMessage(msg.chat.id, 'Negado');
  bot.sendMessage(msg.chat.id, `LED: ${state.led ? 'ON' : 'OFF'}\nTemp: ${state.temp}°C`);
});

bot.onText(/\/led_(on|off)/, (msg, m) => {
  if (!auth(msg.chat.id)) return bot.sendMessage(msg.chat.id, 'Negado');
  state.led = m[1] === 'on';
  state.lastUpdate = Date.now();
  bot.sendMessage(msg.chat.id, `LED ${m[1].toUpperCase()}`);
});

bot.onText(/\/temp/, (msg) => {
  if (!auth(msg.chat.id)) return bot.sendMessage(msg.chat.id, 'Negado');
  bot.sendMessage(msg.chat.id, `Temp: ${state.temp}°C`);
});

// ===== REST API (Arduino consome no futuro) =====
// Arduino faz GET pra saber comandos pendentes
app.get('/api/state', (req, res) => res.json(state));

// Arduino faz POST com leituras (temp, sensores)
app.post('/api/telemetry', (req, res) => {
  const { temp } = req.body;
  if (typeof temp === 'number') state.temp = temp;
  state.lastUpdate = Date.now();
  // notifica dono via Telegram se quiser
  res.json({ ok: true });
});

// Forçar comando via REST (teste sem Telegram)
app.post('/api/led', (req, res) => {
  state.led = !!req.body.on;
  bot.sendMessage(ALLOWED[0], `LED ${state.led ? 'ON' : 'OFF'} (via API)`);
  res.json(state);
});

app.listen(process.env.PORT, () => console.log(`API http://localhost:${process.env.PORT}`));
console.log('Bot rodando');