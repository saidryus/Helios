const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

// Routes — same mount points as the local development server.
app.use('/api/auth', require('./routes/auth'));
app.use('/api/foods', require('./routes/foods'));
app.use('/api/meals', require('./routes/meals'));
app.use('/api/weight', require('./routes/weight'));
app.use('/api/steps', require('./routes/steps'));
app.use('/api/workouts', require('./routes/workouts'));
app.use('/api/sessions', require('./routes/sessions'));
app.use('/api/streaks', require('./routes/streaks'));
app.use('/api/achievements', require('./routes/achievements'));
app.use('/api/user', require('./routes/user'));
app.use('/api/foodlog', require('./routes/foodlog'));
app.use('/api/workoutburn', require('./routes/workoutburn'));
app.use('/api/terminal', require('./routes/terminal'));
app.use('/api/runlog', require('./routes/runlog'));

// Reuse one connection across warm Vercel Function invocations.
let cached = global.__heliosMongo || { conn: null, promise: null };
global.__heliosMongo = cached;

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not configured');
  if (!cached.promise) {
    cached.promise = mongoose.connect(process.env.MONGO_URI, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000,
    });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

module.exports = { app, connectDB };
