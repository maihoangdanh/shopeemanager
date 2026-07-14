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
