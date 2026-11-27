const mongoose = require('mongoose');

const StepEntrySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  steps: { type: Number, default: 0 },
  goalSteps: { type: Number, default: 8000 }
}, { timestamps: true });

StepEntrySchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('StepEntry', StepEntrySchema);
