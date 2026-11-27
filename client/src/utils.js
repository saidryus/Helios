import { useEffect } from "react";

const ACTIVITY = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  extra: 1.9
};

export function calcTDEE({ age, sex, heightCm, weightKg, activityLevel, bodyFatPct, formula = 'mifflin' }) {
  let bmr;
  if (formula === 'katch' && bodyFatPct) {
    const lbm = weightKg * (1 - bodyFatPct / 100);
    bmr = 370 + 21.6 * lbm;
  } else {
    if (sex === 'male') {
      bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
    } else {
      bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
    }
  }
  return Math.round(bmr * (ACTIVITY[activityLevel] || 1.2));
}

export const DIET_OPTIONS = {
  cut: [
    { label: 'Mild Cut (-300)', value: -300 },
    { label: 'Moderate Cut (-500)', value: -500 },
    { label: 'Aggressive Cut (-700)', value: -700 }
  ],
  maintenance: [
    { label: 'Maintenance (0)', value: 0 }
  ],
  bulk: [
    { label: 'Lean Bulk (+200)', value: 200 },
    { label: 'Moderate Bulk (+400)', value: 400 },
    { label: 'Aggressive Bulk (+600)', value: 600 }
  ]
};

export function calcCalorieTarget(tdee, dietMode, dietLevel) {
  return tdee + dietLevel;
}

export function calcProteinTarget(weightKg, dietMode) {
  const multiplier = dietMode === 'cut' ? 2.2 : dietMode === 'bulk' ? 1.8 : 2.0;
  return Math.round(weightKg * multiplier);
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ASCII-safe trend arrows — no unicode
export function trendArrow(current, previous) {
  if (!current || !previous) return { symbol: '---', cls: 'flat' };
  if (current > previous) return { symbol: '/\\', cls: 'up' };
  if (current < previous) return { symbol: '\\/', cls: 'down' };
  return { symbol: '---', cls: 'flat' };
}

export function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function getWeekStart(dateStr, anchorDate) {
  const a = new Date(anchorDate + 'T00:00:00');
  const d = new Date(dateStr + 'T00:00:00');
  const diff = Math.round((d - a) / (1000 * 60 * 60 * 24));
  const weeksFromAnchor = Math.floor(diff / 7);
  a.setDate(a.getDate() + weeksFromAnchor * 7);
  const y = a.getFullYear();
  const m = String(a.getMonth() + 1).padStart(2, '0');
  const dd = String(a.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function getWeekLabel(weekStartStr) {
  const d = new Date(weekStartStr + 'T00:00:00');
  const end = new Date(d);
  end.setDate(end.getDate() + 6);
  const fmt = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${fmt(d)} - ${fmt(end)}`;
}

export function getDayName(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return DAY_NAMES[d.getDay()];
}

export function useDateSync(setDate) {
  useEffect(() => {
    const check = () => {
      const d = new Date();
      const t = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      setDate(prev => prev !== t ? t : prev);
    };
    const id = setInterval(check, 60000);
    check();
    return () => clearInterval(id);
  }, [setDate]);
}
