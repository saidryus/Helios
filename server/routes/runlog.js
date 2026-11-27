const router = require("express").Router();
const auth = require("../middleware/auth");
const RunLog = require("../models/RunLog");
const WorkoutBurn = require("../models/WorkoutBurn");

// GET all runs for user (newest first)
router.get("/", auth, async (req, res) => {
  try {
    const runs = await RunLog.find({ user: req.user.id }).sort({ date: -1, createdAt: -1 });
    res.json(runs);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// POST log a run
router.post("/", auth, async (req, res) => {
  try {
    const { distance, distanceUnit, timeSeconds, pace, caloriesBurned, notes, date } = req.body;
    const today = new Date().toISOString().slice(0, 10);
    const run = new RunLog({
      user: req.user.id,
      date: date || today,
      distance,
      distanceUnit: distanceUnit || "km",
      timeSeconds,
      pace,
      caloriesBurned: caloriesBurned || 0,
      notes: notes || "",
    });
    await run.save();

    // Optionally feed into workout burn
    if (caloriesBurned && caloriesBurned > 0) {
      const burnDate = date || today;
      let burn = await WorkoutBurn.findOne({ user: req.user.id, date: burnDate });
      if (burn) {
        burn.calories += caloriesBurned;
        await burn.save();
      } else {
        await new WorkoutBurn({ user: req.user.id, date: burnDate, calories: caloriesBurned, note: `Run ${distance}${distanceUnit || "km"}` }).save();
      }
    }

    res.status(201).json(run);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// DELETE a run
router.delete("/:id", auth, async (req, res) => {
  try {
    await RunLog.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ msg: "Deleted" });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

module.exports = router;
