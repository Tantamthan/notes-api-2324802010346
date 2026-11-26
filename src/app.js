const express = require('express');
const os = require('os');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const notesRouter = require('./routes/notes');
const authRouter = require('./routes/auth');

mongoose.set('sanitizeFilter', true); // lớp phòng thủ thứ hai chống NoSQL injection

const app = express();
app.set('trust proxy', 1);            // Codespaces và Vercel đứng sau proxy
app.use(helmet());                    // các header bảo mật HTTP
app.use(express.json({ limit: '100kb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { error: 'Quá nhiều yêu cầu, thử lại sau 15 phút' }
});
app.use('/auth', authLimiter, authRouter);

app.get('/', (req, res) => {
  res.json({
    message: 'Xin chào từ đám mây!',
    host: os.hostname(),
    platform: `${os.type()} ${os.release()}`,
    cpus: os.cpus().length,
    memoryGB: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
    uptimeSec: Math.round(os.uptime()),
    time: new Date().toISOString()
  });
});

app.use('/notes', notesRouter);

app.use((err, req, res, next) => {
  console.error(err);
  const clientError = ['ValidationError', 'CastError'].includes(err.name)
    || err.code === 'LIMIT_FILE_SIZE';
  // Lỗi của express.json (JSON hỏng: 400, thân quá 100kb: 413) có sẵn err.status
  const status = clientError ? 400
    : (err.status >= 400 && err.status < 500 ? err.status : 500);
  // Lỗi 500 không trả err.message để tránh lộ chi tiết bên trong máy chủ
  res.status(status).json({ error: status === 500 ? 'Lỗi máy chủ' : err.message });
});

module.exports = app;