const axios = require("axios");

function isTrue(value) {
  return String(value).toLowerCase() === "true";
}

function getTimeoutMs() {
  const value = Number(process.env.AI_TIMEOUT_MS || 120000);
  return Number.isFinite(value) && value > 0 ? value : 120000;
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch (_error) {
    return null;
  }
}

function parseJsonFromText(content) {
  const parsed = safeJsonParse(content);
  if (parsed) return parsed;

  const block = content.match(/```json\s*([\s\S]*?)```/i);
  if (block?.[1]) {
    const fromBlock = safeJsonParse(block[1]);
    if (fromBlock) return fromBlock;
  }

  const object = content.match(/\{[\s\S]*\}/);
  if (object?.[0]) {
    const fromObject = safeJsonParse(object[0]);
    if (fromObject) return fromObject;
  }

  throw new Error("AI output is not valid JSON");
}

function normalizeAiResult(parsed) {
  const table = Array.isArray(parsed.table) ? parsed.table : [];
  const insights = Array.isArray(parsed.insights) ? parsed.insights : [];

  return {
    table: table
      .map((row) => ({
        ForecastedDate: String(row.ForecastedDate || ""),
        ForecastedAmount: Number(row.ForecastedAmount || 0),
      }))
      .filter((row) => row.ForecastedDate),
    insights: insights.map((x) => String(x)).slice(0, 5),
  };
}

async function callOpenAi(prompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY in environment variables");

  const response = await axios.post(
    "https://api.openai.com/v1/chat/completions",
    {
      model,
      temperature: 0.2,
      messages: [
        { role: "system", content: "Return valid JSON only." },
        { role: "user", content: prompt },
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: getTimeoutMs(),
      proxy: false,
    }
  );

  return response.data?.choices?.[0]?.message?.content ?? "";
}

async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  const preferred = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const candidates = Array.from(
    new Set([preferred, "gemini-flash-latest", "gemini-2.0-flash", "gemini-1.5-flash"])
  );
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY in environment variables");

  let lastError = null;
  for (const model of candidates) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const response = await axios.post(
        url,
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        },
        {
          timeout: getTimeoutMs(),
          proxy: false,
          headers: {
            "Content-Type": "application/json",
            "X-goog-api-key": apiKey,
          },
        }
      );

      return response.data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    } catch (error) {
      lastError = error;
      if (error?.response?.status !== 404) break;
    }
  }

  const detail = lastError?.response?.data?.error?.message || lastError?.message;
  throw new Error(`Gemini analysis failed: ${detail}`);
}

function buildMockResult(series) {
  const base = series.source_rows[series.source_rows.length - 1]?.CumAmount || 0;
  const growth = series.average_growth || 0;
  const table = [1, 2, 3].map((m) => ({
    ForecastedDate: `M+${m}`,
    ForecastedAmount: Math.round(base + growth * m),
  }));
  return {
    table,
    insights: [
      "Mock AI mode đang bật nên đây là kết quả mô phỏng.",
      "Dữ liệu đầu vào đã được đọc full từ API và chuyển đổi monthly.",
      "Tắt MOCK_AI để nhận phân tích từ Gemini/OpenAI.",
    ],
  };
}

async function analyzeRevenueWithAi(query, series) {
  if (isTrue(process.env.MOCK_AI)) {
    console.log("[REVENUE:AI] MOCK_AI=true, returning mock AI result");
    return buildMockResult(series);
  }

  const provider = (process.env.AI_PROVIDER || "openai").toLowerCase();
  const prompt = `
Bạn là chuyên gia phân tích doanh thu.
Nhiệm vụ:
1) Đọc toàn bộ dữ liệu doanh thu đầu vào.
2) Phân tích và tạo bảng dự báo 3 tháng tiếp theo.
3) Dự báo phải có sai số trong biên độ +-5%.
4) Trả về JSON duy nhất theo format:
{
  "table": [
    { "ForecastedDate": "YYYY-MM-DD", "ForecastedAmount": 123 }
  ],
  "insights": ["...", "..."]
}

User query:
${query}

Dữ liệu cumulative (full):
${JSON.stringify(series.source_rows)}

Dữ liệu monthly đã chuyển đổi:
${JSON.stringify(series.monthly_rows)}

Average growth tham chiếu:
${series.average_growth}

Rules:
- table phải có đúng 3 dòng dự báo
- ForecastedAmount là số
- insights ngắn gọn, tối đa 5 ý
- chỉ trả JSON, không markdown
  `.trim();

  console.log(`[REVENUE:AI] Running analysis with ${provider}...`);
  const content = provider === "gemini" ? await callGemini(prompt) : await callOpenAi(prompt);
  const parsed = parseJsonFromText(content);
  return normalizeAiResult(parsed);
}

module.exports = { analyzeRevenueWithAi };
