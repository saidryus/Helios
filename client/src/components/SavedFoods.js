import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";

const EMPTY = { name: "", calories: "", protein: "", carbs: "", fat: "", servingSize: "", unit: "g" };

export default function SavedFoods() {
  const [foods, setFoods] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await axios.get("/api/foods");
    setFoods(res.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  const sf = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      calories: +form.calories,
      protein: +form.protein || 0,
      carbs: +form.carbs || 0,
      fat: +form.fat || 0,
      servingSize: form.servingSize ? +form.servingSize : 100,
    };
    if (editing) {
      await axios.put(`/api/foods/${editing}`, payload);
    } else {
      await axios.post("/api/foods", payload);
    }
    setForm(EMPTY);
    setEditing(null);
    setShowForm(false);
    setMsg("Saved.");
    setTimeout(() => setMsg(""), 2000);
    load();
  };

  const del = async (id) => {
    if (!window.confirm("Delete?")) return;
    await axios.delete(`/api/foods/${id}`);
    load();
  };

  const startEdit = (f) => {
    setForm({
      name: f.name,
      calories: f.calories,
      protein: f.protein,
      carbs: f.carbs,
      fat: f.fat,
      servingSize: f.servingSize || 100,
      unit: f.unit || "g",
      defaultMealType: f.defaultMealType,
    });
    setEditing(f._id);
    setShowForm(true);
  };

  return (
    <div className="panel">
      <div className="panel-title">SAVED FOODS</div>
      <button onClick={() => { setShowForm(s => !s); setEditing(null); setForm(EMPTY); }}>
        {showForm ? "[ CANCEL ]" : "[ + NEW FOOD ]"}
      </button>
      {msg && <span className="msg-ok" style={{ marginLeft: 10 }}>{msg}</span>}

      {showForm && (
        <form onSubmit={save} style={{ marginTop: 12 }}>
          <div className="form-row">
            <label>Name</label>
            <input value={form.name} onChange={e => sf("name", e.target.value)} required />
          </div>

          <div className="grid-2" style={{ marginTop: 6 }}>
            <div className="form-row">
              <label>Serving ({form.unit})</label>
              <input
                type="number"
                value={form.servingSize}
                onChange={e => sf("servingSize", e.target.value)}
                placeholder="100"
              />
            </div>
            <div className="form-row">
              <label>Unit</label>
              <select value={form.unit} onChange={e => sf("unit", e.target.value)}>
                <option value="g">g</option>
                <option value="ml">ml</option>
                <option value="pcs">pcs</option>
              </select>
            </div>
          </div>

          <div style={{ color: "var(--text)", opacity: 0.7, fontSize: 11, margin: "6px 0 4px" }}>
            MACROS FOR {form.servingSize || 100}{form.unit}:
          </div>

          <div className="grid-2">
            <div className="form-row">
              <label>Kcal</label>
              <input type="number" value={form.calories} onChange={e => sf("calories", e.target.value)} required />
            </div>
            <div className="form-row">
              <label>Protein (g)</label>
              <input type="number" value={form.protein} onChange={e => sf("protein", e.target.value)} />
            </div>
            <div className="form-row">
              <label>Carbs (g)</label>
              <input type="number" value={form.carbs} onChange={e => sf("carbs", e.target.value)} />
            </div>
            <div className="form-row">
              <label>Fat (g)</label>
              <input type="number" value={form.fat} onChange={e => sf("fat", e.target.value)} />
            </div>
          </div>

          <button type="submit" style={{ marginTop: 8 }}>[ SAVE ]</button>
        </form>
      )}

      <div className="scroll-list" style={{ marginTop: 12 }}>
        {foods.map(f => (
          <div key={f._id} className="list-item">
            <span className="item-name">{f.name}</span>
            <span className="item-meta">
              {f.calories}kcal / {f.servingSize || 100}{f.unit} &nbsp;
              {f.protein}g P &nbsp; x{f.timesUsed}
            </span>
            <div style={{ display: "flex", gap: 4, marginLeft: 6 }}>
              <button className="dim-btn" style={{ fontSize: 11, padding: "2px 6px" }} onClick={() => startEdit(f)}>edit</button>
              <button className="danger dim-btn" style={{ fontSize: 11, padding: "2px 6px" }} onClick={() => del(f._id)}>X</button>
            </div>
          </div>
        ))}
        {foods.length === 0 && (
          <div style={{ color: "var(--text)", opacity: 0.7, fontSize: 12, marginTop: 8 }}>No saved foods yet.</div>
        )}
      </div>
    </div>
  );
}


