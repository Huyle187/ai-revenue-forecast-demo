const axios = require("axios");

function isTrue(value) {
  return String(value).toLowerCase() === "true";
}

function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function formatDate(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addMonths(date, months) {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

function buildMockRevenueRows() {
  return [
    { DateIs: "2025-10-01", CumAmount: 90000 },
    { DateIs: "2025-11-01", CumAmount: 185000 },
    { DateIs: "2025-12-01", CumAmount: 280000 },
    { DateIs: "2026-01-01", CumAmount: 395000 },
    { DateIs: "2026-02-01", CumAmount: 510000 },
    { DateIs: "2026-03-01", CumAmount: 640000 },
  ];
}

async function fetchRevenueDataFromEndpoint(endpoint) {
  const revenueApiUrl =
    endpoint ||
    process.env.REVENUE_API_URL ||
    "https://consims.com/api/get-data-test";

  if (isTrue(process.env.MOCK_DATA)) {
    console.log("[FORECAST] MOCK_DATA=true, using mock revenue rows");
    return buildMockRevenueRows();
  }

  console.log(`[FORECAST] Fetching revenue data from ${revenueApiUrl}`);
  const response = await axios.get(revenueApiUrl, { timeout: 20000, proxy: false });
  const payload = response.data;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.Data)) return payload.Data;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.result)) return payload.result;
  return [payload];
}

function normalizeRevenueRows(rows) {
  return rows
    .map((row) => {
      const dateValue = row.DateIs || row.date || row.Date || row.month;
      const cumAmountValue =
        row.CumAmount ??
        row.CumValue ??
        row.cum_amount ??
        row.cumulative ??
        row.amount;
      const date = new Date(dateValue);

      if (Number.isNaN(date.getTime())) return null;

      return {
        DateIs: formatDate(date),
        CumAmount: toNumber(cumAmountValue, 0),
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(a.DateIs) - new Date(b.DateIs));
}

function convertCumulativeToMonthly(sortedRows) {
  return sortedRows.map((row, index) => {
    const prev = sortedRows[index - 1];
    const monthlyAmount = index === 0 ? row.CumAmount : row.CumAmount - prev.CumAmount;
    return {
      DateIs: row.DateIs,
      MonthlyAmount: monthlyAmount,
      CumAmount: row.CumAmount,
    };
  });
}

function calculateAverageGrowth(monthlyRows) {
  if (!monthlyRows.length) return 0;
  const total = monthlyRows.reduce((sum, row) => sum + row.MonthlyAmount, 0);
  return total / monthlyRows.length;
}

function applyVariation(baseValue) {
  const randomFactor = Math.random() * 0.1 - 0.05;
  return baseValue * (1 + randomFactor);
}

function forecastNextMonths(lastDate, lastCumAmount, averageGrowth, months = 3) {
  const result = [];
  let currentCumAmount = lastCumAmount;

  for (let i = 1; i <= months; i += 1) {
    const projectedIncrease = applyVariation(averageGrowth);
    currentCumAmount += projectedIncrease;

    const forecastDate = addMonths(lastDate, i);
    result.push({
      ForecastedDate: formatDate(forecastDate),
      ForecastedAmount: Math.round(currentCumAmount),
    });
  }

  return result;
}

function prepareRevenueSeries(rawRows) {
  const sortedRows = normalizeRevenueRows(rawRows);

  if (!sortedRows.length) {
    throw new Error("No valid revenue records found");
  }

  const monthlyRows = convertCumulativeToMonthly(sortedRows);
  const averageGrowth = calculateAverageGrowth(monthlyRows);

  return {
    source_rows: sortedRows,
    monthly_rows: monthlyRows,
    average_growth: averageGrowth,
  };
}

async function generateRevenueForecast() {
  const rawRows = await fetchRevenueDataFromEndpoint();
  return generateRevenueForecastFromRows(rawRows);
}

function generateRevenueForecastFromRows(rawRows) {
  const prepared = prepareRevenueSeries(rawRows);
  const lastRow = prepared.source_rows[prepared.source_rows.length - 1];
  const lastDate = new Date(lastRow.DateIs);
  const forecast = forecastNextMonths(lastDate, lastRow.CumAmount, prepared.average_growth, 3);

  console.log(
    `[FORECAST] Completed. source_rows=${prepared.source_rows.length} avg_growth=${Math.round(
      prepared.average_growth
    )}`
  );

  return {
    forecast,
    source_rows: prepared.source_rows,
    monthly_rows: prepared.monthly_rows,
    average_growth: prepared.average_growth,
  };
}

module.exports = {
  fetchRevenueDataFromEndpoint,
  prepareRevenueSeries,
  generateRevenueForecastFromRows,
  generateRevenueForecast,
};
