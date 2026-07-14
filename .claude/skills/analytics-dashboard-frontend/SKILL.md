---
name: analytics-dashboard-frontend
description: "Xây dựng dashboard Next.js tương tác: trang, biểu đồ, filter theo ngày, drill-down, và hook gọi backend API với type an toàn. Dùng khi viết/sửa code trong frontend/app/, khi thêm màn hình hoặc biểu đồ mới cho dashboard phân tích Shopee."
---

# Analytics Dashboard Frontend — Next.js

## Cấu trúc thư mục

```
frontend/
├── app/
│   ├── (dashboard)/
│   │   ├── overview/page.tsx
│   │   ├── orders/page.tsx
│   │   ├── products/page.tsx
│   │   ├── ads/page.tsx
│   │   └── shop/page.tsx
│   ├── components/charts/     # component biểu đồ dùng chung
│   └── hooks/                 # use{Domain}.ts gọi backend API
```

## Data fetching hook — type khớp chính xác contract

Mỗi hook định nghĩa type response **sao chép chính xác** từ `_workspace/02_api_contract.md` (không đoán, không dùng `any`/generic cast bừa). Khi response có wrapping (`{ series: [...] }` hay `{ items: [...] }`), unwrap trong hook, component nhận thẳng mảng đã sẵn sàng dùng.

```ts
interface RevenueTimeseriesResponse {
  series: { date: string; revenue: number; orderCount: number }[];
}

function useRevenueTimeseries(from: string, to: string) {
  // fetch, unwrap .series, trả về mảng trực tiếp
}
```

Trước khi build màn hình mới: đọc `_workspace/02_api_contract.md`, nếu endpoint cần chưa có, gửi SendMessage cho `backend-engineer` thay vì tự đoán shape rồi build.

## Chọn loại biểu đồ & màu sắc

Trước khi code bất kỳ chart nào, đọc skill `dataviz` (gọi qua Skill tool nếu chưa load) để lấy nguyên tắc chọn loại biểu đồ, palette màu nhất quán sáng/tối, và cách làm stat tile/legend/tooltip — tránh tự nghĩ màu sắc tùy tiện gây thiếu nhất quán giữa các trang dashboard.

Gợi ý loại biểu đồ theo dữ liệu:
- Doanh thu/đơn hàng theo thời gian → line/area chart
- Top sản phẩm → horizontal bar chart
- Hiệu suất Ads (spend vs GMV) → dual-axis hoặc scatter (ROAS)
- Shop performance (điểm số, tỷ lệ) → stat tile + gauge/progress

## Filter theo ngày & drill-down

Filter khoảng ngày đặt ở layout chung của nhóm route `(dashboard)`, truyền xuống mọi trang con qua URL query params (`?from=...&to=...`) — không dùng state cục bộ riêng từng trang, để filter đồng bộ khi chuyển trang và có thể chia sẻ link.

Period selector (Ngày/Tuần/Tháng) dùng chung query param `granularity=day|week|month`. Trước khi bật lựa chọn một mức cho một chỉ số, kiểm tra `_workspace/00_design_spec.md` (ui-designer đã xác nhận với data-analyst) — nếu chỉ số đó không hỗ trợ mức đang chọn, ẩn/disable nút chọn mức đó thay vì gọi API rồi hiển thị lỗi 400.

Drill-down (vd click vào một ngày trong biểu đồ để xem chi tiết đơn hàng ngày đó) điều hướng bằng route param, không mở modal chứa toàn bộ logic riêng — giữ URL phản ánh đúng trạng thái đang xem.

## Trạng thái loading/error/empty

Mọi hook trả về `{ data, isLoading, error }`. Component luôn xử lý cả 3 trạng thái — không giả định `data` luôn có giá trị hợp lệ ngay khi render lần đầu.
