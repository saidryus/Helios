import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { calcTDEE, calcCalorieTarget, calcProteinTarget, DIET_OPTIONS } from '../utils';

const STEPS = ['TDEE', 'DIET', 'STEPS', 'DONE'];

export default function Onboarding() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');

  // TDEE form
  const [tdeeForm, setTdeeForm] = useState({
    age: '', sex: 'male', heightCm: '', weightKg: '',
    activityLevel: 'moderate', bodyFatPct: '', formula: 'mifflin'
  });
  const [tdeeResult, setTdeeResult] = useState(null);

  // Diet
  const [dietMode, setDietMode] = useState('maintenance');
  const [dietLevel, setDietLevel] = useState(0);

  // Steps
  const [stepGoal, setStepGoal] = useState(8000);

  const calcAndNext = () => {
    const { age, heightCm, weightKg } = tdeeForm;
    if (!age || !heightCm || !weightKg) { setError('Fill all required fields'); return; }
    const tdee = calcTDEE({ ...tdeeForm, age: +age, heightCm: +heightCm, weightKg: +weightKg, bodyFatPct: +tdeeForm.bodyFatPct || null });
    setTdeeResult(tdee);
    setError('');
    setStep(1);
  };

  const finish = async () => {
    try {
      const tdee = tdeeResult;
      const calorieTarget = calcCalorieTarget(tdee, dietMode, dietLevel);
      const proteinTarget = calcProteinTarget(+tdeeForm.weightKg, dietMode);
      await axios.put('/api/user/tdee', {
        tdee, tdeeData: { ...tdeeForm, age: +tdeeForm.age, heightCm: +tdeeForm.heightCm, weightKg: +tdeeForm.weightKg },
        dietMode, dietLevel, calorieTarget, proteinTarget,
        stepGoal: +stepGoal, onboardingComplete: true
      });
      await refreshUser();
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.msg || 'Error saving');
    }
  };

  const tf = (k, v) => setTdeeForm(f => ({ ...f, [k]: v }));

  return (
    <div className="terminal" style={{ maxWidth: 520, paddingTop: 40 }}>
      <div className="login-title">HELIOS SETUP</div>
      <div className="step-indicator">
        STEP <span>{step + 1}</span> / {STEPS.length} — {STEPS[step]}
      </div>

      {step === 0 && (
        <div className="panel">
          <div className="panel-title">TDEE Calculator</div>
          <div className="form-row"><label>Age</label><input type="number" value={tdeeForm.age} onChange={e => tf('age', e.target.value)} /></div>
          <div className="form-row">
            <label>Sex</label>
            <select value={tdeeForm.sex} onChange={e => tf('sex', e.target.value)}>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div className="form-row"><label>Height (cm)</label><input type="number" value={tdeeForm.heightCm} onChange={e => tf('heightCm', e.target.value)} /></div>
          <div className="form-row"><label>Weight (kg)</label><input type="number" value={tdeeForm.weightKg} onChange={e => tf('weightKg', e.target.value)} /></div>
          <div className="form-row">
            <label>Activity</label>
            <select value={tdeeForm.activityLevel} onChange={e => tf('activityLevel', e.target.value)}>
              <option value="sedentary">Sedentary (x1.2)</option>
              <option value="light">Light (x1.375)</option>
              <option value="moderate">Moderate (x1.55)</option>
              <option value="active">Active (x1.725)</option>
              <option value="extra">Extra Active (x1.9)</option>
            </select>
          </div>
          <div className="form-row">
            <label>Formula</label>
            <select value={tdeeForm.formula} onChange={e => tf('formula', e.target.value)}>
              <option value="mifflin">Mifflin-St Jeor</option>
              <option value="katch">Katch-McArdle</option>
            </select>
          </div>
          {tdeeForm.formula === 'katch' && (
            <div className="form-row"><label>Body Fat %</label><input type="number" value={tdeeForm.bodyFatPct} onChange={e => tf('bodyFatPct', e.target.value)} /></div>
          )}
          {error && <div className="msg-error">{error}</div>}
          <div style={{ marginTop: 12 }}>
            <button onClick={calcAndNext}>CALCULATE &amp; NEXT →</button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="panel">
          <div className="panel-title">Diet Mode</div>
          <div className="stat-row"><span className="stat-label">TDEE (Maintenance)</span><span className="stat-val accent">{tdeeResult} kcal</span></div>
          <div style={{ marginTop: 12 }}>
            {['cut', 'maintenance', 'bulk'].map(m => (
              <button key={m} onClick={() => { setDietMode(m); setDietLevel(DIET_OPTIONS[m][0].value); }}
                style={{ marginRight: 8, marginBottom: 8, ...(dietMode === m ? { background: 'var(--accent)', color: 'var(--bg)' } : {}) }}>
                {m.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="form-row" style={{ marginTop: 8 }}>
            <label>Level</label>
            <select value={dietLevel} onChange={e => setDietLevel(+e.target.value)}>
              {DIET_OPTIONS[dietMode].map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="stat-row" style={{ marginTop: 8 }}>
            <span className="stat-label">Target Calories</span>
            <span className="stat-val accent">{tdeeResult + dietLevel} kcal</span>
          </div>
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="dim-btn" onClick={() => setStep(0)}>← BACK</button>
            <button onClick={() => setStep(2)}>NEXT →</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="panel">
          <div className="panel-title">Daily Step Goal</div>
          <div style={{ color: 'var(--text)', opacity: 0.7, fontSize: 12, marginBottom: 12 }}>
            Recommended minimum: 7,000–10,000 steps/day
          </div>
          <div className="form-row">
            <label>Steps/day</label>
            <input type="number" value={stepGoal} onChange={e => setStepGoal(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            {[5000, 7500, 10000, 12000].map(v => (
              <button key={v} className="dim-btn" onClick={() => setStepGoal(v)}>{v.toLocaleString()}</button>
            ))}
          </div>
          {error && <div className="msg-error">{error}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="dim-btn" onClick={() => setStep(1)}>← BACK</button>
            <button onClick={() => setStep(3)}>NEXT →</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="panel">
          <div className="panel-title">Setup Summary</div>
          <div className="stat-row"><span className="stat-label">TDEE</span><span className="stat-val accent">{tdeeResult} kcal</span></div>
          <div className="stat-row"><span className="stat-label">Diet Mode</span><span className="stat-val">{dietMode.toUpperCase()} ({dietLevel > 0 ? '+' : ''}{dietLevel})</span></div>
          <div className="stat-row"><span className="stat-label">Calorie Target</span><span className="stat-val accent">{tdeeResult + dietLevel} kcal</span></div>
          <div className="stat-row"><span className="stat-label">Protein Target</span><span className="stat-val">{calcProteinTarget(+tdeeForm.weightKg, dietMode)}g</span></div>
          <div className="stat-row"><span className="stat-label">Step Goal</span><span className="stat-val">{(+stepGoal).toLocaleString()} steps</span></div>
          {error && <div className="msg-error">{error}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button className="dim-btn" onClick={() => setStep(2)}>← BACK</button>
            <button onClick={finish}>[ LAUNCH HELIOS ]</button>
          </div>
        </div>
      )}
    </div>
  );
}
