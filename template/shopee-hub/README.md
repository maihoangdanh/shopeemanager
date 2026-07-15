# Shopee Seller Hub — Dashboard quản trị đa tab

Kiến trúc: **React (Vite) → Express API → SQLite (better-sqlite3) ← Cron đồng bộ Shopee Open API v2**

Frontend không gọi thẳng Shopee — mọi dữ liệu đọc từ database nội bộ nên load nhanh, không dính rate limit.

## Chạy lần đầu (dữ liệu mẫu, chưa cần API key)

```bash
# Terminal 1 — backend (port 4000)
cd server
npm install
npm run seed      # tạo data.sqlite với ~3000 đơn 90 ngày, 12 SP, live, ads, ví...
npm run dev

# Terminal 2 — frontend (port 5173)
cd web
npm install
npm run dev
```

Mở http://localhost:5173

## Nối dữ liệu Shopee thật

1. Copy `server/.env.example` → `server/.env`, điền `SHOPEE_PARTNER_ID` + `SHOPEE_PARTNER_KEY` (lấy tại open.shopee.com).
2. Ghi token từng shop vào bảng `shops` trong `data.sqlite`:
   ```sql
   INSERT INTO shops (shop_id, name, access_token, refresh_token)
   VALUES (123456, 'Tên shop', 'access_token...', 'refresh_token...');
   ```
   (Token mày đã extract từ log Shopee trước đó dùng được luôn — hệ thống tự refresh khi gần hết hạn.)
3. Restart server. Sync chạy ngay lúc khởi động + mỗi 30 phút (chỉnh `SYNC_CRON` trong `.env`), hoặc trigger tay: `curl -X POST localhost:4000/api/sync`.

Sync hiện tại kéo: **đơn hàng 14 ngày** (`order/get_order_list` + `get_order_detail`), **toàn bộ sản phẩm** (`product/get_item_list` + `get_item_base_info`), rồi tự dựng lại `daily_stats`. Live/Ads/Flash Sale/Ví đang là bảng sẵn trong DB — Shopee chưa mở đủ API các mảng này, có thể đổ tay hoặc nối thêm nguồn khác.

## Deploy production

```bash
cd web && npm run build          # ra web/dist
# Trỏ Express serve luôn dist, hoặc dùng nginx. Với VM GCP + pm2:
pm2 start server/index.js --name shopee-hub
```

## Cấu trúc

```
server/
  index.js            # Express + cron
  db.js               # schema SQLite (10 bảng)
  seed.js             # dữ liệu mẫu
  shopee/client.js    # ký HMAC-SHA256, refresh token, các endpoint v2
  shopee/sync.js      # đồng bộ đơn + SP về DB, rebuild daily_stats
  routes/api.js       # REST API cho 9 tab
web/
  src/App.jsx         # shell + sidebar 9 tab
  src/components/ui.jsx  # hook useApi, formatter VND, ChartBox...
  src/pages/          # Overview, Orders, Products, Live, Marketing,
                      # Analytics, FlashSale, Finance, Ratings
```

## Mở rộng multi-shop (8 shop của mày)

`routes/api.js` đang fix `SHOP = 100001`. Để chạy đa shop: thêm shop vào bảng `shops`, đổi các query nhận `req.query.shop_id`, và thêm dropdown chọn shop ở `App.jsx` (component shop-picker đã có sẵn UI).
