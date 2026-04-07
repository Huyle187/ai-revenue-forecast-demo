const axios = require("axios");
const { getTools } = require("../config/tools");
const { selectTool } = require("./toolSelector");
const { fetchRevenueDataFromEndpoint, prepareRevenueSeries } = require("./forecast");
const { analyzeRevenueWithAi } = require("./revenueAiAnalysis");

async function executeTool(tool) {
  if (!tool?.endpoint) {
    throw new Error(`Tool "${tool?.name || "unknown"}" has no endpoint configured`);
  }

  const method = String(tool.method || "GET").toUpperCase();
  console.log(`[REVENUE:AGENT:TOOL] Calling ${tool.name} -> ${method} ${tool.endpoint}`);

  if (method === "GET") {
    try {
      return await fetchRevenueDataFromEndpoint(tool.endpoint);
    } catch (error) {
      const status = error?.response?.status;
      const detail = error?.response?.data?.message || error?.message;
      throw new Error(
        `Tool "${tool.name}" failed (${status || "no_status"}): ${detail}`
      );
    }
  }

  const response = await axios({
    url: tool.endpoint,
    method,
    timeout: 20000,
    proxy: false,
  });

  const payload = response.data;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.result)) return payload.result;
  return [payload];
}

async function runRevenueAgent(query, options = {}) {
  const safeQuery = String(query || "").trim() || "forecast revenue for next 3 months";

  console.log(`[REVENUE:AGENT] Started query="${safeQuery}"`);
  const tools = getTools();
  let planner = null;
  try {
    planner = await selectTool(safeQuery, tools);
  } catch (error) {
    console.warn(`[REVENUE:AGENT] Planner fallback due to error: ${error.message}`);
    planner = {
      tool: tools[0].name,
      reason: `Planner fallback: ${error.message}`,
    };
  }
  const selectedTool = tools.find((tool) => tool.name === planner.tool) || tools[0];

  const rawRows = await executeTool(selectedTool);
  const series = prepareRevenueSeries(rawRows);
  const aiResult =
    options.includeInsights === false
      ? { table: [], insights: [] }
      : await analyzeRevenueWithAi(safeQuery, series);

  console.log(
    `[REVENUE:AGENT] Completed. source_rows=${series.source_rows.length}, forecast_rows=${aiResult.table.length}`
  );

  return {
    query: safeQuery,
    planner: {
      tool: selectedTool.name,
      reason: planner.reason || "Selected by planner",
    },
    table: aiResult.table,
    insights: aiResult.insights,
    meta: {
      source_rows: series.source_rows.length,
      forecast_rows: aiResult.table.length,
      average_growth: series.average_growth,
    },
    source_rows: series.source_rows,
    monthly_rows: series.monthly_rows,
  };
}

module.exports = { runRevenueAgent };
