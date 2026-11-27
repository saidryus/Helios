const mongoose = require("mongoose");

const WorkoutSetSchema = new mongoose.Schema({
  user:         { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  session:      { type: mongoose.Schema.Types.ObjectId, ref: "WorkoutSession", required: true },
  exerciseId:   { type: mongoose.Schema.Types.ObjectId, ref: "Workout", default: null },
  exerciseName: { type: String, required: true },
  setNumber:    { type: Number, required: true },
  reps:         { type: Number, default: null },
  weight:       { type: Number, default: null },
  unit:         { type: String, enum: ["kg", "lbs"], default: "kg" },
  notes:        { type: String, default: "" },
}, { timestamps: true });

module.exports = mongoose.model("WorkoutSet", WorkoutSetSchema);
