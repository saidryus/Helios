require('dotenv').config();

const { app, connectDB } = require('./app');

connectDB()
  .then(() => {
    console.log('MongoDB connected');
    app.listen(process.env.PORT || 5000, () =>
      console.log(`Helios server running on port ${process.env.PORT || 5000}`)
    );
  })
  .catch(err => console.error('MongoDB connection failed:', err.message));
