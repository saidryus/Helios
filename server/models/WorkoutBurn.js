const mongoose = require("mongoose");

// Separate from Workout (exercise library) — this tracks actual calorie burn events
const WorkoutBurnSchema = new mongoose.Schema({
  user:          { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  date:          { type: String, required: true }, // YYYY-MM-DD
  name:          { type: String, default: "Workout" },
  type:          { type: String, default: "general" }, // running, cardio, strength, etc.
  caloriesBurned:{ type: Number, required: true },
  duration:      { type: Number, default: null }, // minutes
  notes:         { type: String, default: "" },
}, { timestamps: true });

module.exports = mongoose.model("WorkoutBurn", WorkoutBurnSchema);
