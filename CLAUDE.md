# CLAUDE.md

## Harness: Shopee Data Analytics Dashboard

**Mục tiêu:** Kéo dữ liệu Shopee Open Platform API (Order, Product, Ads, Shop, Escrow/Ví) về và hiển thị qua dashboard web tương tác, độc lập với các hệ thống khác trong `D:\Quan Lieu\`.

**Stack thật (từ 2026-07-15):** React (Vite) → Express API → SQLite (better-sqlite3) ← cron đồng bộ Shopee Open API v2. Xem `server/` và `web/`, chi tiết trong README ở gốc thư mục do template cung cấp.

**⚠️ Harness (`.claude/agents/`, `.claude/skills/`) đang lỗi thời** — toàn bộ agent/skill hiện tại viết cho stack Python cũ (FastAPI + SQLAlchemy + Next.js), không còn khớp code thật. Chưa cập nhật lại — nếu dùng orchestrator/agent cũ, đối chiếu lại với `server/` và `web/` thật trước khi tin theo.

**Trigger:** Khi có yêu cầu liên quan đến dashboard/phân tích/kéo dữ liệu Shopee, dùng skill `shopee-analytics-orchestrator` — nhưng lưu ý cảnh báo lỗi thời ở trên. Câu hỏi đơn giản có thể trả lời trực tiếp.

**Lịch sử thay đổi:**
| Ngày | Nội dung thay đổi | Mục tiêu | Lý do |
|------|-----------------|----------|-------|
| 2026-07-13 | Cấu hình ban đầu — 4 agent (shopee-integrator, backend-engineer, frontend-engineer, qa-boundary) + 5 skill + orchestrator | Toàn bộ | Xây mới — hệ thống độc lập, không dùng chung với `DataAnalytics/` (đã có harness riêng cho TikTok/Meta) hay app PHP `API Shopee/` cũ |
| 2026-07-13 | Thêm agent ui-designer + data-analyst, skill dashboard-ui-design + shopee-data-analytics, sửa orchestrator (6 thành viên) và qa-boundary (thêm ranh giới design↔frontend, analytics↔API) | agents/, skills/, orchestrator | User báo thiếu vai trò Design và Data Analytics — backend-engineer trước đó chỉ pipe dữ liệu thô, chưa có phân tích insight thật; frontend-engineer trước đó code thẳng không qua thiết kế |
| 2026-07-14 | Thêm kênh giao tiếp trực tiếp data-analyst ↔ ui-designer + deliverable `_workspace/00b_metrics_granularity.md` (chỉ số nào hỗ trợ Ngày/Tuần/Tháng); lan tham số `granularity` xuống backend/frontend/QA | agents/data-analyst.md, agents/ui-designer.md, skills/shopee-data-analytics, skills/dashboard-ui-design, skills/fastapi-backend-service, skills/analytics-dashboard-frontend, agents/backend-engineer.md, agents/frontend-engineer.md, qa-boundary(-check), orchestrator | User yêu cầu Claudata (data-analyst) và UI (ui-designer) phối hợp để show chỉ số theo ngày/tuần/tháng — 2 agent này trước đó chưa có kênh giao tiếp trực tiếp |
| 2026-07-15 | **Đổi toàn bộ stack** Python (FastAPI/SQLAlchemy) → Node.js (Express/better-sqlite3) + React/Vite, theo template `shopee-hub` (9 tab, 10 bảng DB) do user cung cấp. Code Python cũ archive ở `_archive_python_backend/` (không xóa — có OAuth client đã verify thật với Shopee API). Bổ sung `getAuthorizationUrl`/`exchangeCodeForToken` vào `server/shopee/client.js` (template gốc thiếu bước authorize lần đầu, chỉ có refresh) + route `/api/oauth/authorize-url`, `/api/oauth/callback` | server/, web/, .gitignore | User có sẵn template hoàn thiện hơn (9 tab thật, cron tự sync, đã chạy thử thành công) — quyết định dùng thay vì tiếp tục tự build Python từ đầu |
