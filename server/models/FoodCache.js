const mongoose = require("mongoose");

// Shared nutrition cache — populated by web lookups so the same food
// is never searched twice. TTL index expires entries after 90 days.
const FoodCacheSchema = new mongoose.Schema({
  // Normalized name used as the lookup key (lowercase, no punctuation)
  key:      { type: String, required: true, unique: true },
  // Display name from the search result
  name:     { type: String, required: true },
  // Macros per 100g / 100ml / 1 pcs
  calories: { type: Number, required: true },
  protein:  { type: Number, default: 0 },
  carbs:    { type: Number, default: 0 },
  fat:      { type: Number, default: 0 },
  unit:     { type: String, default: "g" },
  // Where the data came from
  source:   { type: String, enum: ["groq", "tavily+groq"], default: "groq" },
  cachedAt: { type: Date, default: Date.now },
});

// Auto-expire after 90 days
FoodCacheSchema.index({ cachedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

module.exports = mongoose.model("FoodCache", FoodCacheSchema);
