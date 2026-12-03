import "dotenv/config";
import mysql from "mysql2/promise";
import { query as dbQuery } from "./db.js";
import { parsePropertyQuery } from "./parser.js";


export async function searchActiveListings(filters: PropertyFilters, page = 1,
  limit = 10) {
  const offset = (page - 1) * limit;
  let sql = `
    SELECT
      L_ListingID, L_DisplayId, L_Address, L_City, L_Zip,
      L_SystemPrice AS price, L_Keyword2 AS beds, LM_Dec_3 AS baths,
      LM_Int2_3 AS sqft, L_Type_ AS type, L_Status AS status,
      LMD_MP_Latitude AS lat, LMD_MP_Longitude AS lng,
      YearBuilt, AssociationFee, DaysOnMarket,
      PoolPrivateYN, ViewYN, FireplaceYN, PhotoCount,
      LA1_UserFirstName, LA1_UserLastName, LO1_OrganizationName
      FROM rets_property WHERE L_Status = "Active"
    `;
    const params: any[] = [];
    
    if (filters.city) { sql += " AND L_City = ?";
      params.push(filters.city); }
    if (filters.maxPrice) { sql += " AND L_SystemPrice <= ?";
      params.push(filters.maxPrice); }
    if (filters.beds) { sql += " AND L_Keyword2 >= ?";
      params.push(filters.beds); }
    if (filters.baths) { sql += " AND LM_Dec_3 >= ?";
      params.push(filters.baths); }

    if (filters.sqft) { sql += " AND LM_Int2_3 >= ?";
      params.push(filters.sqft); }
    if (filters.type) { sql += " AND L_Type_ = ?";
      params.push(filters.type); }
    if (filters.pool) { sql += " AND PoolPrivateYN = ?";
      params.push(filters.pool); }
    if (filters.hasView) { sql += " AND ViewYN = ?";
      params.push(filters.hasView); }

      sql += " ORDER BY L_SystemPrice ASC LIMIT ? OFFSET ?";
      params.push(limit, offset);

      console.error("SQL:", sql);
      console.error("Params:", params);
      return dbQuery<ListingRow>(sql, params);
    }

export async function getSoldComps(city: string, months = 12) {
  const sql = `
    SELECT
      ListingKey, UnparsedAddress, City, CloseDate, ClosePrice,
      OriginalListPrice, ListPrice, DaysOnMarket,
      BedroomsTotal, BathroomsTotalInteger, LivingArea,
      PropertyType, PropertySubType, YearBuilt,
      ListAgentFullName, ListOfficeName, BuyerOfficeName
    FROM california_sold
    WHERE City = ?
      AND CloseDate >= DATE_SUB(CURDATE(), INTERVAL ? MONTH)
      AND PropertyType = "Residential"
    ORDER BY CloseDate DESC
    LIMIT 50
    `;
    return dbQuery<SoldRow>(sql, [city, months]);
}
// market overview query function
export async function getMarketOverview() {
  const sql = `
    SELECT
      City,
      COUNT(*) AS sold_count,
      ROUND(AVG(ClosePrice), 0) AS avg_close_price,
      ROUND(AVG(ClosePrice / NULLIF(LivingArea,0)),0) AS avg_price_per_sqft,
      ROUND(AVG(DaysOnMarket), 1) AS avg_dom,
      ROUND(AVG(ClosePrice / NULLIF(ListPrice,0)) * 100, 1) AS list_to_close_pct
    FROM california_sold
    WHERE PropertyType = 'Residential'
      AND CloseDate >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
      AND LivingArea > 0
    GROUP BY City
    ORDER BY sold_count DESC
    LIMIT 25;
    `
    return dbQuery<SoldRow>(sql, []);
}

export async function getMarketMetrics(
  city?: string,
  zip?: string,
  propertyType: string = "Residential"
) {
  const sql = `
    -- Rank properties by closing price to calculate the median
    WITH ranked_sales AS (
      SELECT *,
        ROW_NUMBER() OVER (ORDER BY ClosePrice) AS rn,
        COUNT(*) OVER () AS total
      FROM california_sold

      -- Filter by property type, city, and ZIP code
      WHERE PropertyType = ?
        AND (? IS NULL OR City = ?)
        AND (? IS NULL OR PostalCode = ?)

        -- Only include properties sold within the last 12 months
        AND CloseDate >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)

        -- Exclude invalid closing prices
        AND ClosePrice > 0
    )
    SELECT
      -- Total number of properties sold
      COUNT(*) AS sold_count,

      -- Average closing price
      ROUND(AVG(ClosePrice), 0) AS avg_close_price,

      -- Calculate median using the middle ranked price(s)
      ROUND(AVG(
        CASE
          WHEN rn IN (
            FLOOR((total + 1) / 2),
            FLOOR((total + 2) / 2)
          )
          THEN ClosePrice
        END
      ), 0) AS median_close_price,

      -- Average price per square foot, excluding invalid living areas
      ROUND(AVG(
        CASE WHEN LivingArea > 0
        THEN ClosePrice / LivingArea END
      ), 0) AS avg_price_per_sqft,

      -- Average number of days properties spend on the market
      ROUND(AVG(DaysOnMarket), 1) AS avg_dom,

      -- Average percentage of listing price received at closing
      -- NULLIF prevents division by zero
      ROUND(AVG(ClosePrice / NULLIF(ListPrice, 0)) * 100, 1)
        AS list_to_close_pct

    FROM ranked_sales;
  `;

  // Pass parameters into the SQL placeholders
  // If city or ZIP is undefined, its filter is ignored
  return dbQuery<MarketRow>(sql, [
    propertyType,
    city ?? null,
    city ?? null,
    zip ?? null,
    zip ?? null
  ]);
}
interface MarketRow {
  sold_count: number;
  avg_close_price: number | null;
  median_close_price: number | null;
  avg_price_per_sqft: number | null;
  avg_dom: number | null;
  list_to_close_pct: number | null;
};
export interface ListingRow {
  L_City: string;
  L_SystemPrice: number;
  L_Keyword2: number;
  LM_Dec_3: number;
  LM_Int2_3: number;
  L_Type_: string;
}

export interface PropertyFilters {
  city: string | null;
  maxPrice: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  type: string | null;
  pool: string | null;
  hasView: string | null;
    }

interface SoldRow {
      ListingKey: string;
      UnparsedAddress: string | null;
      City: string | null;
      CloseDate: Date | string | null;
      ClosePrice: number | null;
      OriginalListPrice: number | null;
      ListPrice: number | null;
      DaysOnMarket: number | null;
      BedroomsTotal: number | null;
      BathroomsTotalInteger: number | null;
      LivingArea: number | null;
      PropertyType: string | null;
      PropertySubType: string | null;
      YearBuilt: number | null;
      ListAgentFullName: string | null;
      ListOfficeName: string | null;
      BuyerOfficeName: string | null;
    }
