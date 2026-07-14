---
name: qa-boundary-check
description: "Xác thực ranh giới tích hợp giữa Shopee API, DB schema, FastAPI response, và Next.js type/hook bằng cách đọc đồng thời cả hai phía. Dùng ngay sau khi một module (shopee_client, endpoint backend, hoặc màn hình frontend) báo hoàn thành — không đợi đến cuối dự án."
---

# QA Boundary Check — Xác thực tích hợp

Bug ranh giới là loại lỗi phổ biến nhất trong hệ thống nhiều tầng: mỗi phía "đúng" khi xét riêng lẻ nhưng hợp đồng sai tại điểm kết nối, và compiler/build pass không bắt được vì type generic/cast che giấu sự khác biệt.

## Nguyên tắc: đọc cả hai bên cùng lúc, không suy luận

| Ranh giới | Bên trái (Producer) | Bên phải (Consumer) |
|-----------|----------------------|------------------------|
| Shopee API → DB | `_workspace/01_shopee_schemas.md` + `shopee_client/*.py` | `backend/app/models.py` |
| DB → hàm phân tích | `backend/app/models.py` | `backend/app/analytics/*.py` |
| Hàm phân tích → FastAPI response | `_workspace/02b_analytics_contract.md` + `backend/app/analytics/*.py` | `backend/app/routers/*.py` |
| DB/ingestion → FastAPI response | `backend/app/routers/*.py` (response thực tế trả về) | `_workspace/02_api_contract.md` |
| FastAPI response → Next.js hook | `_workspace/02_api_contract.md` | `frontend/app/**/hooks/*.ts` |
| Design spec → implementation | `_workspace/00_design_spec.md` | Trang thực tế trong `frontend/app/` |
| Metrics granularity → API/UI | `_workspace/00b_metrics_granularity.md` | `granularity` param trong route backend + period selector frontend |

Mở cả hai file/nguồn, đối chiếu field-by-field. Không đánh giá "endpoint có tồn tại" là đủ — phải trả lời "response thật của endpoint này có khớp type mà hook khai báo không".

## Checklist bắt buộc

- [ ] Shape response mỗi endpoint FastAPI khớp chính xác type generic trong hook gọi nó
- [ ] Response có wrapping (`{ items: [...] }`, `{ series: [...] }`) được unwrap đúng trong hook
- [ ] snake_case (Shopee/DB) → camelCase (API response) áp dụng nhất quán, không sót field
- [ ] Field optional/nullable ở Shopee API được model đúng là nullable trong DB và optional trong type frontend
- [ ] Mọi endpoint trong contract doc có hook gọi nó thật sự (không có endpoint "mồ côi" không ai dùng)
- [ ] Mọi hook gọi đúng path endpoint có thật (không gõ nhầm path)
- [ ] Giá trị tiền tệ/số lượng dùng cùng đơn vị xuyên suốt Shopee API → DB → API response → hiển thị frontend (vd Shopee trả tiền dạng đã nhân 100000 ở một số field — kiểm tra kỹ trước khi hiển thị)
- [ ] Mọi insight trong `_workspace/02b_analytics_contract.md` (data-analyst) được backend-engineer expose thành route thật, không bị bỏ sót
- [ ] `insufficientData: true` từ hàm phân tích được xử lý riêng ở frontend, không hiển thị như số liệu bình thường (0, null gây hiểu lầm)
- [ ] Mức `granularity` (`day`/`week`/`month`) frontend cho phép chọn khớp đúng với `_workspace/00b_metrics_granularity.md` cho từng chỉ số — không có mức nào lệch giữa 2 phía

## Chạy incremental, không dồn về cuối

Chạy ngay sau khi một agent báo "hoàn thành module X" — không gom lại chờ cả 3 agent xong hết. Bug phát hiện càng sớm càng rẻ để sửa, và lệch ranh giới ban đầu (vd sai tên field trong schema doc) sẽ lan sang mọi module dùng sau nó nếu không bắt kịp thời.

## Báo cáo phát hiện

Khi tìm thấy lệch, gửi tin nhắn cho **cả hai** agent ở hai đầu ranh giới, kèm:
- File:dòng cụ thể ở cả hai phía
- Giá trị thực tế vs giá trị kỳ vọng
- Đề xuất sửa (không tự sửa code của agent khác)
