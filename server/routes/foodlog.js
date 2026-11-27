const router = require("express").Router();
const auth = require("../middleware/auth");
const FoodLog = require("../models/FoodLog");
const { resolveLines } = require("../utils/foodMatch");
const { estimateFoods } = require("../utils/llmFood");
const { lookupFood, forceLookup } = require("../utils/foodLookup");

router.get("/", auth, async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split("T")[0];
    const logs = await FoodLog.find({ user: req.user.id, date }).sort({ createdAt: 1 });
    res.json(logs);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// Resolve pasted/typed journal lines without writing anything.
router.post("/resolve", auth, async (req, res) => {
  try {
    const lines = Array.isArray(req.body.lines) ? req.body.lines.slice(0, 500) : [];
    const results = await resolveLines(req.user.id, lines);

    await Promise.all(
      results.map(async (result, i) => {
        if (result.status !== "unresolved" || result.qty == null) return;
        const hit = await lookupFood(result.name, result.qty, result.unit || "g");
        if (hit) results[i] = hit;
      })
    );

    res.json({ results });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// Optional fallback: estimate only the lines local recognition could not resolve.
router.post("/estimate", auth, async (req, res) => {
  try {
    const lines = Array.isArray(req.body.lines) ? req.body.lines.slice(0, 100) : [];
    const results = await estimateFoods(lines);
    res.json({ results });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// Force a fresh Tavily web lookup, bypassing cache. Used by RE-LOOKUP button.
router.post("/lookup", auth, async (req, res) => {
  try {
    const { name, qty, unit } = req.body;
    if (!name) return res.status(400).json({ msg: "name required" });
    const result = await forceLookup(name, parseFloat(qty) || 100, unit || "g");
    if (!result) return res.status(404).json({ msg: "No results found" });
    res.json(result);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

router.post("/", auth, async (req, res) => {
  try {
    if (req.body.lineKey) {
      const existing = await FoodLog.findOne({ user: req.user.id, lineKey: req.body.lineKey });
      if (existing) return res.json(existing);
    }
    const entry = new FoodLog({ user: req.user.id, ...req.body });
    await entry.save();
    res.status(201).json(entry);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

router.put("/:id", auth, async (req, res) => {
  try {
    const entry = await FoodLog.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      req.body,
      { new: true }
    );
    if (!entry) return res.status(404).json({ msg: "Not found" });
    res.json(entry);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

router.delete("/:id", auth, async (req, res) => {
  try {
    await FoodLog.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ msg: "Deleted" });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

router.get("/weekly", auth, async (req, res) => {
  try {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(d.toISOString().split("T")[0]);
    }
    const logs = await FoodLog.find({ user: req.user.id, date: { $in: days } });
    const summary = days.map(date => {
      const dl = logs.filter(l => l.date === date);
      return {
        date,
        calories: dl.reduce((s, l) => s + l.calories, 0),
        protein:  dl.reduce((s, l) => s + l.protein, 0),
        carbs:    dl.reduce((s, l) => s + l.carbs, 0),
        fat:      dl.reduce((s, l) => s + l.fat, 0),
      };
    });
    res.json(summary);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

module.exports = router;
