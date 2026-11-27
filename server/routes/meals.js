const router = require('express').Router();
const auth = require('../middleware/auth');
const SavedMeal = require('../models/SavedMeal');

router.get('/', auth, async (req, res) => {
  try {
    const meals = await SavedMeal.find({ user: req.user.id }).sort({ timesUsed: -1 });
    res.json(meals);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

router.post('/', auth, async (req, res) => {
  try {
    const meal = new SavedMeal({ user: req.user.id, ...req.body });
    await meal.save();
    res.status(201).json(meal);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const meal = await SavedMeal.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      req.body, { new: true }
    );
    if (!meal) return res.status(404).json({ msg: 'Not found' });
    res.json(meal);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    await SavedMeal.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ msg: 'Deleted' });
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

router.post('/:id/use', auth, async (req, res) => {
  try {
    const meal = await SavedMeal.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $inc: { timesUsed: 1 } }, { new: true }
    );
    res.json(meal);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

module.exports = router;
