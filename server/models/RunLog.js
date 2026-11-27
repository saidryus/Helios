const mongoose = require("mongoose");

const RunLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  distance: { type: Number, required: true },
  distanceUnit: { type: String, enum: ["km", "mi"], default: "km" },
  timeSeconds: { type: Number, required: true }, // total seconds
  pace: { type: String }, // e.g. "5:12/km"
  caloriesBurned: { type: Number, default: 0 },
  notes: { type: String, default: "" },
}, { timestamps: true });

module.exports = mongoose.model("RunLog", RunLogSchema);
