import React from "react";
import { useAuth } from "../context/AuthContext";
import FoodTracker from "../components/FoodTracker";
import WeightTracker from "../components/WeightTracker";
import StepTracker from "../components/StepTracker";
import WorkoutList from "../components/WorkoutList";
import Settings from "../components/Settings";
import Streaks from "../components/Streaks";
import { userKey, usePersistentState, clearUserState } from "../utils/persistence";

const TABS = ["FOOD", "WEIGHT", "STEPS", "WORKOUTS", "SETTINGS"];

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = usePersistentState(userKey(user, "ui.tab"), "FOOD");
  const doLogout = () => { clearUserState(user); logout(); };

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="terminal">
      {/* Header */}
      <div style={{ borderBottom: "1px dashed var(--border)", marginBottom: 14, paddingBottom: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
          <div>
            <div style={{
              color: "var(--accent2)", fontSize: 28, letterSpacing: 8,
              textShadow: "0 0 10px rgba(255,184,0,1), 0 0 24px rgba(255,184,0,0.6), 0 0 48px rgba(255,184,0,0.3)",
              fontFamily: "var(--font)",
            }}>
              HELIOS
            </div>
            <div style={{ color: "var(--text)", opacity: 0.7, fontSize: 12, letterSpacing: 3, marginTop: 2, textShadow: "none" }}>
              HELIOS // FITNESS OS
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ color: "var(--text)", opacity: 0.7, fontSize: 12, letterSpacing: 1 }}>
              USER: <span style={{ color: "var(--accent2)" }}>{user?.username}</span>
            </div>
            <div style={{ color: "var(--text)", opacity: 0.7, fontSize: 12, marginTop: 2 }}>{dateStr}</div>
            <button className="dim-btn" style={{ marginTop: 6, fontSize: 9, padding: "2px 8px", letterSpacing: 2 }} onClick={doLogout}>
              [LOGOUT]
            </button>
          </div>
        </div>
        <div style={{ color: "var(--text)", opacity: 0.4, fontSize: 10, marginTop: 8, letterSpacing: 1 }}>
          {"- ".repeat(30)}
        </div>
        <div style={{ marginTop: 8 }}>
          <Streaks />
        </div>
      </div>

      {/* Nav */}
      <div className="nav">
        {TABS.map(t => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {/* Content */}
      {tab === "FOOD"     && <FoodTracker />}
      {tab === "WEIGHT"   && <WeightTracker />}
      {tab === "STEPS"    && <StepTracker />}
      {tab === "WORKOUTS" && <WorkoutList />}
      {tab === "SETTINGS" && <Settings />}

      {/* Footer */}
      <div style={{ marginTop: 24, color: "var(--text)", opacity: 0.4, fontSize: 9, textAlign: "center", letterSpacing: 1 }}>
        {"- ".repeat(30)}<br />
        <span style={{ color: "var(--text)", opacity: 0.7 }}>HELIOS v1.0 // ALL SYSTEMS NOMINAL</span>
      </div>
    </div>
  );
}
