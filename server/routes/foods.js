const router = require('express').Router();
const auth = require('../middleware/auth');
const SavedFood = require('../models/SavedFood');

// GET all saved foods sorted by timesUsed
router.get('/', auth, async (req, res) => {
  try {
    const foods = await SavedFood.find({ user: req.user.id }).sort({ timesUsed: -1 });
    res.json(foods);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// POST create saved food
router.post('/', auth, async (req, res) => {
  try {
    const food = new SavedFood({ user: req.user.id, ...req.body });
    await food.save();
    res.status(201).json(food);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// PUT update saved food
router.put('/:id', auth, async (req, res) => {
  try {
    const food = await SavedFood.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id }, req.body, { new: true }
    );
    if (!food) return res.status(404).json({ msg: 'Not found' });
    res.json(food);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// DELETE saved food
router.delete('/:id', auth, async (req, res) => {
  try {
    await SavedFood.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ msg: 'Deleted' });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// POST increment timesUsed
router.post('/:id/use', auth, async (req, res) => {
  try {
    const food = await SavedFood.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $inc: { timesUsed: 1 } }, { new: true }
    );
    res.json(food);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});


// GET /api/foods/search?q=... — search saved foods + past log history
router.get("/search", auth, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.trim().length < 1) return res.json([]);

    const FoodLog = require("../models/FoodLog");
    const mongoose = require("mongoose");
    const regex = new RegExp(q, "i");
    const userId = new mongoose.Types.ObjectId(req.user.id);

    // Search saved foods
    const saved = await SavedFood.find({ user: req.user.id, name: regex })
      .sort({ timesUsed: -1 }).limit(8);

    // Search past log entries — distinct by name, pick most recent
    const logMatches = await FoodLog.aggregate([
      { $match: { user: userId, name: { $regex: q, $options: "i" } } },
      { $sort: { createdAt: -1 } },
      { $group: {
          _id: "$name",
          name:     { $first: "$name" },
          calories: { $first: "$calories" },
          protein:  { $first: "$protein" },
          carbs:    { $first: "$carbs" },
          fat:      { $first: "$fat" },
          qty:      { $first: "$qty" },
          unit:     { $first: "$unit" },
          baseCalories: { $first: "$baseCalories" },
          baseProtein:  { $first: "$baseProtein" },
          baseCarbs:    { $first: "$baseCarbs" },
          baseFat:      { $first: "$baseFat" },
          baseQty:      { $first: "$baseQty" },
      }},
      { $limit: 8 }
    ]);

    // Merge: saved foods first, then log history not already in saved
    const savedNames = new Set(saved.map(f => f.name.toLowerCase()));
    const fromLogs = logMatches
      .filter(l => !savedNames.has(l.name.toLowerCase()))
      .map(l => ({ ...l, _fromLog: true }));

    res.json([...saved, ...fromLogs]);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

module.exports = router;


