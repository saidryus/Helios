import React, { useEffect, useState } from "react";
import axios from "axios";

export default function Streaks() {
  const [streaks, setStreaks] = useState(null);

  useEffect(() => {
    axios.get("/api/streaks").then(r => setStreaks(r.data)).catch(() => {});
  }, []);

  if (!streaks) return null;

  const items = [
    { label: "LOG",     value: streaks.loggingStreak,  icon: "[L]" },
    { label: "STEPS",   value: streaks.stepStreak,     icon: "[S]" },
    { label: "WORKOUT", value: streaks.workoutStreak,  icon: "[W]" },
  ];

  return (
    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
      {items.map(({ label, value, icon }) => (
        <div key={label} style={{
          display: "flex", alignItems: "center", gap: 5,
          background: value > 0 ? "var(--surface2)" : "transparent",
          border: `1px solid ${value > 0 ? "var(--accent)" : "var(--border)"}`,
          borderRadius: 3, padding: "3px 10px",
          opacity: value > 0 ? 1 : 0.4,
          boxShadow: value > 0 ? "0 0 6px var(--glow)" : "none",
        }}>
          <span style={{ color: "var(--dim)", fontSize: 10, fontFamily: "var(--font)", letterSpacing: 1 }}>{icon}</span>
          <span style={{
            color: value > 0 ? "var(--accent2)" : "var(--dim)",
            fontSize: 13, letterSpacing: 1,
            textShadow: value > 0 ? "var(--glow-accent)" : "none",
          }}>
            {value > 0 ? `${value}d` : "—"}
          </span>
          <span style={{ color: "var(--dim)", fontSize: 10, letterSpacing: 1 }}>{label}</span>
        </div>
      ))}
    </div>
  );
}
