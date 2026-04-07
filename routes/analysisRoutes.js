const express = require("express");
const { runRevenueAgent } = require("../services/revenueAgent");
const { runForecastJob } = require("../services/runForecastJob");
const {
  listAnalysisResults,
  getAnalysisResultById,
} = require("../services/database");

const router = express.Router();

function parseRow(row) {
  return {
    id: row.id,
    created_at: row.created_at,
    raw_data: JSON.parse(row.raw_data),
    ai_result: JSON.parse(row.ai_result),
  };
}

router.post("/agent", async (req, res) => {
  try {
    const query = String(req.body?.query || "").trim();
    if (!query) {
      return res.status(400).json({
        success: false,
        message: "query is required",
      });
    }

    const result = await runRevenueAgent(query, { includeInsights: true });
    return res.json({
      success: true,
      table: result.table,
      insights: result.insights,
      planner: result.planner,
      meta: result.meta,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to Analyze query",
      error: error.message,
    });
  }
});

router.post("/run", async (req, res) => {
  try {
    const query = String(req.body?.query || "").trim();
    const result = await runForecastJob(query || undefined);
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to run forecast job",
      error: error.message,
    });
  }
});

router.post("/forecast", async (req, res) => {
  try {
    const query = String(req.body?.query || "").trim();
    const includeInsights = req.body?.includeInsights !== false;

    const result = await runRevenueAgent(query, { includeInsights: true });

    return res.json({
      success: true,
      table: result.table,
      insights: includeInsights ? result.insights : [],
      planner: result.planner,
      meta: result.meta,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to generate forecast",
      error: error.message,
    });
  }
});

router.get("/analysis", async (_req, res) => {
  try {
    const rows = await listAnalysisResults();
    const parsed = rows.map(parseRow);
    res.json({ success: true, data: parsed });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch analysis list",
      error: error.message,
    });
  }
});

router.get("/analysis/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid ID",
      });
    }

    const row = await getAnalysisResultById(id);
    if (!row) {
      return res.status(404).json({
        success: false,
        message: "Analysis result not found",
      });
    }

    return res.json({
      success: true,
      data: parseRow(row),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch analysis detail",
      error: error.message,
    });
  }
});

module.exports = router;
