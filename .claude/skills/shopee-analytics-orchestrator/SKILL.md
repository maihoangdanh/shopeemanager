---
name: shopee-analytics-orchestrator
description: "Orchestrator điều phối nhóm 6 agent xây dựng dashboard phân tích Data Analytics Shopee (thiết kế UI, tích hợp API, backend FastAPI, phân tích dữ liệu, frontend Next.js, QA). Dùng khi: 'xây dashboard Shopee', 'build UI phân tích Shopee', 'kéo dữ liệu Shopee về phân tích', 'thêm màn hình/biểu đồ/chỉ số phân tích Shopee mới'. Tác vụ tiếp theo: cũng dùng skill này khi yêu cầu sửa/mở rộng dashboard đã có, thêm endpoint hoặc chỉ số phân tích mới, sửa lại một phần (chỉ design/chỉ backend/chỉ frontend/chỉ integration/chỉ analytics), cập nhật sau khi có credential Shopee thật, cải thiện kết quả trước."
---

# Shopee Analytics Orchestrator

Điều phối nhóm agent xây dựng hệ thống kéo dữ liệu Shopee Open Platform API về phân tích qua dashboard web tương tác (Next.js + FastAPI), độc lập với các hệ thống khác trong `D:\Quan Lieu\`.

## Chế độ thực thi: Nhóm agent

6 agent cần trao đổi hợp đồng liên tục (design spec, schema Shopee → DB → hàm phân tích → API response → type frontend) — giao tiếp thời gian thực qua SendMessage giúp mỗi bên bắt đầu sớm thay vì chờ nhau tuần tự hoàn toàn.

## Cấu thành Agent

| Thành viên | Loại agent | Vai trò | Skill | Đầu ra |
|-----------|-----------|---------|-------|--------|
| ui-designer | Tùy chỉnh | Thiết kế UI/UX dashboard + period selector | dashboard-ui-design | `_workspace/00_design_spec.md`, đồng sở hữu `00b_metrics_granularity.md` |
| shopee-integrator | Tùy chỉnh | Tích hợp Shopee Open Platform API | shopee-api-integration | `backend/shopee_client/`, `_workspace/01_shopee_schemas.md` |
| backend-engineer | Tùy chỉnh | FastAPI + DB + ingestion + route | fastapi-backend-service | `backend/app/`, `_workspace/02_api_contract.md` |
| data-analyst | Tùy chỉnh | Phân tích KPI/anomaly/dự báo + granularity | shopee-data-analytics | `backend/app/analytics/`, `_workspace/02b_analytics_contract.md`, đồng sở hữu `00b_metrics_granularity.md` |
| frontend-engineer | Tùy chỉnh | Dashboard Next.js | analytics-dashboard-frontend | `frontend/app/`, `_workspace/03_frontend_pages.md` |
| qa-boundary | general-purpose | Xác thực ranh giới tích hợp | qa-boundary-check | Báo cáo pass/fail gửi qua SendMessage |

---

## Quy trình

### Phase 0: Kiểm tra context (hỗ trợ tác vụ tiếp theo)

1. Kiểm tra `_workspace/` có tồn tại không (dưới thư mục làm việc `Shopee RP/`).
2. Quyết định chế độ:
   - **Chưa tồn tại** → Chạy lần đầu, tiến hành Phase 1.
   - **Tồn tại + user yêu cầu sửa một phần** (vd "sửa lại phần Ads API", "thêm màn hình mới", "thêm chỉ số phân tích mới") → Chạy lại một phần: chỉ tạo lại nhóm với thành viên liên quan, pass đường dẫn `_workspace/` cũ để agent đọc trước khi sửa.
   - **Tồn tại + user báo đã có credential Shopee thật** → Chạy lại phần `shopee-integrator`, các agent khác giữ nguyên trừ khi schema thay đổi.
   - **Tồn tại + yêu cầu mở rộng phạm vi** → Chạy mới một phần: giữ `_workspace/` cũ, chỉ thêm task mới cho agent liên quan.
3. Khi chạy lại một phần, luôn đọc file `_workspace/0X_*` liên quan trước khi giao task, để agent phản ánh đúng phần cần sửa thay vì làm lại từ đầu.

### Phase 1: Chuẩn bị

1. Xác định phạm vi từ yêu cầu người dùng:
   - `api_scope`: mặc định cả 4 nhóm — Order, Product, Ads, Shop. Hỏi lại nếu user chỉ định phạm vi hẹp hơn.
   - `has_credentials`: kiểm tra `backend/.env` có `SHOPEE_PARTNER_ID`/`SHOPEE_PARTNER_KEY` chưa. Nếu chưa, `shopee-integrator` build bằng fixture, không block tiến độ nhóm.
2. Tạo `_workspace/` (lần đầu) hoặc giữ nguyên (chạy lại một phần).
3. Nếu `has_credentials = false`, thông báo ngắn cho user, không dừng lại chờ.

### Phase 2: Cấu thành nhóm

```
TeamCreate(
  team_name: "shopee-analytics-team",
  members: [
    { name: "ui-designer", agent_type: "ui-designer", model: "opus",
      prompt: "Đọc .claude/agents/ui-designer.md và .claude/skills/dashboard-ui-design/SKILL.md. Trao đổi với data-analyst qua SendMessage để chốt _workspace/00b_metrics_granularity.md trước, rồi thiết kế design spec cho 5 màn hình: Overview, Orders, Products, Ads, Shop Performance." },
    { name: "shopee-integrator", agent_type: "shopee-integrator", model: "opus",
      prompt: "Đọc .claude/agents/shopee-integrator.md và .claude/skills/shopee-api-integration/SKILL.md. Xây shopee_client cho phạm vi: {api_scope}. has_credentials: {has_credentials}." },
    { name: "backend-engineer", agent_type: "backend-engineer", model: "opus",
      prompt: "Đọc .claude/agents/backend-engineer.md và .claude/skills/fastapi-backend-service/SKILL.md. Chờ schema từ shopee-integrator, chờ contract phân tích từ data-analyst, expose cả hai qua route." },
    { name: "data-analyst", agent_type: "data-analyst", model: "opus",
      prompt: "Đọc .claude/agents/data-analyst.md và .claude/skills/shopee-data-analytics/SKILL.md. Trao đổi với ui-designer qua SendMessage ngay từ đầu để chốt _workspace/00b_metrics_granularity.md, sau đó chờ DB schema từ backend-engineer, viết hàm KPI/anomaly/forecast, bàn giao contract cho backend-engineer expose." },
    { name: "frontend-engineer", agent_type: "frontend-engineer", model: "opus",
      prompt: "Đọc .claude/agents/frontend-engineer.md và .claude/skills/analytics-dashboard-frontend/SKILL.md. Implement theo design spec của ui-designer + contract của backend-engineer, nhận từng phần qua SendMessage." },
    { name: "qa-boundary", agent_type: "general-purpose", model: "opus",
      prompt: "Đọc .claude/agents/qa-boundary.md và .claude/skills/qa-boundary-check/SKILL.md. Xác thực incremental ngay khi mỗi thành viên báo hoàn thành module — không chờ đến cuối." }
  ]
)
```

Đăng ký tác vụ:

```
TaskCreate(tasks: [
  { title: "Thống nhất metrics x granularity (Ngày/Tuần/Tháng)", assignee: "data-analyst", description: "Phối hợp trực tiếp với ui-designer qua SendMessage, chốt _workspace/00b_metrics_granularity.md trước khi hai bên thiết kế tiếp." },
  { title: "Design system + wireframe Overview/Orders", assignee: "ui-designer", depends_on: ["Thống nhất metrics x granularity (Ngày/Tuần/Tháng)"] },
  { title: "Wireframe Products/Ads/Shop Performance", assignee: "ui-designer" },
  { title: "Xây OAuth + signing", assignee: "shopee-integrator" },
  { title: "Xây client Order + Product API", assignee: "shopee-integrator" },
  { title: "Xây client Ads + Shop API", assignee: "shopee-integrator" },
  { title: "Scaffold FastAPI + DB models", assignee: "backend-engineer", depends_on: ["Xây client Order + Product API"] },
  { title: "Ingestion job Order+Product", assignee: "backend-engineer" },
  { title: "Ingestion job Ads+Shop", assignee: "backend-engineer", depends_on: ["Xây client Ads + Shop API"] },
  { title: "Endpoint CRUD revenue-timeseries + top-products", assignee: "backend-engineer" },
  { title: "Endpoint CRUD ads-performance + shop-performance", assignee: "backend-engineer" },
  { title: "Hàm tính KPI derived (growth, tỷ lệ hủy, ROAS)", assignee: "data-analyst", depends_on: ["Scaffold FastAPI + DB models"] },
  { title: "Hàm phát hiện anomaly", assignee: "data-analyst" },
  { title: "Hàm dự báo 7 ngày", assignee: "data-analyst" },
  { title: "Endpoint expose insight phân tích", assignee: "backend-engineer", depends_on: ["Hàm tính KPI derived (growth, tỷ lệ hủy, ROAS)"] },
  { title: "Scaffold layout + routing dashboard", assignee: "frontend-engineer", depends_on: ["Design system + wireframe Overview/Orders"] },
  { title: "Màn hình Overview + Orders", assignee: "frontend-engineer", depends_on: ["Endpoint CRUD revenue-timeseries + top-products"] },
  { title: "Màn hình Products", assignee: "frontend-engineer", depends_on: ["Wireframe Products/Ads/Shop Performance"] },
  { title: "Màn hình Ads + Shop Performance", assignee: "frontend-engineer", depends_on: ["Endpoint CRUD ads-performance + shop-performance"] },
  { title: "Wire insight phân tích vào Overview", assignee: "frontend-engineer", depends_on: ["Endpoint expose insight phân tích"] }
])
```

> 6 thành viên, ~18 task — thuộc nhóm "Lớn" theo hướng dẫn quy mô, phù hợp 5-7 người.

### Phase 3: Thành viên tự điều phối xây dựng

**Cách thực thi:** Thành viên tự điều phối, leader giám sát.

Quy tắc giao tiếp:
- `ui-designer` và `data-analyst` trao đổi trực tiếp trước tiên để chốt `_workspace/00b_metrics_granularity.md` — chỉ số nào hiển thị được ở mức Ngày/Tuần/Tháng. Việc này không phụ thuộc dữ liệu Shopee thật nên có thể làm ngay khi nhóm khởi động, song song với `shopee-integrator`.
- `ui-designer` gửi từng phần design spec cho `frontend-engineer` ngay khi thiết kế xong một màn hình.
- `shopee-integrator` gửi từng phần schema cho `backend-engineer` ngay khi mỗi nhóm endpoint xong.
- `backend-engineer` thông báo cho `data-analyst` ngay khi DB models sẵn sàng (không cần đợi ingestion đầy đủ).
- `data-analyst` gửi từng phần analytics contract cho `backend-engineer` ngay khi mỗi nhóm hàm (KPI/anomaly/forecast) xong.
- `backend-engineer` gửi từng phần API contract (gồm cả endpoint CRUD và endpoint insight) cho `frontend-engineer` ngay khi mỗi endpoint test được.
- `qa-boundary` nhận thông báo hoàn thành module từ mọi agent, chạy checklist tương ứng ngay, báo lỗi trực tiếp cho hai agent liên quan qua SendMessage.
- Khi một agent bị chặn vì phụ thuộc chưa sẵn sàng, chuyển sang task khác không phụ thuộc thay vì đứng im (vd frontend dựng layout theo design spec trước khi có API thật).

Leader (bạn) giám sát tiến độ bằng TaskGet, can thiệp khi thành viên bị kẹt quá lâu hoặc báo lỗi không tự giải quyết được.

### Phase 4: Tích hợp & xác thực cuối

1. Chờ tất cả task hoàn thành (TaskGet).
2. Yêu cầu `qa-boundary` chạy một lượt xác thực tổng thể cuối cùng trên toàn bộ ranh giới (kể cả nhánh phân tích và nhánh design), xác nhận không còn mục "chưa xác thực được".
3. Đọc `_workspace/00_design_spec.md`, `00b_metrics_granularity.md`, `01_shopee_schemas.md`, `02_api_contract.md`, `02b_analytics_contract.md`, `03_frontend_pages.md` để tổng hợp báo cáo hoàn thành.
4. Nếu `has_credentials = false`, ghi rõ trong báo cáo: phần nào đang chạy bằng fixture, cần test lại khi có credential thật.

### Phase 5: Dọn dẹp

1. Yêu cầu thành viên kết thúc (SendMessage).
2. Giải thể nhóm (TeamDelete).
3. Giữ nguyên `_workspace/` để audit và hỗ trợ chạy lại một phần sau này.
4. Báo cáo cho user:
   ```
   ✅ Nhóm hoàn thành xây dựng dashboard Shopee.

   📁 backend/  — FastAPI + DB + Shopee client + module phân tích
   📁 frontend/ — Dashboard Next.js theo design spec

   Phạm vi đã xây: {api_scope}
   Credential Shopee: {đã có / đang dùng fixture — cần chạy lại sau khi có}

   QA: {tóm tắt pass/fail}

   Bước tiếp theo: {vd "chạy npm run dev trong frontend/ và uvicorn app.main:app --reload trong backend/ để xem thử"}
   ```

## Luồng dữ liệu

```
[Leader] → TeamCreate ─┬→ [ui-designer] ←──SendMessage(granularity)──→ [data-analyst]
                        │        │                                          │
                        │        └───SendMessage(design spec)───┐           │
                        └→ [shopee-integrator] --SendMessage(schema)--> [backend-engineer] <--SendMessage(analytics contract)--┘
                                                                              │
                                                                              └────────────SendMessage(api contract, gồm insight)─────→ [frontend-engineer] ←┘

                00_design_spec.md   00b_metrics_granularity.md   01_shopee_schemas.md   02_api_contract.md   02b_analytics_contract.md   03_frontend_pages.md
                                        └──────────────── qa-boundary đọc đồng thời tất cả, báo lỗi 2 chiều ────────────────┘
                                                                           ↓
                                                                  [Leader: tổng hợp báo cáo]
```

## Xử lý lỗi

| Tình huống | Xử lý |
|-----------|-------|
| `shopee-integrator` không có credential thật | Không dừng — build + test bằng fixture, ghi rõ trong báo cáo cuối |
| Shopee Ads API scope chưa được cấp cho app | `shopee-integrator` báo cho leader, endpoint Ads đánh dấu "chờ cấp quyền", nhóm tiếp tục với Order/Product/Shop |
| `data-analyst` không đủ dữ liệu lịch sử để tính một chỉ số | Trả `insufficientData: true` trong contract, không chặn tiến độ nhóm |
| `ui-designer`, `backend-engineer` hoặc `frontend-engineer` dừng do lỗi | Leader kiểm tra qua SendMessage, thử khởi động lại; nếu vẫn lỗi, ghi rõ module thiếu trong báo cáo cuối, không xóa dữ liệu đã có |
| `qa-boundary` phát hiện lệch ranh giới nghiêm trọng (vd sai đơn vị tiền tệ) | Dừng agent liên quan tiếp tục thêm tính năng mới, ưu tiên sửa ngay trước khi làm task khác |
| Quá nửa thành viên thất bại | Thông báo user, xác nhận có tiếp tục với phần còn lại không |

**Retry policy:** Mỗi agent được retry tối đa 1 lần khi thất bại. Nếu vẫn lỗi, tiến hành báo cáo thiếu sót rõ ràng thay vì che giấu.

---

## Kịch bản kiểm thử

### Luồng bình thường
1. User: "Xây dashboard phân tích Shopee, kéo dữ liệu Order và Product trước"
2. Phase 0 phát hiện `_workspace/` chưa có → chạy lần đầu
3. Phase 2 tạo nhóm 6 thành viên, đăng ký task với `api_scope = ["order", "product"]`
4. Phase 3: `ui-designer` và `shopee-integrator` chạy song song ngay từ đầu; `backend-engineer` bắt đầu ingestion Order ngay khi có schema Order, không chờ Product; `data-analyst` bắt đầu viết hàm KPI ngay khi có DB models
5. `qa-boundary` xác thực ranh giới ngay khi mỗi module đầu tiên báo xong
6. Phase 4 tổng hợp báo cáo, Phase 5 giải thể nhóm
7. Kết quả mong đợi: `backend/`, `frontend/` được tạo, dashboard chạy được với dữ liệu Order/Product và ít nhất 1 chỉ số phân tích (KPI), theo đúng layout trong design spec

### Luồng lỗi — thiếu credential + chạy lại một phần
1. User lần đầu chạy khi chưa có Shopee Partner App → nhóm build bằng fixture, báo rõ trong kết quả
2. Vài ngày sau, user: "Đã có credential rồi, chạy lại phần tích hợp Shopee cho thật"
3. Phase 0 phát hiện `_workspace/` tồn tại + user báo có credential → chỉ chạy lại `shopee-integrator`
4. `shopee-integrator` đọc `_workspace/01_shopee_schemas.md` cũ, test lại bằng credential thật, cập nhật schema nếu có lệch so với fixture
5. Nếu schema thay đổi, gửi SendMessage cho `backend-engineer` để cập nhật — không cần dựng lại toàn bộ nhóm 6 người, chỉ 2 người liên quan
