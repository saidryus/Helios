// Vercel Function entrypoint. The Express app is reused across warm starts.
require('dotenv').config();

const { app, connectDB } = require('../app');

module.exports = async (req, res) => {
  try {
    await connectDB();
    return app(req, res);
  } catch (err) {
    console.error('Function init failed:', err);
    return res.status(500).json({ msg: 'Database unavailable' });
  }
};
