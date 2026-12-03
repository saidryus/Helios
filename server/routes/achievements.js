const router = require("express").Router();
const auth = require("../middleware/auth");
const Achievement = require("../models/Achievement");
const FoodLog = require("../models/FoodLog");
const StepEntry = require("../models/StepEntry");
const WorkoutSession = require("../models/WorkoutSession");
const WorkoutSet = require("../models/WorkoutSet");

// Achievement definitions
const ACHIEVEMENTS = [
  { key: "first_log",        label: "First Log",        desc: "Log your first food entry",                icon: ">_"   },
  { key: "week_warrior",     label: "Week Warrior",     desc: "Log food 7 days in a row",                 icon: "7x"   },
  { key: "month_logger",     label: "Consistent",       desc: "Log food for 30 days total",               icon: "30d"  },
  { key: "first_steps",      label: "First Steps",      desc: "Log your first step count",                icon: "->"   },
  { key: "step_king",        label: "Step King",        desc: "Hit your step goal 7 days in a row",       icon: ">>>"  },
  { key: "first_workout",    label: "First Session",    desc: "Complete your first workout session",      icon: "[1]"  },
  { key: "iron_will",        label: "Iron Will",        desc: "Complete 10 workout sessions",             icon: "x10"  },
  { key: "heavy_lifter",     label: "Heavy Lifter",     desc: "Log a set of 100kg or more",               icon: "100"  },
  { key: "triple_streak",    label: "Triple Threat",    desc: "Active logging, step, and workout streaks at once", icon: "3x" },
];

function today() { return new Date().toISOString().split("T")[0]; }
function datesBefore(n) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    arr.push(d.toISOString().split("T")[0]);
  }
  return arr;
}
function calcStreak(dates, set) {
  let s = 0;
  for (const d of dates) { if (set.has(d)) s++; else break; }
  return s;
}

// GET /api/achievements — returns all achievements with unlocked status
router.get("/", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const unlocked = await Achievement.find({ user: userId });
    const unlockedMap = {};
    unlocked.forEach(a => { unlockedMap[a.key] = a.unlockedAt; });

    const result = ACHIEVEMENTS.map(a => ({
      ...a,
      unlocked: !!unlockedMap[a.key],
      unlockedAt: unlockedMap[a.key] || null,
    }));
    res.json(result);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// POST /api/achievements/check — evaluate and unlock new achievements, returns newly unlocked
router.post("/check", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const days = datesBefore(90);

    // Gather data
    const [logs, steps, sessions, sets, existing] = await Promise.all([
      FoodLog.find({ user: userId, date: { $in: days } }).select("date"),
      StepEntry.find({ user: userId, date: { $in: days } }),
      WorkoutSession.find({ user: userId, completed: true }).select("date"),
      WorkoutSet.find({ user: userId, weight: { $gte: 100 } }).limit(1),
      Achievement.find({ user: userId }).select("key"),
    ]);

    const existingKeys = new Set(existing.map(a => a.key));
    const logDates = new Set(logs.map(l => l.date));
    const stepGoalDates = new Set(steps.filter(s => s.steps >= (s.goalSteps || 1)).map(s => s.date));
    const sessionDates = new Set(sessions.map(s => s.date));
    const totalLogDays = logDates.size;
    const totalSessions = sessions.length;
    const loggingStreak = calcStreak(days, logDates);
    const stepStreak = calcStreak(days, stepGoalDates);
    const workoutStreak = calcStreak(days, sessionDates);

    const toUnlock = [];

    const check = (key, condition) => {
      if (!existingKeys.has(key) && condition) toUnlock.push(key);
    };

    check("first_log",     totalLogDays >= 1);
    check("week_warrior",  loggingStreak >= 7);
    check("month_logger",  totalLogDays >= 30);
    check("first_steps",   steps.length >= 1);
    check("step_king",     stepStreak >= 7);
    check("first_workout", totalSessions >= 1);
    check("iron_will",     totalSessions >= 10);
    check("heavy_lifter",  sets.length >= 1);
    check("triple_streak", loggingStreak >= 3 && stepStreak >= 3 && workoutStreak >= 3);

    // Unlock new ones
    const newlyUnlocked = [];
    for (const key of toUnlock) {
      try {
        const a = await Achievement.create({ user: userId, key });
        const def = ACHIEVEMENTS.find(x => x.key === key);
        newlyUnlocked.push({ ...def, unlockedAt: a.unlockedAt });
      } catch {} // ignore duplicate
    }

    res.json({ newlyUnlocked });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

module.exports = router;
