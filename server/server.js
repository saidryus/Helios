const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/foods', require('./routes/foods'));
app.use('/api/meals', require('./routes/meals'));
app.use('/api/weight', require('./routes/weight'));
app.use('/api/steps', require('./routes/steps'));
app.use('/api/workouts', require('./routes/workouts'));
app.use('/api/sessions', require('./routes/sessions'));
app.use('/api/user', require('./routes/user'));
app.use('/api/foodlog', require('./routes/foodlog'));
app.use('/api/workoutburn', require('./routes/workoutburn'));
app.use('/api/terminal', require('./routes/terminal'));
app.use('/api/runlog', require('./routes/runlog'));

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(process.env.PORT, () => console.log(`AEngine server running on port ${process.env.PORT}`));
  })
  .catch(err => console.error(err));


