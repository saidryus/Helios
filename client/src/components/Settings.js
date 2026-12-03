import React, { useState, useEffect } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { calcTDEE, calcCalorieTarget, calcProteinTarget, DIET_OPTIONS } from "../utils";

const PRESETS = [
  {
    name: "MATRIX",
    bg: "#080c0a", surface: "#0d1210", surface2: "#111916",
    text: "#c8ffd4", accent: "#00ff88", accent2: "#00cc6a",
    dim: "#2a5c3a", dimmer: "#162a1e", border: "#1a3326",
  },
  {
    name: "AMBER",
    bg: "#0c0900", surface: "#120e00", surface2: "#181200",
    text: "#ffe8b0", accent: "#ffaa00", accent2: "#cc8800",
    dim: "#5c3d00", dimmer: "#2a1c00", border: "#3a2800",
  },
  {
    name: "PHOSPHOR",
    bg: "#050a05", surface: "#0a0f0a", surface2: "#0f150f",
    text: "#b8ffb8", accent: "#44ff44", accent2: "#22cc22",
    dim: "#1a5c1a", dimmer: "#0d2a0d", border: "#143314",
  },
  {
    name: "ICE BLUE",
    bg: "#050a0f", surface: "#080f18", surface2: "#0d1520",
    text: "#b0e8ff", accent: "#00ccff", accent2: "#0099cc",
    dim: "#1a4a5c", dimmer: "#0d2030", border: "#143344",
  },
  {
    name: "RED ALERT",
    bg: "#0c0505", surface: "#120808", surface2: "#180d0d",
    text: "#ffcccc", accent: "#ff4466", accent2: "#cc2244",
    dim: "#5c1a22", dimmer: "#2a0d10", border: "#3a1418",
  },
  {
    name: "PURPLE",
    bg: "#08050c", surface: "#0f0814", surface2: "#14101c",
    text: "#e8ccff", accent: "#aa44ff", accent2: "#8822dd",
    dim: "#4a1a5c", dimmer: "#220d2a", border: "#331444",
  },
  {
    name: "SOLAR",
    bg: "#0c0a00", surface: "#141000", surface2: "#1c1600",
    text: "#fff0b0", accent: "#ffd700", accent2: "#ccaa00",
    dim: "#5c4a00", dimmer: "#2a2200", border: "#3a3000",
  },
  {
    name: "MONO",
    bg: "#080808", surface: "#0f0f0f", surface2: "#161616",
    text: "#dddddd", accent: "#ffffff", accent2: "#cccccc",
    dim: "#444444", dimmer: "#222222", border: "#333333",
  },
];

export default function Settings() {
  const { user, refreshUser, applyTheme } = useAuth();
  const [tab, setTab] = useState("diet");
  const [achievements, setAchievements] = useState([]);

  useEffect(() => {
    if (tab === "achievements") {
      // Check for new unlocks then fetch all
      axios.post("/api/achievements/check").catch(() => {});
      axios.get("/api/achievements").then(r => setAchievements(r.data)).catch(() => {});
    }
  }, [tab]);
  const [msg, setMsg] = useState("");

  const [dietMode, setDietMode] = useState(user?.dietMode || "maintenance");
  const [dietLevel, setDietLevel] = useState(user?.dietLevel ?? 0);

  const [theme, setTheme] = useState(
    user?.theme || PRESETS[0]
  );

  const [display, setDisplay] = useState({
    glow: user?.display?.glow ?? true,
    crt: user?.display?.crt ?? false,
  });

  const [tdeeForm, setTdeeForm] = useState({
    age: user?.tdeeData?.age || "",
    sex: user?.tdeeData?.sex || "male",
    heightCm: user?.tdeeData?.heightCm || "",
    weightKg: user?.tdeeData?.weightKg || "",
    activityLevel: user?.tdeeData?.activityLevel || "moderate",
    bodyFatPct: user?.tdeeData?.bodyFatPct || "",
    formula: user?.tdeeData?.formula || "mifflin",
  });

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(""), 2500); };
  const tf = (k, v) => setTdeeForm(f => ({ ...f, [k]: v }));
  const currentDietOptions = DIET_OPTIONS[dietMode] || DIET_OPTIONS["maintenance"];

  const saveDiet = async () => {
    try {
      const calorieTarget = calcCalorieTarget(user.tdee || 0, dietMode, dietLevel);
      await axios.put("/api/user/diet", { dietMode, dietLevel, calorieTarget });
      await refreshUser();
      flash("Diet updated.");
    } catch (err) { flash("Error: " + (err.response?.data?.msg || err.message)); }
  };

  const saveTheme = async () => {
    try {
      await axios.put("/api/user/theme", theme);
      applyTheme(theme);
      await refreshUser();
      flash("Theme applied.");
    } catch (err) { flash("Error: " + (err.response?.data?.msg || err.message)); }
  };

  const saveDisplay = async () => {
    try {
      await axios.put("/api/user/settings", display);
      await refreshUser();
      flash("Display updated.");
    } catch (err) { flash("Error: " + (err.response?.data?.msg || err.message)); }
  };

  const recalcTDEE = async () => {
    try {
      const tdee = calcTDEE({
        ...tdeeForm,
        age: +tdeeForm.age, heightCm: +tdeeForm.heightCm,
        weightKg: +tdeeForm.weightKg,
        bodyFatPct: tdeeForm.bodyFatPct ? +tdeeForm.bodyFatPct : null,
      });
      const calorieTarget = calcCalorieTarget(tdee, dietMode, dietLevel);
      const proteinTarget = calcProteinTarget(+tdeeForm.weightKg, dietMode);
      await axios.put("/api/user/tdee", { tdee, tdeeData: tdeeForm, calorieTarget, proteinTarget });
      await refreshUser();
      flash("TDEE updated: " + tdee + " kcal");
    } catch (err) { flash("Error: " + (err.response?.data?.msg || err.message)); }
  };

  return (
    <div>
      <div className="nav">
        {["diet", "tdee", "theme", "display", "achievements"].map(t => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
            {t.toUpperCase()}
          </button>
        ))}
      </div>

      {msg && <div className="msg-ok" style={{ marginBottom: 10 }}>{msg}</div>}

      {tab === "diet" && (
        <div className="panel">
          <div className="panel-title">DIET MODE</div>
          <div className="stat-row">
            <span className="stat-label">Current TDEE</span>
            <span className="stat-val accent">{user?.tdee || 0} kcal</span>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
            {["cut", "maintenance", "bulk"].map(m => (
              <button key={m}
                onClick={() => { setDietMode(m); setDietLevel(DIET_OPTIONS[m][0].value); }}
                style={dietMode === m ? { background: "var(--accent)", color: "var(--bg)", borderColor: "var(--accent)" } : {}}>
                {m.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="form-row" style={{ marginTop: 12 }}>
            <label>Level</label>
            <select value={dietLevel} onChange={e => setDietLevel(+e.target.value)}>
              {currentDietOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="stat-row" style={{ marginTop: 8 }}>
            <span className="stat-label">New Target</span>
            <span className="stat-val accent">{(user?.tdee || 0) + dietLevel} kcal</span>
          </div>
          <button style={{ marginTop: 12 }} onClick={saveDiet}>[ SAVE DIET ]</button>
        </div>
      )}

      {tab === "tdee" && (
        <div className="panel">
          <div className="panel-title">RECALCULATE TDEE</div>
          <div className="form-row"><label>Age</label><input type="number" value={tdeeForm.age} onChange={e => tf("age", e.target.value)} /></div>
          <div className="form-row">
            <label>Sex</label>
            <select value={tdeeForm.sex} onChange={e => tf("sex", e.target.value)}>
              <option value="male">Male</option><option value="female">Female</option>
            </select>
          </div>
          <div className="form-row"><label>Height cm</label><input type="number" value={tdeeForm.heightCm} onChange={e => tf("heightCm", e.target.value)} /></div>
          <div className="form-row"><label>Weight kg</label><input type="number" value={tdeeForm.weightKg} onChange={e => tf("weightKg", e.target.value)} /></div>
          <div className="form-row">
            <label>Activity</label>
            <select value={tdeeForm.activityLevel} onChange={e => tf("activityLevel", e.target.value)}>
              <option value="sedentary">Sedentary x1.2</option>
              <option value="light">Light x1.375</option>
              <option value="moderate">Moderate x1.55</option>
              <option value="active">Active x1.725</option>
              <option value="extra">Extra Active x1.9</option>
            </select>
          </div>
          <div className="form-row">
            <label>Formula</label>
            <select value={tdeeForm.formula} onChange={e => tf("formula", e.target.value)}>
              <option value="mifflin">Mifflin-St Jeor</option>
              <option value="katch">Katch-McArdle</option>
            </select>
          </div>
          {tdeeForm.formula === "katch" && (
            <div className="form-row"><label>Body Fat %</label><input type="number" value={tdeeForm.bodyFatPct} onChange={e => tf("bodyFatPct", e.target.value)} /></div>
          )}
          <button style={{ marginTop: 12 }} onClick={recalcTDEE}>[ RECALCULATE ]</button>
        </div>
      )}

      {tab === "theme" && (
        <div className="panel">
          <div className="panel-title">TERMINAL THEME</div>

          {/* Preset swatches */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
            {PRESETS.map(p => (
              <button key={p.name}
                onClick={() => setTheme(p)}
                style={{
                  background: p.bg,
                  color: p.accent,
                  borderColor: theme.name === p.name ? p.accent : p.border,
                  boxShadow: theme.name === p.name ? `0 0 12px rgba(${p.accent}, 0.4)` : "none",
                  fontSize: 10,
                  padding: "6px 12px",
                  letterSpacing: 2,
                  fontWeight: theme.name === p.name ? 700 : 400,
                  transform: theme.name === p.name ? "translateY(-2px)" : "none",
                  transition: "all 0.18s ease",
                }}>
                {p.name}
              </button>
            ))}
          </div>

          {/* Live preview */}
          <div style={{
            background: theme.bg,
            border: `1px solid ${theme.border || theme.dim}`,
            borderRadius: 4,
            padding: 14,
            marginBottom: 14,
            fontFamily: "var(--font)",
          }}>
            <div style={{ color: theme.accent, fontSize: 14, letterSpacing: 4, marginBottom: 6, textShadow: `0 0 12px ${theme.accent}` }}>
              HELIOS
            </div>
            <div style={{ color: theme.dim, fontSize: 10, letterSpacing: 2, marginBottom: 8 }}>
              HELIOS // PREVIEW
            </div>
            <div style={{ background: theme.surface || theme.bg, border: `1px solid ${theme.border || theme.dim}`, borderRadius: 3, padding: "8px 10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ color: theme.dim, fontSize: 10 }}>CALORIES</span>
                <span style={{ color: theme.accent, fontSize: 12 }}>1840 / 2200</span>
              </div>
              <div style={{ background: theme.dimmer || theme.dim, height: 4, borderRadius: 2 }}>
                <div style={{ background: theme.accent, width: "84%", height: "100%", borderRadius: 2, boxShadow: `0 0 6px ${theme.accent}` }} />
              </div>
            </div>
          </div>

          {/* Custom color pickers */}
          <div style={{ color: "var(--dim)", fontSize: 10, letterSpacing: 2, marginBottom: 8 }}>CUSTOM COLORS:</div>
          <div className="grid-2">
            {[
              ["Background", "bg"], ["Surface", "surface"],
              ["Text", "text"], ["Accent", "accent"],
              ["Dim", "dim"], ["Border", "border"],
            ].map(([label, key]) => (
              <div key={key} className="form-row">
                <label>{label}</label>
                <input type="color" value={theme[key] || "#000000"}
                  onChange={e => setTheme(t => ({ ...t, [key]: e.target.value, name: "CUSTOM" }))}
                  style={{ width: 50, padding: 2, cursor: "pointer" }} />
              </div>
            ))}
          </div>

          <button style={{ marginTop: 12 }} onClick={saveTheme}>[ APPLY THEME ]</button>
        </div>
      )}

      {tab === "display" && (
        <div className="panel">
          <div className="panel-title">TERMINAL DISPLAY</div>
          <div style={{ color: "var(--text)", opacity: 0.65, fontSize: 12, marginBottom: 14, textShadow: "none" }}>
            PHOSPHOR GLOW AND CURVED MONITOR DISTORTION
          </div>

          <div className="stat-row">
            <span className="stat-label">Glow</span>
            <div style={{ display: "flex", gap: 4 }}>
              <button className={display.glow ? "" : "dim-btn"} style={{ fontSize: 11, padding: "2px 10px" }}
                onClick={() => setDisplay(d => ({ ...d, glow: true }))}>ON</button>
              <button className={!display.glow ? "" : "dim-btn"} style={{ fontSize: 11, padding: "2px 10px" }}
                onClick={() => setDisplay(d => ({ ...d, glow: false }))}>OFF</button>
            </div>
          </div>

          <div className="stat-row" style={{ marginTop: 8 }}>
            <span className="stat-label">CRT Curve</span>
            <div style={{ display: "flex", gap: 4 }}>
              <button className={display.crt ? "" : "dim-btn"} style={{ fontSize: 11, padding: "2px 10px" }}
                onClick={() => setDisplay(d => ({ ...d, crt: true }))}>ON</button>
              <button className={!display.crt ? "" : "dim-btn"} style={{ fontSize: 11, padding: "2px 10px" }}
                onClick={() => setDisplay(d => ({ ...d, crt: false }))}>OFF</button>
            </div>
          </div>

          <button style={{ marginTop: 14 }} onClick={saveDisplay}>[ APPLY DISPLAY ]</button>
        </div>
      )}

      {tab === "achievements" && (
        <div className="panel">
          <div className="panel-title">ACHIEVEMENTS</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {achievements.map(a => (
              <div key={a.key} style={{
                border: `1px solid ${a.unlocked ? "var(--accent)" : "var(--border)"}`,
                borderRadius: 3,
                padding: "10px 12px",
                background: a.unlocked ? "var(--surface2)" : "var(--surface)",
                opacity: a.unlocked ? 1 : 0.4,
                boxShadow: a.unlocked ? "0 0 8px var(--glow)" : "none",
                transition: "all 0.2s ease",
              }}>
                <div style={{
                  fontSize: 11, letterSpacing: 2, fontFamily: "var(--font)",
                  color: a.unlocked ? "var(--accent)" : "var(--dim)",
                  marginBottom: 4, opacity: a.unlocked ? 1 : 0.6,
                }}>{a.icon}</div>
                <div style={{
                  fontSize: 12, letterSpacing: 1,
                  color: a.unlocked ? "var(--accent2)" : "var(--text)",
                  textShadow: a.unlocked ? "var(--glow-accent)" : "none",
                  marginBottom: 2,
                }}>
                  {a.label}
                </div>
                <div style={{ fontSize: 11, color: "var(--dim)", lineHeight: 1.4 }}>{a.desc}</div>
                {a.unlocked && a.unlockedAt && (
                  <div style={{ fontSize: 10, color: "var(--accent)", marginTop: 4, opacity: 0.7 }}>
                    {new Date(a.unlockedAt).toLocaleDateString()}
                  </div>
                )}
              </div>
            ))}
            {achievements.length === 0 && (
              <div style={{ color: "var(--dim)", fontSize: 13, gridColumn: "1/-1" }}>
                Loading achievements...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
