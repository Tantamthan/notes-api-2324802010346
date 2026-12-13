const express = require('express');
const os = require('os');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const notesRouter = require('./routes/notes');
const authRouter = require('./routes/auth');
const { register, metricsMiddleware } = require('./metrics');

mongoose.set('sanitizeFilter', true); // lớp phòng thủ thứ hai chống NoSQL injection

const app = express();
app.set('trust proxy', 1);            // Codespaces và Vercel đứng sau proxy
app.use(helmet());                    // các header bảo mật HTTP
app.use(metricsMiddleware);           // đo thời gian mọi yêu cầu cho Prometheus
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

// Health check: 503 khi mất cơ sở dữ liệu để công cụ giám sát biết dịch vụ đang suy giảm
app.get('/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    status: dbUp ? 'ok' : 'degraded',
    db: dbUp ? 'up' : 'down',
    uptimeSec: Math.round(process.uptime()),
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'local'
  });
});

// Số đo nội bộ chỉ mở khi được bật (docker compose), không công khai trên Vercel
if (process.env.ENABLE_METRICS === 'true') {
  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  });
}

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
