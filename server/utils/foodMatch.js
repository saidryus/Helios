// Line-based food recognition for the journal editor.
// Pure helpers — no database writes happen here.

const mongoose = require("mongoose");
const SavedFood = require("../models/SavedFood");
const FoodLog = require("../models/FoodLog");

// Trailing amount, e.g. "milo 24g", "rice 1.5 cups", "oats 200"
const TRAILING_AMOUNT = /(\d+(?:[.,]\d+)?)\s*(kg|ml|l|oz|pcs|pc|cups?|tbsp|tsp|g)?\s*$/i;
// Leading amount, e.g. "200g chicken breast"
const LEADING_AMOUNT = /^(\d+(?:[.,]\d+)?)\s*(kg|ml|l|oz|pcs|pc|cups?|tbsp|tsp|g)\s+/i;

const UNITS = {
  g:    { unit: "g",    factor: 1 },
  kg:   { unit: "g",    factor: 1000 },
  oz:   { unit: "g",    factor: 28.3495 },
  mg:   { unit: "g",    factor: 0.001 },
  ml:   { unit: "ml",   factor: 1 },
  l:    { unit: "ml",   factor: 1000 },
  pcs:  { unit: "pcs",  factor: 1 },
  pc:   { unit: "pcs",  factor: 1 },
  cup:  { unit: "ml",   factor: 240 },
  cups: { unit: "ml",   factor: 240 },
  tbsp: { unit: "ml",   factor: 15 },
  tsp:  { unit: "ml",   factor: 5 },
};

const fmt = (n) => Math.round((Number(n) || 0) * 100) / 100;

function parseLine(raw) {
  if (raw == null) return { raw: "", name: "", qty: null, unit: null, complete: false };
  const source = String(raw);
  const trimmed = source.trim();
  if (!trimmed) return { raw: source, name: "", qty: null, unit: null, complete: false };

  let match = trimmed.match(TRAILING_AMOUNT);
  let position = "trailing";
  if (!match || match[1] === trimmed) {
    match = trimmed.match(LEADING_AMOUNT);
    position = "leading";
  }

  if (!match) {
    return { raw: source, name: trimmed, qty: null, unit: null, complete: false };
  }

  const number = parseFloat(match[1].replace(",", "."));
  if (!isFinite(number) || number <= 0) {
    return { raw: source, name: trimmed, qty: null, unit: null, complete: false };
  }

  const key = (match[2] || "pcs").toLowerCase();
  const normalized = UNITS[key] || UNITS.pcs;
  const qty = fmt(number * normalized.factor);
  let name;
  if (position === "leading") {
    name = trimmed.slice(match[0].length).trim();
  } else {
    name = trimmed.slice(0, trimmed.length - match[0].length).trim();
  }

  return {
    raw: source,
    name,
    qty,
    unit: normalized.unit,
    complete: name.length > 0,
  };
}

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// High score for substring matches ("pandesal" inside "pandesal from local bakery"),
// then token overlap for reordered/extra words.
function similarity(name, candidate) {
  const a = normalize(name);
  const b = normalize(candidate);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b)) return 0.92 + Math.min(0.07, b.length / a.length * 0.07);
  if (b.includes(a)) return 0.86;

  const at = a.split(" ").filter(t => t.length > 1);
  const bt = b.split(" ").filter(t => t.length > 1);
  if (!at.length || !bt.length) return 0;
  const shared = at.filter(t => bt.includes(t)).length;
  if (!shared) return 0;
  return (shared / Math.max(at.length, bt.length)) * (shared >= 2 ? 0.9 : 0.65);
}

function bestMatch(name, candidates) {
  let best = null;
  let bestScore = 0;
  for (const candidate of candidates) {
    const score = similarity(name, candidate.name);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return bestScore >= 0.72 ? best : null;
}

function scaleFromBase(base, qty) {
  const baseQty = base.qty && base.qty > 0 ? base.qty : 100;
  const ratio = qty / baseQty;
  return {
    calories: Math.round(base.calories * ratio),
    protein: fmt(base.protein * ratio),
    carbs: fmt(base.carbs * ratio),
    fat: fmt(base.fat * ratio),
  };
}

function baseFromSaved(food, qty, unit) {
  return {
    calories: Number(food.calories) || 0,
    protein: Number(food.protein) || 0,
    carbs: Number(food.carbs) || 0,
    fat: Number(food.fat) || 0,
    qty: Number(food.servingSize) || 100,
    unit: food.unit || "g",
  };
}

function baseFromLog(log, qty, unit) {
  const baseQty = log.baseQty || log.qty || 100;
  const fallbackRatio = (log.qty && log.qty > 0) ? 100 / log.qty : 1;
  return {
    calories: log.baseCalories ?? ((log.calories || 0) * fallbackRatio),
    protein: log.baseProtein ?? ((log.protein || 0) * fallbackRatio),
    carbs: log.baseCarbs ?? ((log.carbs || 0) * fallbackRatio),
    fat: log.baseFat ?? ((log.fat || 0) * fallbackRatio),
    qty: baseQty,
    unit: log.unit || unit || "g",
  };
}

async function resolveLines(userId, lines) {
  const parsed = lines.map(parseLine);
  const saved = await SavedFood.find({ user: userId }).sort({ timesUsed: -1 }).lean();

  // Distinct food names from history, most recent first.
  const history = await FoodLog.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(userId), name: { $exists: true, $ne: null } } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: "$name", name: { $first: "$name" }, log: { $first: "$$ROOT" } } },
    { $replaceRoot: { newRoot: "$log" } },
    { $limit: 300 },
  ]);

  return parsed.map(p => {
    if (!p.name) return { status: p.raw && p.raw.trim() ? "incomplete" : "blank", ...p };
    if (p.qty == null) return { status: "incomplete", ...p };

    const savedMatch = bestMatch(p.name, saved.map(f => ({ name: f.name, doc: f })));
    if (savedMatch) {
      const base = baseFromSaved(savedMatch.doc, p.qty, p.unit);
      return {
        status: "matched",
        ...p,
        foodId: savedMatch.doc._id,
        sourceName: savedMatch.doc.name,
        base,
        ...scaleFromBase(base, p.qty),
      };
    }

    const historyMatch = bestMatch(p.name, history.map(l => ({ name: l.name, doc: l })));
    if (historyMatch) {
      const base = baseFromLog(historyMatch.doc, p.qty, p.unit);
      return {
        status: "history",
        ...p,
        sourceName: historyMatch.doc.name,
        base,
        ...scaleFromBase(base, p.qty),
      };
    }

    return { status: "unresolved", ...p };
  });
}

module.exports = { parseLine, normalize, similarity, resolveLines, scaleFromBase };
