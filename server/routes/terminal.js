const router = require("express").Router();
const auth = require("../middleware/auth");
const FoodLog = require("../models/FoodLog");
const SavedFood = require("../models/SavedFood");
const WeightEntry = require("../models/WeightEntry");
const StepEntry = require("../models/StepEntry");
const WorkoutBurn = require("../models/WorkoutBurn");
const User = require("../models/User");

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function fmt(n) { return parseFloat((Math.round(n * 100) / 100).toFixed(2)); }

// POST /api/terminal — process a command
router.post("/", auth, async (req, res) => {
  const { command, date: bodyDate } = req.body;
  if (!command || !command.trim()) return res.json({ output: "" });

  const raw = command.trim();

  // Date priority: body date (from client session) > --date flag > today
  const dateFlag = raw.match(/--date\s+(\d{4}-\d{2}-\d{2})/);
  const date = bodyDate || (dateFlag ? dateFlag[1] : todayStr());
  const cleaned = raw.replace(/--date\s+\d{4}-\d{2}-\d{2}/, "").trim();

  const parts = cleaned.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const uid = req.user.id;

  try {
    // ── HELP ──────────────────────────────────────────────────────
    if (cmd === "help") {
      return res.json({ output: [
        "AENGINE TERMINAL v1.0",
        "─────────────────────────────────",
        "FOOD:",
        "  log <food> <amount><g|ml> [meal]",
        "    e.g. log rice 100g lunch",
        "",
        "WEIGHT:",
        "  weight am <value>",
        "  weight pm <value>",
        "",
        "STEPS:",
        "  steps <value>",
        "",
        "WORKOUT BURN:",
        "  burn <kcal> [name]",
        "    e.g. burn 600 running",
        "",
        "DATE:",
        "  date YYYY-MM-DD   — set active date for session",
        "  date today        — reset to today",
        "  (all commands use active date until reset)",
        "",
        "SUMMARY:",
        "  today              — today's summary",
        "OTHER:",
        "  clear  — clear terminal",
        "  help   — show this",
        "─────────────────────────────────",
      ].join("\n") });
    }

    // ── TODAY SUMMARY ─────────────────────────────────────────────
    if (cmd === "today") {
      const [logs, burns, steps, weight, user] = await Promise.all([
        FoodLog.find({ user: uid, date }),
        WorkoutBurn.find({ user: uid, date }),
        StepEntry.findOne({ user: uid, date }),
        WeightEntry.findOne({ user: uid, date }),
        User.findById(uid).select("calorieTarget proteinTarget stepGoal"),
      ]);

      const eaten    = logs.reduce((s, l) => s + l.calories, 0);
      const protein  = fmt(logs.reduce((s, l) => s + (l.protein || 0), 0));
      const carbs    = fmt(logs.reduce((s, l) => s + (l.carbs || 0), 0));
      const fat      = fmt(logs.reduce((s, l) => s + (l.fat || 0), 0));
      const burned   = burns.reduce((s, b) => s + b.caloriesBurned, 0);
      const net      = eaten - burned;
      const target   = user?.calorieTarget || 2000;
      const remaining = target - net;

      const lines = [
        `DATE: ${date}`,
        "─────────────────────────────────",
        `CALORIES EATEN:  ${eaten} kcal`,
        `WORKOUT BURN:    ${burned > 0 ? `-${burned}` : "0"} kcal`,
        `NET CALORIES:    ${net} / ${target} kcal`,
        `REMAINING:       ${remaining} kcal`,
        "─────────────────────────────────",
        `PROTEIN:  ${protein}g / ${user?.proteinTarget || 150}g`,
        `CARBS:    ${carbs}g`,
        `FAT:      ${fat}g`,
        "─────────────────────────────────",
        `STEPS:    ${steps?.steps || 0} / ${steps?.goalSteps || user?.stepGoal || 8000}`,
        `WEIGHT:   AM ${weight?.morningWeight || "--"} | PM ${weight?.afternoonWeight || "--"}`,
      ];
      return res.json({ output: lines.join("\n") });
    }

    // ── LOG FOOD ──────────────────────────────────────────────────
    if (cmd === "log") {
      // log <food name...> <amount><unit> [meal]
      // e.g. log chicken breast 150g lunch
      const MEALS = ["breakfast", "lunch", "dinner", "snack"];
      let meal = "snack";
      let remaining = parts.slice(1);

      // Check if last word is a meal
      if (MEALS.includes(remaining[remaining.length - 1]?.toLowerCase())) {
        meal = remaining.pop().toLowerCase();
      }

      // Last remaining part should be amount like "150g" or "200ml"
      const amountStr = remaining.pop();
      const amountMatch = amountStr?.match(/^(\d+\.?\d*)(g|ml|pcs)?$/i);
      if (!amountMatch) {
        return res.json({ output: `ERR: Invalid amount "${amountStr}". Use format: 150g or 200ml` });
      }
      const qty = parseFloat(amountMatch[1]);
      const unit = (amountMatch[2] || "g").toLowerCase();
      const foodName = remaining.join(" ").toLowerCase();

      if (!foodName) return res.json({ output: "ERR: Specify a food name. e.g. log rice 100g lunch" });

      // Search saved foods (case-insensitive)
      const food = await SavedFood.findOne({
        user: uid,
        name: { $regex: new RegExp(foodName, "i") }
      });

      if (!food) {
        return res.json({ output: `FOOD NOT FOUND: "${foodName}"\nTip: Save it first in the FOOD tab.` });
      }

      const base = food.servingSize || 100;
      const ratio = qty / base;
      const entry = {
        user: uid, date, mealType: meal,
        name: food.name,
        calories: Math.round(food.calories * ratio),
        protein:  fmt(food.protein  * ratio),
        carbs:    fmt(food.carbs    * ratio),
        fat:      fmt(food.fat      * ratio),
        qty, unit,
        baseCalories: food.calories, baseProtein: food.protein,
        baseCarbs: food.carbs, baseFat: food.fat, baseQty: base,
      };
      await FoodLog.create(entry);
      await SavedFood.findByIdAndUpdate(food._id, { $inc: { timesUsed: 1 } });

      return res.json({ output: [
        `LOGGED: ${food.name} (${qty}${unit}) → ${meal.toUpperCase()}`,
        `  ${entry.calories} kcal | ${entry.protein}g P | ${entry.carbs}g C | ${entry.fat}g F`,
        date !== todayStr() ? `  DATE: ${date}` : "",
      ].filter(Boolean).join("\n") });
    }

    // ── WEIGHT ────────────────────────────────────────────────────
    if (cmd === "weight") {
      const period = parts[1]?.toLowerCase(); // am or pm
      const value  = parseFloat(parts[2]);
      if (!["am","pm"].includes(period) || isNaN(value)) {
        return res.json({ output: "ERR: Usage: weight am 75.5  OR  weight pm 76.0" });
      }
      const field = period === "am" ? "morningWeight" : "afternoonWeight";
      await WeightEntry.findOneAndUpdate(
        { user: uid, date },
        { [field]: value },
        { upsert: true, new: true }
      );
      return res.json({ output: `WEIGHT ${period.toUpperCase()}: ${value} kg saved.${date !== todayStr() ? ` (${date})` : ""}` });
    }

    // ── STEPS ─────────────────────────────────────────────────────
    if (cmd === "steps") {
      const value = parseInt(parts[1]);
      if (isNaN(value) || value < 0) {
        return res.json({ output: "ERR: Usage: steps 8500" });
      }
      const user = await User.findById(uid).select("stepGoal");
      await StepEntry.findOneAndUpdate(
        { user: uid, date },
        { steps: value, goalSteps: user?.stepGoal || 8000 },
        { upsert: true, new: true }
      );
      return res.json({ output: `STEPS: ${value.toLocaleString()} logged.${date !== todayStr() ? ` (${date})` : ""}` });
    }

    // ── BURN ──────────────────────────────────────────────────────
    if (cmd === "burn") {
      const kcal = parseInt(parts[1]);
      if (isNaN(kcal) || kcal <= 0) {
        return res.json({ output: "ERR: Usage: burn 600 [name]\n  e.g. burn 600 running" });
      }
      const name = parts.slice(2).join(" ") || "Workout";
      await WorkoutBurn.create({ user: uid, date, name, caloriesBurned: kcal });
      return res.json({ output: `BURN LOGGED: ${name} — ${kcal} kcal burned.${date !== todayStr() ? ` (${date})` : ""}` });
    }

    // ── CLEAR ─────────────────────────────────────────────────────
    if (cmd === "clear") {
      return res.json({ output: "__CLEAR__" });
    }

    // ── UNKNOWN ───────────────────────────────────────────────────
    return res.json({ output: `UNKNOWN COMMAND: "${cmd}"\nType "help" for available commands.` });

  } catch (err) {
    return res.status(500).json({ output: `SERVER ERROR: ${err.message}` });
  }
});

module.exports = router;
