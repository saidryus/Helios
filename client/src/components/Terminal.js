import React, { useState, useRef, useEffect } from "react";
import axios from "axios";

const WELCOME = [
  "  _   _ ___ _    ___ ___  ___ ",
  " | | | | __| |  |_ _/ _ \\/ __|",
  " | |_| | _|| |__ | | (_) \\__ \\",
  "  \\___/|___|____|___\\___/|___/ ",
  "",
  "HELIOS TERMINAL v1.0",
  "Type 'help' for available commands.",
  "─────────────────────────────────────",
];

export default function Terminal() {
  const [lines, setLines] = useState(WELCOME.map(l => ({ type: "output", text: l })));
  const [input, setInput] = useState("");
  const [history, setHistory] = useState([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [activeDate, setActiveDate] = useState(null); // null = today
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  const submit = async (e) => {
    e?.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;

    // Handle `date` command client-side — no server call needed
    const dateParts = cmd.match(/^date\s+(.+)$/i);
    if (dateParts) {
      const arg = dateParts[1].trim().toLowerCase();
      setLines(prev => [...prev, { type: "cmd", text: `> ${cmd}` }]);
      setHistory(prev => [cmd, ...prev.slice(0, 49)]);
      setHistIdx(-1);
      setInput("");
      if (arg === "today" || arg === "reset") {
        setActiveDate(null);
        setLines(prev => [...prev, { type: "output", text: `DATE RESET: using today's date.` }, { type: "output", text: "" }]);
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(arg)) {
        setActiveDate(arg);
        setLines(prev => [...prev, { type: "output", text: `DATE SET: ${arg}` }, { type: "output", text: "All commands will log to this date until reset." }, { type: "output", text: "" }]);
      } else {
        setLines(prev => [...prev, { type: "error", text: `ERR: Use "date YYYY-MM-DD" or "date today"` }, { type: "output", text: "" }]);
      }
      return;
    }

    // Add command to display
    setLines(prev => [...prev, { type: "cmd", text: `> ${cmd}${activeDate ? ` [${activeDate}]` : ""}` }]);
    setHistory(prev => [cmd, ...prev.slice(0, 49)]);
    setHistIdx(-1);
    setInput("");
    setLoading(true);

    try {
      const res = await axios.post("/api/terminal", {
        command: cmd,
        date: activeDate || undefined,
      });
      const out = res.data.output;

      if (out === "__CLEAR__") {
        setLines(WELCOME.map(l => ({ type: "output", text: l })));
      } else {
        const outLines = out.split("\n").map(l => ({ type: "output", text: l }));
        setLines(prev => [...prev, ...outLines, { type: "output", text: "" }]);
      }
    } catch (err) {
      setLines(prev => [...prev, { type: "error", text: `ERR: ${err.response?.data?.output || err.message}` }]);
    }
    setLoading(false);
    inputRef.current?.focus();
  };

  const handleKey = (e) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      const idx = Math.min(histIdx + 1, history.length - 1);
      setHistIdx(idx);
      setInput(history[idx] || "");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const idx = Math.max(histIdx - 1, -1);
      setHistIdx(idx);
      setInput(idx === -1 ? "" : history[idx]);
    }
  };

  const lineColor = (type) => {
    if (type === "cmd")    return "var(--accent2)";
    if (type === "error")  return "var(--error)";
    return "var(--text)";
  };

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      height: "calc(100vh - 160px)",
      minHeight: 400,
      background: "var(--bg)",
      border: "1px solid var(--border)",
      borderRadius: 4,
      overflow: "hidden",
      fontFamily: "var(--font)",
    }}>
      {/* Output area */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        padding: "12px 14px",
        WebkitOverflowScrolling: "touch",
      }}>
        {lines.map((line, i) => (
          <div key={i} style={{
            color: lineColor(line.type),
            fontSize: 15,
            lineHeight: 1.6,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            textShadow: line.type === "cmd"
              ? "0 0 6px rgba(255,208,64,0.6)"
              : line.type === "error"
              ? "0 0 6px rgba(255,68,34,0.5)"
              : "none",
            opacity: line.type === "output" && !line.text ? 0 : 1,
          }}>
            {line.text || "\u00A0"}
          </div>
        ))}
        {loading && (
          <div style={{ color: "var(--dim)", fontSize: 14, opacity: 0.7 }}>
            processing...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <form onSubmit={submit} style={{
        display: "flex",
        alignItems: "center",
        borderTop: "1px solid var(--border)",
        padding: "8px 12px",
        background: "var(--surface)",
        gap: 8,
      }}>
        <span style={{
          color: "var(--accent)",
          fontSize: 16,
          textShadow: "0 0 6px rgba(255,184,0,0.7)",
          flexShrink: 0,
          whiteSpace: "nowrap",
        }}>
          {activeDate ? `[${activeDate}] >` : ">"}
        </span>
        <input
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder="type a command..."
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          style={{
            flex: 1,
            background: "transparent",
            border: "none",
            outline: "none",
            color: "var(--accent2)",
            fontSize: 16,
            fontFamily: "var(--font)",
            caretColor: "var(--accent)",
            textShadow: "0 0 4px rgba(255,208,64,0.4)",
            minHeight: 36,
            padding: 0,
          }}
          autoFocus
        />
        <button
          type="submit"
          disabled={loading}
          style={{ fontSize: 12, padding: "4px 12px", minHeight: 36 }}
        >
          RUN
        </button>
      </form>
    </div>
  );
}
