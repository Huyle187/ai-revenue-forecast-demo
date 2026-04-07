const axios = require("axios");

function isTrue(value) {
  return String(value).toLowerCase() === "true";
}

function buildSummaryMessage(result) {
  const forecastRows =
    Array.isArray(result?.table) && result.table.length
      ? result.table
      : Array.isArray(result?.ai_result?.forecast)
      ? result.ai_result.forecast
      : [];

  const insights =
    Array.isArray(result?.insights) && result.insights.length
      ? result.insights
      : Array.isArray(result?.ai_result?.insights)
      ? result.ai_result.insights
      : [];

  return [
    "Revenue Forecast Job Finished",
    `Time: ${result.created_at}`,
    `Forecast rows: ${forecastRows.length}`,
    `Insights: ${insights.length}`,
  ].join("\n");
}

async function sendTelegramNotification(result) {
  if (!isTrue(process.env.TELEGRAM_ENABLED)) {
    console.log("[TELEGRAM] Skipped (TELEGRAM_ENABLED is not true)");
    return;
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.log("[TELEGRAM] Skipped (missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID)");
    return;
  }

  const text = buildSummaryMessage(result);

  await axios.post(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      chat_id: chatId,
      text,
    },
    { timeout: 15000 }
  );

  console.log("[TELEGRAM] Notification sent");
}

module.exports = { sendTelegramNotification };
