---
name: fastapi-backend-service
description: "Xây dựng backend FastAPI phục vụ dashboard: DB schema SQLAlchemy, job ingestion định kỳ pull từ Shopee, và REST endpoint aggregate cho frontend. Dùng khi viết/sửa code trong backend/app/, khi thiết kế bảng DB mới, hoặc khi thêm endpoint API mới cho dashboard."
---

# FastAPI Backend Service — Ingestion + REST API

## Cấu trúc thư mục

```
backend/
├── app/
│   ├── models.py          # SQLAlchemy models
│   ├── database.py        # engine + session (SQLite)
│   ├── ingestion/         # job pull dữ liệu từ shopee_client
│   ├── routers/           # REST endpoint theo domain (orders.py, products.py, ads.py, shop.py)
│   └── main.py            # FastAPI app + include_router
├── shopee_client/         # do shopee-integrator sở hữu
├── .env                   # secret, không commit
└── requirements.txt
```

## DB — SQLite cho MVP

Dùng SQLite (`backend/data.db`) qua SQLAlchemy. Đơn giản, không cần setup server DB riêng, đủ cho một shop hoặc vài shop nhỏ. Chỉ đề xuất Postgres nếu thực tế gặp giới hạn (nhiều concurrent write, data quá lớn) — không nâng cấp hạ tầng "phòng khi cần sau này".

Model nên mirror trực tiếp field quan trọng từ Shopee response (giữ snake_case trong DB, đúng với tên gốc Shopee) thay vì tự đặt tên khác — giảm chỗ có thể lệch khi đối chiếu.

## Ingestion job — idempotent

Job pull dữ liệu định kỳ (gọi `shopee_client`) phải chạy lại được nhiều lần mà không tạo bản ghi trùng:
- Dùng `order_sn` / `item_id` làm khóa để upsert (INSERT ... ON CONFLICT UPDATE), không insert thẳng.
- Lưu `last_synced_at` để lần chạy sau chỉ pull dữ liệu mới/thay đổi (dùng `update_time` filter của Shopee Order API).
- Chạy job bằng script độc lập (`python -m app.ingestion.run`) gọi qua cron/Task Scheduler — không cần dựng framework scheduling phức tạp cho MVP.

## REST endpoint — trả dữ liệu đã aggregate

Frontend không nên tự tính toán từ raw data. Mỗi endpoint trả về đúng shape mà một biểu đồ/bảng cần, đã group/sum sẵn ở tầng SQL hoặc pandas.

**Response luôn camelCase**, kể cả khi cột DB là snake_case — khai báo rõ bằng Pydantic response model với `alias` hoặc field riêng, không để frontend tự đoán chuyển đổi.

**Tham số `granularity`**: mọi endpoint time-series nhận thêm query param `granularity=day|week|month` (mặc định `day`). Chỉ số nào không hỗ trợ một mức nào đó (xem `_workspace/00b_metrics_granularity.md` từ data-analyst) thì trả lỗi 400 rõ ràng khi frontend gọi sai mức, thay vì âm thầm gộp sai — tránh để lỗi hiển thị lộ ra tận UI.

**Ví dụ endpoint:**
```
GET /api/orders/revenue-timeseries?from=2026-07-01&to=2026-07-13
→ { "series": [{ "date": "2026-07-01", "revenue": 12500000, "orderCount": 34 }, ...] }

GET /api/products/top?from=...&to=...&limit=10
→ { "items": [{ "itemId": 123, "name": "...", "unitsSold": 45, "revenue": 4500000 }, ...] }
```

## Ghi lại contract cho frontend

Sau mỗi endpoint hoàn thành, cập nhật `_workspace/02_api_contract.md` với: method, path, query params, response shape đầy đủ kèm ví dụ JSON thật (chạy thử endpoint rồi copy response, không viết tay theo trí nhớ) — đây là nguồn duy nhất frontend-engineer dùng để viết type, sai lệch ở đây gây lỗi ranh giới runtime.
