const router = require("express").Router();
const auth = require("../middleware/auth");
const WorkoutBurn = require("../models/WorkoutBurn");

// GET burns for a date
router.get("/", auth, async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split("T")[0];
    const burns = await WorkoutBurn.find({ user: req.user.id, date }).sort({ createdAt: 1 });
    res.json(burns);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// POST log a burn
router.post("/", auth, async (req, res) => {
  try {
    const burn = new WorkoutBurn({ user: req.user.id, ...req.body });
    await burn.save();
    res.status(201).json(burn);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// DELETE a burn entry
router.delete("/:id", auth, async (req, res) => {
  try {
    await WorkoutBurn.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ msg: "Deleted" });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// GET daily total burn for a date
router.get("/total", auth, async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split("T")[0];
    const burns = await WorkoutBurn.find({ user: req.user.id, date });
    const total = burns.reduce((s, b) => s + b.caloriesBurned, 0);
    res.json({ total, burns });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

module.exports = router;
