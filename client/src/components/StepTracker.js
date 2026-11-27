import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { today } from '../utils';
import { useAuth } from '../context/AuthContext';

const DAYS = ['MON','TUE','WED','THU','FRI','SAT','SUN'];
const MONTHS = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];

function getDaysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
function getFirstDayOfMonth(y, m) { const d = new Date(y, m, 1).getDay(); return d === 0 ? 6 : d - 1; }
function toDateStr(y, m, d) { return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`; }
function fmtSteps(n) { return n >= 1000 ? `${(n/1000).toFixed(1)}k` : String(n); }

export default function StepTracker() {
  const { user } = useAuth();
  const todayStr = today();
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [entries, setEntries] = useState([]);
  const [selected, setSelected] = useState(todayStr);
  const [steps, setSteps] = useState('');
  const [msg, setMsg] = useState('');

  const defaultGoal = user?.stepGoal || 8000;

  const fetchData = async () => {
    const res = await axios.get('/api/steps?all=true');
    setEntries(res.data);
  };
  useEffect(() => { fetchData(); }, []);

  const entryMap = useMemo(() => {
    const map = {};
    entries.forEach(e => { map[e.date] = e; });
    return map;
  }, [entries]);

  // Fill input when selected changes
  useEffect(() => {
    const e = entryMap[selected];
    setSteps(e?.steps ? String(e.steps) : '');
  }, [selected, entryMap]);

  const save = async () => {
    if (!steps) return;
    await axios.post('/api/steps', {
      date: selected,
      steps: parseInt(steps),
      goalSteps: entryMap[selected]?.goalSteps || defaultGoal,
    });
    setMsg('Saved.'); setTimeout(() => setMsg(''), 2000);
    fetchData();
  };

  const clear = async () => {
    const entry = entryMap[selected];
    if (!entry) return;
    await axios.post('/api/steps', { date: selected, steps: 0, goalSteps: entry.goalSteps || defaultGoal });
    setSteps('');
    setMsg('Cleared.'); setTimeout(() => setMsg(''), 2000);
    fetchData();
  };

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y-1); } else setMonth(m => m-1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y+1); } else setMonth(m => m+1); };

  // Stats
  const recentEntries = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    const cutoffStr = cutoff.toISOString().split('T')[0];
    return entries.filter(e => e.date >= cutoffStr && e.steps > 0);
  }, [entries]);

  const avg7 = recentEntries.length
    ? Math.round(recentEntries.reduce((s, e) => s + e.steps, 0) / recentEntries.length)
    : null;

  const goalsHit = recentEntries.filter(e => e.steps >= (e.goalSteps || defaultGoal)).length;
  const todayEntry = entryMap[todayStr];

  // Calendar
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: totalCells }, (_, i) => {
    const dayNum = i - firstDay + 1;
    if (dayNum < 1 || dayNum > daysInMonth) return null;
    const dateStr = toDateStr(year, month, dayNum);
    return { dayNum, dateStr };
  });

  const isFuture = d => d > todayStr;

  return (
    <div>
      <div className="panel">
        <div className="panel-title">
          <span>STEP TRACKER</span>
          {todayEntry?.steps > 0 && (
            <span style={{ fontSize: 13, color: todayEntry.steps >= (todayEntry.goalSteps || defaultGoal) ? 'var(--accent)' : 'var(--text)', letterSpacing: 1 }}>
              {todayEntry.steps.toLocaleString()} / {(todayEntry.goalSteps || defaultGoal).toLocaleString()}
            </span>
          )}
        </div>

        {/* Stats */}
        <div style={{ color: 'var(--text)', opacity: 0.65, fontSize: 13, marginBottom: 10 }}>
          AVG 7D <span style={{ color: 'var(--text)', opacity: 1 }}>{avg7 ? avg7.toLocaleString() : '—'}</span>
          {'  |  '}GOALS HIT <span style={{ color: 'var(--accent)', opacity: 1 }}>{goalsHit}/7</span>
          {'  |  '}GOAL <span style={{ color: 'var(--text)', opacity: 1 }}>{defaultGoal.toLocaleString()}</span>
        </div>

        {/* Today progress bar */}
        {todayEntry?.steps > 0 && (
          <div className="progress-bar" style={{ marginBottom: 10 }}>
            <div className="progress-fill" style={{
              width: `${Math.min((todayEntry.steps / (todayEntry.goalSteps || defaultGoal)) * 100, 100)}%`
            }} />
          </div>
        )}

        {msg && <div className="msg-ok" style={{ marginBottom: 8 }}>{msg}</div>}

        {/* Month nav */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <button className="dim-btn" style={{ fontSize: 16, padding: '2px 12px' }} onClick={prevMonth}>‹</button>
          <span style={{ color: 'var(--accent2)', fontSize: 13, letterSpacing: 3, textShadow: 'var(--glow-accent)' }}>
            {MONTHS[month]} {year}
          </span>
          <button className="dim-btn" style={{ fontSize: 16, padding: '2px 12px' }} onClick={nextMonth}>›</button>
        </div>

        {/* Day headers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, marginBottom: 3 }}>
          {DAYS.map(d => (
            <div key={d} style={{ textAlign: 'center', color: 'var(--dim)', fontSize: 10, letterSpacing: 1 }}>{d}</div>
          ))}
        </div>

        {/* Calendar grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3 }}>
          {cells.map((cell, i) => {
            if (!cell) return (
              <div key={i} style={{ aspectRatio: '1', background: 'var(--dimmer)', borderRadius: 2, opacity: 0.12 }} />
            );
            const { dayNum, dateStr } = cell;
            const entry = entryMap[dateStr];
            const s = entry?.steps;
            const goal = entry?.goalSteps || defaultGoal;
            const hitGoal = s >= goal;
            const sel = selected === dateStr;
            const tod = dateStr === todayStr;
            const fut = isFuture(dateStr);

            return (
              <div key={dateStr} onClick={() => !fut && setSelected(dateStr)} style={{
                aspectRatio: '1', minHeight: 52,
                border: sel
                  ? '1px solid var(--accent)'
                  : tod
                  ? '1px solid var(--accent2)'
                  : hitGoal
                  ? '1px solid var(--accent)'
                  : '1px solid var(--border)',
                borderRadius: 2,
                background: hitGoal
                  ? 'rgba(255,184,0,0.06)'
                  : sel
                  ? 'var(--surface2)'
                  : 'var(--surface)',
                cursor: fut ? 'default' : 'pointer',
                opacity: fut ? 0.2 : 1,
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                padding: '4px 5px',
                boxShadow: hitGoal ? '0 0 6px var(--glow)' : sel ? '0 0 8px var(--glow)' : 'none',
                transition: 'all 0.1s ease',
              }}>
                {/* Day number */}
                <div style={{
                  fontSize: 11,
                  color: tod ? 'var(--accent2)' : 'var(--text)',
                  opacity: tod ? 1 : 0.65,
                  textShadow: tod ? 'var(--glow-accent)' : 'none',
                  lineHeight: 1,
                }}>
                  {dayNum}
                </div>

                {/* Steps */}
                <div style={{ textAlign: 'center', lineHeight: 1, marginBottom: 2 }}>
                  {s > 0 ? (
                    <div style={{
                      fontSize: 11,
                      color: hitGoal ? 'var(--accent)' : 'var(--dim)',
                      textShadow: hitGoal ? '0 0 6px var(--glow)' : 'none',
                    }}>
                      {fmtSteps(s)}
                    </div>
                  ) : (
                    <div style={{ color: 'var(--dimmer)', fontSize: 10 }}>·</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Log panel */}
        <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <div style={{ color: 'var(--accent2)', fontSize: 12, letterSpacing: 2, marginBottom: 8 }}>
            {selected === todayStr ? 'TODAY' : selected}
            {entryMap[selected]?.steps > 0 && (
              <span style={{ color: entryMap[selected].steps >= (entryMap[selected].goalSteps || defaultGoal) ? 'var(--accent)' : 'var(--text)', marginLeft: 12 }}>
                {entryMap[selected].steps.toLocaleString()} steps
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="number" value={steps}
              onChange={e => setSteps(e.target.value)}
              placeholder="e.g. 8500" style={{ width: 120 }}
              onKeyDown={e => e.key === 'Enter' && save()}
            />
            <span style={{ color: 'var(--dim)', fontSize: 13 }}>steps</span>
            <button onClick={save} disabled={!steps}>[ SAVE ]</button>
            {entryMap[selected]?.steps > 0 && (
              <button className="dim-btn danger" style={{ fontSize: 12 }} onClick={clear}>CLEAR</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
