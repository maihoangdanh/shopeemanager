# Hướng dẫn tạo Shopee Open Platform Partner App

Đọc file này khi user chưa có `partner_id`/`partner_key` — cần hướng dẫn họ tự tạo (đây là bước phải làm thủ công trên web Shopee, agent không thể tự động hóa vì cần xác minh danh tính người bán/doanh nghiệp).

## Các bước

1. Truy cập [Shopee Open Platform](https://open.shopee.com) (hoặc `partner.shopeemobile.com` cho một số region cũ), đăng ký tài khoản Developer bằng tài khoản Shopee đã có shop hoặc tài khoản doanh nghiệp.
2. Tạo mới một **App** trong Console — chọn loại "Shop API" (không phải "Public App" trừ khi có ý định phân phối cho nhiều seller khác).
3. Điền thông tin app: tên, mô tả, **Redirect URL** (URL mà Shopee sẽ redirect về sau khi user ủy quyền — với dev local có thể dùng `http://localhost:8000/api/shopee/callback`, cần cập nhật khi deploy production).
4. Sau khi app được duyệt (có thể cần review, thường vài ngày với app production; sandbox test được ngay), Console hiển thị:
   - `partner_id` — số định danh app, không bí mật
   - `partner_key` — secret key, **tuyệt đối không commit vào git**, chỉ lưu trong `.env`
5. Dùng OAuth flow (xem SKILL.md phần "OAuth flow") để ủy quyền một shop cụ thể → nhận `shop_id` + `access_token` + `refresh_token`.

## Môi trường Test (Sandbox) trước khi dùng Live

Shopee Open Platform có môi trường sandbox riêng với `partner_id`/host khác — nên build và test toàn bộ luồng OAuth + API call trên sandbox trước, tránh gọi nhầm vào shop thật lúc đang debug.

## Việc cần user cung cấp cho agent sau khi có credential

```
SHOPEE_PARTNER_ID=...
SHOPEE_PARTNER_KEY=...
SHOPEE_REDIRECT_URI=...
SHOPEE_HOST=https://partner.shopeemobile.com   # hoặc open.shopee.com tùy region app
```

Đặt các giá trị này vào `backend/.env` (file này phải nằm trong `.gitignore`, không bao giờ đọc to giá trị `partner_key` ra ngoài log hay báo cáo).
