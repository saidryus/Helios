import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { today } from '../utils';

export default function SavedMeals({ embedded = false, onInsert }) {
  const [meals, setMeals] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', defaultMealType: 'lunch', foods: [] });
  const [foodRow, setFoodRow] = useState({ name: '', calories: '', protein: '', carbs: '', fat: '' });
  const [msg, setMsg] = useState('');

  const fetchMeals = useCallback(async () => {
    const res = await axios.get('/api/meals');
    setMeals(res.data);
  }, []);

  useEffect(() => { fetchMeals(); }, [fetchMeals]);

  const addFoodRow = () => {
    if (!foodRow.name || !foodRow.calories) return;
    setForm(f => ({
      ...f,
      foods: [...f.foods, {
        name: foodRow.name,
        calories: +foodRow.calories,
        protein: +foodRow.protein || 0,
        carbs: +foodRow.carbs || 0,
        fat: +foodRow.fat || 0,
      }]
    }));
    setFoodRow({ name: '', calories: '', protein: '', carbs: '', fat: '' });
  };

  const removeFoodRow = (idx) => {
    setForm(f => ({ ...f, foods: f.foods.filter((_, i) => i !== idx) }));
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name || form.foods.length === 0) return;
    await axios.post('/api/meals', form);
    setForm({ name: '', defaultMealType: 'lunch', foods: [] });
    setShowForm(false);
    setMsg('Saved.');
    setTimeout(() => setMsg(''), 2000);
    fetchMeals();
  };

  const del = async (id) => {
    if (!window.confirm('Delete this meal?')) return;
    await axios.delete(`/api/meals/${id}`);
    fetchMeals();
  };

  const logMeal = async (meal) => {
    const d = today();
    for (const food of meal.foods) {
      await axios.post('/api/foodlog', { ...food, date: d, mealType: meal.defaultMealType });
    }
    await axios.post(`/api/meals/${meal._id}/use`);
    setMsg(`Logged "${meal.name}" to food tracker.`);
    setTimeout(() => setMsg(''), 3000);
    fetchMeals();
  };

  const sf = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const sfr = (k, v) => setFoodRow(f => ({ ...f, [k]: v }));

  return (
    <div className={embedded ? undefined : "panel"}>
      <div className="panel-title">SAVED MEALS</div>
      <button onClick={() => { setShowForm(s => !s); setForm({ name: '', defaultMealType: 'lunch', foods: [] }); }}>
        {showForm ? '[ CANCEL ]' : '[ + NEW MEAL ]'}
      </button>
      {msg && <span className="msg-ok" style={{ marginLeft: 10 }}>{msg}</span>}

      {showForm && (
        <form onSubmit={save} style={{ marginTop: 12 }}>
          <div className="form-row">
            <label>Meal Name</label>
            <input value={form.name} onChange={e => sf('name', e.target.value)} required />
          </div>
          <div className="form-row">
            <label>Meal Type</label>
            <select value={form.defaultMealType} onChange={e => sf('defaultMealType', e.target.value)}>
              {['breakfast', 'lunch', 'dinner', 'snack'].map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          <div style={{ color: 'var(--text)', opacity: 0.7, fontSize: 11, margin: '10px 0 4px' }}>FOODS IN MEAL:</div>
          {form.foods.length === 0 && <div style={{ color: 'var(--text)', opacity: 0.7, fontSize: 11, marginBottom: 6 }}>No foods added yet.</div>}
          {form.foods.map((f, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: '1px solid #111', fontSize: 12 }}>
              <span>{f.name}</span>
              <span style={{ color: 'var(--text)', opacity: 0.7, fontSize: 11 }}>{f.calories}kcal {f.protein}g P {f.carbs}g C {f.fat}g F</span>
              <button type="button" className="danger dim-btn" style={{ fontSize: 11, padding: '2px 6px' }} onClick={() => removeFoodRow(i)}>X</button>
            </div>
          ))}

          <div style={{ border: '1px solid var(--border)', padding: 8, marginTop: 8 }}>
            <div style={{ color: 'var(--text)', opacity: 0.7, fontSize: 11, marginBottom: 4 }}>ADD FOOD TO MEAL:</div>
            <div className="form-row">
              <label>Name</label>
              <input value={foodRow.name} onChange={e => sfr('name', e.target.value)} placeholder="Food name" />
            </div>
            <div className="grid-2">
              <div className="form-row"><label>Kcal</label><input type="number" value={foodRow.calories} onChange={e => sfr('calories', e.target.value)} /></div>
              <div className="form-row"><label>Protein</label><input type="number" value={foodRow.protein} onChange={e => sfr('protein', e.target.value)} /></div>
              <div className="form-row"><label>Carbs</label><input type="number" value={foodRow.carbs} onChange={e => sfr('carbs', e.target.value)} /></div>
              <div className="form-row"><label>Fat</label><input type="number" value={foodRow.fat} onChange={e => sfr('fat', e.target.value)} /></div>
            </div>
            <button type="button" className="dim-btn" onClick={addFoodRow}>+ ADD FOOD</button>
          </div>

          <button type="submit" style={{ marginTop: 10 }} disabled={form.foods.length === 0}>[ SAVE MEAL ]</button>
        </form>
      )}

      <div className="scroll-list" style={{ marginTop: 12 }}>
        {meals.map(m => {
          const totalCal = m.foods.reduce((s, f) => s + f.calories, 0);
          const totalPro = m.foods.reduce((s, f) => s + f.protein, 0);
          return (
            <div key={m._id} className="list-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
              <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="item-name">{m.name}</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button className="dim-btn" style={{ fontSize: 11, padding: '2px 8px' }} onClick={() => logMeal(m)}>LOG</button>
                  {onInsert && (
                    <button className="dim-btn" style={{ fontSize: 11, padding: '2px 8px' }}
                      onClick={() => onInsert(m)}>INSERT</button>
                  )}
                  <button className="danger dim-btn" style={{ fontSize: 11, padding: '2px 6px' }} onClick={() => del(m._id)}>X</button>
                </div>
              </div>
              <div style={{ color: 'var(--text)', opacity: 0.7, fontSize: 11 }}>
                {totalCal}kcal - {totalPro}g P - {m.foods.length} items - <span className="tag">{m.defaultMealType}</span> - x{m.timesUsed}
              </div>
            </div>
          );
        })}
        {meals.length === 0 && <div style={{ color: 'var(--text)', opacity: 0.7, fontSize: 12, marginTop: 8 }}>No saved meals yet.</div>}
      </div>
    </div>
  );
}
