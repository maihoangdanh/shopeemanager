/**
 * Đồng bộ dữ liệu từ Shopee Open API về SQLite.
 * Chỉ chạy khi có SHOPEE_PARTNER_ID + SHOPEE_PARTNER_KEY trong .env
 * và bảng shops có access_token/refresh_token thật.
 */
const db = require('../db');
const { api, ensureToken, PARTNER_ID, PARTNER_KEY } = require('./client');

const upsertOrder = db.prepare(`
  INSERT INTO orders (order_sn, shop_id, status, total_amount, buyer_username,
                      payment_method, shipping_carrier, item_count, create_time, update_time)
  VALUES (@order_sn, @shop_id, @status, @total_amount, @buyer_username,
          @payment_method, @shipping_carrier, @item_count, @create_time, @update_time)
  ON CONFLICT(order_sn) DO UPDATE SET
    status = excluded.status, total_amount = excluded.total_amount,
    update_time = excluded.update_time
`);

const insertItem = db.prepare(`
  INSERT INTO order_items (order_sn, item_id, item_name, model_name, qty, price)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const clearItems = db.prepare(`DELETE FROM order_items WHERE order_sn = ?`);

const upsertProduct = db.prepare(`
  INSERT INTO products (item_id, shop_id, name, sku, price, stock, sold, rating, status)
  VALUES (@item_id, @shop_id, @name, @sku, @price, @stock, @sold, @rating, @status)
  ON CONFLICT(item_id) DO UPDATE SET
    name = excluded.name, price = excluded.price, stock = excluded.stock,
    sold = excluded.sold, rating = excluded.rating, status = excluded.status
`);

/** Đồng bộ đơn hàng N ngày gần nhất cho 1 shop (Shopee giới hạn 15 ngày/lần gọi). */
async function syncOrders(shop, days = 14) {
  const now = Math.floor(Date.now() / 1000);
  const from = now - days * 86400;
  let cursor = '';
  const allSn = [];
  do {
    const res = await api.getOrderList(shop, from, now, cursor);
    (res.response?.order_list || []).forEach((o) => allSn.push(o.order_sn));
    cursor = res.response?.more ? res.response.next_cursor : '';
  } while (cursor);

  // Lấy chi tiết theo lô 50 đơn
  for (let i = 0; i < allSn.length; i += 50) {
    const batch = allSn.slice(i, i + 50);
    const res = await api.getOrderDetail(shop, batch);
    const tx = db.transaction((orders) => {
      for (const o of orders) {
        upsertOrder.run({
          order_sn: o.order_sn,
          shop_id: shop.shop_id,
          status: o.order_status,
          total_amount: Math.round(o.total_amount),
          buyer_username: o.buyer_username || '',
          payment_method: o.payment_method || '',
          shipping_carrier: o.shipping_carrier || '',
          item_count: (o.item_list || []).reduce((s, it) => s + (it.model_quantity_purchased || 1), 0),
          create_time: o.create_time,
          update_time: o.update_time,
        });
        clearItems.run(o.order_sn);
        for (const it of o.item_list || []) {
          insertItem.run(
            o.order_sn, it.item_id, it.item_name, it.model_name || '',
            it.model_quantity_purchased || 1, Math.round(it.model_discounted_price || 0)
          );
        }
      }
    });
    tx(res.response?.order_list || []);
  }
  return allSn.length;
}

/** Đồng bộ danh sách sản phẩm cho 1 shop. */
async function syncProducts(shop) {
  let offset = 0, total = 0;
  while (true) {
    const list = await api.getItemList(shop, offset);
    const ids = (list.response?.item || []).map((i) => i.item_id);
    if (!ids.length) break;
    const info = await api.getItemBaseInfo(shop, ids);
    const tx = db.transaction((items) => {
      for (const it of items) {
        upsertProduct.run({
          item_id: it.item_id,
          shop_id: shop.shop_id,
          name: it.item_name,
          sku: it.item_sku || '',
          price: Math.round(it.price_info?.[0]?.current_price || 0),
          stock: it.stock_info_v2?.summary_info?.total_available_stock ?? 0,
          sold: it.sale || 0,
          rating: it.item_rating?.rating_star || 0,
          status: it.item_status || 'NORMAL',
        });
      }
    });
    tx(info.response?.item_list || []);
    total += ids.length;
    if (!list.response?.has_next_page) break;
    offset = list.response.next_offset;
  }
  return total;
}

/** Tính lại daily_stats từ bảng orders (nguồn sự thật sau khi sync). */
function rebuildDailyStats(shopId, days = 90) {
  const from = Math.floor(Date.now() / 1000) - days * 86400;
  const rows = db.prepare(`
    SELECT date(create_time, 'unixepoch', 'localtime') AS d,
           SUM(CASE WHEN status != 'CANCELLED' THEN total_amount ELSE 0 END) AS revenue,
           COUNT(*) AS orders,
           COUNT(DISTINCT buyer_username) AS buyers
    FROM orders WHERE shop_id = ? AND create_time >= ?
    GROUP BY d
  `).all(shopId, from);
  const up = db.prepare(`
    INSERT INTO daily_stats (date, shop_id, revenue, orders, buyers, visits)
    VALUES (?, ?, ?, ?, ?, COALESCE((SELECT visits FROM daily_stats WHERE date = ? AND shop_id = ?), 0))
    ON CONFLICT(date, shop_id) DO UPDATE SET
      revenue = excluded.revenue, orders = excluded.orders, buyers = excluded.buyers
  `);
  const tx = db.transaction(() => {
    for (const r of rows) up.run(r.d, shopId, r.revenue, r.orders, r.buyers, r.d, shopId);
  });
  tx();
}

/** Chạy full sync cho mọi shop có token. */
async function syncAll() {
  if (!PARTNER_ID || !PARTNER_KEY) {
    console.log('[sync] Chưa cấu hình SHOPEE_PARTNER_ID / SHOPEE_PARTNER_KEY — bỏ qua, dùng dữ liệu hiện có.');
    return;
  }
  const shops = db.prepare(`SELECT * FROM shops WHERE access_token IS NOT NULL AND access_token != ''`).all();
  for (let shop of shops) {
    try {
      shop = await ensureToken(shop);
      const nOrders = await syncOrders(shop);
      const nProducts = await syncProducts(shop);
      rebuildDailyStats(shop.shop_id);
      db.prepare(`UPDATE shops SET last_sync_at = ? WHERE shop_id = ?`)
        .run(Math.floor(Date.now() / 1000), shop.shop_id);
      console.log(`[sync] Shop ${shop.shop_id}: ${nOrders} đơn, ${nProducts} sản phẩm.`);
    } catch (e) {
      console.error(`[sync] Lỗi shop ${shop.shop_id}:`, e.message);
    }
  }
}

module.exports = { syncAll, syncOrders, syncProducts, rebuildDailyStats };
