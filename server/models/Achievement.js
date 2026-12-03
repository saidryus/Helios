const mongoose = require("mongoose");

const AchievementSchema = new mongoose.Schema({
  user:       { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  key:        { type: String, required: true }, // e.g. "first_log", "week_warrior"
  unlockedAt: { type: Date, default: Date.now },
}, { timestamps: true });

AchievementSchema.index({ user: 1, key: 1 }, { unique: true });

module.exports = mongoose.model("Achievement", AchievementSchema);
