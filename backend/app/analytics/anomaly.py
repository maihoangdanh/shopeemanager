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
