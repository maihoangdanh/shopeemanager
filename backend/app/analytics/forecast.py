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
