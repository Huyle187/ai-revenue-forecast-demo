const { runRevenueAgent } = require("./revenueAgent");
const { saveAnalysisToFile } = require("./saveFile");
const { insertAnalysisResult } = require("./database");
const { sendTelegramNotification } = require("./notify");

async function runForecastJob(query = "forecast revenue for next 3 months") {
  const createdAt = new Date().toISOString();
  console.log(`[FORECAST:JOB] Started at ${createdAt}`);

  const agentResult = await runRevenueAgent(query, { includeInsights: true });

  const payload = {
    created_at: createdAt,
    raw_data: agentResult.source_rows,
    ai_result: {
      forecast: agentResult.table,
      insights: agentResult.insights,
      planner: agentResult.planner,
      meta: agentResult.meta,
      query: agentResult.query,
    },
  };

  const filePath = await saveAnalysisToFile(payload);
  const id = await insertAnalysisResult(createdAt, payload.raw_data, payload.ai_result);

  const finalResult = {
    id,
    created_at: createdAt,
    table: agentResult.table,
    insights: agentResult.insights,
    planner: agentResult.planner,
    meta: agentResult.meta,
    file_path: filePath,
  };

  await sendTelegramNotification(finalResult);

  console.log(`[FORECAST:JOB] Completed. record_id=${id}`);
  return finalResult;
}

module.exports = { runForecastJob };
