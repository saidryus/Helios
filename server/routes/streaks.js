// Computes streaks and achievements on the fly from existing data.
// No separate streak model needed — derived from logs, steps, sessions.

const router = require("express").Router();
const auth = require("../middleware/auth");
const FoodLog = require("../models/FoodLog");
const StepEntry = require("../models/StepEntry");
const WorkoutSession = require("../models/WorkoutSession");
const WorkoutSet = require("../models/WorkoutSet");
const User = require("../models/User");

function today() { return new Date().toISOString().split("T")[0]; }

function datesBefore(n) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    arr.push(d.toISOString().split("T")[0]);
  }
  return arr; // [today, yesterday, ...]
}

function calcStreak(dates, hasDataSet) {
  // dates is [today, yesterday, ...] — count consecutive from today
  let streak = 0;
  for (const d of dates) {
    if (hasDataSet.has(d)) streak++;
    else break;
  }
  return streak;
}

// GET /api/streaks
router.get("/", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const days = datesBefore(90);

    // Logging streak — days with at least 1 food log
    const logs = await FoodLog.find({ user: userId, date: { $in: days } }).select("date");
    const logDates = new Set(logs.map(l => l.date));
    const loggingStreak = calcStreak(days, logDates);

    // Step streak — days where steps >= goalSteps
    const steps = await StepEntry.find({ user: userId, date: { $in: days } });
    const stepDates = new Set(steps.filter(s => s.steps >= (s.goalSteps || 1)).map(s => s.date));
    const stepStreak = calcStreak(days, stepDates);

    // Workout streak — days with a completed session
    const sessions = await WorkoutSession.find({ user: userId, date: { $in: days }, completed: true }).select("date");
    const sessionDates = new Set(sessions.map(s => s.date));
    const workoutStreak = calcStreak(days, sessionDates);

    res.json({ loggingStreak, stepStreak, workoutStreak });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

module.exports = router;
