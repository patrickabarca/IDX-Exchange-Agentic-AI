# Market trend analysis engine

import pandas as pd
import mysql.connector
from sqlalchemy import create_engine, URL
import os
from dotenv import load_dotenv
import sys
import json

load_dotenv(
    "/Users/crack/Documents/IDX-Agentic-AI/IDX-Exchange-Agentic-AI/skills/property-search/.env",
    override=True
)

engine = create_engine(URL.create(
    drivername="mysql+mysqlconnector",
    username=os.getenv("MYSQL_USER"),
    password=os.getenv("MYSQL_PASSWORD"),
    host=os.getenv("MYSQL_HOST"),
    database=os.getenv("MYSQL_DATABASE")
))
print("User:", os.getenv("MYSQL_USER"), file=sys.stderr)
print("Host:", os.getenv("MYSQL_HOST"), file=sys.stderr)
print("Database:", os.getenv("MYSQL_DATABASE"), file=sys.stderr)
print("Password loaded:", bool(os.getenv("MYSQL_PASSWORD")), file=sys.stderr)
# Monthly price trends for a city
def get_price_trend(city: str, months: int = 24):
    query = """
        SELECT
            DATE_FORMAT(CloseDate, "%Y-%m") AS month,
            COUNT(*) AS sales,
            ROUND(AVG(ClosePrice), 0) AS avg_price,
            ROUND(AVG(DaysOnMarket), 1) AS avg_dom,
            ROUND(AVG(
                CASE WHEN LivingArea > 0
                THEN ClosePrice / LivingArea END
            ), 0) AS avg_price_per_sqft
        FROM california_sold
        WHERE City = %s
            AND PropertyType = "Residential"
            AND CloseDate >= DATE_SUB(CURDATE(), INTERVAL %s MONTH)
        GROUP BY DATE_FORMAT(CloseDate, "%Y-%m")
        ORDER BY month
    """

    df = pd.read_sql(query, engine, params=(city, months))

    # Account for missing months in historical data
    df["month"] = pd.to_datetime(df["month"])
    df = df.set_index("month").asfreq("MS")

    # Month-over-month price change
    df["price_change_pct"] = (
        df["avg_price"].pct_change(fill_method=None) * 100
    ).round(2)

    # Month-over-month price per square foot change
    df["sqft_change_pct"] = (
        df["avg_price_per_sqft"].pct_change(fill_method=None) * 100
    ).round(2)

    # Year-over-year price change
    df["yoy_price_change_pct"] = (
        df["avg_price"].pct_change(periods=12, fill_method=None) * 100
    ).round(2)

    # Year-over-year price per square foot change
    df["yoy_sqft_change_pct"] = (
        df["avg_price_per_sqft"].pct_change(periods=12, fill_method=None) * 100
    ).round(2)

    # Restore original month format
    df = df.reset_index()
    df["month"] = df["month"].dt.strftime("%Y-%m")

    return df

def get_inventory_comparison(city: str, months: int = 12):

    # Get the current number of active listings
    active_query = """
        SELECT COUNT(*) AS active_count
        FROM rets_property
        WHERE L_City = %s
            AND L_Status = 'Active'
    """

    # Get the number of properties sold within the specified period
    sold_query = """
        SELECT COUNT(*) AS sold_count
        FROM california_sold
        WHERE City = %s
            AND PropertyType = 'Residential'
            AND CloseDate >= DATE_SUB(CURDATE(), INTERVAL %s MONTH)
    """

    # Execute both queries
    active = pd.read_sql(active_query, engine, params=(city,))
    sold = pd.read_sql(sold_query, engine, params=(city, months))

    # Combine the results
    df = pd.concat([active, sold], axis=1)
    df["city"] = city

    # Calculate average monthly sales
    df["avg_monthly_sales"] = df["sold_count"] / months

    # Calculate how many months current inventory could last
    df["months_of_inventory"] = (
        df["active_count"] /
        df["avg_monthly_sales"].replace(0, float("nan"))
    )

    return df

if __name__ == "__main__":

    # Receive arguments from run.ts
    function = sys.argv[1]
    city = sys.argv[2]

    # Determine which analysis function to execute
    if function == "inventory":
        df = get_inventory_comparison(city)

    elif function == "trend":
        df = get_price_trend(city)

    else:
        raise ValueError("Invalid market analysis function")

    # Return results as JSON to run.ts
    print(df.to_json(orient="records"))