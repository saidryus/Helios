import React, { useEffect, useState } from "react";

const LINES = [
  { text: "HELIOS OS v0.1.0 ................. [BOOT]",  delay: 0,    color: "warn" },
  { text: "Initializing core systems ......... [OK]",   delay: 180,  color: "ok" },
  { text: "Loading nutrition engine .......... [OK]",   delay: 340,  color: "ok" },
  { text: "Mounting workout modules .......... [OK]",   delay: 500,  color: "ok" },
  { text: "Syncing user profile .............. [OK]",   delay: 660,  color: "ok" },
  { text: "Calibrating macros ................ [OK]",   delay: 820,  color: "ok" },
  { text: "Establishing secure session ........ [OK]",  delay: 980,  color: "ok" },
  { text: "",                                            delay: 1100, color: "dim" },
  { text: ">> WELCOME BACK. ALL SYSTEMS NOMINAL.",      delay: 1200, color: "accent" },
];

const TOTAL = 1900; // ms before fade out starts

export default function BootSequence({ onDone }) {
  const [visible, setVisible] = useState([]);
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const [flash, setFlash] = useState(true);

  useEffect(() => {
    // Initial flash
    setTimeout(() => setFlash(false), 120);

    // Reveal lines one by one
    LINES.forEach(({ text, delay }) => {
      setTimeout(() => setVisible(v => [...v, text]), delay);
    });

    // Progress bar
    const start = Date.now();
    const bar = setInterval(() => {
      const pct = Math.min(((Date.now() - start) / TOTAL) * 100, 100);
      setProgress(pct);
      if (pct >= 100) clearInterval(bar);
    }, 16);

    // Fade out and done
    setTimeout(() => setFading(true), TOTAL + 200);
    setTimeout(() => onDone(), TOTAL + 700);

    return () => clearInterval(bar);
  }, []);

  const lineColor = (color) => {
    if (color === "ok")     return "var(--accent)";
    if (color === "warn")   return "var(--warn)";
    if (color === "accent") return "var(--accent2)";
    return "var(--dim)";
  };

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      background: flash ? "#ffffff" : "var(--bg)",
      zIndex: 9999,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "var(--font)",
      opacity: fading ? 0 : 1,
      transition: fading ? "opacity 0.5s ease" : "background 0.1s",
      padding: 24,
    }}>
      <div style={{ width: "100%", maxWidth: 480, opacity: flash ? 0 : 1, transition: "opacity 0.1s" }}>

        {/* Logo */}
        <div style={{
          color: "var(--accent2)",
          fontSize: 52,
          letterSpacing: 8,
          fontFamily: "'Bebas Neue', var(--font)",
          textShadow: "0 0 24px rgba(200,160,32,0.6)",
          marginBottom: 32,
          lineHeight: 1,
        }}>
          HELIOS<span style={{ animation: "blink 1s step-end infinite" }}>_</span>
        </div>

        {/* Boot lines */}
        <div style={{ marginBottom: 24, minHeight: 180 }}>
          {visible.map((line, i) => (
            <div key={i} style={{
              fontSize: 14,
              lineHeight: 1.8,
              letterSpacing: 1,
              color: line.includes("[OK]")   ? "var(--accent)"
                   : line.includes("[BOOT]") ? "var(--warn)"
                   : line.startsWith(">>")   ? "var(--accent2)"
                   : "var(--text)",
              opacity: line === "" ? 0 : line.startsWith(">>") ? 1 : 0.85,
              textShadow: line.includes("[OK]") ? "0 0 6px rgba(255,184,0,0.5)"
                        : line.startsWith(">>") ? "0 0 8px rgba(255,208,64,0.6)"
                        : "none",
            }}>
              {line || "\u00A0"}
            </div>
          ))}
          {visible.length > 0 && visible.length < LINES.length && (
            <span style={{ color: "var(--accent)", animation: "blink 0.7s step-end infinite" }}>_</span>
          )}
        </div>

        {/* Progress bar */}
        <div style={{
          height: 3,
          background: "var(--dimmer)",
          borderRadius: 2,
          overflow: "hidden",
        }}>
          <div style={{
            height: "100%",
            width: `${progress}%`,
            background: "var(--accent)",
            boxShadow: "0 0 8px var(--accent)",
            transition: "width 0.1s linear",
          }} />
        </div>
        <div style={{ color: "var(--dim)", fontSize: 11, letterSpacing: 2, marginTop: 6, textAlign: "right" }}>
          {Math.round(progress)}%
        </div>

      </div>
    </div>
  );
}
