# API Documentation

The dashboard server (`server.js`) provides three API endpoints. All endpoints use the GET method and return JSON.

The data comes from the `SensorAggregations` container in the `RideauCanalDB` database in Cosmos DB. Stream Analytics adds one document per location every 5 minutes.

## Base URL

- **Local:** `http://localhost:3000`
- **Azure:** `https://rideau-canal-dashboard-randa-fyh8duabf6ahe8ac.canadacentral-01.azurewebsites.net`

---

## GET /api/latest

Returns the latest 5-minute result for each location. The dashboard uses this data for the three location cards.

### Request

```
GET /api/latest
```

### Example Response

```json
{
  "locations": [
    {
      "id": "Dow's Lake-2026-12-10T00:50:00.0000000Z",
      "location": "Dow's Lake",
      "windowEnd": "2026-12-10T00:50:00.0000000Z",
      "avgIceThicknessCm": 33.63,
      "minIceThicknessCm": 32.66,
      "maxIceThicknessCm": 34.87,
      "avgSurfaceTemperatureC": -5.94,
      "minSurfaceTemperatureC": -6.46,
      "maxSurfaceTemperatureC": -5.25,
      "maxSnowAccumulationCm": 4.17,
      "avgExternalTemperatureC": -12.51,
      "readingCount": 23,
      "safetyStatus": "Safe"
    }
  ]
}
```

The response contains one object for each location. Only Dow's Lake is shown here.

---

## GET /api/history

Returns the results for each location from the last N minutes, ordered from oldest to newest. The dashboard uses this data for the two historical charts.

### Query Parameter

| Parameter | Default | Allowed Values | Description |
|---|---|---|---|
| `minutes` | 60 | 5 to 1440 | How many minutes of history to return |

### Request

```
GET /api/history?minutes=60
```

### Example Response

```json
{
  "minutes": 60,
  "since": "2026-12-10T00:00:00.000Z",
  "history": {
    "Dow's Lake": [
      {
        "id": "Dow's Lake-2026-12-10T00:50:00.0000000Z",
        "location": "Dow's Lake",
        "windowEnd": "2026-12-10T00:50:00.0000000Z",
        "avgIceThicknessCm": 33.63,
        "avgSurfaceTemperatureC": -5.94,
        "safetyStatus": "Safe"
      }
    ],
    "Fifth Avenue": [],
    "NAC": []
  }
}
```

Each location contains a list of results. The example is shortened. Each result contains all the fields shown in `/api/latest`.

---

## GET /api/status

Returns the overall system status. The overall status is the worst safety status of the three locations (Unsafe, then Caution, then Safe).

### Request

```
GET /api/status
```

### Example Response

```json
{
  "overallStatus": "Unsafe",
  "locationsReporting": 3,
  "lastUpdated": "2026-12-10T01:35:00.0000000Z",
  "locations": [
    { "location": "Dow's Lake", "safetyStatus": "Safe" },
    { "location": "Fifth Avenue", "safetyStatus": "Caution" },
    { "location": "NAC", "safetyStatus": "Unsafe" }
  ]
}
```

If there is no data in Cosmos DB yet, `overallStatus` is `"No data"`.

---

## Error Responses

| Status Code | Cause | Response |
|---|---|---|
| 503 | `COSMOS_ENDPOINT` or `COSMOS_KEY` is not set | `{ "error": "Cosmos DB is not configured on the server." }` |
| 500 | The Cosmos DB query failed, for example because of a wrong key | `{ "error": "Could not read data from Cosmos DB." }` |

Error details are only logged on the server. The Cosmos DB key is never sent to the browser.