---
name: shopee-api-integration
description: "Xây dựng tích hợp Shopee Open Platform API v2: OAuth authorization, request signing HMAC-SHA256, gọi Order/Product/Ads/Shop API, xử lý refresh token và rate limit. Dùng khi viết hoặc sửa code trong shopee_client/, khi thêm endpoint Shopee mới, hoặc khi lỗi liên quan đến sign/token/auth với Shopee API."
---

# Shopee Open Platform API — Tích hợp

Shopee Open Platform API v2 dùng cơ chế ký request riêng (không phải OAuth Bearer token đơn giản) — mọi request phải có `sign` tính từ HMAC-SHA256, kể cả khi đã có access_token.

## Thuật toán ký request

Chuỗi base string khác nhau tùy có access_token hay không:

**Request cần access_token (đa số endpoint dữ liệu):**
```
base_string = f"{partner_id}{api_path}{timestamp}{access_token}{shop_id}"
sign = hmac.new(partner_key.encode(), base_string.encode(), hashlib.sha256).hexdigest()
```

**Request không cần access_token (vd lấy authorization URL):**
```
base_string = f"{partner_id}{api_path}{timestamp}"
sign = hmac.new(partner_key.encode(), base_string.encode(), hashlib.sha256).hexdigest()
```

`timestamp` là Unix timestamp hiện tại (giây). Shopee từ chối request nếu timestamp lệch quá vài phút so với server — không cache timestamp, luôn tính lại ngay trước khi gửi.

## OAuth flow (lần đầu ủy quyền shop)

1. Tạo authorization URL: `{host}/api/v2/shop/auth_partner?partner_id={id}&timestamp={ts}&sign={sign}&redirect={redirect_uri}`
2. User mở URL, đăng nhập Shopee Seller Center, xác nhận ủy quyền → Shopee redirect về `redirect_uri` kèm `code` và `shop_id`.
3. Đổi `code` lấy `access_token` + `refresh_token` qua endpoint `/api/v2/auth/token/get`.
4. Lưu `access_token`, `refresh_token`, `shop_id` vào DB/`.env` — access_token hết hạn sau **4 giờ**, refresh_token sau **30 ngày**.
5. Trước mỗi request, kiểm tra access_token còn hạn không; nếu gần hết hạn (còn dưới ~5 phút) thì refresh trước qua `/api/v2/auth/access_token/get`.

Hướng dẫn từng bước tạo Partner App (khi chưa có credential): xem [references/setup-partner-app.md](references/setup-partner-app.md).

## Endpoint theo phạm vi dữ liệu

Chi tiết path, params, response shape cho Order/Product/Ads/Shop API: xem [references/api-endpoints.md](references/api-endpoints.md).

## Rate limit & retry

Shopee giới hạn theo endpoint (thường ~1000 request/phút/shop, một số endpoint thấp hơn nhiều — kiểm tra header response). Khi gặp lỗi `error_too_many_request`:
- Backoff theo cấp số nhân (1s → 2s → 4s...), tối đa 3 lần retry.
- Nếu vẫn lỗi sau 3 lần, trả lỗi rõ ràng lên cho ingestion job xử lý (không nuốt lỗi âm thầm) — job ở tầng backend quyết định bỏ qua batch đó hay dừng.

## Region host

Dùng đúng host theo region của Partner App khi đăng ký (Việt Nam thường dùng `partner.shopeemobile.com`, một số app mới dùng `open.shopee.com`) — kiểm tra trong Shopee Open Platform Console lúc tạo app, không giả định.
