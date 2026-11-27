const mongoose = require("mongoose");

const WorkoutSessionSchema = new mongoose.Schema({
  user:      { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  date:      { type: String, required: true }, // YYYY-MM-DD
  dayName:   { type: String, enum: ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"], required: true },
  notes:     { type: String, default: "" },
  completed: { type: Boolean, default: false },
}, { timestamps: true });

WorkoutSessionSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("WorkoutSession", WorkoutSessionSchema);
