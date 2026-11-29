const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  tdee: { type: Number, default: 0 },
  tdeeData: {
    age: Number, sex: String, heightCm: Number, weightKg: Number,
    activityLevel: String, bodyFatPct: Number,
    formula: { type: String, default: "mifflin" }
  },
  dietMode:      { type: String, enum: ["cut","maintenance","bulk"], default: "maintenance" },
  dietLevel:     { type: Number, default: 0 },
  calorieTarget: { type: Number, default: 2000 },
  proteinTarget: { type: Number, default: 150 },
  stepGoal:      { type: Number, default: 8000 },
  theme: {
    bg:       { type: String, default: "#0e0b00" },
    surface:  { type: String, default: "#141000" },
    surface2: { type: String, default: "#1a1500" },
    text:     { type: String, default: "#e8d48a" },
    accent:   { type: String, default: "#c8a020" },
    accent2:  { type: String, default: "#e8c040" },
    dim:      { type: String, default: "#6a5a18" },
    dimmer:   { type: String, default: "#2a2208" },
    border:   { type: String, default: "#3a3010" },
  },
  display: {
    glow: { type: Boolean, default: true },
    crt:  { type: Boolean, default: false },
  },
  onboardingComplete: { type: Boolean, default: false },
  weekTrackingStart: { type: String, default: null }
}, { timestamps: true });

module.exports = mongoose.model("User", UserSchema);
