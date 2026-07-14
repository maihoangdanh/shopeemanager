# UI Design + Data Analytics — Metrics Granularity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sản xuất `_workspace/00b_metrics_granularity.md` (quyết định chung giữa `data-analyst` và `ui-designer` — chỉ số nào xem được theo Ngày/Tuần/Tháng) và implement các hàm phân tích granularity-aware thuần Python trong `backend/app/analytics/`, cùng phần spec period selector cho `_workspace/00_design_spec.md`.

**Architecture:** Các hàm trong `backend/app/analytics/` nhận `pandas.DataFrame`/`list[dict]` thuần và trả `dict`/`DataFrame` — **không phụ thuộc SQLAlchemy model hay DB thật của Plan 3 (Backend Service)**, nên chạy và test được ngay bây giờ bằng fixture, độc lập với tiến độ backend-engineer. Khi Plan 3 xong, `backend-engineer` chỉ cần truyền DataFrame đọc từ DB vào đúng các hàm này.

**Tech Stack:** Python 3.11, `pandas`, `pytest`

---

## File Structure

```
_workspace/
├── 00b_metrics_granularity.md       # quyết định chung data-analyst + ui-designer
└── 00_design_spec.md                # UI design spec — thêm mục period selector + Overview
backend/
├── requirements.txt                  # thêm pandas
└── app/
    └── analytics/
        ├── __init__.py
        ├── granularity.py            # aggregate_by_granularity() — gộp day/week/month
        ├── kpi.py                    # growth_rate(), compare_periods()
        ├── anomaly.py                # detect_anomalies()
        └── forecast.py               # forecast_revenue()
tests/
└── analytics/
    ├── __init__.py
    ├── test_granularity.py
    ├── test_kpi.py
    ├── test_anomaly.py
    └── test_forecast.py
```

`granularity.py` không phụ thuộc `kpi.py`/`anomaly.py`/`forecast.py` — ba module sau đều dùng chung `aggregate_by_granularity()` nhưng độc lập với nhau, để `data-analyst` có thể phát triển song song từng phần mà không giẫm code.

---

### Task 1: Quyết định chung — `_workspace/00b_metrics_granularity.md`

**Files:**
- Create: `_workspace/00b_metrics_granularity.md`

Đây là bước `data-analyst` và `ui-designer` trao đổi qua SendMessage để chốt trước khi cả hai bên code/thiết kế tiếp — nội dung lấy từ bảng đã thống nhất trong `.claude/skills/shopee-data-analytics/SKILL.md`, cụ thể hóa cho shop Trioderma (ngành hàng dermocosmetics/skincare).

- [ ] **Step 1: Viết file quyết định**

`_workspace/00b_metrics_granularity.md`:
```markdown
# Metrics × Granularity — Quyết định chung (data-analyst + ui-designer)

Thống nhất qua SendMessage ngày 2026-07-14. Áp dụng cho toàn bộ dashboard Trioderma.

## Bảng chỉ số × mức thời gian

| Chỉ số | Day | Week | Month | Aggregation |
|--------|:---:|:----:|:-----:|-------------|
| Doanh thu | ✅ | ✅ | ✅ | SUM |
| Số đơn hoàn thành | ✅ | ✅ | ✅ | SUM |
| Tỷ lệ hủy/hoàn | ✅ | ✅ | ✅ | SUM(hủy)/SUM(tổng đơn) — không lấy trung bình cộng |
| ROAS quảng cáo | ✅ | ✅ | ✅ | SUM(gmv_ads)/SUM(expense_ads) |
| Top sản phẩm | ✅ | ✅ | ✅ | SUM(units_sold), SUM(revenue) theo item_id |
| Dự báo doanh thu 7 ngày | ❌ (ẩn) | ✅ (mặc định) | ✅ (chỉ khi ≥60 ngày lịch sử) | Hồi quy tuyến tính trên chuỗi ngày, hiển thị dạng rollup theo mức đang chọn |
| Bất thường (anomaly) | ✅ (tính toán) | ✅ (chỉ hiển thị annotation, không tính lại) | ✅ (annotation) | mean ± 2×stdev cửa sổ 14 ngày liền trước |
| Shop health (rating, giao đúng hẹn, điểm phạt) | ✅ (snapshot) | ❌ (không cần trend) | ❌ (không cần trend) | Không gộp — luôn hiển thị giá trị hiện tại |

## Quy ước kỹ thuật

- Tuần: ISO week, bắt đầu Thứ Hai, kết thúc Chủ Nhật.
- Tháng: theo tháng dương lịch, không phải rolling 30 ngày.
- API endpoint nào có cột `❌` ở một mức thì `backend-engineer` trả lỗi 400 khi nhận `granularity` đó — `frontend-engineer` ẩn/disable nút chọn mức đó trong period selector.
- Dự báo và anomaly implement trong `backend/app/analytics/forecast.py` và `anomaly.py`, xem test cho hành vi chính xác.

## Việc cần làm tiếp theo (agent liên quan)

- `data-analyst`: implement `backend/app/analytics/{granularity,kpi,anomaly,forecast}.py` theo bảng trên (Task 2–6 trong plan này).
- `ui-designer`: thêm period selector vào `_workspace/00_design_spec.md`, disable đúng mức theo cột ❌ ở trên (Task 7 trong plan này).
```

- [ ] **Step 2: Commit**

```bash
git add _workspace/00b_metrics_granularity.md
git commit -m "docs: agree metrics x granularity support between data-analyst and ui-designer"
```

---

### Task 2: Scaffold `backend/app/analytics/`

**Files:**
- Modify: `backend/requirements.txt`
- Create: `backend/app/analytics/__init__.py`
- Create: `tests/analytics/__init__.py`

- [ ] **Step 1: Thêm pandas vào requirements.txt**

`backend/requirements.txt` (thêm dòng, giữ nguyên các dòng đã có từ Plan 1):
```
requests==2.32.3
python-dotenv==1.0.1
pytest==8.3.3
responses==0.25.3
pandas==2.2.3
```

- [ ] **Step 2: Cài dependency**

Run: `cd backend && pip install -r requirements.txt`
Expected: cài thành công, không lỗi.

- [ ] **Step 3: Tạo package rỗng**

`backend/app/analytics/__init__.py`:
```python
"""Hàm phân tích thuần cho dashboard Shopee — không phụ thuộc DB/FastAPI."""
```

`tests/analytics/__init__.py`:
```python
```

- [ ] **Step 4: Commit**

```bash
git add backend/requirements.txt backend/app/analytics/__init__.py tests/analytics/__init__.py
git commit -m "chore: scaffold analytics package, add pandas dependency"
```

---

### Task 3: `granularity.py` — gộp Day/Week/Month

**Files:**
- Create: `backend/app/analytics/granularity.py`
- Test: `tests/analytics/test_granularity.py`

- [ ] **Step 1: Viết test thất bại**

`tests/analytics/test_granularity.py`:
```python
import pandas as pd
import pytest

from app.analytics.granularity import aggregate_by_granularity

DATES = pd.date_range("2026-06-28", periods=12, freq="D")
REVENUE = [100, 120, 90, 200, 150, 130, 110, 300, 250, 180, 220, 260]
CANCELLED = [2, 3, 1, 4, 2, 3, 1, 5, 4, 2, 3, 4]
TOTAL_ORDERS = [20, 24, 18, 40, 30, 26, 22, 60, 50, 36, 44, 52]


@pytest.fixture
def orders_df() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "created_at": DATES,
            "revenue": REVENUE,
            "cancelled": CANCELLED,
            "total_orders": TOTAL_ORDERS,
        }
    )


def test_invalid_granularity_raises(orders_df):
    with pytest.raises(ValueError, match="granularity"):
        aggregate_by_granularity(orders_df, "created_at", "year", sum_cols=["revenue"])


def test_aggregate_by_day_is_passthrough_count(orders_df):
    result = aggregate_by_granularity(orders_df, "created_at", "day", sum_cols=["revenue"])
    assert len(result) == 12
    assert result.loc[result["period"] == "2026-06-28", "revenue"].iloc[0] == 100


def test_aggregate_by_week_sums_and_computes_ratio(orders_df):
    result = aggregate_by_granularity(
        orders_df,
        "created_at",
        "week",
        sum_cols=["revenue"],
        ratio_cols={"cancel_rate": ("cancelled", "total_orders")},
    )

    rows = result.set_index("period")
    assert rows.loc["2026-06-22", "revenue"] == 100
    assert rows.loc["2026-06-22", "cancel_rate"] == pytest.approx(0.1)
    assert rows.loc["2026-06-29", "revenue"] == 1100
    assert rows.loc["2026-06-29", "cancel_rate"] == pytest.approx(19 / 220)
    assert rows.loc["2026-07-06", "revenue"] == 910
    assert rows.loc["2026-07-06", "cancel_rate"] == pytest.approx(13 / 182)


def test_aggregate_by_month_sums_and_computes_ratio(orders_df):
    result = aggregate_by_granularity(
        orders_df,
        "created_at",
        "month",
        sum_cols=["revenue"],
        ratio_cols={"cancel_rate": ("cancelled", "total_orders")},
    )

    rows = result.set_index("period")
    assert rows.loc["2026-06-01", "revenue"] == 310
    assert rows.loc["2026-06-01", "cancel_rate"] == pytest.approx(6 / 62)
    assert rows.loc["2026-07-01", "revenue"] == 1800
    assert rows.loc["2026-07-01", "cancel_rate"] == pytest.approx(28 / 360)
```

Các giá trị kỳ vọng (1100, 910, 19/220, 13/182, 310, 1800, 6/62, 28/360...) đã được tính trước bằng pandas trên đúng bộ dữ liệu `REVENUE`/`CANCELLED`/`TOTAL_ORDERS` này — không phải số đoán.

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest ../tests/analytics/test_granularity.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'app.analytics.granularity'`

- [ ] **Step 3: Viết implementation**

`backend/app/analytics/granularity.py`:
```python
import pandas as pd


def aggregate_by_granularity(
    df: pd.DataFrame,
    date_col: str,
    granularity: str,
    sum_cols: list[str] | None = None,
    ratio_cols: dict[str, tuple[str, str]] | None = None,
) -> pd.DataFrame:
    """Gộp df theo granularity (day/week/month).

    sum_cols: cột cộng dồn trực tiếp (doanh thu, số đơn, chi phí ads).
    ratio_cols: {"cancel_rate": ("cancelled", "total_orders")} -> gộp bằng
    SUM(tử số của kỳ) / SUM(mẫu số của kỳ), không lấy trung bình cộng các
    tỷ lệ ngày lẻ (sai khi số đơn mỗi ngày không đều nhau).
    """
    if granularity not in ("day", "week", "month"):
        raise ValueError(f"granularity không hợp lệ: {granularity!r} (chỉ nhận day/week/month)")

    working = df.copy()
    working[date_col] = pd.to_datetime(working[date_col])

    if granularity == "day":
        period = working[date_col].dt.date.astype(str)
    elif granularity == "week":
        # W-SUN: tuần kết thúc Chủ Nhật => tuần bắt đầu Thứ Hai (ISO week)
        period = working[date_col].dt.to_period("W-SUN").apply(lambda p: p.start_time.date().isoformat())
    else:
        period = working[date_col].dt.to_period("M").apply(lambda p: p.start_time.date().isoformat())

    working["period"] = period
    result = pd.DataFrame({"period": sorted(working["period"].unique())}).set_index("period")

    for col in sum_cols or []:
        result[col] = working.groupby("period")[col].sum()

    for out_col, (numerator_col, denominator_col) in (ratio_cols or {}).items():
        grouped = working.groupby("period")[[numerator_col, denominator_col]].sum()
        result[out_col] = grouped[numerator_col] / grouped[denominator_col]

    return result.reset_index()
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest ../tests/analytics/test_granularity.py -v`
Expected: `4 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/app/analytics/granularity.py tests/analytics/test_granularity.py
git commit -m "feat: aggregate metrics by day/week/month with sum and ratio rules"
```

---

### Task 4: `kpi.py` — so sánh kỳ trước/kỳ này

**Files:**
- Create: `backend/app/analytics/kpi.py`
- Test: `tests/analytics/test_kpi.py`

- [ ] **Step 1: Viết test thất bại**

`tests/analytics/test_kpi.py`:
```python
import pandas as pd
import pytest

from app.analytics.kpi import compare_periods, growth_rate


def test_growth_rate_positive():
    assert growth_rate(current_value=5000, previous_value=4000) == pytest.approx(0.25)


def test_growth_rate_negative():
    assert growth_rate(current_value=3000, previous_value=4000) == pytest.approx(-0.25)


def test_growth_rate_previous_zero_returns_none():
    assert growth_rate(current_value=100, previous_value=0) is None


def test_compare_periods_sums_and_computes_growth():
    current = pd.DataFrame({"revenue": [500, 700, 800]})  # sum 2000
    previous = pd.DataFrame({"revenue": [400, 600]})  # sum 1000

    result = compare_periods(current, previous, "revenue")

    assert result == {"current": 2000.0, "previous": 1000.0, "growthRate": pytest.approx(1.0)}
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest ../tests/analytics/test_kpi.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'app.analytics.kpi'`

- [ ] **Step 3: Viết implementation**

`backend/app/analytics/kpi.py`:
```python
import pandas as pd


def growth_rate(current_value: float, previous_value: float) -> float | None:
    if previous_value == 0:
        return None
    return (current_value - previous_value) / previous_value


def compare_periods(current: pd.DataFrame, previous: pd.DataFrame, value_col: str) -> dict:
    current_total = float(current[value_col].sum())
    previous_total = float(previous[value_col].sum())
    return {
        "current": current_total,
        "previous": previous_total,
        "growthRate": growth_rate(current_total, previous_total),
    }
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest ../tests/analytics/test_kpi.py -v`
Expected: `4 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/app/analytics/kpi.py tests/analytics/test_kpi.py
git commit -m "feat: add period-over-period growth comparison"
```

---

### Task 5: `anomaly.py` — phát hiện bất thường (chỉ mức Day)

**Files:**
- Create: `backend/app/analytics/anomaly.py`
- Test: `tests/analytics/test_anomaly.py`

- [ ] **Step 1: Viết test thất bại**

`tests/analytics/test_anomaly.py`:
```python
from app.analytics.anomaly import detect_anomalies

# 14 ngày lịch sử dao động đều quanh mean=1000 (900/1100 xen kẽ) => stdev=100.0 chính xác
HISTORY = [900, 1100, 900, 1100, 900, 1100, 900, 1100, 900, 1100, 900, 1100, 900, 1100]


def _daily_values(values: list[int]) -> list[dict]:
    return [{"date": f"2026-06-{15 + i:02d}", "value": v} for i, v in enumerate(values)]


def test_first_window_days_are_never_flagged():
    daily_values = _daily_values(HISTORY)
    results = detect_anomalies(daily_values, window=14, threshold_multiplier=2.0)

    assert len(results) == 14
    assert all(item["isAnomaly"] is False for item in results)


def test_value_within_threshold_is_not_anomaly():
    daily_values = _daily_values(HISTORY + [1050])
    results = detect_anomalies(daily_values, window=14, threshold_multiplier=2.0)

    last = results[-1]
    assert last["value"] == 1050
    assert last["isAnomaly"] is False
    assert last["reason"] is None


def test_value_beyond_threshold_is_anomaly_with_reason():
    daily_values = _daily_values(HISTORY + [2000])
    results = detect_anomalies(daily_values, window=14, threshold_multiplier=2.0)

    last = results[-1]
    assert last["value"] == 2000
    assert last["isAnomaly"] is True
    assert "1000" in last["reason"]
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest ../tests/analytics/test_anomaly.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'app.analytics.anomaly'`

- [ ] **Step 3: Viết implementation**

`backend/app/analytics/anomaly.py`:
```python
import statistics


def detect_anomalies(
    daily_values: list[dict],
    window: int = 14,
    threshold_multiplier: float = 2.0,
) -> list[dict]:
    """Phát hiện bất thường ở mức Day: so sánh mỗi ngày với mean/stdev của
    `window` ngày liền trước. Chỉ tính toán ở Day — Week/Month hiển thị lại
    annotation dựa trên kết quả này, không gọi hàm này lần nữa ở mức khác.
    """
    results: list[dict] = []

    for i, item in enumerate(daily_values):
        if i < window:
            results.append({**item, "isAnomaly": False, "reason": None})
            continue

        history = [daily_values[j]["value"] for j in range(i - window, i)]
        mean = statistics.mean(history)
        stdev = statistics.pstdev(history)
        value = item["value"]
        diff = abs(value - mean)
        is_anomaly = stdev > 0 and diff > threshold_multiplier * stdev

        reason = None
        if is_anomaly:
            reason = f"Lệch {diff:.0f} so với trung bình {window} ngày ({mean:.0f})"

        results.append({**item, "isAnomaly": is_anomaly, "reason": reason})

    return results
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest ../tests/analytics/test_anomaly.py -v`
Expected: `3 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/app/analytics/anomaly.py tests/analytics/test_anomaly.py
git commit -m "feat: detect daily anomalies via rolling mean/stdev"
```

---

### Task 6: `forecast.py` — dự báo 7 ngày

**Files:**
- Create: `backend/app/analytics/forecast.py`
- Test: `tests/analytics/test_forecast.py`

- [ ] **Step 1: Viết test thất bại**

`tests/analytics/test_forecast.py`:
```python
from datetime import date, timedelta

from app.analytics.forecast import forecast_revenue

# Xu hướng tuyến tính hoàn hảo: value = 1000 + 50*i, i=0..13 => slope=50, intercept=1000
LINEAR_HISTORY = [
    {"date": (date(2026, 6, 25) + timedelta(days=i)).isoformat(), "value": 1000 + 50 * i}
    for i in range(14)
]


def test_insufficient_data_when_fewer_than_14_days():
    short_history = [{"date": "2026-07-01", "value": 1000}, {"date": "2026-07-02", "value": 1050}]

    result = forecast_revenue(short_history, horizon_days=7)

    assert result == {"insufficientData": True, "forecast": []}


def test_forecast_extends_linear_trend():
    result = forecast_revenue(LINEAR_HISTORY, horizon_days=7)

    assert result["insufficientData"] is False
    assert result["forecast"] == [
        {"date": "2026-07-09", "value": 1700.0},
        {"date": "2026-07-10", "value": 1750.0},
        {"date": "2026-07-11", "value": 1800.0},
        {"date": "2026-07-12", "value": 1850.0},
        {"date": "2026-07-13", "value": 1900.0},
        {"date": "2026-07-14", "value": 1950.0},
        {"date": "2026-07-15", "value": 2000.0},
    ]
```

`LINEAR_HISTORY` tạo 14 ngày liên tiếp từ 2026-06-25 đến 2026-07-08 bằng `date`/`timedelta` (không dùng f-string ghép số tay — dễ lỗi thiếu số 0 khi ngày < 10, vd "2026-07-1" không phải ISO date hợp lệ). Giá trị forecast kỳ vọng (1700.0 → 2000.0, bước 50) đã tính trước bằng least-squares thật trên đúng dữ liệu này.

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest ../tests/analytics/test_forecast.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'app.analytics.forecast'`

- [ ] **Step 3: Viết implementation**

`backend/app/analytics/forecast.py`:
```python
from datetime import date, timedelta

MIN_HISTORY_DAYS = 14


def forecast_revenue(daily_values: list[dict], horizon_days: int = 7) -> dict:
    """Dự báo tuyến tính đơn giản (least squares) cho `horizon_days` ngày tới.

    Cần tối thiểu MIN_HISTORY_DAYS ngày lịch sử — nếu không đủ, trả
    insufficientData=True thay vì đưa ra con số không đáng tin.
    """
    if len(daily_values) < MIN_HISTORY_DAYS:
        return {"insufficientData": True, "forecast": []}

    n = len(daily_values)
    xs = list(range(n))
    ys = [item["value"] for item in daily_values]

    x_mean = sum(xs) / n
    y_mean = sum(ys) / n
    numerator = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys))
    denominator = sum((x - x_mean) ** 2 for x in xs)
    slope = numerator / denominator if denominator else 0.0
    intercept = y_mean - slope * x_mean

    last_date = date.fromisoformat(daily_values[-1]["date"])
    forecast = []
    for step in range(1, horizon_days + 1):
        x = n - 1 + step
        predicted = slope * x + intercept
        forecast_date = last_date + timedelta(days=step)
        forecast.append({"date": forecast_date.isoformat(), "value": round(max(predicted, 0.0), 2)})

    return {"insufficientData": False, "forecast": forecast}
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest ../tests/analytics/test_forecast.py -v`
Expected: `2 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/app/analytics/forecast.py tests/analytics/test_forecast.py
git commit -m "feat: forecast 7-day revenue trend via linear regression"
```

---

### Task 7: UI Design — period selector cho Overview

**Files:**
- Modify: `_workspace/00_design_spec.md`

Nếu `_workspace/00_design_spec.md` từ `ui-designer` chưa tồn tại (Plan 5 UI Design chưa chạy), tạo file mới với đúng nội dung dưới đây làm mục đầu tiên. Nếu đã tồn tại, thêm mục "Period Selector" và "Overview" vào cuối file.

- [ ] **Step 1: Viết spec period selector + Overview**

Thêm vào `_workspace/00_design_spec.md`:
```markdown
## Period Selector (component dùng chung)

**Vị trí:** cạnh filter bar (khoảng ngày), góc phải trên mọi trang trong `(dashboard)`.

**Hành vi:** 3 nút "Ngày / Tuần / Tháng", chỉ 1 nút active tại một thời điểm. Đổi `granularity` trong URL query param, không dùng state cục bộ (đồng bộ khi refresh/chia sẻ link).

**Disable theo chỉ số:** trên trang Overview, nút "Ngày" tự động disable cho khối "Dự báo doanh thu 7 ngày" (theo `_workspace/00b_metrics_granularity.md` — dự báo không hiển thị ở mức Ngày), các khối còn lại (Doanh thu, Đơn hàng, Tỷ lệ hủy, ROAS) luôn cho chọn cả 3 mức.

## Overview

**Mục đích:** Tình hình chung hôm nay/tuần này/tháng này thế nào so với kỳ trước — người xem chọn mức thời gian phù hợp với quyết định họ đang cần đưa ra.

**Bố cục (trên → dưới):**
1. Filter bar (khoảng ngày) + Period selector — góc trên
2. Stat tile row (4 ô): Doanh thu, Đơn hàng, Tỷ lệ hủy/hoàn, ROAS — mỗi ô hiển thị giá trị theo `granularity` đang chọn + delta so với kỳ trước cùng độ dài (nhãn đổi theo mức: "so với hôm qua" / "so với tuần trước" / "so với tháng trước")
3. Chart doanh thu & đơn hàng theo thời gian — trục X đổi theo `granularity` (điểm/ngày, điểm/tuần, điểm/tháng); nếu có ngày bất thường trong khoảng đang xem, đánh dấu bằng chấm đỏ + tooltip lý do (lấy từ `anomaly.py`, không tính lại ở mức Tuần/Tháng — chỉ đánh dấu annotation)
4. Khối "Dự báo doanh thu 7 ngày" — chỉ hiện khi `granularity` là Tuần hoặc Tháng; nếu `insufficientData: true`, hiển thị "Cần thêm dữ liệu lịch sử để hiển thị dự báo" thay vì biểu đồ trống

**Tương tác:** đổi period selector re-fetch toàn bộ 3 khối trên cùng lúc, giữ nguyên khoảng ngày đã chọn ở filter bar.

**Responsive:** dưới 768px, period selector chuyển thành dropdown thay vì 3 nút ngang hàng; stat tile row stack thành lưới 2×2.
```

- [ ] **Step 2: Commit**

```bash
git add _workspace/00_design_spec.md
git commit -m "docs: add period selector and Overview design spec"
```

---

### Task 8: Chạy toàn bộ test suite của plan này

**Files:** (không tạo file mới — bước xác nhận)

- [ ] **Step 1: Chạy toàn bộ test analytics**

Run: `cd backend && pytest ../tests/analytics/ -v`
Expected: `13 passed` (4 granularity + 4 kpi + 3 anomaly + 2 forecast)

- [ ] **Step 2: Chạy cùng lúc với test Plan 1 (không phá vỡ nhau)**

Run: `cd backend && pytest tests/ ../tests/analytics/ -v`
Expected: `27 passed` (14 từ Plan 1 shopee_client + 13 từ plan này)

---

## Self-Review

**Spec coverage** (đối chiếu bảng "Phân giải thời gian" trong `.claude/skills/shopee-data-analytics/SKILL.md`):
- Quyết định chung chỉ số × granularity → Task 1 ✓
- Aggregation SUM cho giá trị tuyệt đối, SUM(tử)/SUM(mẫu) cho tỷ lệ → Task 3 ✓
- So sánh kỳ trước/kỳ này (growth) → Task 4 ✓
- Anomaly chỉ tính ở Day → Task 5 ✓
- Forecast ẩn ở Day, cần ≥14 ngày → Task 6 ✓ (ngưỡng 60 ngày cho Month forecast trong bảng Task 1 là quyết định UI ẩn/hiện khối, không phải logic tính toán — `forecast_revenue()` chỉ cần ≥14 ngày để chạy, việc chỉ hiển thị ở Tuần/Tháng và điều kiện 60 ngày cho Month do `ui-designer`/`frontend-engineer` áp dụng khi gọi API, không cần thêm logic trong hàm)
- Period selector UI + disable đúng chỉ số → Task 7 ✓

**Placeholder scan:** không còn `TBD`/`TODO` trong step nào — mọi code block chạy được thật, mọi giá trị test đã tính trước bằng pandas/statistics thật (xem phần đầu mỗi task).

**Type consistency:** `aggregate_by_granularity(df, date_col, granularity, sum_cols, ratio_cols)` giữ nguyên signature xuyên suốt Task 3; `daily_values: list[dict]` với key `date`/`value` dùng nhất quán giữa `anomaly.py` (Task 5) và `forecast.py` (Task 6).

---

## Lộ trình tiếp theo

| Plan | Phụ thuộc | Còn thiếu |
|------|-----------|-----------|
| **Plan 3: Backend Service** | Plan 1 | Khi xong, `backend-engineer` viết route đọc DB → gọi các hàm trong `backend/app/analytics/` (đã có sẵn từ plan này) → trả response theo `granularity` param, cập nhật `_workspace/02b_analytics_contract.md` với endpoint thật |
| **Plan 5: UI Design (đầy đủ)** | Không phụ thuộc | Task 7 ở trên mới cover Overview — còn Orders/Products/Ads/Shop Performance chưa thiết kế |
| **Plan 6: Frontend Dashboard** | Plan 3, Plan 5 | Wire period selector thật vào `granularity` query param, gọi API thật thay vì fixture |
