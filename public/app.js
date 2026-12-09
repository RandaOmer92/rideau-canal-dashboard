// Loads the latest readings, overall status, and last-hour history from the
// server's API, draws the cards and charts, and repeats every 30 seconds.

const REFRESH_MS = 30000;
const LOCATIONS = ["Dow's Lake", "Fifth Avenue", "NAC"];
const COLORS = { "Dow's Lake": "#1d6fb8", "Fifth Avenue": "#c2410c", NAC: "#7c3aed" };

const $ = (id) => document.getElementById(id);
let iceChart;
let tempChart;

// "2026-12-09T15:05:00.0000000Z" -> "10:05 AM" in the viewer's local time.
function formatTime(iso) {
  const date = new Date(iso);
  return isNaN(date) ? iso : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function statusClass(status) {
  return (status || "none").toLowerCase().replace(/[^a-z]/g, "") || "none";
}

// Escape text before putting it into HTML.
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function renderCards(latest) {
  const byLocation = Object.fromEntries(latest.map((d) => [d.location, d]));
  $("cards").innerHTML = LOCATIONS.map((location) => {
    const d = byLocation[location];
    if (!d) {
      return `<article class="card"><div class="card-head"><h3>${escapeHtml(location)}</h3>
        <span class="badge none">No data</span></div>
        <p class="muted">Waiting for the first 5-minute window from this sensor.</p></article>`;
    }
    return `<article class="card">
      <div class="card-head">
        <h3>${escapeHtml(location)}</h3>
        <span class="badge ${statusClass(d.safetyStatus)}">${escapeHtml(d.safetyStatus)}</span>
      </div>
      <p class="window muted">5-minute window ending ${formatTime(d.windowEnd)} · ${d.readingCount} readings</p>
      <dl class="metrics">
        <div class="metric"><dt>Ice thickness</dt>
          <dd>${d.avgIceThicknessCm} cm<small>min ${d.minIceThicknessCm} · max ${d.maxIceThicknessCm}</small></dd></div>
        <div class="metric"><dt>Surface temperature</dt>
          <dd>${d.avgSurfaceTemperatureC} °C<small>min ${d.minSurfaceTemperatureC} · max ${d.maxSurfaceTemperatureC}</small></dd></div>
        <div class="metric"><dt>Snow accumulation (max)</dt>
          <dd>${d.maxSnowAccumulationCm} cm</dd></div>
        <div class="metric"><dt>External temperature</dt>
          <dd>${d.avgExternalTemperatureC} °C</dd></div>
      </dl>
    </article>`;
  }).join("");
}

function renderOverall(status) {
  const overall = status.overallStatus;
  $("overall").className = `overall ${statusClass(overall)}`;
  $("overall-status").textContent = overall;
  $("overall-detail").textContent = status.locationsReporting
    ? `${status.locationsReporting} of ${LOCATIONS.length} locations reporting · latest window ends ${formatTime(status.lastUpdated)}`
    : "Waiting for the first 5-minute window.";
}

// One line per location; x axis is the window end time.
function chartData(history, field) {
  return {
    datasets: LOCATIONS.map((location) => ({
      label: location,
      data: (history[location] || []).map((d) => ({ x: formatTime(d.windowEnd), y: d[field] })),
      borderColor: COLORS[location],
      backgroundColor: COLORS[location],
      tension: 0.3,
      pointRadius: 3,
    })),
  };
}

function drawChart(existing, canvasId, data, unit, thresholds) {
  if (existing) {
    existing.data = data;
    existing.update();
    return existing;
  }
  return new Chart($(canvasId), {
    type: "line",
    data,
    options: {
      maintainAspectRatio: false,
      parsing: { xAxisKey: "x", yAxisKey: "y" },
      scales: {
        x: { type: "category", title: { display: true, text: "Window end" } },
        y: { title: { display: true, text: unit } },
      },
      plugins: {
        legend: { position: "bottom" },
        subtitle: { display: true, text: thresholds },
      },
    },
  });
}

async function getJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${url}`);
  }
  return response.json();
}

async function refresh() {
  try {
    const [latest, status, history] = await Promise.all([
      getJson("/api/latest"),
      getJson("/api/status"),
      getJson("/api/history?minutes=60"),
    ]);
    renderCards(latest.locations);
    renderOverall(status);

    // Charts need every x label in order, so build one shared label list.
    const labels = [...new Set(
      Object.values(history.history).flat().map((d) => d.windowEnd).sort()
    )].map(formatTime);
    const ice = chartData(history.history, "avgIceThicknessCm");
    const temp = chartData(history.history, "avgSurfaceTemperatureC");
    ice.labels = labels;
    temp.labels = labels;
    iceChart = drawChart(iceChart, "ice-chart", ice, "cm", "Safe ≥ 30 cm · Caution ≥ 25 cm");
    tempChart = drawChart(tempChart, "temp-chart", temp, "°C", "Safe ≤ −2 °C · Caution ≤ 0 °C");

    $("error").hidden = true;
    $("refresh-dot").classList.remove("stale");
    $("last-refresh").textContent = `Updated ${new Date().toLocaleTimeString()}`;
  } catch (error) {
    $("error").textContent = `Could not refresh: ${error.message}`;
    $("error").hidden = false;
    $("refresh-dot").classList.add("stale");
  }
}

refresh();
setInterval(refresh, REFRESH_MS);
