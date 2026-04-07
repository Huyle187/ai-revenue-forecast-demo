require("dotenv").config();

const path = require("path");
const express = require("express");
const cron = require("node-cron");

const analysisRoutes = require("./routes/analysisRoutes");
const { initDatabase } = require("./services/database");
const { runForecastJob } = require("./services/runForecastJob");

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(express.json());
app.use("/api", analysisRoutes);
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (_req, res) => {
  res.json({
    success: true,
    service: "ai-assisted-revenue-forecast-demo",
    timestamp: new Date().toISOString(),
  });
});

async function startServer() {
  try {
    await initDatabase();

    cron.schedule("*/5 * * * *", async () => {
      console.log("[CRON] Triggered scheduled forecast job");
      try {
        await runForecastJob(
          process.env.CRON_QUERY ||
            "tạo bảng phân tích doanh thu bao gồm dự báo cho 3 tháng sau với sai số trong biên độ +-5%"
        );
      } catch (error) {
        console.error("[CRON] Scheduled job failed:", error.message);
      }
    });
    console.log("[CRON] Scheduler registered: every 5 minutes");

    if (process.env.RUN_ON_START === "true") {
      console.log("[BOOT] RUN_ON_START=true, executing first forecast");
      runForecastJob(
        process.env.CRON_QUERY ||
          "tạo bảng phân tích doanh thu bao gồm dự báo cho 3 tháng sau với sai số trong biên độ +-5%"
      ).catch((error) => {
        console.error("[BOOT] Initial forecast failed:", error.message);
      });
    }

    app.listen(port, () => {
      console.log(`[APP] Server running at http://localhost:${port}`);
    });
  } catch (error) {
    console.error("[APP] Startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
