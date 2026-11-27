const router = require("express").Router();
const auth = require("../middleware/auth");
const Workout = require("../models/Workout");

// GET all workouts, optionally filtered by day
router.get("/", auth, async (req, res) => {
  try {
    const filter = { user: req.user.id };
    if (req.query.day) filter.day = req.query.day;
    const workouts = await Workout.find(filter).sort({ createdAt: 1 });
    res.json(workouts);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// POST create
router.post("/", auth, async (req, res) => {
  try {
    const workout = new Workout({ user: req.user.id, ...req.body });
    await workout.save();
    res.status(201).json(workout);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// PUT update
router.put("/:id", auth, async (req, res) => {
  try {
    const workout = await Workout.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      req.body, { new: true }
    );
    if (!workout) return res.status(404).json({ msg: "Not found" });
    res.json(workout);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// DELETE
router.delete("/:id", auth, async (req, res) => {
  try {
    await Workout.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ msg: "Deleted" });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

module.exports = router;
