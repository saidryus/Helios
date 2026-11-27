const router = require('express').Router();
const auth = require('../middleware/auth');
const WeightEntry = require('../models/WeightEntry');

// GET weight entries (last 30 days, or all if ?all=true)
router.get('/', auth, async (req, res) => {
  try {
    const all = req.query.all === 'true';
    let query = WeightEntry.find({ user: req.user.id }).sort({ date: -1 });
    if (!all) query = query.limit(30);
    const entries = await query;
    res.json(entries);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// POST/PUT upsert weight entry
router.post('/', auth, async (req, res) => {
  try {
    const { date, morningWeight, afternoonWeight } = req.body;
    const entry = await WeightEntry.findOneAndUpdate(
      { user: req.user.id, date },
      { morningWeight, afternoonWeight },
      { upsert: true, new: true }
    );
    res.json(entry);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// GET weekly averages (last 4 weeks)
router.get('/weekly', auth, async (req, res) => {
  try {
    const entries = await WeightEntry.find({ user: req.user.id }).sort({ date: -1 }).limit(28);
    const weeks = [[], [], [], []];
    entries.forEach((e, i) => weeks[Math.floor(i / 7)].push(e));
    const averages = weeks.map(w => {
      const mornings = w.filter(e => e.morningWeight).map(e => e.morningWeight);
      const afternoons = w.filter(e => e.afternoonWeight).map(e => e.afternoonWeight);
      return {
        morning: mornings.length ? (mornings.reduce((a, b) => a + b, 0) / mornings.length).toFixed(1) : null,
        afternoon: afternoons.length ? (afternoons.reduce((a, b) => a + b, 0) / afternoons.length).toFixed(1) : null
      };
    });
    res.json(averages);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

module.exports = router;
