---
name: property-search
description: Search the local IDX MySQL database for active listings, sold properties, market statistics, historical price trends, and inventory analysis. Use for ALL real estate requests, including WhatsApp messages.
---

# Instructions

1. Use this skill for all real estate requests.
2. Use OpenClaw's shell execution tool.
3. Execute the following command for every real estate request:
   cd /Users/crack/Documents/IDX-Agentic-AI/IDX-Exchange-Agentic-AI/skills/property-search && pnpm exec tsx scripts/run.ts "USER_QUERY"
4. Replace USER_QUERY with the user's original message.
5. Do not rewrite, summarize, or reclassify the user's request.
6. The TypeScript script handles query routing.
7. Read the returned JSON before answering.
8. Do not import or execute scripts inside an inline JavaScript environment.
9. If execution fails, report the actual error.
10. Never invent database results.

## Market Analysis

1. Retrieve individual properties only when the user explicitly
   requests property listings or homes for sale.
   Housing inventory requests are NOT property searches.
2. Any request containing "inventory", "housing supply",
   or "months of inventory" MUST be treated as market analysis.
   - Execute run.ts using the original user query.
   - Read the inventory JSON field.
   - Return active listing count, historical sales volume,
     average monthly sales, and months of inventory.
   - Never rewrite inventory requests as active listing searches.
   - Never return individual properties for inventory analysis.
3. Historical price trends mean monthly historical data, not general market metrics.
4. For historical trends, use the trends JSON field.
5. For inventory analysis, use the inventory JSON field.
6. For market metrics and general market rankings, use the market JSON field.
7. Do not substitute one type of analysis for another.
8. Retrieve fresh statistics for every request.
9. Reuse the previous city for relevant follow-up questions.
10. Ask for a city if required and unavailable in memory.
11. Communicate the time period represented by the data.
12. Report null values as unavailable, not zero.
13. Never guarantee future prices or make unsupported conclusions.

## Property Search

1. Retrieve individual properties only when explicitly requested.
2. Reuse previous search filters for follow-up messages.
3. Preserve filters the user has not changed.
4. Ask for a city if missing from both the query and saved session.
5. Support "reset" and "new search".
6. Display every returned listing's address, price, beds, baths,
   square footage, and PhotoCount when available.
7. Format PhotoCount as "X photos".
8. Do not omit matching properties.
9. Ask whether the user wants to refine their search.
10. Do not offer unimplemented features or listing alerts.
11. For follow-up searches, pass the new message directly to
    run.ts. The script handles merging filters.
12. Never substitute web searches for database results.
13. Never invent listings or photo counts.
14. Global market rankings do not require a city.
    Pass ranking requests directly to run.ts.
    Never construct rankings using individual city queries.

## Response Style

1. Be professional and concise.
2. Do not use slang, nicknames, or emojis.
3. Only describe results supported by the returned JSON.