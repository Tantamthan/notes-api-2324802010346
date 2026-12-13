const app = require('../src/app');
const { connectDB } = require('../src/db');

let ready;

module.exports = async (req, res) => {
  // Chỉ thử 1 lần mỗi yêu cầu (hàm serverless có giới hạn thời gian chạy).
  // Lỗi được nuốt để hàm vẫn trả lời: /health báo 503 thay vì cả hàm sập.
  ready ??= connectDB(process.env.MONGODB_URI, 1).catch((err) => {
    ready = undefined; // yêu cầu sau sẽ thử kết nối lại
    console.error('Không kết nối được cơ sở dữ liệu:', err.message);
  });
  await ready;
  return app(req, res);
};
