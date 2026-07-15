const express = require('express');
const db = require('../db');
const { syncAll } = require('../shopee/sync');
const { getAuthorizationUrl, exchangeCodeForToken } = require('../shopee/client');

const router = express.Router();
// SHOP_ID trong .env trỏ về shop thật khi đã sync xong; mặc định 100001 là shop mẫu từ seed.js
const SHOP = Number(process.env.SHOP_ID || 100001); // TODO: multi-shop — truyền ?shop_id= khi mở rộng
const now = () => Math.floor(Date.now() / 1000);

/* ---------- OAUTH ---------- */
router.get('/oauth/authorize-url', (req, res) => {
  const redirectUri = req.query.redirect_uri || `http://localhost:${process.env.PORT || 4000}/api/oauth/callback`;
  res.json({ url: getAuthorizationUrl(redirectUri) });
});

// Shopee redirect thẳng về đây sau khi user xác nhận ủy quyền — tự đổi code lấy token, lưu DB.
router.get('/oauth/callback', async (req, res) => {
  const { code, shop_id } = req.query;
  if (!code || !shop_id) return res.status(400).send('Thiếu code hoặc shop_id trên URL callback.');
  try {
    const data = await exchangeCodeForToken(code, Number(shop_id));
    res.send(`<h2>Ủy quyền thành công cho shop ${shop_id}</h2><p>expire_in: ${data.expire_in}s. Có thể đóng tab này và chạy <code>npm run sync</code>.</p>`);
  } catch (e) {
    res.status(500).send(`<h2>Lỗi đổi code</h2><p>${e.message}</p><p>Code hết hạn nhanh (~10 phút) — lấy URL ủy quyền mới qua GET /api/oauth/authorize-url rồi thử lại ngay.</p>`);
  }
});

/* ---------- SHOPS ---------- */
router.get('/shops', (req, res) => {
  res.json(db.prepare(`SELECT shop_id, name, is_mall, last_sync_at FROM shops`).all());
});

/* ---------- TỔNG QUAN ---------- */
router.get('/overview', (req, res) => {
  const days = Math.min(Number(req.query.days) || 30, 90);
  const fromDate = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
  const prevFrom = new Date(Date.now() - (2 * days - 1) * 86400000).toISOString().slice(0, 10);

  const series = db.prepare(`
    SELECT date, revenue, orders, visits, buyers FROM daily_stats
    WHERE shop_id = ? AND date >= ? ORDER BY date
  `).all(SHOP, fromDate);

  const sum = (rows, k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
  const prev = db.prepare(`
    SELECT SUM(revenue) rev, SUM(orders) ord, SUM(visits) vis FROM daily_stats
    WHERE shop_id = ? AND date >= ? AND date < ?
  `).get(SHOP, prevFrom, fromDate);

  const statusCounts = db.prepare(`
    SELECT status, COUNT(*) n FROM orders
    WHERE shop_id = ? AND create_time >= ? GROUP BY status
  `).all(SHOP, now() - days * 86400);

  const topProducts = db.prepare(`
    SELECT oi.item_name AS name, p.sku, p.stock, SUM(oi.qty) sold, SUM(oi.qty * oi.price) revenue
    FROM order_items oi
    JOIN orders o ON o.order_sn = oi.order_sn AND o.status != 'CANCELLED'
    LEFT JOIN products p ON p.item_id = oi.item_id
    WHERE o.shop_id = ? AND o.create_time >= ?
    GROUP BY oi.item_id ORDER BY revenue DESC LIMIT 5
  `).all(SHOP, now() - days * 86400);

  const latestOrders = db.prepare(`
    SELECT order_sn, buyer_username, total_amount, create_time,
      (SELECT item_name FROM order_items WHERE order_sn = o.order_sn LIMIT 1) AS first_item
    FROM orders o WHERE shop_id = ? ORDER BY create_time DESC LIMIT 6
  `).all(SHOP);

  const hourly = db.prepare(`
    SELECT CAST(strftime('%H', create_time, 'unixepoch', 'localtime') AS INTEGER) h,
           SUM(total_amount) rev
    FROM orders WHERE shop_id = ? AND status != 'CANCELLED' AND create_time >= ?
    GROUP BY h
  `).all(SHOP, now() - days * 86400);

  const rating = db.prepare(`
    SELECT rating, COUNT(*) n FROM reviews WHERE shop_id = ? GROUP BY rating
  `).all(SHOP);

  const todo = {
    unpaid: db.prepare(`SELECT COUNT(*) n FROM orders WHERE shop_id=? AND status='UNPAID'`).get(SHOP).n,
    readyToShip: db.prepare(`SELECT COUNT(*) n FROM orders WHERE shop_id=? AND status='READY_TO_SHIP'`).get(SHOP).n,
    returns: db.prepare(`SELECT COUNT(*) n FROM orders WHERE shop_id=? AND status IN ('TO_RETURN','CANCELLED') AND create_time >= ?`).get(SHOP, now() - 7 * 86400).n,
    lowStock: db.prepare(`SELECT COUNT(*) n FROM products WHERE shop_id=? AND stock <= 15 AND status='NORMAL'`).get(SHOP).n,
    unrepliedReviews: db.prepare(`SELECT COUNT(*) n FROM reviews WHERE shop_id=? AND rating <= 2 AND reply IS NULL`).get(SHOP).n,
  };

  res.json({
    series,
    totals: {
      revenue: sum(series, 'revenue'), orders: sum(series, 'orders'),
      visits: sum(series, 'visits'), buyers: sum(series, 'buyers'),
      prevRevenue: prev?.rev || 0, prevOrders: prev?.ord || 0, prevVisits: prev?.vis || 0,
    },
    statusCounts, topProducts, latestOrders, hourly, rating, todo,
  });
});

/* ---------- ĐƠN HÀNG ---------- */
router.get('/orders', (req, res) => {
  const { status = '', q = '' } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = 15;
  let where = `WHERE shop_id = ?`;
  const params = [SHOP];
  if (status) { where += ` AND status = ?`; params.push(status); }
  if (q) { where += ` AND (order_sn LIKE ? OR buyer_username LIKE ?)`; params.push(`%${q}%`, `%${q}%`); }

  const total = db.prepare(`SELECT COUNT(*) n FROM orders ${where}`).get(...params).n;
  const rows = db.prepare(`
    SELECT * FROM orders ${where} ORDER BY create_time DESC LIMIT ? OFFSET ?
  `).all(...params, size, (page - 1) * size);

  const counts = {};
  db.prepare(`SELECT status, COUNT(*) n FROM orders WHERE shop_id = ? GROUP BY status`).all(SHOP)
    .forEach((r) => (counts[r.status] = r.n));

  res.json({ rows, total, page, pages: Math.ceil(total / size), counts });
});

router.get('/orders/:sn', (req, res) => {
  const order = db.prepare(`SELECT * FROM orders WHERE order_sn = ?`).get(req.params.sn);
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn' });
  order.items = db.prepare(`SELECT * FROM order_items WHERE order_sn = ?`).all(req.params.sn);
  res.json(order);
});

/* ---------- SẢN PHẨM ---------- */
router.get('/products', (req, res) => {
  const { q = '', filter = '' } = req.query;
  let where = `WHERE shop_id = ?`;
  const params = [SHOP];
  if (q) { where += ` AND (name LIKE ? OR sku LIKE ?)`; params.push(`%${q}%`, `%${q}%`); }
  if (filter === 'low') where += ` AND stock > 0 AND stock <= 15`;
  if (filter === 'out') where += ` AND stock = 0`;
  if (filter === 'unlist') where += ` AND status = 'UNLIST'`;
  const rows = db.prepare(`SELECT * FROM products ${where} ORDER BY sold DESC`).all(...params);
  const summary = db.prepare(`
    SELECT COUNT(*) total,
      SUM(CASE WHEN stock > 0 AND stock <= 15 THEN 1 ELSE 0 END) low,
      SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END) out,
      SUM(CASE WHEN status = 'UNLIST' THEN 1 ELSE 0 END) unlist
    FROM products WHERE shop_id = ?
  `).get(SHOP);
  res.json({ rows, summary });
});

/* ---------- SHOPEE LIVE ---------- */
router.get('/live', (req, res) => {
  const rows = db.prepare(`SELECT * FROM lives WHERE shop_id = ? ORDER BY start_time DESC`).all(SHOP);
  res.json({ rows });
});

/* ---------- MARKETING ---------- */
router.get('/marketing', (req, res) => {
  const rows = db.prepare(`SELECT * FROM campaigns WHERE shop_id = ? ORDER BY
    CASE status WHEN 'ONGOING' THEN 0 WHEN 'SCHEDULED' THEN 1 WHEN 'PAUSED' THEN 2 ELSE 3 END`).all(SHOP);
  res.json({ rows });
});

/* ---------- PHÂN TÍCH ---------- */
router.get('/analytics', (req, res) => {
  const days = Math.min(Number(req.query.days) || 30, 90);
  const from = now() - days * 86400;
  const fromDate = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);

  const series = db.prepare(`
    SELECT date, revenue, orders, visits, buyers FROM daily_stats
    WHERE shop_id = ? AND date >= ? ORDER BY date`).all(SHOP, fromDate);

  const byCategory = db.prepare(`
    SELECT COALESCE(p.category,'Khác') category, SUM(oi.qty * oi.price) revenue, SUM(oi.qty) sold
    FROM order_items oi
    JOIN orders o ON o.order_sn = oi.order_sn AND o.status != 'CANCELLED'
    LEFT JOIN products p ON p.item_id = oi.item_id
    WHERE o.shop_id = ? AND o.create_time >= ?
    GROUP BY category ORDER BY revenue DESC`).all(SHOP, from);

  const byPayment = db.prepare(`
    SELECT payment_method, COUNT(*) n FROM orders
    WHERE shop_id = ? AND create_time >= ? GROUP BY payment_method`).all(SHOP, from);

  const byCarrier = db.prepare(`
    SELECT shipping_carrier, COUNT(*) n FROM orders
    WHERE shop_id = ? AND create_time >= ? AND status IN ('SHIPPED','COMPLETED')
    GROUP BY shipping_carrier ORDER BY n DESC`).all(SHOP, from);

  const funnel = db.prepare(`
    SELECT SUM(visits) visits, SUM(buyers) buyers, SUM(orders) orders FROM daily_stats
    WHERE shop_id = ? AND date >= ?`).get(SHOP, fromDate);

  const cancelled = db.prepare(`
    SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND create_time >= ? AND status IN ('CANCELLED','TO_RETURN')
  `).get(SHOP, from).n;
  const allOrders = db.prepare(`
    SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND create_time >= ?`).get(SHOP, from).n;

  res.json({ series, byCategory, byPayment, byCarrier, funnel, cancelRate: allOrders ? cancelled / allOrders : 0 });
});

/* ---------- FLASH SALE ---------- */
router.get('/flash-sales', (req, res) => {
  const rows = db.prepare(`SELECT * FROM flash_sales WHERE shop_id = ? ORDER BY
    CASE status WHEN 'ONGOING' THEN 0 WHEN 'UPCOMING' THEN 1 ELSE 2 END, start_time DESC`).all(SHOP);
  res.json({ rows });
});

/* ---------- TÀI CHÍNH ---------- */
router.get('/finance', (req, res) => {
  const tx = db.prepare(`SELECT * FROM wallet_transactions WHERE shop_id = ? ORDER BY create_time DESC LIMIT 40`).all(SHOP);
  const balance = db.prepare(`SELECT SUM(amount) s FROM wallet_transactions WHERE shop_id = ? AND status = 'COMPLETED'`).get(SHOP).s || 0;
  const pending = db.prepare(`SELECT SUM(amount) s FROM wallet_transactions WHERE shop_id = ? AND status = 'PENDING'`).get(SHOP).s || 0;
  const escrow30 = db.prepare(`
    SELECT date(create_time,'unixepoch','localtime') d, SUM(amount) amt
    FROM wallet_transactions WHERE shop_id = ? AND type = 'ESCROW' AND create_time >= ?
    GROUP BY d ORDER BY d`).all(SHOP, now() - 30 * 86400);
  const adsSpend = db.prepare(`SELECT SUM(-amount) s FROM wallet_transactions WHERE shop_id = ? AND type='ADS_CHARGE' AND create_time >= ?`).get(SHOP, now() - 30 * 86400).s || 0;
  res.json({ tx, balance, pending, escrow30, adsSpend });
});

/* ---------- ĐÁNH GIÁ ---------- */
router.get('/reviews', (req, res) => {
  const { stars = '', unreplied = '' } = req.query;
  let where = `WHERE shop_id = ?`;
  const params = [SHOP];
  if (stars) { where += ` AND rating = ?`; params.push(Number(stars)); }
  if (unreplied === '1') where += ` AND reply IS NULL`;
  const rows = db.prepare(`SELECT * FROM reviews ${where} ORDER BY create_time DESC LIMIT 50`).all(...params);
  const dist = db.prepare(`SELECT rating, COUNT(*) n FROM reviews WHERE shop_id = ? GROUP BY rating`).all(SHOP);
  const avg = db.prepare(`SELECT AVG(rating) a FROM reviews WHERE shop_id = ?`).get(SHOP).a || 0;
  res.json({ rows, dist, avg });
});

router.post('/reviews/:id/reply', (req, res) => {
  const { reply } = req.body || {};
  if (!reply || !reply.trim()) return res.status(400).json({ error: 'Nội dung phản hồi trống' });
  db.prepare(`UPDATE reviews SET reply = ? WHERE id = ?`).run(reply.trim(), req.params.id);
  res.json({ ok: true });
});

/* ---------- SYNC THỦ CÔNG ---------- */
router.post('/sync', async (req, res) => {
  try {
    await syncAll();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
