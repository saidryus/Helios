const mongoose = require('mongoose');

const WeightEntrySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  morningWeight: { type: Number, default: null },
  afternoonWeight: { type: Number, default: null }
}, { timestamps: true });

WeightEntrySchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('WeightEntry', WeightEntrySchema);
