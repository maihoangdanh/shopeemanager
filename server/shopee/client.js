/**
 * Shopee Open API v2 client
 * Docs: https://open.shopee.com/documents
 *
 * Ký request:
 *  - Shop API : HMAC-SHA256(partner_key, partner_id + path + timestamp + access_token + shop_id)
 *  - Public   : HMAC-SHA256(partner_key, partner_id + path + timestamp)
 */
const crypto = require('crypto');
const db = require('../db');

const HOST = process.env.SHOPEE_HOST || 'https://partner.shopeemobile.com';
const PARTNER_ID = Number(process.env.SHOPEE_PARTNER_ID || 0);
const PARTNER_KEY = process.env.SHOPEE_PARTNER_KEY || '';

function sign(base) {
  return crypto.createHmac('sha256', PARTNER_KEY).update(base).digest('hex');
}

function ts() {
  return Math.floor(Date.now() / 1000);
}

/** Gọi API cấp shop (tự gắn sign + token). */
async function callShopApi(shop, apiPath, params = {}, method = 'GET', body = null) {
  const timestamp = ts();
  const s = sign(`${PARTNER_ID}${apiPath}${timestamp}${shop.access_token}${shop.shop_id}`);
  const qs = new URLSearchParams({
    partner_id: String(PARTNER_ID),
    timestamp: String(timestamp),
    access_token: shop.access_token,
    shop_id: String(shop.shop_id),
    sign: s,
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
  });
  const res = await fetch(`${HOST}${apiPath}?${qs}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (data.error) throw new Error(`Shopee API ${apiPath}: ${data.error} - ${data.message}`);
  return data;
}

/** Tạo URL ủy quyền OAuth — mở link này, xác nhận trên Shopee, redirect về sẽ kèm ?code=...&shop_id=... */
function getAuthorizationUrl(redirectUri) {
  const apiPath = '/api/v2/shop/auth_partner';
  const timestamp = ts();
  const s = sign(`${PARTNER_ID}${apiPath}${timestamp}`);
  const qs = new URLSearchParams({
    partner_id: String(PARTNER_ID),
    timestamp: String(timestamp),
    sign: s,
    redirect: redirectUri,
  });
  return `${HOST}${apiPath}?${qs}`;
}

/** Đổi authorization code (từ OAuth callback, dùng 1 lần, hết hạn nhanh) lấy access_token/refresh_token,
 *  rồi upsert luôn vào bảng shops. */
async function exchangeCodeForToken(code, shopId, shopName = '') {
  const apiPath = '/api/v2/auth/token/get';
  const timestamp = ts();
  const s = sign(`${PARTNER_ID}${apiPath}${timestamp}`);
  const res = await fetch(
    `${HOST}${apiPath}?partner_id=${PARTNER_ID}&timestamp=${timestamp}&sign=${s}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, shop_id: shopId, partner_id: PARTNER_ID }),
    }
  );
  const data = await res.json();
  if (data.error) throw new Error(`Đổi code thất bại: ${data.error} - ${data.message}`);

  db.prepare(
    `INSERT INTO shops (shop_id, name, access_token, refresh_token, token_expires_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(shop_id) DO UPDATE SET
       access_token = excluded.access_token,
       refresh_token = excluded.refresh_token,
       token_expires_at = excluded.token_expires_at`
  ).run(shopId, shopName || `Shop ${shopId}`, data.access_token, data.refresh_token, ts() + (data.expire_in || 14400));

  return data;
}

/** Refresh access token cho 1 shop và lưu lại DB. */
async function refreshToken(shop) {
  const apiPath = '/api/v2/auth/access_token/get';
  const timestamp = ts();
  const s = sign(`${PARTNER_ID}${apiPath}${timestamp}`);
  const res = await fetch(
    `${HOST}${apiPath}?partner_id=${PARTNER_ID}&timestamp=${timestamp}&sign=${s}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refresh_token: shop.refresh_token,
        partner_id: PARTNER_ID,
        shop_id: shop.shop_id,
      }),
    }
  );
  const data = await res.json();
  if (data.error) throw new Error(`Refresh token thất bại (shop ${shop.shop_id}): ${data.message}`);
  db.prepare(
    `UPDATE shops SET access_token = ?, refresh_token = ?, token_expires_at = ? WHERE shop_id = ?`
  ).run(data.access_token, data.refresh_token, ts() + (data.expire_in || 14400), shop.shop_id);
  return { ...shop, access_token: data.access_token, refresh_token: data.refresh_token };
}

/** Đảm bảo token còn hạn (đệm 10 phút) trước khi gọi. */
async function ensureToken(shop) {
  if (!shop.token_expires_at || shop.token_expires_at - ts() < 600) {
    return refreshToken(shop);
  }
  return shop;
}

/* ------- Các endpoint hay dùng ------- */

const api = {
  getShopInfo: (shop) => callShopApi(shop, '/api/v2/shop/get_shop_info'),

  getOrderList: (shop, timeFrom, timeTo, cursor = '') =>
    callShopApi(shop, '/api/v2/order/get_order_list', {
      time_range_field: 'create_time',
      time_from: timeFrom,
      time_to: timeTo,
      page_size: 100,
      cursor,
      response_optional_fields: 'order_status',
    }),

  getOrderDetail: (shop, orderSnList) =>
    callShopApi(shop, '/api/v2/order/get_order_detail', {
      order_sn_list: orderSnList.join(','),
      response_optional_fields:
        'buyer_username,item_list,total_amount,payment_method,shipping_carrier,create_time,update_time,order_status',
    }),

  getItemList: (shop, offset = 0) =>
    callShopApi(shop, '/api/v2/product/get_item_list', {
      offset,
      page_size: 100,
      item_status: 'NORMAL',
    }),

  getItemBaseInfo: (shop, itemIds) =>
    callShopApi(shop, '/api/v2/product/get_item_base_info', {
      item_id_list: itemIds.join(','),
    }),

  getEscrowDetail: (shop, orderSn) =>
    callShopApi(shop, '/api/v2/payment/get_escrow_detail', { order_sn: orderSn }),
};

module.exports = { api, ensureToken, refreshToken, getAuthorizationUrl, exchangeCodeForToken, PARTNER_ID, PARTNER_KEY };
