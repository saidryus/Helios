// Optional LLM fallback for food lines the local matcher could not resolve.
// Kept server-side: the API key is never exposed to the client.
// Uses Node 18's built-in fetch, so no new dependency is needed.

const { parseLine, scaleFromBase } = require("./foodMatch");

const ENDPOINT = process.env.LLM_API_URL || "https://api.openai.com/v1/chat/completions";
const MODEL = process.env.LLM_MODEL || "gpt-4o-mini";

const SYSTEM = [
  "You estimate nutrition for personal food journal entries.",
  "Return only a JSON object, no prose and no markdown.",
  "For each line give nutrition PER 100 g/ml/pcs in the given unit.",
  "Use conservative, plausible values. If unsure, lower confidence.",
  'Shape: {"results":[{"index":0,"name":"short food name","calories":0,"protein":0,"carbs":0,"fat":0,"confidence":0.0}]}',
  "Include one result per input line, in the same order.",
].join(" ");

function cleanJson(text) {
  const stripped = String(text || "").trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(stripped.slice(start, end + 1)); } catch { return null; }
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

async function estimateFoods(lines) {
  // Array aligned with `lines`; null means "not estimated".
  const out = lines.map(() => null);
  if (!process.env.LLM_API_KEY) return out;

  const candidates = lines
    .map((line, index) => ({ index, parsed: parseLine(line) }))
    .filter(x => x.parsed.name && x.parsed.qty != null);
  if (!candidates.length) return out;

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: JSON.stringify(lines) },
        ],
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return out;

    const payload = cleanJson(await response.text());
    const content = payload?.choices?.[0]?.message?.content;
    const data = cleanJson(content) || (Array.isArray(payload?.results) ? payload : null);
    const rows = Array.isArray(data?.results) ? data.results : [];
    for (const row of rows) {
      const index = Number(row?.index);
      const hit = candidates.find(c => c.index === index);
      if (!hit) continue;
      const { parsed } = hit;
      const base = {
        calories: num(row.calories),
        protein: num(row.protein),
        carbs: num(row.carbs),
        fat: num(row.fat),
        qty: 100,
        unit: parsed.unit || "g",
      };
      out[index] = {
        status: "estimated",
        name: String(row.name || parsed.name).slice(0, 120),
        qty: parsed.qty,
        unit: parsed.unit || "g",
        confidence: num(row.confidence, 0.5),
        base,
        ...scaleFromBase(base, parsed.qty),
      };
    }
  } catch {
    // LLM is optional — recognition simply stays unresolved on failure.
  }
  return out;
}

module.exports = { estimateFoods };
