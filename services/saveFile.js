const fs = require("fs/promises");
const path = require("path");

function createTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

async function saveAnalysisToFile(payload) {
  const dataDir = path.join(__dirname, "..", "data");
  await fs.mkdir(dataDir, { recursive: true });

  const timestamp = createTimestamp();
  const fileName = `analysis-${timestamp}.json`;
  const filePath = path.join(dataDir, fileName);

  await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf-8");
  console.log(`[FILE] Saved analysis to ${fileName}`);
  return filePath;
}

module.exports = { saveAnalysisToFile };
