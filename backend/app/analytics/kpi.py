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
