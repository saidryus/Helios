const mongoose = require('mongoose');

const SavedMealSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  foods: [{
    name: String, calories: Number, protein: Number, carbs: Number, fat: Number
  }],
  defaultMealType: { type: String, enum: ['breakfast', 'lunch', 'dinner', 'snack'], default: 'lunch' },
  timesUsed: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('SavedMeal', SavedMealSchema);
