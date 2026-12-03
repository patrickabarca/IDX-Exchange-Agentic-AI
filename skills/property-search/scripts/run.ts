import { parsePropertyQuery } from "./parser.js";
import { searchActiveListings, getSoldComps ,
    PropertyFilters, getMarketMetrics, getMarketOverview} from "./search.js";
import { closePool } from "./db.js";
import { getSession, updateSession, clearSession, sessions} from "./memory.js"
import { execFileSync } from "node:child_process";
import path from "node:path";
import { appendFileSync } from "node:fs";



async function main() {
    const userQuery = process.argv.slice(2).join(" ");
    if (!userQuery) {
        throw new Error("Provide a property search query.");
    }

    try {
        const filters = await parsePropertyQuery(userQuery);

        // Identify the type of market analysis requested
        const isInventory = /\b(inventory|supply|sales volume)\b/i.test(userQuery);

        const isTrend = /\b(trends?|year[- ]over[- ]year|month[- ]over[- ]month|over time)\b/i.test(userQuery);

        const isOverview = /\b(top cities|top markets|market overview|compare cities)\b/i.test(userQuery);

        const isMetrics = /\b(overview|market analysis|market statistics|average price|median price|price per square foot|price per sqft|days on market|list[- ]to[- ]close|good time to buy|good time to sell)\b/i.test(userQuery);

        appendFileSync("/tmp/market-debug.log", JSON.stringify({
            userQuery,
            isInventory,
            isTrend,
            isOverview,
            isMetrics
        }) + "\n");
        // Check if the user is asking a market-related question
        if (isInventory || isTrend || isOverview || isMetrics) {

            // Compare active inventory against historical sales
            if (isInventory) {
                if (!filters.city) {
                    throw new Error("City required for inventory analysis.");
                }

                const inventory = runMarketAnalysis("inventory", filters.city);
                console.log(JSON.stringify({ filters, inventory }, null, 2));

            // Analyze historical market trends
            } else if (isTrend) {
                if (!filters.city) {
                    throw new Error("City required for trend analysis.");
                }

                const trends = runMarketAnalysis("trend", filters.city);
                appendFileSync(
                    "/tmp/market-debug.log",
                    JSON.stringify({ trends }) + "\n"
                );
                console.log(JSON.stringify({ filters, trends }, null, 2));

            // Retrieve market statistics for the top 25 cities
            } else if (isOverview && !filters.city) {
                const market = await getMarketOverview();
                console.log(JSON.stringify({ market }, null, 2));

            // Retrieve market metrics for a specific city
            } else {
                if (!filters.city) {
                    throw new Error("City required for market metrics.");
                }

                const market = await getMarketMetrics(filters.city);
                console.log(JSON.stringify({ filters, market }, null, 2));
            }

        // Check if the user is asking for sold properties or comps
        } else if (/\b(sold|recent sales|comps)\b/i.test(userQuery)) {
            if (!filters.city) {
                throw new Error("City required for sold comps.");
            }

            const sold = await getSoldComps(filters.city);
            console.log(JSON.stringify({ filters, sold }, null, 2));

        // Default to active property search
        } else {
            if (/^(reset|new search|start over)$/i.test(userQuery.trim())) {
                clearSession('user_id');
                console.log("Session cleared.");
                return;
            }

            // Reset session if the city changes
            const session = getSession('user_id');

            if (
                filters.city &&
                session.city &&
                filters.city.trim().toLowerCase() !== session.city.trim().toLowerCase()
            ) {
                clearSession('user_id');
            }

            // newFilters ensures non nulls don't get overwritten
            const newFilters = Object.fromEntries(
                Object.entries(filters).filter(([key, value]) => value != null)
            );

            const merged = { ...getSession('user_id'), ...newFilters };

            const searchFilters: PropertyFilters = {
                city: merged.city ?? null,
                maxPrice: merged.maxPrice ?? null,
                beds: merged.beds ?? null,
                baths: merged.baths ?? null,
                sqft: merged.sqft ?? null,
                type: merged.type ?? null,
                pool: merged.pool ?? null,
                hasView: merged.hasView ?? null
            };

            const listings = await searchActiveListings(searchFilters);

            updateSession('user_id', {
                ...searchFilters,
                lastResults: listings,
                conversationStep: merged.conversationStep + 1
            });

            console.log(JSON.stringify({ filters: searchFilters, listings }, null, 2));
        }

    } finally {
        await closePool();
    }
}

function runMarketAnalysis(functionName: string, city: string) {
    const script = path.join(__dirname, "market_analysis.py");

    // Execute the Python script with the function name and city
    const result = execFileSync(
        "python3",
        [script, functionName, city],
        { encoding: "utf-8" }
    );

    // Convert Python JSON output into a JavaScript object
    return JSON.parse(result);
}

main().catch(err => {
    console.error(err.message);
    process.exitCode = 1;
});