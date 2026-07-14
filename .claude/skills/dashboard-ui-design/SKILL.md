---
name: dashboard-ui-design
description: "Thiết kế design system và wireframe cho dashboard phân tích Shopee: bảng màu, typography, layout từng màn hình, spec component (filter bar, chart container, stat tile). Dùng khi thiết kế màn hình mới, chuẩn hóa UI, hoặc viết _workspace/00_design_spec.md."
---

# Dashboard UI Design

Thiết kế dashboard phân tích khác thiết kế landing page: ưu tiên **quét nhanh số liệu** và **so sánh**, không phải thuyết phục/chuyển đổi. Mật độ thông tin cao nhưng vẫn phải phân cấp rõ ràng — không phải mọi số liệu quan trọng như nhau.

## Design system

Với màu sắc/biểu đồ cụ thể, gọi skill `dataviz` (Skill tool) — đó là nguồn quy chuẩn cho palette, contrast sáng/tối, và cách vẽ chart/stat tile/legend đúng chuẩn. Skill này chỉ định nghĩa phần **bố cục và cấu trúc trang**, không lặp lại quy tắc màu sắc.

Nguyên tắc bố cục chung:
- Filter bar (khoảng ngày) cố định ở đầu mọi trang trong nhóm `(dashboard)` — không lặp lại UI filter riêng từng trang.
- Stat tile (số liệu tổng quan) đặt ngay dưới filter bar, đọc được trong 3 giây không cần cuộn.
- Biểu đồ chi tiết/bảng dữ liệu bên dưới stat tile, theo thứ tự quan trọng giảm dần từ trên xuống.

## Cấu trúc mô tả từng màn hình trong design spec

```markdown
## {Tên màn hình}

**Mục đích:** {Người xem cần trả lời câu hỏi gì khi mở trang này}

**Bố cục (trên → dưới):**
1. {Vùng 1} — {component} — hiển thị {field/số liệu nào}
2. {Vùng 2} — ...

**Tương tác:** {filter/drill-down nào áp dụng ở trang này}

**Responsive:** {hành vi khi thu hẹp màn hình — vd stack cột thành hàng}
```

## 5 màn hình chuẩn của dự án

| Màn hình | Câu hỏi chính người xem cần trả lời |
|----------|--------------------------------------|
| Overview | Tình hình chung hôm nay/tuần này thế nào so với trước? |
| Orders | Đơn hàng đang ở trạng thái gì, xu hướng doanh thu ra sao? |
| Products | Sản phẩm nào bán chạy/chậm, tồn kho thế nào? |
| Ads | Quảng cáo nào hiệu quả (ROAS), có nên tăng/giảm ngân sách? |
| Shop Performance | Shop có đang bị penalty/tỷ lệ hủy cao không? |

## Component dùng chung cần đặc tả

- **Filter bar**: chọn khoảng ngày (preset: hôm nay/7 ngày/30 ngày/tùy chỉnh).
- **Period selector**: chuyển đổi Ngày/Tuần/Tháng, đặt cạnh filter bar. Không phải chỉ số nào cũng đổi được cả 3 mức — đọc `_workspace/00b_metrics_granularity.md` (thống nhất cùng `data-analyst`) trước khi thiết kế, **ẩn hoặc disable** mức không được hỗ trợ cho từng chỉ số thay vì hiển thị dữ liệu gộp sai.
- **Stat tile**: giá trị chính + delta so với kỳ trước (tăng/giảm, màu theo dataviz skill). Nhãn "so với kỳ trước" phải đổi theo granularity đang chọn (vd "so với hôm qua" ở mức Ngày, "so với tuần trước" ở mức Tuần).
- **Chart container**: có tiêu đề, legend, trạng thái loading/error/empty nhất quán mọi biểu đồ.
- **Data table**: có sort, phân trang nếu danh sách dài (vd danh sách sản phẩm).

## Trạng thái insufficientData

Khi `data-analyst` đánh dấu một chỉ số là `insufficientData: true` (chưa đủ dữ liệu lịch sử), thiết kế cách hiển thị riêng — không vẽ biểu đồ trống hay số 0 gây hiểu lầm, hiển thị thông báo ngắn kiểu "Cần thêm N ngày dữ liệu để hiển thị dự báo".
