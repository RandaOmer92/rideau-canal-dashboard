# Rideau Canal Skateway - Web Dashboard

## 1. Overview

This repository contains the web dashboard for the Rideau Canal Skateway Real-Time Ice Monitoring System.

The dashboard retrieves processed sensor data from Azure Cosmos DB and displays the latest ice and weather conditions for three locations:

- Dow's Lake
- Fifth Avenue
- NAC

It displays the safety status of each location, the overall system status, and historical charts showing changes in ice thickness and surface temperature over the last hour.

The dashboard automatically refreshes every 30 seconds to display the latest available data.

**Live Dashboard:** https://rideau-canal-dashboard-randa-fyh8duabf6ahe8ac.canadacentral-01.azurewebsites.net

### Dashboard Features

- Latest readings for Dow's Lake, Fifth Avenue, and NAC
- Safety status badges (Safe, Caution, Unsafe)
- Overall system safety status
- Historical charts for the last hour
- Automatic refresh every 30 seconds

### Technologies Used

| Technology | Purpose |
|---|---|
| Node.js and Express | Runs the backend server and provides API endpoints. |
| Azure Cosmos DB SDK (`@azure/cosmos`) | Connects the backend to Cosmos DB and retrieves data. |
| `dotenv` | Loads environment variables from the `.env` file. |
| HTML | Provides the structure of the dashboard. |
| CSS | Controls the layout, colours, and appearance. |
| JavaScript | Retrieves data and updates the dashboard. |
| Chart.js | Displays historical data in charts. |
| Azure App Service | Hosts the web dashboard online. |
| GitHub Actions | Automatically deploys the dashboard to Azure. |

---

## 2. Prerequisites

Before running the dashboard, make sure you have the following:

- Node.js 20 or later
- Git
- An Azure Cosmos DB for NoSQL account
- A database named `RideauCanalDB`
- A container named `SensorAggregations`
- Processed sensor data from Azure Stream Analytics
- The Cosmos DB URI and primary key

---

## 3. Installation

### Step 1: Clone the Repository

```bash
git clone https://github.com/RandaOmer92/rideau-canal-dashboard.git
cd rideau-canal-dashboard
```

### Step 2: Install the Required Packages

```bash
npm install
```

This installs all the Node.js packages required to run the dashboard.

---

## 4. Configuration

### Set Up Environment Variables

The dashboard needs the Cosmos DB connection details to retrieve the processed sensor data.

1. Copy the `.env.example` file and rename the copy to `.env`.
2. Open the Cosmos DB account in the Azure Portal.
3. Go to **Settings > Keys**.
4. Copy the **URI** and **Primary Key**.
5. Add the configuration values to the `.env` file as shown below:

```env
COSMOS_ENDPOINT=https://<your-cosmos-account>.documents.azure.com:443/
COSMOS_KEY=<your-cosmos-primary-key>
COSMOS_DATABASE=RideauCanalDB
COSMOS_CONTAINER=SensorAggregations
PORT=3000
```

**Note:** The `.env` file contains sensitive information, including the Cosmos DB key. It is included in `.gitignore` to prevent it from being committed to GitHub.

### Run the Dashboard Locally

Start the application using the following command:

```bash
npm start
```

Open the following URL in a web browser:

http://localhost:3000

The dashboard will display the latest available data from Cosmos DB.

If no data is displayed, make sure the sensor simulator and Stream Analytics job are running. Wait for the next 5-minute window to finish.

---

## 5. API Endpoints

The Express server provides three API endpoints that allow the frontend to retrieve data from Cosmos DB.

The frontend calls these endpoints every 30 seconds to update the dashboard.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/latest` | Retrieves the latest 5-minute result for each location and displays it in the location cards. |
| GET | `/api/history?minutes=60` | Retrieves the results from the last 60 minutes for each location, ordered from oldest to newest. This data is used in the charts. |
| GET | `/api/status` | Retrieves the overall system safety status based on the worst status of the three locations. |

The queries use `/location` as the partition key to retrieve data for each location efficiently.

### Example Requests and Responses

#### GET /api/latest

```
GET /api/latest
```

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

#### GET /api/history

```
GET /api/history?minutes=60
```

```json
{
  "minutes": 60,
  "since": "2026-12-10T00:00:00.000Z",
  "history": {
    "Dow's Lake": [
      {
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

The example is shortened. Each result contains all the fields shown in `/api/latest`.

#### GET /api/status

```
GET /api/status
```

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

For more details, see [API Documentation](docs/api-documentation.md).

---

## 6. Deployment to Azure App Service

The dashboard is deployed to Azure App Service so it can be accessed online without running the web server locally.

### Step 1: Create an Azure Web App

Create a Web App using the following settings:

| Setting | Value |
|---|---|
| Publish | Code |
| Runtime stack | Node.js 22 LTS |
| Operating system | Linux |
| Pricing plan | Free F1 |

### Step 2: Configure Environment Variables

In the Azure Web App, go to **Settings > Environment variables** and add the following values:

- `COSMOS_ENDPOINT`
- `COSMOS_KEY`
- `COSMOS_DATABASE`
- `COSMOS_CONTAINER`

Use the same Cosmos DB configuration values from the local `.env` file.

This allows the deployed dashboard to connect to Cosmos DB without storing sensitive information in the source code.

### Step 3: Configure GitHub Actions

1. Open **Deployment Center** in the Azure Web App.
2. Select **GitHub** as the deployment source.
3. Select the dashboard repository.
4. Select the `main` branch.
5. Save the configuration.

Azure creates a GitHub Actions workflow in the repository.

When changes are pushed to the `main` branch, GitHub Actions automatically deploys the updated application to Azure App Service.

### Step 4: Access the Deployed Dashboard

Open the **Overview** page of the Azure Web App and select the **Default domain** to access the dashboard.

**Live Dashboard:** https://rideau-canal-dashboard-randa-fyh8duabf6ahe8ac.canadacentral-01.azurewebsites.net

---

## 7. Dashboard Features

### Overall System Status

A banner at the top of the dashboard displays the overall safety status of the system.

The overall status is based on the worst safety status of the three locations. For example, if one location is Unsafe, the overall system status will also be Unsafe.

### Location Cards

The dashboard displays one card for each location:

- Dow's Lake
- Fifth Avenue
- NAC

Each card displays the latest processed sensor readings, including:

- Average ice thickness
- Minimum and maximum ice thickness
- Average surface temperature
- Minimum and maximum surface temperature
- Maximum snow accumulation
- Average external temperature
- Number of readings collected during the 5-minute window
- Safety status

### Safety Status Indicators

Each location card displays a colour-coded badge based on its safety status.

| Safety Status | Colour |
|---|---|
| Safe | Green |
| Caution | Yellow |
| Unsafe | Red |

### Safety Rules

The dashboard displays the rules used by Azure Stream Analytics to determine the safety status.

| Status | Conditions |
|---|---|
| Safe | Average ice thickness is 30 cm or more AND average surface temperature is -2°C or lower. |
| Caution | Average ice thickness is 25 cm or more AND average surface temperature is 0°C or lower, but the Safe conditions are not met. |
| Unsafe | Neither the Safe nor the Caution conditions are met. |

**Note:** These safety rules are defined for this simulated project and do not represent official NCC safety guidelines.

### Charts and Visualizations

The dashboard uses Chart.js to display two charts:

- Average ice thickness over the last hour.
- Average surface temperature over the last hour.

Each chart displays data from all three locations, making it easier to compare their ice conditions and observe changes over time.

### Real-Time Updates

The dashboard automatically retrieves the latest data every 30 seconds without reloading the entire page.

It also displays the time of the last update.

---

## 8. Troubleshooting

The following table explains some common problems that may occur when running or deploying the dashboard.

| Problem | Solution |
|---|---|
| The page shows "Cosmos DB is not configured on the server." | Check that `COSMOS_ENDPOINT` and `COSMOS_KEY` are set correctly in the `.env` file or Azure App Service environment variables. |
| The page shows "Could not read data from Cosmos DB." | Check the Cosmos DB connection details and make sure the database and container names are correct. |
| The location cards and charts are empty. | Make sure the sensor simulator and Stream Analytics job are running. Wait for the next 5-minute window to finish. |
| `Error: Cannot find module 'express'` | Run `npm install` to install the required packages. |
| The deployed dashboard shows an error. | Check that all four Cosmos DB environment variables are configured correctly in Azure App Service, then restart the Web App. |
| GitHub Actions fails during the Azure login step. | If the deployment permissions were recently configured, wait a few minutes for them to take effect and re-run the failed job. |

---