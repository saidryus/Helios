const router = require('express').Router();
const auth = require('../middleware/auth');
const StepEntry = require('../models/StepEntry');

router.get('/', auth, async (req, res) => {
  try {
    const all = req.query.all === 'true';
    let query = StepEntry.find({ user: req.user.id }).sort({ date: -1 });
    if (!all) query = query.limit(30);
    const entries = await query;
    res.json(entries);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

router.post('/', auth, async (req, res) => {
  try {
    const { date, steps, goalSteps } = req.body;
    const entry = await StepEntry.findOneAndUpdate(
      { user: req.user.id, date },
      { steps, goalSteps },
      { upsert: true, new: true }
    );
    res.json(entry);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// GET weekly step summary
router.get('/weekly', auth, async (req, res) => {
  try {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(d.toISOString().split('T')[0]);
    }
    const entries = await StepEntry.find({ user: req.user.id, date: { $in: days } });
    const summary = days.map(date => {
      const e = entries.find(x => x.date === date);
      return { date, steps: e ? e.steps : 0, goalSteps: e ? e.goalSteps : 8000 };
    });
    res.json(summary);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

module.exports = router;
