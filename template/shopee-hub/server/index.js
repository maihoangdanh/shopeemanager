require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const apiRoutes = require('./routes/api');
const { syncAll } = require('./shopee/sync');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api', apiRoutes);

// Serve luôn frontend đã build (web/dist) — mở http://localhost:4000 là thấy giao diện
const path = require('path');
const fs = require('fs');
const dist = path.join(__dirname, '..', 'web', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// Cron đồng bộ Shopee API mỗi 30 phút (chỉ chạy khi có credentials)
const CRON = process.env.SYNC_CRON || '*/30 * * * *';
cron.schedule(CRON, () => syncAll());

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`✔ Shopee Hub API chạy tại http://localhost:${PORT}`);
  syncAll(); // sync 1 lần lúc khởi động
});
