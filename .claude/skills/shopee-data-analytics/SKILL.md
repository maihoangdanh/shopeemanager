---
name: shopee-data-analytics
description: "Phân tích dữ liệu Shopee đã ingest: tính KPI derived, phát hiện xu hướng/bất thường, dự báo ngắn hạn bằng phương pháp đơn giản. Dùng khi viết/sửa code trong backend/app/analytics/, khi thêm chỉ số phân tích mới, hoặc khi tính dự báo/anomaly cho dashboard Shopee."
---

# Shopee Data Analytics

Phân tích ở đây phục vụ dashboard **vận hành hàng ngày**, không phải nghiên cứu học thuật — ưu tiên phương pháp đơn giản, dễ giải thích cho người dùng cuối, hơn là model phức tạp khó diễn giải.

## KPI derived — công thức chuẩn

- **Tăng trưởng doanh thu**: `(revenue_kỳ_này - revenue_kỳ_trước) / revenue_kỳ_trước`. Kỳ trước mặc định là cùng độ dài ngay trước kỳ đang xem (vd xem 7 ngày gần nhất → so với 7 ngày trước đó).
- **Tỷ lệ hủy/hoàn**: `số đơn CANCELLED hoặc có refund / tổng số đơn trong kỳ`.
- **ROAS**: `gmv_từ_ads / expense_ads` (tính theo `Ads` API — xem `shopee-api-integration` skill).
- **Tỷ trọng doanh thu theo sản phẩm/category**: group theo `item_id`/category, sort giảm dần theo revenue, lấy top N + gộp phần còn lại thành "Khác".

Chỉ tính trên đơn `COMPLETED` khi nói "doanh thu" — đơn `CANCELLED`/`UNPAID` không tính vào doanh thu nhưng có thể tính riêng cho tỷ lệ hủy.

## Phát hiện bất thường (anomaly)

Phương pháp đơn giản, không cần thư viện ML riêng: so sánh giá trị ngày hiện tại với trung bình + độ lệch chuẩn của N ngày gần nhất (vd 14 ngày). Nếu lệch quá `2 * độ lệch chuẩn`, đánh dấu bất thường.

Khi phát hiện bất thường, cố gắng gợi ý nguyên nhân khả dĩ dựa trên dữ liệu sẵn có (không suy đoán ngoài dữ liệu):
- Doanh thu giảm mạnh + tỷ lệ hủy tăng cùng ngày → gợi ý "tỷ lệ hủy tăng bất thường"
- Doanh thu tăng mạnh + có sản phẩm mới nổi bật trong top → gợi ý "đóng góp chính từ SKU X"
- Nếu không tìm được nguyên nhân rõ trong dữ liệu, chỉ báo "bất thường" kèm số liệu, không bịa nguyên nhân.

## Dự báo ngắn hạn (7 ngày)

MVP dùng trung bình trượt có trọng số hoặc hồi quy tuyến tính đơn giản trên chuỗi thời gian doanh thu/đơn hàng — đủ cho mục đích tham khảo xu hướng, không cần ARIMA/Prophet.

**Điều kiện dữ liệu tối thiểu:** cần ít nhất 14 ngày dữ liệu lịch sử để dự báo có ý nghĩa. Nếu ít hơn, trả `insufficientData: true` thay vì đưa ra con số — xem `references` trong agent `data-analyst.md` phần xử lý lỗi.

## Phân giải thời gian: ngày / tuần / tháng

Mỗi chỉ số có ý nghĩa khác nhau tùy độ phân giải thời gian (`granularity`: `day` | `week` | `month`) — không phải chỉ số nào cũng nên cho phép xem cả 3 mức. Thống nhất bảng này với `ui-designer` **trước khi** ui-designer thiết kế period selector, lưu chung vào `_workspace/00b_metrics_granularity.md`.

| Chỉ số | Day | Week | Month |
|--------|-----|------|-------|
| Doanh thu / đơn hàng | Phát hiện biến động từng ngày | Xu hướng trung hạn, so tuần này/tuần trước | Xu hướng dài hạn, so tháng này/tháng trước |
| Tỷ lệ hủy/hoàn | Phát hiện vấn đề vận hành tức thời | Xu hướng | Đánh giá SLA dài hạn |
| ROAS quảng cáo | Điều chỉnh ngân sách hàng ngày | Đơn vị chuẩn để quyết định tăng/giảm ngân sách | Đánh giá ROI dài hạn |
| Top sản phẩm | Phát hiện sản phẩm đang viral | Ranking ổn định để quyết định restock | Đánh giá vòng đời sản phẩm, tính mùa vụ |
| Dự báo (forecast) | Không hiển thị — dao động nhiễu ở mức ngày | Mặc định hiển thị dạng rollup tuần | Chỉ hiển thị khi có ≥60 ngày lịch sử |
| Bất thường (anomaly) | Nơi duy nhất tính thuật toán (xem phần trên) | Hiển thị lại dưới dạng annotation trên điểm bị ảnh hưởng, không tính lại | Tương tự Week |
| Shop health (rating, giao đúng hẹn, điểm phạt) | Snapshot hiện tại, không cần trend | Không bắt buộc | Không bắt buộc |

Quy tắc gộp (aggregation) khi chuyển từ Day sang Week/Month:
- Giá trị tuyệt đối (doanh thu, số đơn, chi phí ads): `SUM` các ngày trong kỳ.
- Tỷ lệ (tỷ lệ hủy, ROAS, rating): `SUM(tử số của kỳ) / SUM(mẫu số của kỳ)` — **không** lấy trung bình cộng của các tỷ lệ ngày lẻ, vì trung bình cộng cho kết quả sai khi số đơn/số click mỗi ngày không đều nhau (ngày ít đơn bị tính trọng số ngang ngày nhiều đơn).
- Tuần tính theo ISO week (bắt đầu Thứ Hai). Tháng gộp theo tháng dương lịch, không phải rolling 30 ngày.

Mỗi endpoint insight trong `_workspace/02b_analytics_contract.md` phải ghi rõ nhận `granularity` giá trị nào — nếu một chỉ số chỉ hỗ trợ `day` (vd anomaly), ghi rõ để `backend-engineer` trả lỗi 400 khi frontend gọi sai mức, thay vì âm thầm trả dữ liệu gộp sai.

## Ranh giới trách nhiệm

Module `backend/app/analytics/` chỉ chứa **hàm tính toán thuần** (nhận DataFrame/query result, trả về dict/DataFrame kết quả) — không import FastAPI, không định nghĩa route. `backend-engineer` là người viết route gọi các hàm này và định dạng response theo `_workspace/02b_analytics_contract.md`. Giữ ranh giới này để hai agent không giẫm code lên nhau.
