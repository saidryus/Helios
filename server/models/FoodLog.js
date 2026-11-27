const mongoose = require("mongoose");

const FoodLogSchema = new mongoose.Schema({
  user:     { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  date:     { type: String, required: true },
  mealType: { type: String, enum: ["breakfast","lunch","dinner","snack","journal"], required: true },
  name:     { type: String, required: true },
  // Journal metadata: the original line is stored verbatim, never rewritten by recognition.
  raw:      { type: String, default: null },
  source:   { type: String, enum: ["journal", "manual"], default: "manual" },
  lineKey:  { type: String, default: null }, // stable per-line id, used for idempotent writes
  estimated:{ type: Boolean, default: false }, // nutrition came from the optional LLM fallback
  calories: { type: Number, required: true },
  protein:  { type: Number, default: 0 },
  carbs:    { type: Number, default: 0 },
  fat:      { type: Number, default: 0 },
  qty:      { type: Number, default: null },
  unit: { type: String, default: "g" },
  // Base macros per servingSize — stored so qty edits can auto-recalculate
  baseCalories: { type: Number, default: null },
  baseProtein:  { type: Number, default: null },
  baseCarbs:    { type: Number, default: null },
  baseFat:      { type: Number, default: null },
  baseQty:      { type: Number, default: null }, // the serving size these base values are for
}, { timestamps: true });

// One record per journal line. Partial index leaves legacy/manual logs untouched.
FoodLogSchema.index(
  { user: 1, lineKey: 1 },
  { unique: true, partialFilterExpression: { lineKey: { $type: "string" } } }
);

module.exports = mongoose.model("FoodLog", FoodLogSchema);

