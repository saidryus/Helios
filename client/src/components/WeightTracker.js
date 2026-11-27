import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { today } from '../utils';
import { useAuth } from '../context/AuthContext';

const DAYS = ['MON','TUE','WED','THU','FRI','SAT','SUN'];
const MONTHS = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];

function getDaysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
function getFirstDayOfMonth(y, m) { const d = new Date(y, m, 1).getDay(); return d === 0 ? 6 : d - 1; }
function toDateStr(y, m, d) { return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`; }

export default function WeightTracker() {
  const { user } = useAuth();
  const todayStr = today();
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [entries, setEntries] = useState([]);
  const [selected, setSelected] = useState(todayStr);
  const [weight, setWeight] = useState('');
  const [msg, setMsg] = useState('');

  const fetchData = async () => {
    const res = await axios.get('/api/weight?all=true');
    setEntries(res.data);
  };
  useEffect(() => { fetchData(); }, []);

  const entryMap = useMemo(() => {
    const map = {};
    entries.forEach(e => { map[e.date] = e; });
    return map;
  }, [entries]);

  // Sorted entries with weight, for trend lookup
  const sortedWeighed = useMemo(() =>
    [...entries].filter(e => e.morningWeight).sort((a, b) => a.date.localeCompare(b.date)),
  [entries]);

  // For a given date, find the previous logged weight
  const prevWeight = (dateStr) => {
    const idx = sortedWeighed.findIndex(e => e.date === dateStr);
    if (idx <= 0) return null;
    return sortedWeighed[idx - 1].morningWeight;
  };

  // Trend for a tile
  const getTrend = (dateStr) => {
    const w = entryMap[dateStr]?.morningWeight;
    if (!w) return null;
    const p = prevWeight(dateStr);
    if (!p) return null;
    const diff = parseFloat((w - p).toFixed(1));
    if (diff > 0) return { symbol: '▲', cls: 'up', diff: `+${diff}` };
    if (diff < 0) return { symbol: '▼', cls: 'down', diff: `${diff}` };
    return { symbol: '—', cls: 'flat', diff: '0' };
  };

  // Stats
  const latestEntry = sortedWeighed[sortedWeighed.length - 1];
  const prevEntry = sortedWeighed[sortedWeighed.length - 2];
  const latestTrend = latestEntry && prevEntry
    ? (() => {
        const diff = parseFloat((latestEntry.morningWeight - prevEntry.morningWeight).toFixed(1));
        if (diff > 0) return { symbol: '▲', cls: 'up', diff: `+${diff}` };
        if (diff < 0) return { symbol: '▼', cls: 'down', diff: `${diff}` };
        return { symbol: '—', cls: 'flat', diff: '0' };
      })()
    : null;

  const avg7 = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    const cutoffStr = cutoff.toISOString().split('T')[0];
    const recent = sortedWeighed.filter(e => e.date >= cutoffStr).map(e => e.morningWeight);
    if (!recent.length) return null;
    return (recent.reduce((a, b) => a + b, 0) / recent.length).toFixed(1);
  }, [sortedWeighed]);

  // Fill input when selected changes
  useEffect(() => {
    const e = entryMap[selected];
    setWeight(e?.morningWeight ? String(e.morningWeight) : '');
  }, [selected, entryMap]);

  const save = async () => {
    if (!weight) return;
    await axios.post('/api/weight', { date: selected, morningWeight: parseFloat(weight), afternoonWeight: null });
    setMsg('Saved.'); setTimeout(() => setMsg(''), 2000);
    fetchData();
  };

  const clear = async () => {
    await axios.post('/api/weight', { date: selected, morningWeight: null, afternoonWeight: null });
    setWeight('');
    setMsg('Cleared.'); setTimeout(() => setMsg(''), 2000);
    fetchData();
  };

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y-1); } else setMonth(m => m-1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y+1); } else setMonth(m => m+1); };

  // Build calendar cells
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
  const dietMode = user?.dietMode || 'maintenance';

  return (
    <div>
      <div className="panel">
        <div className="panel-title">
          <span>WEIGHT TRACKER</span>
          {latestEntry && (
            <span style={{ fontSize: 13, color: 'var(--accent)', letterSpacing: 1 }}>
              {latestEntry.morningWeight} kg
              {latestTrend && (
                <span className={latestTrend.cls} style={{ marginLeft: 8, fontSize: 12 }}>
                  {latestTrend.symbol} {Math.abs(parseFloat(latestTrend.diff))}
                </span>
              )}
            </span>
          )}
        </div>

        {/* Stats */}
        <div style={{ color: 'var(--text)', opacity: 0.65, fontSize: 13, marginBottom: 10 }}>
          AVG 7D <span style={{ color: 'var(--text)', opacity: 1 }}>{avg7 ? `${avg7} kg` : '—'}</span>
          {'  |  '}MODE <span style={{ color: 'var(--text)', opacity: 1 }}>{dietMode.toUpperCase()}</span>
        </div>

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
            const w = entryMap[dateStr]?.morningWeight;
            const trend = getTrend(dateStr);
            const sel = selected === dateStr;
            const tod = dateStr === todayStr;
            const fut = isFuture(dateStr);

            return (
              <div key={dateStr} onClick={() => !fut && setSelected(dateStr)} style={{
                aspectRatio: '1', minHeight: 52,
                border: sel ? '1px solid var(--accent)' : tod ? '1px solid var(--accent2)' : '1px solid var(--border)',
                borderRadius: 2,
                background: sel ? 'var(--surface2)' : 'var(--surface)',
                cursor: fut ? 'default' : 'pointer',
                opacity: fut ? 0.2 : 1,
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                padding: '4px 5px',
                boxShadow: sel ? '0 0 8px var(--glow)' : 'none',
                transition: 'all 0.1s ease',
                position: 'relative',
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

                {/* Weight + trend */}
                <div style={{ textAlign: 'center', lineHeight: 1, marginBottom: 2 }}>
                  {w ? (
                    <>
                      <div style={{
                        fontSize: 12,
                        color: 'var(--accent)',
                        textShadow: '0 0 6px var(--glow)',
                        lineHeight: 1.2,
                      }}>
                        {w}
                      </div>
                      {trend && (
                        <div className={trend.cls} style={{ fontSize: 9, lineHeight: 1, opacity: 0.9 }}>
                          {trend.symbol}
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{ color: 'var(--dimmer)', fontSize: 10 }}>·</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Log panel for selected date */}
        <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <div style={{ color: 'var(--accent2)', fontSize: 12, letterSpacing: 2, marginBottom: 8 }}>
            {selected === todayStr ? 'TODAY' : selected}
            {entryMap[selected]?.morningWeight && (() => {
              const t = getTrend(selected);
              return (
                <span style={{ marginLeft: 12 }}>
                  <span style={{ color: 'var(--accent)' }}>{entryMap[selected].morningWeight} kg</span>
                  {t && <span className={t.cls} style={{ marginLeft: 8, fontSize: 12 }}>{t.symbol} {Math.abs(parseFloat(t.diff))}</span>}
                </span>
              );
            })()}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="number" step="0.1" value={weight}
              onChange={e => setWeight(e.target.value)}
              placeholder="e.g. 72.4" style={{ width: 110 }}
              onKeyDown={e => e.key === 'Enter' && save()}
            />
            <span style={{ color: 'var(--dim)', fontSize: 13 }}>kg</span>
            <button onClick={save} disabled={!weight}>[ SAVE ]</button>
            {entryMap[selected]?.morningWeight && (
              <button className="dim-btn danger" style={{ fontSize: 12 }} onClick={clear}>CLEAR</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
