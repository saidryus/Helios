const mongoose = require("mongoose");

const WorkoutSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  day: { type: String, enum: ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"], required: true },
  name: { type: String, required: true },
  sets: { type: Number, default: null },
  reps: { type: String, default: null },
  notes: { type: String, default: "" },
  tags: [{ type: String }],
  alternatives: [{ type: String }],
}, { timestamps: true });

module.exports = mongoose.model("Workout", WorkoutSchema);

