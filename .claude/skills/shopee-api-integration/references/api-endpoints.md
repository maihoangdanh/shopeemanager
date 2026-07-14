# Shopee Open Platform — Endpoint theo phạm vi dữ liệu

## Mục lục
1. [Order (đơn hàng & doanh thu)](#order)
2. [Product (sản phẩm & tồn kho)](#product)
3. [Ads (quảng cáo)](#ads)
4. [Shop (shop performance & traffic)](#shop)

---

## Order

Nền tảng cho mọi phân tích doanh thu.

- `GET /api/v2/order/get_order_list` — Danh sách order_sn theo khoảng thời gian + trạng thái (`time_range_field`: `create_time` hoặc `update_time`). Kết quả có `more` (bool) và `next_cursor` cho pagination — luôn loop đến khi `more = false`.
- `GET /api/v2/order/get_order_detail` — Chi tiết đơn hàng theo danh sách `order_sn` (tối đa 50 order_sn/request). Chứa `total_amount`, `order_status`, `item_list`, `payment_method`.

Trạng thái đơn hàng quan trọng cho phân tích: `UNPAID`, `READY_TO_SHIP`, `SHIPPED`, `COMPLETED`, `CANCELLED`, `IN_CANCEL`. Doanh thu thực tế nên tính trên `COMPLETED` (hoặc trừ `CANCELLED`/refund khỏi tổng), không cộng dồn tất cả trạng thái.

## Product

- `GET /api/v2/product/get_item_list` — Danh sách `item_id` theo trạng thái (`NORMAL`, `BANNED`, `DELETED`, `UNLIST`).
- `GET /api/v2/product/get_item_base_info` — Thông tin cơ bản: tên, giá, `stock_info_v2` (tồn kho), category.
- `GET /api/v2/product/get_item_extra_info` — Số liệu hiệu suất: `sales`, `views` (nếu API hỗ trợ theo region).

## Ads

Shopee Ads API (đôi khi gọi riêng là "Marketing API", có thể yêu cầu quyền/app riêng ngoài Shop API cơ bản — kiểm tra trong Console app có bật scope Ads không).

- `GET /api/v2/ads/get_all_cpc_ads_hourly_performance` hoặc `get_product_performance` (tên endpoint có thể khác theo version tài liệu hiện hành — luôn đối chiếu tài liệu chính thức mới nhất tại open.shopee.com trước khi code, vì Ads API thay đổi thường xuyên hơn Order/Product).
- Số liệu cốt lõi cần lấy: `impression`, `click`, `ctr`, `expense` (chi phí), `gmv`/`broad_gmv`, từ đó backend tính `ROAS = gmv / expense`.

## Shop

- `GET /api/v2/shop/get_shop_info` — Thông tin cơ bản shop, `status`, region.
- `GET /api/v2/shop/get_shop_performance` — Điểm hiệu suất, penalty points, tỷ lệ hủy/trả hàng — dùng cho phần "Shop Performance" trên dashboard.
- `GET /api/v2/shop/get_warehouse_detail` hoặc traffic-related endpoint (nếu shop có bật Shopee traffic reporting) — kiểm tra quyền scope trước khi code, không phải app nào cũng có quyền này mặc định.

## Lưu ý chung

- Luôn kiểm tra tài liệu chính thức Shopee Open Platform tại thời điểm code — Shopee cập nhật path/field khá thường xuyên, không tin tưởng tuyệt đối vào tên endpoint liệt kê ở đây nếu đã lâu không đối chiếu lại.
- Field trả về từ Shopee là snake_case — giữ nguyên khi lưu response gốc, chỉ chuyển sang camelCase ở tầng response API của backend (xem `fastapi-backend-service` skill).
