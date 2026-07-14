# CLAUDE.md

## Harness: Shopee Data Analytics Dashboard

**Mục tiêu:** Kéo dữ liệu Shopee Open Platform API (Order, Product, Ads, Shop) về và hiển thị qua dashboard web tương tác (Next.js + FastAPI), độc lập với các hệ thống khác trong `D:\Quan Lieu\`.

**Trigger:** Khi có yêu cầu liên quan đến dashboard/phân tích/kéo dữ liệu Shopee, dùng skill `shopee-analytics-orchestrator`. Câu hỏi đơn giản có thể trả lời trực tiếp.

**Lịch sử thay đổi:**
| Ngày | Nội dung thay đổi | Mục tiêu | Lý do |
|------|-----------------|----------|-------|
| 2026-07-13 | Cấu hình ban đầu — 4 agent (shopee-integrator, backend-engineer, frontend-engineer, qa-boundary) + 5 skill + orchestrator | Toàn bộ | Xây mới — hệ thống độc lập, không dùng chung với `DataAnalytics/` (đã có harness riêng cho TikTok/Meta) hay app PHP `API Shopee/` cũ |
| 2026-07-13 | Thêm agent ui-designer + data-analyst, skill dashboard-ui-design + shopee-data-analytics, sửa orchestrator (6 thành viên) và qa-boundary (thêm ranh giới design↔frontend, analytics↔API) | agents/, skills/, orchestrator | User báo thiếu vai trò Design và Data Analytics — backend-engineer trước đó chỉ pipe dữ liệu thô, chưa có phân tích insight thật; frontend-engineer trước đó code thẳng không qua thiết kế |
| 2026-07-14 | Thêm kênh giao tiếp trực tiếp data-analyst ↔ ui-designer + deliverable `_workspace/00b_metrics_granularity.md` (chỉ số nào hỗ trợ Ngày/Tuần/Tháng); lan tham số `granularity` xuống backend/frontend/QA | agents/data-analyst.md, agents/ui-designer.md, skills/shopee-data-analytics, skills/dashboard-ui-design, skills/fastapi-backend-service, skills/analytics-dashboard-frontend, agents/backend-engineer.md, agents/frontend-engineer.md, qa-boundary(-check), orchestrator | User yêu cầu Claudata (data-analyst) và UI (ui-designer) phối hợp để show chỉ số theo ngày/tuần/tháng — 2 agent này trước đó chưa có kênh giao tiếp trực tiếp |
