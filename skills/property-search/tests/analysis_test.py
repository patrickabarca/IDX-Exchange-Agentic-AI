import pandas as pd
import pytest
from scripts.market_analysis import get_inventory_comparison


# Test valid city
def test_valid_city():
    df = get_inventory_comparison("Pasadena")

    assert len(df) == 1
    assert df["active_count"].iloc[0] > 0
    assert df["sold_count"].iloc[0] > 0


# Test invalid city
def test_invalid_city():
    df = get_inventory_comparison("InvalidCity")

    assert df["active_count"].iloc[0] == 0
    assert df["sold_count"].iloc[0] == 0


# Test average monthly sales calculation
def test_avg_monthly_sales():
    df = get_inventory_comparison("Pasadena", 12)

    expected = df["sold_count"].iloc[0] / 12

    assert df["avg_monthly_sales"].iloc[0] == pytest.approx(expected)


# Test months of inventory calculation
def test_months_of_inventory():
    df = get_inventory_comparison("Pasadena")

    expected = (
        df["active_count"].iloc[0] /
        df["avg_monthly_sales"].iloc[0]
    )

    assert df["months_of_inventory"].iloc[0] == pytest.approx(expected)


# Test division by zero
def test_zero_sales():
    df = get_inventory_comparison("InvalidCity")

    assert pd.isna(df["months_of_inventory"].iloc[0])


# Test different time periods
def test_time_periods():
    df6 = get_inventory_comparison("Pasadena", 6)
    df12 = get_inventory_comparison("Pasadena", 12)
    df24 = get_inventory_comparison("Pasadena", 24)

    assert df6["sold_count"].iloc[0] <= df12["sold_count"].iloc[0]
    assert df12["sold_count"].iloc[0] <= df24["sold_count"].iloc[0]


# Test required output columns
def test_output_columns():
    df = get_inventory_comparison("Pasadena")

    columns = [
        "active_count",
        "sold_count",
        "city",
        "avg_monthly_sales",
        "months_of_inventory"
    ]

    for col in columns:
        assert col in df.columns