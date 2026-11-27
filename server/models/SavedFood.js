const mongoose = require('mongoose');

const SavedFoodSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  // Macros for a specific serving size
  calories: { type: Number, required: true },
  protein:  { type: Number, default: 0 },
  carbs:    { type: Number, default: 0 },
  fat:      { type: Number, default: 0 },
  servingSize: { type: Number, default: 100 }, // grams or ml
  unit: { type: String, enum: ['g', 'ml', 'pcs'], default: 'g' },
  defaultMealType: { type: String, enum: ['breakfast', 'lunch', 'dinner', 'snack'], default: 'lunch' },
  timesUsed: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('SavedFood', SavedFoodSchema);

