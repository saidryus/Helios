const router = require("express").Router();
const auth = require("../middleware/auth");
const WorkoutSession = require("../models/WorkoutSession");
const WorkoutSet = require("../models/WorkoutSet");
const Workout = require("../models/Workout");

// ── Sessions ──────────────────────────────────────────────────────────────

// GET /api/sessions?date=YYYY-MM-DD  — get or auto-create session for a date
router.get("/", auth, async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split("T")[0];
    const session = await WorkoutSession.findOne({ user: req.user.id, date });
    res.json(session || null);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// GET /api/sessions/all — all sessions for history calendar
router.get("/all", auth, async (req, res) => {
  try {
    const sessions = await WorkoutSession.find({ user: req.user.id }).sort({ date: -1 });
    res.json(sessions);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// POST /api/sessions — create or update session for a date
router.post("/", auth, async (req, res) => {
  try {
    const { date, dayName, notes, completed } = req.body;
    const session = await WorkoutSession.findOneAndUpdate(
      { user: req.user.id, date },
      { user: req.user.id, date, dayName, notes, completed },
      { upsert: true, new: true }
    );
    res.json(session);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// PUT /api/sessions/:id
router.put("/:id", auth, async (req, res) => {
  try {
    const session = await WorkoutSession.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      req.body, { new: true }
    );
    if (!session) return res.status(404).json({ msg: "Not found" });
    res.json(session);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// DELETE /api/sessions/:id — deletes session and all its sets
router.delete("/:id", auth, async (req, res) => {
  try {
    await WorkoutSet.deleteMany({ session: req.params.id, user: req.user.id });
    await WorkoutSession.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ msg: "Deleted" });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// ── Sets ──────────────────────────────────────────────────────────────────

// GET /api/sessions/:sessionId/sets
router.get("/:sessionId/sets", auth, async (req, res) => {
  try {
    const sets = await WorkoutSet.find({
      session: req.params.sessionId,
      user: req.user.id,
    }).sort({ exerciseName: 1, setNumber: 1 });
    res.json(sets);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// POST /api/sessions/:sessionId/sets
router.post("/:sessionId/sets", auth, async (req, res) => {
  try {
    const { exerciseId, exerciseName, setNumber, reps, weight, unit, notes, clientId } = req.body;
    const fields = {
      user: req.user.id,
      session: req.params.sessionId,
      exerciseId: exerciseId || null,
      exerciseName,
      setNumber,
      reps: reps ?? null,
      weight: weight ?? null,
      unit: unit || "kg",
      notes: notes || "",
    };

    // A clientId makes logging a set safe to retry (backgrounding, offline sync,
    // double-taps) without creating duplicate sets.
    const set = clientId
      ? await WorkoutSet.findOneAndUpdate(
          { user: req.user.id, clientId },
          { $set: { ...fields, clientId } },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        )
      : await new WorkoutSet(fields).save();
    res.status(201).json(set);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// PUT /api/sessions/:sessionId/sets/:setId
router.put("/:sessionId/sets/:setId", auth, async (req, res) => {
  try {
    const set = await WorkoutSet.findOneAndUpdate(
      { _id: req.params.setId, session: req.params.sessionId, user: req.user.id },
      req.body, { new: true }
    );
    if (!set) return res.status(404).json({ msg: "Not found" });
    res.json(set);
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// DELETE /api/sessions/:sessionId/sets/:setId
router.delete("/:sessionId/sets/:setId", auth, async (req, res) => {
  try {
    await WorkoutSet.findOneAndDelete({
      _id: req.params.setId,
      session: req.params.sessionId,
      user: req.user.id,
    });
    res.json({ msg: "Deleted" });
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

// ── Last session data for progressive overload reference ──────────────────

// GET /api/sessions/last/:exerciseName — last sets for a given exercise
router.get("/last/:exerciseName", auth, async (req, res) => {
  try {
    const name = decodeURIComponent(req.params.exerciseName);
    // Find most recent session that has sets for this exercise
    const lastSets = await WorkoutSet.aggregate([
      { $match: { user: req.user.id, exerciseName: name } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: "$session", sets: { $push: "$$ROOT" }, date: { $first: "$createdAt" } } },
      { $sort: { date: -1 } },
      { $limit: 1 },
    ]);
    if (!lastSets.length) return res.json([]);
    res.json(lastSets[0].sets.sort((a, b) => a.setNumber - b.setNumber));
  } catch (err) { res.status(500).json({ msg: err.message }); }
});

module.exports = router;
