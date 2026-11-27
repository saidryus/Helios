// foodLookup.js
// Orchestrates the web-search fallback pipeline for unresolved food lines.
//
// Resolution order for a single food name:
//   1. FoodCache (MongoDB) — free, instant
//   2. Groq blind estimate — free, fast, works for common foods
//   3. Tavily search + Groq extraction — 1 Tavily credit, used as last resort
//
// All results are stored in FoodCache so the same food is never looked up twice.

const FoodCache = require("../models/FoodCache");
const { searchFoodNutrition } = require("./tavilySearch");
const { parseLine, scaleFromBase } = require("./foodMatch");

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL || "llama3-8b-8192";

const fmt = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : fb; };

function normalizeKey(name, unit) {
  const n = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return unit === "pcs" ? `${n}__pcs` : n;
}

// Ask Groq to estimate macros per 100g for a food name, with optional
// context text from a web search. Returns a plain object or null.
async function askGroq(foodName, contextText = null, unit = "g") {
  const key = process.env.GROQ_API_KEY;
  if (!key) { console.log("[foodLookup] GROQ_API_KEY not set, skipping"); return null; }

  const perUnit = unit === "pcs" ? "per 1 piece (whole unit)" : unit === "ml" ? "per 100ml" : "per 100g";

  const systemPrompt = [
    "You estimate nutrition for food journal entries.",
    "Return ONLY a JSON object — no prose, no markdown.",
    `Give macros ${perUnit}.`,
    "Use conservative, realistic values.",
    "If a web search context is provided, prefer those numbers over your training data.",
    'Shape: {"name":"short food name","calories":0,"protein":0,"carbs":0,"fat":0,"unit":"g","confidence":0.0}',
    `The "unit" field must be "${unit === "pcs" ? "pcs" : unit === "ml" ? "ml" : "g"}".`,
    "confidence is 0.0–1.0. Use ≥0.75 only when you are reasonably sure.",
  ].join(" ");

  const userContent = contextText
    ? `Food: "${foodName}"\n\nWeb search context:\n${contextText}`
    : `Food: "${foodName}"`;

  try {
    const res = await fetch(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[foodLookup] Groq error ${res.status}:`, errText);
      return null;
    }

    const payload = await res.json();
    const raw = payload?.choices?.[0]?.message?.content;
    if (!raw) return null;

    // Strip markdown fences if present
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const data = JSON.parse(cleaned);

    if (!data || num(data.calories) === 0) return null;

    return {
      name:       String(data.name || foodName).slice(0, 120),
      calories:   num(data.calories),
      protein:    num(data.protein),
      carbs:      num(data.carbs),
      fat:        num(data.fat),
      unit:       ["g", "ml", "pcs"].includes(data.unit) ? data.unit : "g",
      confidence: num(data.confidence, 0.5),
    };
  } catch (e) {
    console.error("[foodLookup] Groq exception:", e.message);
    return null;
  }
}

// Save a lookup result to the cache.
async function saveToCache(key, result, source) {
  try {
    await FoodCache.findOneAndUpdate(
      { key },
      {
        key,
        name:     result.name,
        calories: result.calories,
        protein:  result.protein,
        carbs:    result.carbs,
        fat:      result.fat,
        unit:     result.unit || "g",
        source,
        cachedAt: new Date(),
      },
      { upsert: true, new: true }
    );
  } catch {
    // Cache write failure is non-fatal
  }
}

/**
 * Look up a single food name and return scaled macros for the given qty.
 * Returns a result object in the same shape as resolveLines() results,
 * or null if nothing could be found.
 *
 * @param {string} foodName  - raw food name from the parsed journal line
 * @param {number} qty       - quantity in the line's unit
 * @param {string} unit      - "g" | "ml" | "pcs"
 */
async function lookupFood(foodName, qty, unit) {
  const cacheKey = normalizeKey(foodName, unit);
  if (!cacheKey) return null;
  console.log(`[foodLookup] looking up "${foodName}" unit=${unit} (key: "${cacheKey}")`);

  const baseQty = unit === "pcs" ? 1 : 100;

  // ── Step 1: Check cache ───────────────────────────────────────────────────
  const cached = await FoodCache.findOne({ key: cacheKey }).lean();
  if (cached) {
    const base = {
      calories: cached.calories,
      protein:  cached.protein,
      carbs:    cached.carbs,
      fat:      cached.fat,
      qty:      cached.unit === "pcs" ? 1 : 100,
      unit:     cached.unit || "g",
    };
    return {
      status:  "cached",
      name:    cached.name,
      qty,
      unit:    cached.unit || unit || "g",
      base,
      source:  cached.source,
      ...scaleFromBase(base, qty),
    };
  }

  // ── Step 2: Groq blind estimate ───────────────────────────────────────────
  const groqResult = await askGroq(foodName, null, unit);
  if (groqResult && groqResult.confidence >= 0.75) {
    await saveToCache(cacheKey, groqResult, "groq");
    const base = {
      calories: groqResult.calories,
      protein:  groqResult.protein,
      carbs:    groqResult.carbs,
      fat:      groqResult.fat,
      qty:      groqResult.unit === "pcs" ? 1 : 100,
      unit:     groqResult.unit || "g",
    };
    return {
      status: "groq",
      name:   groqResult.name,
      qty,
      unit:   groqResult.unit || unit || "g",
      base,
      ...scaleFromBase(base, qty),
    };
  }

  // ── Step 3: Tavily search + Groq extraction (Groq was unsure) ────────────
  const snippets = await searchFoodNutrition(foodName);
  if (snippets) {
    const webResult = await askGroq(foodName, snippets, unit);
    if (webResult && webResult.calories > 0) {
      await saveToCache(cacheKey, webResult, "tavily+groq");
      const base = {
        calories: webResult.calories,
        protein:  webResult.protein,
        carbs:    webResult.carbs,
        fat:      webResult.fat,
        qty:      webResult.unit === "pcs" ? 1 : 100,
        unit:     webResult.unit || "g",
      };
      return {
        status: "tavily+groq",
        name:   webResult.name,
        qty,
        unit:   webResult.unit || unit || "g",
        base,
        ...scaleFromBase(base, qty),
      };
    }
  }

  // ── Step 4: Groq last resort (low confidence but better than nothing) ────
  if (groqResult && groqResult.calories > 0) {
    await saveToCache(cacheKey, groqResult, "groq");
    const base = {
      calories: groqResult.calories,
      protein:  groqResult.protein,
      carbs:    groqResult.carbs,
      fat:      groqResult.fat,
      qty:      groqResult.unit === "pcs" ? 1 : 100,
      unit:     groqResult.unit || "g",
    };
    return {
      status: "groq",
      name:   groqResult.name,
      qty,
      unit:   groqResult.unit || unit || "g",
      base,
      ...scaleFromBase(base, qty),
    };
  }

  return null;
}

/**
 * Force a fresh Tavily+Groq lookup, deleting any existing cache entry first.
 * Used by the RE-LOOKUP button in the journal.
 */
async function forceLookup(foodName, qty, unit) {
  const cacheKey = normalizeKey(foodName, unit);
  if (!cacheKey) return null;

  try { await FoodCache.deleteOne({ key: cacheKey }); } catch { /* non-fatal */ }

  const snippets = await searchFoodNutrition(foodName);
  if (!snippets) return await _groqLookup(foodName, qty, unit, null);

  const webResult = await askGroq(foodName, snippets, unit);
  if (webResult && webResult.calories > 0) {
    await saveToCache(cacheKey, webResult, "tavily+groq");
    const base = {
      calories: webResult.calories,
      protein:  webResult.protein,
      carbs:    webResult.carbs,
      fat:      webResult.fat,
      qty:      webResult.unit === "pcs" ? 1 : 100,
      unit:     webResult.unit || "g",
    };
    return {
      status: "tavily+groq",
      name:   webResult.name,
      qty,
      unit:   webResult.unit || unit || "g",
      base,
      ...scaleFromBase(base, qty),
    };
  }
  return null;
}

async function _groqLookup(foodName, qty, unit, snippets) {
  const groqResult = await askGroq(foodName, snippets, unit);
  if (!groqResult || groqResult.calories === 0) return null;
  const cacheKey = normalizeKey(foodName, unit);
  await saveToCache(cacheKey, groqResult, "groq");
  const base = {
    calories: groqResult.calories,
    protein:  groqResult.protein,
    carbs:    groqResult.carbs,
    fat:      groqResult.fat,
    qty:      groqResult.unit === "pcs" ? 1 : 100,
    unit:     groqResult.unit || "g",
  };
  return {
    status: "groq",
    name:   groqResult.name,
    qty,
    unit:   groqResult.unit || unit || "g",
    base,
    ...scaleFromBase(base, qty),
  };
}

module.exports = { lookupFood, forceLookup };
