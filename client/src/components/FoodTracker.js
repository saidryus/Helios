import React, { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { today, useDateSync } from "../utils";
import FoodJournal from "./FoodJournal";
import SavedMeals from "./SavedMeals";

const MEALS = ["breakfast", "lunch", "dinner", "snack"];
const EMPTY = { name: "", calories: "", protein: "", carbs: "", fat: "", qty: "", unit: "g" };

// Round to 2 decimal places, strip trailing zeros
const fmt = (n) => parseFloat((Math.round(n * 100) / 100).toFixed(2));

function scale(base, baseQty, newQty) {
  const r = newQty / baseQty;
  return {
    calories: Math.round(base.calories * r),
    protein:  fmt(base.protein  * r),
    carbs:    fmt(base.carbs    * r),
    fat:      fmt(base.fat      * r),
  };
}

// Secondary text — bright but slightly muted, never dark
const DIM = { color: "var(--text)", opacity: 0.7, fontSize: 13, textShadow: "none" };
const DIM_SM = { color: "var(--text)", opacity: 0.7, fontSize: 12, textShadow: "none" };

function QtyEditForm({ log, onSave, onCancel }) {
  const baseQty      = log.baseQty      ?? log.qty ?? 100;
  const baseCalories = log.baseCalories ?? log.calories;
  const baseProtein  = log.baseProtein  ?? log.protein;
  const baseCarbs    = log.baseCarbs    ?? log.carbs;
  const baseFat      = log.baseFat      ?? log.fat;
  const [qty, setQty] = useState(log.qty || baseQty);
  const newQtyNum = parseFloat(qty) || 1;
  const preview = scale(
    { calories: baseCalories, protein: baseProtein, carbs: baseCarbs, fat: baseFat },
    baseQty, newQtyNum
  );
  return (
    <div style={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 4, padding: "10px 12px", marginTop: 4 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span style={DIM_SM}>QTY ({log.unit || "g"})</span>
        <input type="number" value={qty} onChange={e => setQty(e.target.value)} style={{ width: 80 }} autoFocus />
        <span style={{ color: "var(--accent)", fontSize: 13, textShadow: "0 0 6px rgba(255,184,0,0.6)" }}>
          = {preview.calories} kcal | {preview.protein}g P | {preview.carbs}g C | {preview.fat}g F
        </span>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button onClick={() => onSave(newQtyNum, preview)}>[ UPDATE ]</button>
        <button className="dim-btn" onClick={onCancel}>CANCEL</button>
      </div>
    </div>
  );
}

function SavedEditForm({ initial, onSave, onCancel }) {
  const [f, setF] = useState(initial);
  const sf = (k, v) => setF(x => ({ ...x, [k]: v }));
  return (
    <div style={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 4, padding: "10px 12px", marginTop: 4 }}>
      <div className="form-row"><label>Name</label><input value={f.name} onChange={e => sf("name", e.target.value)} /></div>
      <div className="grid-2">
        <div className="form-row"><label>Kcal</label><input type="number" value={f.calories} onChange={e => sf("calories", e.target.value)} /></div>
        <div className="form-row"><label>Protein</label><input type="number" value={f.protein} onChange={e => sf("protein", e.target.value)} /></div>
        <div className="form-row"><label>Carbs</label><input type="number" value={f.carbs} onChange={e => sf("carbs", e.target.value)} /></div>
        <div className="form-row"><label>Fat</label><input type="number" value={f.fat} onChange={e => sf("fat", e.target.value)} /></div>
        <div className="form-row"><label>Serving</label><input type="number" value={f.servingSize} onChange={e => sf("servingSize", e.target.value)} /></div>
        <div className="form-row">
          <label>Unit</label>
          <select value={f.unit} onChange={e => sf("unit", e.target.value)}>
            <option value="g">g</option><option value="ml">ml</option><option value="pcs">pcs</option>
          </select>
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button onClick={() => onSave(f)}>[ SAVE ]</button>
        <button className="dim-btn" onClick={onCancel}>CANCEL</button>
      </div>
    </div>
  );
}

function FoodHistorySearch({ activeMeal, onLog, onSave }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedQtys, setSelectedQtys] = useState({});
  const [logged, setLogged] = useState({}); // track which items were just logged
  const debounceRef = useRef(null);

  const search = async (q) => {
    if (!q.trim()) { setResults([]); return; }
    setLoading(true);
    try {
      const res = await axios.get(`/api/foods/search?q=${encodeURIComponent(q)}`);
      setResults(res.data);
    } catch { setResults([]); }
    setLoading(false);
  };

  const handleInput = (e) => {
    const q = e.target.value;
    setQuery(q);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(q), 300);
  };

  const getQty = (item) => parseFloat(selectedQtys[item._id || item.name] ?? item.servingSize ?? item.qty ?? 100) || 100;

  const calcMacros = (item, q) => {
    const base = item.baseQty ?? item.servingSize ?? item.qty ?? 100;
    const r = q / base;
    return {
      calories: Math.round((item.baseCalories ?? item.calories) * r),
      protein:  fmt((item.baseProtein  ?? item.protein)  * r),
      carbs:    fmt((item.baseCarbs    ?? item.carbs)    * r),
      fat:      fmt((item.baseFat      ?? item.fat)      * r),
    };
  };

  const handleLog = async (item) => {
    const q = getQty(item);
    const m = calcMacros(item, q);
    await onLog({ ...item, ...m, qty: q, mealType: activeMeal });
    // Flash "logged" state without switching tabs
    const key = item._id || item.name;
    setLogged(prev => ({ ...prev, [key]: true }));
    setTimeout(() => setLogged(prev => ({ ...prev, [key]: false })), 1500);
  };

  return (
    <div>
      <div className="form-row">
        <label>SEARCH</label>
        <input
          value={query}
          onChange={handleInput}
          placeholder="Search your foods and history..."
          autoComplete="off"
          spellCheck={false}
          autoFocus
        />
      </div>

      {loading && <div style={{ ...DIM_SM, padding: "4px 0", letterSpacing: 1 }}>SEARCHING...</div>}

      {results.length > 0 && (
        <div style={{ marginTop: 6 }}>
          {results.map((item, i) => {
            const key = item._id || item.name;
            const q = getQty(item);
            const m = calcMacros(item, q);
            const isSaved = !item._fromLog;
            const justLogged = logged[key];
            return (
              <div key={i} style={{ borderBottom: "1px solid var(--dimmer)", padding: "7px 4px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ flex: 1, fontSize: 14, color: "var(--text)" }}>{item.name}</span>
                  {isSaved && <span className="tag accent">SAVED</span>}
                  {item._fromLog && <span className="tag" style={{ color: "var(--text)", borderColor: "var(--border)", opacity: 0.8 }}>HISTORY</span>}
                  <input
                    type="number"
                    value={selectedQtys[key] ?? (item.servingSize ?? item.qty ?? 100)}
                    onChange={e => setSelectedQtys(prev => ({ ...prev, [key]: e.target.value }))}
                    style={{ width: 58, padding: "3px 6px" }}
                  />
                  <span style={DIM_SM}>{item.unit || "g"}</span>
                  <button
                    className="dim-btn"
                    style={{
                      fontSize: 11, padding: "3px 10px",
                      ...(justLogged ? { color: "var(--accent)", borderColor: "var(--accent)", textShadow: "0 0 6px rgba(255,184,0,0.6)" } : {})
                    }}
                    onClick={() => handleLog(item)}
                  >
                    {justLogged ? "LOGGED!" : "LOG"}
                  </button>
                  {!isSaved && (
                    <button className="dim-btn" style={{ fontSize: 11, padding: "3px 8px" }} onClick={() => onSave(item)}>
                      SAVE
                    </button>
                  )}
                </div>
                <div style={{ ...DIM_SM, marginTop: 2 }}>
                  {m.calories} kcal | {m.protein}g P | {m.carbs}g C | {m.fat}g F
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && query.length > 0 && results.length === 0 && (
        <div style={{ ...DIM_SM, padding: "8px 0" }}>No matches in your saved foods or history.</div>
      )}
    </div>
  );
}

export default function FoodTracker() {
  const { user } = useAuth();
  const [date, setDate] = useState(today());
  useDateSync(setDate);
  const [logs, setLogs] = useState([]);
  const [logsDate, setLogsDate] = useState(null);
  const [savedFoods, setSavedFoods] = useState([]);
  const [activeMeal, setActiveMeal] = useState("lunch");
  const [form, setForm] = useState(EMPTY);
  const [addMode, setAddMode] = useState("journal");
  const [journalInsert, setJournalInsert] = useState(null);
  const [savedQty, setSavedQty] = useState({});
  const [loggedSaved, setLoggedSaved] = useState({});
  const [saving, setSaving] = useState(null);
  const [editingLog, setEditingLog] = useState(null);
  const [editingSaved, setEditingSaved] = useState(null);
  const [msg, setMsg] = useState("");

  const fetchLogs = useCallback(async () => {
    const res = await axios.get(`/api/foodlog?date=${date}`);
    setLogs(res.data);
    setLogsDate(date);
  }, [date]);

  const fetchSaved = useCallback(async () => {
    const res = await axios.get("/api/foods");
    setSavedFoods(res.data);
  }, []);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);
  useEffect(() => { fetchSaved(); }, [fetchSaved]);

  const sf = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(""), 2000); };

  // Supporting workflows can drop entries into the journal without leaving
  // the food tab or learning a new interaction.
  const insertIntoJournal = (text) => {
    if (!text || !text.trim()) return;
    setJournalInsert({ text, seq: Date.now() });
    setAddMode("journal");
  };

  const addFood = async (e) => {
    e.preventDefault();
    if (!form.name || !form.calories) return;
    await axios.post("/api/foodlog", {
      name: form.name, calories: +form.calories,
      protein: fmt(+form.protein || 0), carbs: fmt(+form.carbs || 0), fat: fmt(+form.fat || 0),
      qty: form.qty ? +form.qty : null, unit: form.unit, date, mealType: activeMeal,
    });
    setForm(EMPTY);
    flash("Added.");
    fetchLogs();
  };

  // logFood: does NOT switch tabs — stays on search/saved
  const logFood = async (food) => {
    await axios.post("/api/foodlog", {
      name: food.name, calories: food.calories,
      protein: fmt(food.protein || 0), carbs: fmt(food.carbs || 0), fat: fmt(food.fat || 0),
      qty: food.qty || null, unit: food.unit || "g",
      date, mealType: activeMeal,
      baseCalories: food.baseCalories ?? food.calories,
      baseProtein:  food.baseProtein  ?? food.protein,
      baseCarbs:    food.baseCarbs    ?? food.carbs,
      baseFat:      food.baseFat      ?? food.fat,
      baseQty:      food.baseQty      ?? food.servingSize ?? food.qty ?? 100,
    });
    if (food._id && !food._fromLog) await axios.post(`/api/foods/${food._id}/use`);
    fetchLogs();
    // No setAddMode — stay on current tab
  };

  const updateLogQty = async (log, newQty, preview) => {
    const update = { qty: newQty };
    if (preview) { update.calories = preview.calories; update.protein = preview.protein; update.carbs = preview.carbs; update.fat = preview.fat; }
    await axios.put(`/api/foodlog/${log._id}`, update);
    setEditingLog(null);
    fetchLogs();
  };

  const updateSaved = async (id, f) => {
    await axios.put(`/api/foods/${id}`, {
      name: f.name, calories: +f.calories, protein: fmt(+f.protein || 0),
      carbs: fmt(+f.carbs || 0), fat: fmt(+f.fat || 0),
      servingSize: +f.servingSize || 100, unit: f.unit,
    });
    setEditingSaved(null);
    flash("Updated.");
    fetchSaved();
  };

  const saveToLibrary = async (food) => {
    setSaving(food._id || food.name);
    try {
      await axios.post("/api/foods", {
        name: food.name,
        calories: food.baseCalories ?? food.calories,
        protein:  fmt(food.baseProtein  ?? food.protein),
        carbs:    fmt(food.baseCarbs    ?? food.carbs),
        fat:      fmt(food.baseFat      ?? food.fat),
        servingSize: food.baseQty ?? food.qty ?? 100,
        unit: food.unit || "g",
      });
      flash(`"${food.name}" saved.`);
      fetchSaved();
    } catch { flash("Error saving."); }
    setSaving(null);
  };

  // logSaved: does NOT switch tabs — stays on saved tab
  const logSaved = async (food) => {
    const q = parseFloat(savedQty[food._id] ?? food.servingSize ?? 100) || food.servingSize || 100;
    const ratio = q / (food.servingSize || 100);
    await axios.post("/api/foodlog", {
      name: food.name,
      calories: Math.round(food.calories * ratio),
      protein:  fmt(food.protein  * ratio),
      carbs:    fmt(food.carbs    * ratio),
      fat:      fmt(food.fat      * ratio),
      qty: q, unit: food.unit || "g", date, mealType: activeMeal,
      baseCalories: food.calories, baseProtein: food.protein,
      baseCarbs: food.carbs, baseFat: food.fat, baseQty: food.servingSize || 100,
    });
    await axios.post(`/api/foods/${food._id}/use`);
    fetchLogs();
    // Flash logged state without switching tabs
    setLoggedSaved(prev => ({ ...prev, [food._id]: true }));
    setTimeout(() => setLoggedSaved(prev => ({ ...prev, [food._id]: false })), 1500);
  };

  const removeLog = async (id) => { await axios.delete(`/api/foodlog/${id}`); fetchLogs(); };
  const deleteSaved = async (id) => {
    if (!window.confirm("Delete saved food?")) return;
    await axios.delete(`/api/foods/${id}`);
    fetchSaved();
  };

  const totals = logs.reduce((a, l) => ({
    cal: a.cal + l.calories, pro: a.pro + (l.protein || 0),
    carb: a.carb + (l.carbs || 0), fat: a.fat + (l.fat || 0),
  }), { cal: 0, pro: 0, carb: 0, fat: 0 });

  const target = user?.calorieTarget || 2000;
  const proTarget = user?.proteinTarget || 150;
  const netCal = totals.cal;
  const remaining = target - netCal;
  const over = netCal > target;

  return (
    <div>
      {/* Add food panel */}
      <div className="panel">
        <div className="panel-title" style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center" }}>
          <span>FOOD JOURNAL</span>
          {/* Date nav — centered */}
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button className="dim-btn" style={{ fontSize: 13, padding: "1px 8px", lineHeight: 1 }}
                onClick={() => {
                  const [y, m, d] = date.split("-").map(Number);
                  const nd = new Date(y, m - 1, d - 1);
                  setDate(`${nd.getFullYear()}-${String(nd.getMonth()+1).padStart(2,"0")}-${String(nd.getDate()).padStart(2,"0")}`);
                }}>{"<"}</button>
              <input type="date" value={date} onChange={e => setDate(e.target.value)}
                style={{ width: "auto", fontSize: 12, padding: "2px 6px" }} />
              <button className="dim-btn"
                style={{ fontSize: 13, padding: "1px 8px", lineHeight: 1, opacity: date >= today() ? 0.3 : 1 }}
                onClick={() => {
                  if (date >= today()) return;
                  const [y, m, d] = date.split("-").map(Number);
                  const nd = new Date(y, m - 1, d + 1);
                  setDate(`${nd.getFullYear()}-${String(nd.getMonth()+1).padStart(2,"0")}-${String(nd.getDate()).padStart(2,"0")}`);
                }}>{">"}</button>
              {date !== today() && (
                <button className="dim-btn" style={{ fontSize: 10, padding: "2px 8px", letterSpacing: 1 }}
                  onClick={() => setDate(today())}>TODAY</button>
              )}
          </div>
          <div /> {/* spacer to balance left side */}
        </div>

        {msg && <div className="msg-ok" style={{ marginBottom: 8 }}>{msg}</div>}

        {/* Line-based journal */}
        <FoodJournal
          date={date}
          logs={logs}
          logsReady={logsDate === date}
          onLogsChanged={fetchLogs}
          insert={journalInsert}
          summary={{ totals, target, proTarget, netCal, remaining, over }}
        />
      </div>

      {/* Meal logs */}
      {MEALS.map(meal => {
        const mealLogs = logs.filter(l => l.mealType === meal);
        if (!mealLogs.length) return null;
        const mealCal = mealLogs.reduce((s, l) => s + l.calories, 0);
        const mealPro = fmt(mealLogs.reduce((s, l) => s + (l.protein || 0), 0));
        return (
          <div key={meal} className="panel">
            <div className="panel-title">
              <span>{meal.toUpperCase()}</span>
              <span style={{ ...DIM, fontSize: 12, letterSpacing: 1 }}>
                {mealCal} kcal | {mealPro}g P
              </span>
            </div>
            {mealLogs.map(l => (
              <div key={l._id}>
                <div className="list-item">
                  <span className="item-name">{l.name}</span>
                  <span className="item-meta">
                    {l.qty ? `${l.qty}${l.unit || "g"} | ` : ""}{l.calories} kcal | {fmt(l.protein || 0)}g P
                  </span>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button className="dim-btn" style={{ fontSize: 11, padding: "2px 8px" }}
                      onClick={() => setEditingLog(editingLog === l._id ? null : l._id)}>
                      {editingLog === l._id ? "CLOSE" : "EDIT"}
                    </button>
                    <button className="dim-btn" style={{ fontSize: 11, padding: "2px 8px" }}
                      disabled={saving === l._id} onClick={() => saveToLibrary(l)}>
                      {saving === l._id ? "..." : "SAVE"}
                    </button>
                    <button className="danger dim-btn" style={{ fontSize: 11, padding: "2px 6px" }} onClick={() => removeLog(l._id)}>X</button>
                  </div>
                </div>
                {editingLog === l._id && (
                  <QtyEditForm
                    log={l}
                    onSave={(newQty, preview) => updateLogQty(l, newQty, preview)}
                    onCancel={() => setEditingLog(null)}
                  />
                )}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
