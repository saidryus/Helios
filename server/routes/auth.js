const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// POST /api/auth/create-user — protected by setup key
router.post('/create-user', async (req, res) => {
  try {
    const { username, password, setupKey } = req.body;
    if (setupKey !== 'aengine2024') return res.status(403).json({ msg: 'Forbidden' });
    const exists = await User.findOne({ username });
    if (exists) return res.status(400).json({ msg: 'User already exists' });
    const hash = await bcrypt.hash(password, 12);
    const user = new User({ username, password: hash });
    await user.save();
    res.json({ msg: `Account created: ${username}` });
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.status(400).json({ msg: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ msg: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        onboardingComplete: user.onboardingComplete,
        theme: user.theme,
      },
    });
  } catch (err) {
    res.status(500).json({ msg: err.message });
  }
});

module.exports = router;
