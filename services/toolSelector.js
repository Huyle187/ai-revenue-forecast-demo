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

function extractContentFromChatCompletion(responseData) {
  return responseData?.choices?.[0]?.message?.content ?? "";
}

function parsePlannerOutput(content) {
  const parsed = safeJsonParse(content);
  if (parsed) return parsed;

  const jsonBlockMatch = content.match(/```json\s*([\s\S]*?)```/i);
  if (jsonBlockMatch?.[1]) {
    const fromBlock = safeJsonParse(jsonBlockMatch[1]);
    if (fromBlock) return fromBlock;
  }

  const objectMatch = content.match(/\{[\s\S]*\}/);
  if (objectMatch?.[0]) {
    const fromObject = safeJsonParse(objectMatch[0]);
    if (fromObject) return fromObject;
  }

  throw new Error("Planner response is not valid JSON");
}

async function callOpenAiPlanner(prompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  if (!apiKey) {
    throw new Error("Missing OPENAI_API_KEY in environment variables");
  }

  const response = await axios.post(
    "https://api.openai.com/v1/chat/completions",
    {
      model,
      temperature: 0,
      messages: [
        {
          role: "system",
          content: "Return valid JSON only.",
        },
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

  return extractContentFromChatCompletion(response.data);
}

async function callGeminiPlanner(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  const preferred = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const candidates = Array.from(
    new Set([preferred, "gemini-flash-latest", "gemini-2.0-flash", "gemini-1.5-flash"])
  );

  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY in environment variables");
  }

  let lastError = null;
  for (const model of candidates) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const response = await axios.post(
        url,
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0,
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
  throw new Error(`Gemini planner call failed: ${detail}`);
}

async function selectTool(query, tools) {
  if (!Array.isArray(tools) || tools.length === 0) {
    throw new Error("No tools configured");
  }

  if (isTrue(process.env.MOCK_AI)) {
    return {
      tool: tools[0].name,
      reason: "MOCK_AI=true, using default tool",
    };
  }

  const provider = (process.env.AI_PROVIDER || "openai").toLowerCase();
  console.log(`[AGENT:PLANNER] Selecting tool with ${provider}...`);

  const prompt = `
You are a planning assistant for backend API tool selection.
Choose exactly one tool based on the user query.
Do not execute any tool. Only choose.

User query:
${query}

Available tools:
${JSON.stringify(tools)}

Return STRICT JSON only:
{
  "tool": "tool_name",
  "reason": "short explanation"
}
  `.trim();

  const content =
    provider === "gemini"
      ? await callGeminiPlanner(prompt)
      : await callOpenAiPlanner(prompt);
  const parsed = parsePlannerOutput(content);

  return {
    tool: parsed.tool,
    reason: parsed.reason || "Selected by planner",
  };
}

module.exports = { selectTool };
