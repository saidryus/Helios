const router = require('express').Router();
const auth = require('../middleware/auth');
const User = require('../models/User');

// GET /api/user/me
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// PUT /api/user/tdee — save TDEE onboarding data
router.put('/tdee', auth, async (req, res) => {
  try {
    const { tdee, tdeeData, dietMode, dietLevel, calorieTarget, proteinTarget, stepGoal, onboardingComplete } = req.body;
    const update = {};
    if (tdee !== undefined) update.tdee = tdee;
    if (tdeeData) update.tdeeData = tdeeData;
    if (dietMode) update.dietMode = dietMode;
    if (dietLevel !== undefined) update.dietLevel = dietLevel;
    if (calorieTarget !== undefined) update.calorieTarget = calorieTarget;
    if (proteinTarget !== undefined) update.proteinTarget = proteinTarget;
    if (stepGoal !== undefined) update.stepGoal = stepGoal;
    if (onboardingComplete !== undefined) update.onboardingComplete = onboardingComplete;

    const user = await User.findByIdAndUpdate(req.user.id, update, { new: true }).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// PUT /api/user/diet — update diet mode/level
router.put('/diet', auth, async (req, res) => {
  try {
    const { dietMode, dietLevel, calorieTarget } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { dietMode, dietLevel, calorieTarget },
      { new: true }
    ).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// PUT /api/user/theme
router.put('/theme', auth, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.user.id, { theme: req.body }, { new: true }).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// PUT /api/user/settings
router.put('/settings', auth, async (req, res) => {
  try {
    const { weekTrackingStart, glow, crt } = req.body;
    const update = {};
    if (weekTrackingStart !== undefined) update.weekTrackingStart = weekTrackingStart;
    if (glow !== undefined) update["display.glow"] = !!glow;
    if (crt !== undefined) update["display.crt"] = !!crt;
    const user = await User.findByIdAndUpdate(req.user.id, update, { new: true }).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

module.exports = router;
