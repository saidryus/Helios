import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";

const DAYS = ["monday","tuesday","wednesday","thursday","friday","saturday","sunday"];
const DAY_SHORT = { monday:"MON", tuesday:"TUE", wednesday:"WED", thursday:"THU", friday:"FRI", saturday:"SAT", sunday:"SUN" };
const SUGGESTED_TAGS = ["chest","back","legs","shoulders","arms","triceps","biceps","core","glutes","cardio","fullbody"];
const EMPTY_FORM = { name: "", sets: "", reps: "", notes: "", tags: [] };

function todayName() {
  const d = new Date().getDay();
  return DAYS[d === 0 ? 6 : d - 1];
}
function todayStr() { return new Date().toISOString().split("T")[0]; }

// ── Routine Tab ────────────────────────────────────────────────────────────
function RoutineTab() {
  const [activeDay, setActiveDay] = useState(todayName());
  const [workouts, setWorkouts] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [tagInput, setTagInput] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await axios.get(`/api/workouts?day=${activeDay}`);
    setWorkouts(res.data);
  }, [activeDay]);

  useEffect(() => { load(); }, [load]);

  const sf = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const addTag = (t) => { const tr = t.trim().toLowerCase(); if (tr && !form.tags.includes(tr)) sf("tags", [...form.tags, tr]); setTagInput(""); };
  const removeTag = (t) => sf("tags", form.tags.filter(x => x !== t));

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = { ...form, day: activeDay, sets: form.sets ? +form.sets : null, reps: form.reps ? form.reps.trim() : null };
    if (editing) await axios.put(`/api/workouts/${editing}`, payload);
    else await axios.post("/api/workouts", payload);
    setForm(EMPTY_FORM); setTagInput(""); setEditing(null); setShowForm(false);
    setMsg("Saved."); setTimeout(() => setMsg(""), 2000);
    load();
  };

  const del = async (id) => {
    if (!window.confirm("Delete this exercise?")) return;
    await axios.delete(`/api/workouts/${id}`);
    load();
  };

  const startEdit = (w) => {
    setForm({ name: w.name, sets: w.sets || "", reps: w.reps || "", notes: w.notes || "", tags: w.tags || [] });
    setEditing(w._id); setShowForm(true);
  };

  return (
    <div>
      {/* Day tabs */}
      <div className="nav" style={{ marginBottom: 0, marginTop: 8 }}>
        {DAYS.map(d => (
          <button key={d} className={activeDay === d ? "active" : ""}
            onClick={() => { setActiveDay(d); setShowForm(false); setEditing(null); setForm(EMPTY_FORM); }}>
            {DAY_SHORT[d]}
          </button>
        ))}
      </div>

      <div className="panel" style={{ marginTop: 0, borderTop: "none" }}>
        <div className="panel-title" style={{ display: "flex", justifyContent: "space-between" }}>
          <span>{activeDay.toUpperCase()}</span>
          <button style={{ fontSize: 12, padding: "3px 10px" }}
            onClick={() => { if (showForm && !editing) { setShowForm(false); setForm(EMPTY_FORM); } else { setShowForm(true); setEditing(null); setForm(EMPTY_FORM); } }}>
            {showForm && !editing ? "CANCEL" : "+ ADD"}
          </button>
        </div>

        {msg && <div className="msg-ok" style={{ marginBottom: 8 }}>{msg}</div>}

        {showForm && (
          <form onSubmit={save} style={{ marginBottom: 14, paddingBottom: 14, borderBottom: "1px solid var(--border)" }}>
            <div className="form-row">
              <label>Exercise</label>
              <input value={form.name} onChange={e => sf("name", e.target.value)} placeholder="e.g. Bench Press" autoFocus required />
            </div>
            <div className="grid-2">
              <div className="form-row"><label>Sets</label><input type="number" value={form.sets} onChange={e => sf("sets", e.target.value)} placeholder="4" /></div>
            </div>
            <div className="form-row"><label>Notes</label><input value={form.notes} onChange={e => sf("notes", e.target.value)} /></div>
            <div style={{ marginBottom: 8 }}>
              <div style={{ color: "var(--text)", opacity: 0.7, fontSize: 11, marginBottom: 4 }}>MUSCLE TAGS:</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 6 }}>
                {SUGGESTED_TAGS.map(t => (
                  <button key={t} type="button" onClick={() => form.tags.includes(t) ? removeTag(t) : addTag(t)}
                    style={{ fontSize: 11, padding: "2px 8px",
                      background: form.tags.includes(t) ? "var(--accent)" : "transparent",
                      color: form.tags.includes(t) ? "var(--bg)" : "var(--text)",
                      border: `1px solid ${form.tags.includes(t) ? "var(--accent)" : "var(--dim)"}`,
                      opacity: form.tags.includes(t) ? 1 : 0.6 }}>
                    {t}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <input value={tagInput} onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addTag(tagInput); } }}
                  placeholder="custom tag..." style={{ flex: 1, fontSize: 12 }} />
                <button type="button" className="dim-btn" onClick={() => addTag(tagInput)}>+ TAG</button>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit">[ {editing ? "UPDATE" : "SAVE"} ]</button>
              <button type="button" className="dim-btn" onClick={() => { setShowForm(false); setEditing(null); setForm(EMPTY_FORM); }}>CANCEL</button>
            </div>
          </form>
        )}

        {workouts.length === 0 && !showForm && (
          <div style={{ color: "var(--text)", opacity: 0.6, fontSize: 13, padding: "8px 0" }}>
            No exercises for {activeDay}. Hit + ADD to build your routine.
          </div>
        )}

        {workouts.map(w => (
          <div key={w._id} style={{ padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, color: "var(--text)", marginBottom: 3 }}>{w.name}</div>
                <div style={{ fontSize: 12, color: "var(--accent)" }}>
                  {w.sets ? `${w.sets} sets` : ""}
                  {w.notes ? <span style={{ color: "var(--text)", opacity: 0.6, marginLeft: 8 }}>{w.notes}</span> : null}
                </div>
                {w.tags?.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 5 }}>
                    {w.tags.map(t => <span key={t} className="tag accent">{t}</span>)}
                  </div>
                )}
              </div>
              <div style={{ display: "flex", gap: 4, marginLeft: 8 }}>
                <button className="dim-btn" style={{ fontSize: 11, padding: "2px 8px" }} onClick={() => startEdit(w)}>EDIT</button>
                <button className="danger dim-btn" style={{ fontSize: 11, padding: "2px 6px" }} onClick={() => del(w._id)}>X</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Session Tab ────────────────────────────────────────────────────────────
function SessionTab() {
  const [date, setDate] = useState(todayStr());
  const [session, setSession] = useState(null);
  const [routine, setRoutine] = useState([]);
  const [sets, setSets] = useState([]); // all sets for this session
  const [lastSets, setLastSets] = useState({}); // exerciseName → [sets]
  const [msg, setMsg] = useState("");
  // Inline set input state: { [exerciseName]: { reps, weight, unit } }
  const [inputs, setInputs] = useState({});

  const day = (() => {
    const d = new Date(date + "T00:00:00").getDay();
    return DAYS[d === 0 ? 6 : d - 1];
  })();

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(""), 2000); };

  const loadRoutine = useCallback(async () => {
    const res = await axios.get(`/api/workouts?day=${day}`);
    setRoutine(res.data);
  }, [day]);

  const loadSession = useCallback(async () => {
    const res = await axios.get(`/api/sessions?date=${date}`);
    setSession(res.data);
    if (res.data) {
      const setsRes = await axios.get(`/api/sessions/${res.data._id}/sets`);
      setSets(setsRes.data);
    } else {
      setSets([]);
    }
  }, [date]);

  useEffect(() => { loadRoutine(); loadSession(); }, [loadRoutine, loadSession]);

  // Load last session's sets for each exercise in routine
  useEffect(() => {
    if (!routine.length) return;
    routine.forEach(async (w) => {
      try {
        const res = await axios.get(`/api/sessions/last/${encodeURIComponent(w.name)}`);
        setLastSets(prev => ({ ...prev, [w.name]: res.data }));
      } catch {}
    });
  }, [routine]);

  // Auto-fill weight from last session when lastSets loads
  useEffect(() => {
    if (!Object.keys(lastSets).length) return;
    setInputs(prev => {
      const updated = { ...prev };
      Object.entries(lastSets).forEach(([exerciseName, ls]) => {
        if (!ls.length) return;
        // Use the most common weight from last session as default
        const weights = ls.map(s => s.weight).filter(Boolean);
        if (!weights.length) return;
        const lastWeight = weights[weights.length - 1]; // last set's weight
        const lastUnit = ls[ls.length - 1]?.unit || "kg";
        // Only pre-fill if input hasn't been touched yet
        if (!updated[exerciseName]?.weight) {
          updated[exerciseName] = { reps: "", weight: String(lastWeight), unit: lastUnit };
        }
      });
      return updated;
    });
  }, [lastSets]);

  const ensureSession = async () => {
    if (session) return session;
    const res = await axios.post("/api/sessions", { date, dayName: day, completed: false });
    setSession(res.data);
    return res.data;
  };

  const addSet = async (exercise) => {
    const inp = inputs[exercise.name] || { reps: "", weight: "", unit: "kg" };
    if (!inp.reps && !inp.weight) return;
    const sess = await ensureSession();
    const exerciseSets = sets.filter(s => s.exerciseName === exercise.name);
    const setNumber = exerciseSets.length + 1;
    const res = await axios.post(`/api/sessions/${sess._id}/sets`, {
      exerciseId: exercise._id,
      exerciseName: exercise.name,
      setNumber,
      reps: inp.reps ? +inp.reps : null,
      weight: inp.weight ? +inp.weight : null,
      unit: inp.unit || "kg",
    });
    setSets(prev => [...prev, res.data]);
    // Keep weight, clear reps for next set
    setInputs(prev => ({ ...prev, [exercise.name]: { ...inp, reps: "" } }));
    flash(`Set ${setNumber} logged.`);
  };

  const deleteSet = async (setId) => {
    await axios.delete(`/api/sessions/${session._id}/sets/${setId}`);
    setSets(prev => prev.filter(s => s._id !== setId));
  };

  const finishSession = async () => {
    if (!session) return;
    await axios.put(`/api/sessions/${session._id}`, { completed: true });
    setSession(s => ({ ...s, completed: true }));
    flash("Session complete!");
  };

  const setInp = (exerciseName, k, v) => {
    setInputs(prev => ({ ...prev, [exerciseName]: { ...(prev[exerciseName] || { reps: "", weight: "", unit: "kg" }), [k]: v } }));
  };

  // Best set comparison
  const bestSet = (exerciseName) => {
    const exSets = sets.filter(s => s.exerciseName === exerciseName && s.weight);
    if (!exSets.length) return null;
    return exSets.reduce((best, s) => (!best || s.weight > best.weight) ? s : best, null);
  };

  const lastBestSet = (exerciseName) => {
    const ls = lastSets[exerciseName] || [];
    const withWeight = ls.filter(s => s.weight);
    if (!withWeight.length) return null;
    return withWeight.reduce((best, s) => (!best || s.weight > best.weight) ? s : best, null);
  };

  return (
    <div>
      {/* Date selector */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0 8px", flexWrap: "wrap" }}>
        <button className="dim-btn" style={{ fontSize: 13, padding: "2px 10px" }}
          onClick={() => { const d = new Date(date); d.setDate(d.getDate()-1); setDate(d.toISOString().split("T")[0]); }}>{"<"}</button>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width: "auto", fontSize: 13 }} />
        <button className="dim-btn" style={{ fontSize: 13, padding: "2px 10px", opacity: date >= todayStr() ? 0.3 : 1 }}
          onClick={() => { if (date >= todayStr()) return; const d = new Date(date); d.setDate(d.getDate()+1); setDate(d.toISOString().split("T")[0]); }}>{">"}</button>
        <span style={{ color: "var(--dim)", fontSize: 12, letterSpacing: 2 }}>{day.toUpperCase()}</span>
        {session?.completed && <span style={{ color: "var(--accent)", fontSize: 12, letterSpacing: 1 }}>✓ COMPLETED</span>}
      </div>

      {msg && <div className="msg-ok" style={{ marginBottom: 8 }}>{msg}</div>}

      {routine.length === 0 && (
        <div style={{ color: "var(--text)", opacity: 0.5, fontSize: 13, padding: "12px 0" }}>
          No routine for {day}. Add exercises in the ROUTINE tab first.
        </div>
      )}

      {routine.map(exercise => {
        const exSets = sets.filter(s => s.exerciseName === exercise.name);
        const inp = inputs[exercise.name] || { reps: "", weight: "", unit: "kg" };
        const best = bestSet(exercise.name);
        const lastBest = lastBestSet(exercise.name);
        const progress = best && lastBest
          ? parseFloat((best.weight - lastBest.weight).toFixed(1))
          : null;

        return (
          <div key={exercise._id} className="panel" style={{ marginBottom: 10 }}>
            {/* Exercise header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
              <div>
                <div style={{ fontSize: 15, color: "var(--text)" }}>{exercise.name}</div>
                <div style={{ fontSize: 12, color: "var(--dim)", opacity: 0.7 }}>
                  {exercise.sets ? `${exercise.sets} sets` : ""}
                  {exercise.notes ? <span style={{ marginLeft: 8 }}>{exercise.notes}</span> : null}
                </div>
              </div>
              {/* Progressive overload indicator vs last session */}
              {progress !== null && (
                <span style={{
                  fontSize: 12,
                  color: progress > 0 ? "var(--accent)" : progress < 0 ? "var(--error)" : "var(--dim)",
                  textShadow: progress > 0 ? "0 0 6px var(--glow)" : "none",
                  letterSpacing: 1,
                }}>
                  {progress > 0 ? `▲ +${progress}kg` : progress < 0 ? `▼ ${progress}kg` : "= same"}
                </span>
              )}
            </div>

            {/* Previous session reference */}
            {lastSets[exercise.name]?.length > 0 && (
              <div style={{ color: "var(--dim)", fontSize: 11, marginBottom: 8, letterSpacing: 0.5, opacity: 0.7 }}>
                LAST: {lastSets[exercise.name].map(s =>
                  `${s.setNumber}. ${s.weight ?? "?"}${s.unit} × ${s.reps ?? "?"}r`
                ).join("  ·  ")}
              </div>
            )}

            {/* Logged sets */}
            {exSets.map((s, idx) => {
              const lastS = (lastSets[exercise.name] || [])[idx];
              const wDiff = s.weight && lastS?.weight ? parseFloat((s.weight - lastS.weight).toFixed(1)) : null;
              const rDiff = s.reps && lastS?.reps ? s.reps - lastS.reps : null;
              return (
                <div key={s._id} style={{
                  display: "flex", alignItems: "center", gap: 8,
                  fontSize: 14, padding: "4px 0",
                  borderBottom: "1px solid var(--dimmer)",
                }}>
                  <span style={{ color: "var(--dim)", fontSize: 12, minWidth: 44 }}>Set {s.setNumber}</span>
                  <span style={{ color: "var(--accent)" }}>
                    {s.weight ? `${s.weight}${s.unit}` : "—"}
                    {s.reps ? ` × ${s.reps}` : ""}
                  </span>
                  {/* Per-set arrows */}
                  {wDiff !== null && (
                    <span style={{
                      fontSize: 11,
                      color: wDiff > 0 ? "var(--accent)" : wDiff < 0 ? "var(--error)" : "var(--dim)",
                      opacity: 0.9,
                    }}>
                      {wDiff > 0 ? `▲${wDiff}kg` : wDiff < 0 ? `▼${Math.abs(wDiff)}kg` : "="}
                    </span>
                  )}
                  {rDiff !== null && (
                    <span style={{
                      fontSize: 11,
                      color: rDiff > 0 ? "var(--accent)" : rDiff < 0 ? "var(--error)" : "var(--dim)",
                      opacity: 0.9,
                    }}>
                      {rDiff > 0 ? `▲${rDiff}r` : rDiff < 0 ? `▼${Math.abs(rDiff)}r` : "=r"}
                    </span>
                  )}
                  <button className="danger dim-btn" style={{ fontSize: 10, padding: "1px 6px", marginLeft: "auto" }}
                    onClick={() => deleteSet(s._id)}>X</button>
                </div>
              );
            })}

            {/* Add set input */}
            {!session?.completed && (
              <div style={{ display: "flex", gap: 6, marginTop: 10, alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="number" step="0.5" placeholder="weight" value={inp.weight}
                  onChange={e => setInp(exercise.name, "weight", e.target.value)}
                  style={{ width: 80 }}
                  onKeyDown={e => e.key === "Enter" && addSet(exercise)}
                />
                <select value={inp.unit} onChange={e => setInp(exercise.name, "unit", e.target.value)}
                  style={{ width: 60 }}>
                  <option value="kg">kg</option>
                  <option value="lbs">lbs</option>
                </select>
                <span style={{ color: "var(--dim)", fontSize: 12 }}>×</span>
                <input
                  type="number" placeholder="reps" value={inp.reps}
                  onChange={e => setInp(exercise.name, "reps", e.target.value)}
                  style={{ width: 60 }}
                  onKeyDown={e => e.key === "Enter" && addSet(exercise)}
                />
                <button className="dim-btn" style={{ fontSize: 12, padding: "3px 12px" }}
                  onClick={() => addSet(exercise)}>+ SET</button>
              </div>
            )}
          </div>
        );
      })}

      {/* Finish session */}
      {routine.length > 0 && sets.length > 0 && !session?.completed && (
        <button onClick={finishSession} style={{ width: "100%", marginTop: 4, letterSpacing: 3 }}>
          [ FINISH SESSION ]
        </button>
      )}
    </div>
  );
}

// ── History Tab ────────────────────────────────────────────────────────────
function HistoryTab() {
  const MONTHS = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
  const DAYS_GRID = ['MON','TUE','WED','THU','FRI','SAT','SUN'];
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [selectedSets, setSelectedSets] = useState([]);

  useEffect(() => {
    axios.get("/api/sessions/all").then(r => setSessions(r.data));
  }, []);

  const sessionMap = sessions.reduce((m, s) => { m[s.date] = s; return m; }, {});

  const getDaysInMonth = (y, mo) => new Date(y, mo + 1, 0).getDate();
  const getFirstDay = (y, mo) => { const d = new Date(y, mo, 1).getDay(); return d === 0 ? 6 : d - 1; };
  const toDateStr = (y, mo, d) => `${y}-${String(mo+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  const todayS = new Date().toISOString().split("T")[0];

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDay(year, month);
  const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: totalCells }, (_, i) => {
    const d = i - firstDay + 1;
    if (d < 1 || d > daysInMonth) return null;
    return { dayNum: d, dateStr: toDateStr(year, month, d) };
  });

  const selectSession = async (dateStr) => {
    setSelected(dateStr);
    const sess = sessionMap[dateStr];
    if (sess) {
      const res = await axios.get(`/api/sessions/${sess._id}/sets`);
      setSelectedSets(res.data);
    } else setSelectedSets([]);
  };

  // Group sets by exercise for display
  const groupedSets = selectedSets.reduce((g, s) => {
    if (!g[s.exerciseName]) g[s.exerciseName] = [];
    g[s.exerciseName].push(s);
    return g;
  }, {});

  return (
    <div>
      <div className="panel">
        {/* Month nav */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <button className="dim-btn" style={{ fontSize: 16, padding: "2px 12px" }}
            onClick={() => { if (month === 0) { setMonth(11); setYear(y => y-1); } else setMonth(m => m-1); }}>‹</button>
          <span style={{ color: "var(--accent2)", fontSize: 13, letterSpacing: 3 }}>{MONTHS[month]} {year}</span>
          <button className="dim-btn" style={{ fontSize: 16, padding: "2px 12px" }}
            onClick={() => { if (month === 11) { setMonth(0); setYear(y => y+1); } else setMonth(m => m+1); }}>›</button>
        </div>

        {/* Day headers */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 3, marginBottom: 3 }}>
          {DAYS_GRID.map(d => <div key={d} style={{ textAlign: "center", color: "var(--dim)", fontSize: 10 }}>{d}</div>)}
        </div>

        {/* Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 3 }}>
          {cells.map((cell, i) => {
            if (!cell) return <div key={i} style={{ aspectRatio: "1", background: "var(--dimmer)", borderRadius: 2, opacity: 0.12 }} />;
            const { dayNum, dateStr } = cell;
            const sess = sessionMap[dateStr];
            const isFuture = dateStr > todayS;
            const isToday = dateStr === todayS;
            const isSel = selected === dateStr;

            return (
              <div key={dateStr}
                onClick={() => !isFuture && selectSession(dateStr)}
                style={{
                  aspectRatio: "1", minHeight: 44,
                  border: isSel ? "1px solid var(--accent)" : isToday ? "1px solid var(--accent2)" : "1px solid var(--border)",
                  borderRadius: 2,
                  background: sess?.completed ? "rgba(255,184,0,0.07)" : isSel ? "var(--surface2)" : "var(--surface)",
                  cursor: isFuture ? "default" : "pointer",
                  opacity: isFuture ? 0.2 : 1,
                  display: "flex", flexDirection: "column", justifyContent: "space-between",
                  padding: "4px 5px",
                  boxShadow: sess?.completed ? "0 0 6px var(--glow)" : "none",
                }}>
                <div style={{ fontSize: 11, color: isToday ? "var(--accent2)" : "var(--text)", opacity: isToday ? 1 : 0.65 }}>{dayNum}</div>
                <div style={{ textAlign: "center", fontSize: 10, color: sess?.completed ? "var(--accent)" : sess ? "var(--dim)" : "var(--dimmer)", marginBottom: 2 }}>
                  {sess?.completed ? "✓" : sess ? "•" : "·"}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected session detail */}
        {selected && (
          <div style={{ marginTop: 14, borderTop: "1px solid var(--border)", paddingTop: 12 }}>
            <div style={{ color: "var(--accent2)", fontSize: 12, letterSpacing: 2, marginBottom: 8 }}>
              {selected}
              {sessionMap[selected] && (
                <span style={{ marginLeft: 10, color: sessionMap[selected].completed ? "var(--accent)" : "var(--dim)", fontSize: 11 }}>
                  {sessionMap[selected].completed ? "COMPLETED" : "IN PROGRESS"}
                  {" · "}{sessionMap[selected].dayName?.toUpperCase()}
                </span>
              )}
            </div>
            {Object.keys(groupedSets).length === 0 && (
              <div style={{ color: "var(--dim)", fontSize: 13 }}>No sets logged.</div>
            )}
            {Object.entries(groupedSets).map(([name, exSets]) => (
              <div key={name} style={{ marginBottom: 10 }}>
                <div style={{ color: "var(--text)", fontSize: 13, marginBottom: 4 }}>{name}</div>
                {exSets.sort((a,b) => a.setNumber - b.setNumber).map(s => (
                  <div key={s._id} style={{ color: "var(--dim)", fontSize: 12, paddingLeft: 10, lineHeight: 1.8 }}>
                    Set {s.setNumber}: {s.weight ? `${s.weight}${s.unit}` : "—"} {s.reps ? `× ${s.reps} reps` : ""}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────
export default function WorkoutList() {
  const [tab, setTab] = useState("session");

  return (
    <div>
      <div className="nav">
        <button className={tab === "session" ? "active" : ""} onClick={() => setTab("session")}>SESSION</button>
        <button className={tab === "routine" ? "active" : ""} onClick={() => setTab("routine")}>ROUTINE</button>
        <button className={tab === "history" ? "active" : ""} onClick={() => setTab("history")}>HISTORY</button>
      </div>
      {tab === "session" && <SessionTab />}
      {tab === "routine" && <RoutineTab />}
      {tab === "history" && <HistoryTab />}
    </div>
  );
}
