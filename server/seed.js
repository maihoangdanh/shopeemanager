/** Seed dữ liệu mẫu — chạy: node seed.js (xoá data cũ, tạo lại). */
const db = require('./db');

const now = Math.floor(Date.now() / 1000);
const DAY = 86400;
const rand = (a, b) => Math.floor(a + Math.random() * (b - a));
const pick = (arr) => arr[rand(0, arr.length)];

console.log('Đang seed dữ liệu mẫu...');
db.exec(`
  DELETE FROM shops; DELETE FROM orders; DELETE FROM order_items; DELETE FROM products;
  DELETE FROM daily_stats; DELETE FROM reviews; DELETE FROM campaigns; DELETE FROM lives;
  DELETE FROM flash_sales; DELETE FROM wallet_transactions;
`);

/* ---- Shop ---- */
db.prepare(`INSERT INTO shops (shop_id, name, is_mall) VALUES (?, ?, 1)`)
  .run(100001, 'Rejuvaskin Official Store');

/* ---- Sản phẩm ---- */
const PRODUCTS = [
  ['Kem trị sẹo Rejuvaskin Scar Esthetique 10g', 'RJ-SE-10', 'Trị sẹo', 379000, 78, 4.9],
  ['Kem trị sẹo Rejuvaskin Scar Esthetique 30g', 'RJ-SE-30', 'Trị sẹo', 819000, 34, 4.9],
  ['Miếng dán silicone trị sẹo Scar Fx 3.75x22cm', 'RJ-FX-22', 'Trị sẹo', 609000, 45, 4.8],
  ['Miếng dán silicone trị sẹo Scar Fx 10x12cm', 'RJ-FX-12', 'Trị sẹo', 549000, 51, 4.8],
  ['Gel silicone giảm sẹo RejuvaSil 15ml', 'RJ-GS-15', 'Trị sẹo', 459000, 66, 4.9],
  ['Gel silicone giảm sẹo RejuvaSil 30ml', 'RJ-GS-30', 'Trị sẹo', 799000, 22, 4.8],
  ['Kem chống nắng phục hồi da RejuvaSil SPF 30', 'RJ-CN-50', 'Chống nắng', 315000, 12, 4.7],
  ['Kem dưỡng phục hồi Trioderma Repair 30g', 'TD-RP-30', 'Phục hồi da', 349000, 4, 4.8],
  ['Sữa rửa mặt dịu nhẹ Trioderma Gentle Cleanser', 'TD-SR-150', 'Làm sạch', 289000, 88, 4.7],
  ['Xịt khoáng phục hồi Trioderma Soothing Mist', 'TD-XK-100', 'Phục hồi da', 259000, 0, 4.6],
  ['Combo kem trị sẹo + gel silicone (tặng mặt nạ)', 'RJ-CB-01', 'Combo', 735000, 40, 4.9],
  ['Serum dưỡng da sau điều trị Recovery Serum', 'RJ-SR-20', 'Phục hồi da', 529000, 19, 4.7],
];
const insP = db.prepare(`INSERT INTO products (item_id, shop_id, name, sku, category, price, stock, sold, rating, views, status)
  VALUES (?, 100001, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
PRODUCTS.forEach((p, i) => {
  insP.run(900001 + i, p[0], p[1], p[2], p[3], p[4], rand(150, 1400), p[5], rand(4000, 42000),
    p[4] === 0 ? 'UNLIST' : 'NORMAL');
});

/* ---- Đơn hàng 90 ngày ---- */
const STATUSES = ['COMPLETED','COMPLETED','COMPLETED','COMPLETED','COMPLETED','COMPLETED','SHIPPED','PROCESSED','READY_TO_SHIP','UNPAID','CANCELLED','TO_RETURN'];
const BUYERS = ['thuha_92','minhquan.le','lan.pham88','hoanganh_ng','kimngan.tr','ducthinh05','ngocbich_vo','phuongthao.nt','tuananh_dev','myduyen.le','quocbao.ph','hongnhung94'];
const CARRIERS = ['SPX Express','GHN','Viettel Post','J&T Express'];
const PAYMENTS = ['ShopeePay','COD','Thẻ tín dụng','SPayLater'];
const prodRows = db.prepare(`SELECT item_id, name, price FROM products`).all();

const insO = db.prepare(`INSERT INTO orders (order_sn, shop_id, status, total_amount, buyer_username, payment_method, shipping_carrier, item_count, create_time, update_time)
  VALUES (?, 100001, ?, ?, ?, ?, ?, ?, ?, ?)`);
const insI = db.prepare(`INSERT INTO order_items (order_sn, item_id, item_name, model_name, qty, price) VALUES (?, ?, ?, '', ?, ?)`);

const seedOrders = db.transaction(() => {
  let sn = 260401000000;
  for (let d = 89; d >= 0; d--) {
    const t0 = now - d * DAY;
    const dow = new Date(t0 * 1000).getDay();
    const dom = new Date(t0 * 1000).getDate();
    let base = rand(28, 46);
    if (dow === 0 || dow === 6) base = Math.round(base * 1.3);
    if (dom === dom % 100 && (dom === new Date(t0*1000).getMonth()+1 || dom === 15 || dom === 25)) base = Math.round(base * 2.1); // ngày đôi / sale giữa & cuối tháng
    for (let k = 0; k < base; k++) {
      const status = d < 3 ? pick(STATUSES.concat(['UNPAID','READY_TO_SHIP','PROCESSED'])) : pick(STATUSES);
      const nItems = rand(1, 4);
      let total = 0;
      const orderSn = `2606${String(sn++).slice(-10)}`;
      const items = [];
      for (let j = 0; j < nItems; j++) {
        const p = pick(prodRows);
        const qty = rand(1, 3);
        total += p.price * qty;
        items.push([p, qty]);
      }
      const ct = t0 - rand(0, DAY - 1);
      insO.run(orderSn, status, total, pick(BUYERS), pick(PAYMENTS), pick(CARRIERS),
        items.reduce((s, [, q]) => s + q, 0), ct, ct + rand(0, DAY));
      items.forEach(([p, q]) => insI.run(orderSn, p.item_id, p.name, q, p.price));
    }
  }
});
seedOrders();

/* ---- daily_stats từ orders + visits ---- */
const { rebuildDailyStats } = require('./shopee/sync');
rebuildDailyStats(100001, 90);
db.prepare(`UPDATE daily_stats SET visits = orders * ?`).run(0); // placeholder
db.prepare(`SELECT date, orders FROM daily_stats WHERE shop_id = 100001`).all().forEach((r) => {
  db.prepare(`UPDATE daily_stats SET visits = ? WHERE date = ? AND shop_id = 100001`)
    .run(Math.round(r.orders / (0.025 + Math.random() * 0.015)), r.date);
});

/* ---- Đánh giá ---- */
const COMMENTS_5 = [
  'Kem dùng rất ổn, sẹo mờ thấy rõ sau 1 tháng. Shop tư vấn nhiệt tình!',
  'Giao hàng nhanh, đóng gói kỹ. Hàng chính hãng có tem đầy đủ.',
  'Mua lần 3 rồi, chất lượng ổn định. Sẽ ủng hộ tiếp.',
  'Sản phẩm thấm nhanh không bết dính, mùi dễ chịu.',
  'Da nhạy cảm dùng không kích ứng, rất ưng.',
];
const COMMENTS_LOW = [
  'Giao thiếu quà tặng như mô tả, mong shop kiểm tra lại.',
  'Hộp bị móp nhẹ khi nhận, sản phẩm bên trong vẫn ok.',
  'Dùng 2 tuần chưa thấy hiệu quả rõ, chắc cần thêm thời gian.',
  'Giá hơi cao so với dung tích.',
];
const insR = db.prepare(`INSERT INTO reviews (shop_id, order_sn, buyer, item_name, rating, comment, reply, create_time)
  VALUES (100001, ?, ?, ?, ?, ?, ?, ?)`);
const seedReviews = db.transaction(() => {
  for (let i = 0; i < 64; i++) {
    const r = Math.random();
    const rating = r < 0.82 ? 5 : r < 0.92 ? 4 : r < 0.96 ? 3 : r < 0.985 ? 2 : 1;
    const p = pick(prodRows);
    const replied = rating >= 4 ? (Math.random() < 0.3 ? 'Cảm ơn bạn đã tin tưởng Rejuvaskin ạ! ❤️' : null)
      : (Math.random() < 0.5 ? 'Shop xin lỗi vì trải nghiệm chưa tốt, bạn inbox để shop hỗ trợ ngay nhé ạ!' : null);
    insR.run(null, pick(BUYERS), p.name, rating,
      rating >= 4 ? pick(COMMENTS_5) : pick(COMMENTS_LOW), replied, now - rand(0, 30 * DAY));
  }
});
seedReviews();

/* ---- Chiến dịch marketing ---- */
const insC = db.prepare(`INSERT INTO campaigns (shop_id, type, name, status, budget, spend, impressions, clicks, orders, gmv)
  VALUES (100001, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
[
  ['SEARCH_ADS', 'Đấu thầu từ khóa "kem trị sẹo"', 'ONGOING', 15000000, 11200000, 842000, 25260, 486, 184000000],
  ['SEARCH_ADS', 'Đấu thầu từ khóa "miếng dán sẹo"', 'ONGOING', 8000000, 6100000, 412000, 11540, 214, 118000000],
  ['DISCOVERY_ADS', 'Khám phá — bộ sưu tập phục hồi da', 'ONGOING', 10000000, 7400000, 1250000, 21250, 168, 74000000],
  ['VOUCHER', 'Voucher giảm 50K đơn từ 599K', 'ONGOING', 20000000, 9350000, 0, 0, 187, 139000000],
  ['VOUCHER', 'Voucher hoàn xu 10% tối đa 30K', 'ENDED', 12000000, 12000000, 0, 0, 402, 156000000],
  ['BUNDLE', 'Mua kèm deal sốc — gel silicone', 'PAUSED', 5000000, 2140000, 0, 0, 96, 51000000],
  ['SEARCH_ADS', 'Chiến dịch 15.7 — sale giữa tháng', 'SCHEDULED', 25000000, 0, 0, 0, 0, 0],
].forEach((c) => insC.run(...c));

/* ---- Shopee Live ---- */
const insL = db.prepare(`INSERT INTO lives (shop_id, title, start_time, duration_min, viewers, peak_ccu, comments, orders, gmv)
  VALUES (100001, ?, ?, ?, ?, ?, ?, ?, ?)`);
[
  ['Mega Live 15.7 — Xả kho trị sẹo chính hãng', now - 0.5 * DAY, 180, 48200, 3150, 12400, 512, 214000000],
  ['Livestream tối thứ 6 — Deal phục hồi da', now - 5 * DAY, 120, 21400, 1280, 5100, 198, 82000000],
  ['Hỏi đáp cùng dược sĩ — chăm sóc sẹo mổ', now - 9 * DAY, 90, 15800, 940, 6300, 121, 47000000],
  ['Mega Live 7.7 — Săn deal 7K', now - 8 * DAY, 240, 62100, 4420, 18900, 689, 297000000],
  ['Live trưa — flash deal 12h', now - 12 * DAY, 60, 8900, 620, 2100, 74, 26000000],
  ['Livestream tối thứ 6 — combo tiết kiệm', now - 12.5 * DAY, 120, 19600, 1150, 4800, 165, 71000000],
  ['Mega Live 25.6 — Sale cuối tháng', now - 20 * DAY, 210, 51300, 3680, 15200, 573, 241000000],
  ['Live khai trương khung giờ mới 21h', now - 26 * DAY, 90, 12400, 780, 3400, 98, 38000000],
].forEach((l) => insL.run(...l));

/* ---- Flash Sale ---- */
const insF = db.prepare(`INSERT INTO flash_sales (shop_id, name, start_time, end_time, status, item_count, orders, gmv)
  VALUES (100001, ?, ?, ?, ?, ?, ?, ?)`);
[
  ['Flash Sale 12h hôm nay', now - 3600, now + 3 * 3600, 'ONGOING', 8, 142, 61000000],
  ['Flash Sale khung 21h', now + 6 * 3600, now + 9 * 3600, 'UPCOMING', 12, 0, 0],
  ['Flash Sale 15.7 khung 0h', now + 1.2 * DAY, now + 1.35 * DAY, 'UPCOMING', 15, 0, 0],
  ['Flash Sale 9h hôm qua', now - 1.1 * DAY, now - 0.95 * DAY, 'ENDED', 10, 208, 89000000],
  ['Flash Sale 7.7 khung 0h', now - 8 * DAY, now - 7.9 * DAY, 'ENDED', 18, 431, 176000000],
].forEach((f) => insF.run(...f));

/* ---- Giao dịch ví ---- */
const insW = db.prepare(`INSERT INTO wallet_transactions (shop_id, type, description, amount, status, create_time)
  VALUES (100001, ?, ?, ?, ?, ?)`);
const seedWallet = db.transaction(() => {
  for (let d = 30; d >= 1; d--) {
    insW.run('ESCROW', `Quyết toán đơn hàng ngày ${new Date((now - d * DAY) * 1000).toLocaleDateString('vi-VN')}`,
      rand(9, 42) * 1e6, 'COMPLETED', now - d * DAY + 3600 * 10);
    if (d % 4 === 0) insW.run('ADS_CHARGE', 'Trừ phí Shopee Ads', -rand(4, 18) * 1e5, 'COMPLETED', now - d * DAY + 3600 * 12);
    if (d % 7 === 0) insW.run('WITHDRAWAL', 'Rút tiền về TK Vietcombank ***6789', -rand(60, 180) * 1e6, 'COMPLETED', now - d * DAY + 3600 * 15);
  }
  insW.run('ESCROW', 'Quyết toán đơn hàng hôm nay (dự kiến)', 38500000, 'PENDING', now - 3600);
});
seedWallet();

console.log('✔ Seed xong: 1 shop, 12 sản phẩm, ~3000 đơn 90 ngày, 64 đánh giá, 7 chiến dịch, 8 phiên live, 5 flash sale.');
