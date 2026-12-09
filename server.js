// Rideau Canal Skateway dashboard: an Express server that reads the
// Stream Analytics aggregations from Azure Cosmos DB and serves them as JSON
// to the web page in /public.

require("dotenv").config();
const path = require("path");
const express = require("express");
const { CosmosClient } = require("@azure/cosmos");

const PORT = process.env.PORT || 3000;
const LOCATIONS = ["Dow's Lake", "Fifth Avenue", "NAC"];
// Worst status wins when we combine the three locations.
const STATUS_RANK = { Safe: 0, Caution: 1, Unsafe: 2 };

// ---- Cosmos DB connection -------------------------------------------------
const endpoint = process.env.COSMOS_ENDPOINT;
const key = process.env.COSMOS_KEY;
const databaseId = process.env.COSMOS_DATABASE || "RideauCanalDB";
const containerId = process.env.COSMOS_CONTAINER || "SensorAggregations";

let container = null;
if (endpoint && key) {
  const client = new CosmosClient({ endpoint, key });
  container = client.database(databaseId).container(containerId);
} else {
  console.warn("COSMOS_ENDPOINT or COSMOS_KEY is missing. Copy .env.example to .env.");
}

// Run a query inside one location's partition (partition key: /location).
async function queryLocation(location, query, parameters) {
  const { resources } = await container.items
    .query({ query, parameters }, { partitionKey: location })
    .fetchAll();
  return resources;
}

// Latest 5-minute window for one location (or null if none yet).
async function latestFor(location) {
  const rows = await queryLocation(
    location,
    "SELECT TOP 1 * FROM c WHERE c.location = @location ORDER BY c.windowEnd DESC",
    [{ name: "@location", value: location }]
  );
  return rows[0] || null;
}

// Only the fields the dashboard needs (drops Cosmos system fields like _rid).
function clean(doc) {
  if (!doc) return null;
  const { _rid, _self, _etag, _attachments, _ts, ...fields } = doc;
  return fields;
}

// ---- Express app ----------------------------------------------------------
const app = express();
app.use(express.static(path.join(__dirname, "public")));

// Fail fast with a clear message if Cosmos DB is not configured.
app.use("/api", (req, res, next) => {
  if (!container) {
    return res.status(503).json({ error: "Cosmos DB is not configured on the server." });
  }
  next();
});

// GET /api/latest: the newest aggregation for each location.
app.get("/api/latest", async (req, res, next) => {
  try {
    const docs = await Promise.all(LOCATIONS.map(latestFor));
    res.json({ locations: docs.map(clean).filter(Boolean) });
  } catch (error) {
    next(error);
  }
});

// GET /api/history?minutes=60: aggregations for each location over the last
// N minutes (default 60, max 1440), oldest first, for the trend charts.
app.get("/api/history", async (req, res, next) => {
  try {
    const minutes = Math.min(Math.max(parseInt(req.query.minutes, 10) || 60, 5), 1440);
    const since = new Date(Date.now() - minutes * 60 * 1000).toISOString();
    const history = {};
    await Promise.all(
      LOCATIONS.map(async (location) => {
        const rows = await queryLocation(
          location,
          "SELECT * FROM c WHERE c.location = @location AND c.windowEnd >= @since ORDER BY c.windowEnd ASC",
          [
            { name: "@location", value: location },
            { name: "@since", value: since },
          ]
        );
        history[location] = rows.map(clean);
      })
    );
    res.json({ minutes, since, history });
  } catch (error) {
    next(error);
  }
});

// GET /api/status: overall system status = the worst status among locations.
app.get("/api/status", async (req, res, next) => {
  try {
    const docs = (await Promise.all(LOCATIONS.map(latestFor))).filter(Boolean);
    let overall = "No data";
    if (docs.length) {
      overall = docs.reduce(
        (worst, d) => (STATUS_RANK[d.safetyStatus] > STATUS_RANK[worst] ? d.safetyStatus : worst),
        "Safe"
      );
    }
    res.json({
      overallStatus: overall,
      locationsReporting: docs.length,
      lastUpdated: docs.map((d) => d.windowEnd).sort().pop() || null,
      locations: docs.map((d) => ({ location: d.location, safetyStatus: d.safetyStatus })),
    });
  } catch (error) {
    next(error);
  }
});

// Errors: log the details on the server, send a short message to the browser.
app.use((error, req, res, next) => {
  console.error("API error:", error.message);
  res.status(500).json({ error: "Could not read data from Cosmos DB." });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`Dashboard running at http://localhost:${PORT}`));
}

module.exports = app;
