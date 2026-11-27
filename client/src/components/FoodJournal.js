import React, { useEffect, useRef, useState, useCallback } from "react";
import axios from "axios";
import { today } from "../utils";

const fmt = (n) => Math.round((Number(n) || 0) * 100) / 100;
const FONT = "var(--font)";
const LINE_HEIGHT = 28; // px per line — must match textarea line-height

function newId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `j_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function makePayload(date, id, raw, macros, base) {
  return {
    date,
    mealType: "journal",
    source: "journal",
    raw,
    lineKey: `${date}|${id}`,
    name: macros.name,
    qty: macros.qty,
    unit: macros.unit || "g",
    calories: Math.round(Number(macros.calories) || 0),
    protein: fmt(macros.protein),
    carbs: fmt(macros.carbs),
    fat: fmt(macros.fat),
    baseCalories: fmt(base?.calories ?? macros.calories),
    baseProtein: fmt(base?.protein ?? macros.protein),
    baseCarbs: fmt(base?.carbs ?? macros.carbs),
    baseFat: fmt(base?.fat ?? macros.fat),
    baseQty: base?.qty || macros.qty || 100,
    estimated: macros.status === "estimated",
  };
}

const DIM = { color: "var(--text)", opacity: 0.65, fontSize: 13, textShadow: "none" };
const RESOLVED = new Set(["matched", "history", "estimated", "groq", "tavily+groq", "cached"]);

function EditForm({ lineText, result, onSave, onCancel }) {
  const shown = result || {};
  const [f, setF] = useState({
    name: shown.name || lineText || "",
    qty: shown.qty ?? 100,
    unit: shown.unit || "g",
    calories: shown.calories ?? 0,
    protein: fmt(shown.protein ?? 0),
    carbs: fmt(shown.carbs ?? 0),
    fat: fmt(shown.fat ?? 0),
  });
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  return (
    <div style={{ padding: "8px 10px", background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 4, margin: "4px 0" }}>
      <div className="form-row"><label>Name</label><input value={f.name} onChange={e => set("name", e.target.value)} /></div>
      <div className="grid-2">
        <div className="form-row"><label>Qty</label><input type="number" value={f.qty} onChange={e => set("qty", e.target.value)} /></div>
        <div className="form-row">
          <label>Unit</label>
          <select value={f.unit} onChange={e => set("unit", e.target.value)}>
            <option value="g">g</option><option value="ml">ml</option><option value="pcs">pcs</option>
          </select>
        </div>
        <div className="form-row"><label>Kcal</label><input type="number" value={f.calories} onChange={e => set("calories", e.target.value)} /></div>
        <div className="form-row"><label>Protein</label><input type="number" step="0.01" value={f.protein} onChange={e => set("protein", e.target.value)} /></div>
        <div className="form-row"><label>Carbs</label><input type="number" step="0.01" value={f.carbs} onChange={e => set("carbs", e.target.value)} /></div>
        <div className="form-row"><label>Fat</label><input type="number" step="0.01" value={f.fat} onChange={e => set("fat", e.target.value)} /></div>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={() => onSave(f)}>[ SAVE ]</button>
        <button className="dim-btn" onClick={onCancel}>CANCEL</button>
      </div>
    </div>
  );
}

export default function FoodJournal({ date = today(), logs = [], logsReady = true, onLogsChanged, insert, summary = {}, burn = {} }) {
  // The notepad text — newline-separated food entries
  const [text, setText] = useState("");
  // Per-line state: Map of lineText → { id, result, override, previous, dbId, dbPayload }
  const lineMapRef = useRef({});
  // Which line index is expanded for editing
  const [editingIdx, setEditingIdx] = useState(null);
  const [showEditForm, setShowEditForm] = useState(false);
  // Suggestions state
  const [suggestions, setSuggestions] = useState([]);
  const [suggIdx, setSuggIdx] = useState(-1);
  // Message flash
  const [message, setMessage] = useState("");
  const [resolving, setResolving] = useState(false);
  // History panel
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const textareaRef = useRef(null);
  const overlayRef = useRef(null);
  const debounceResolveRef = useRef({});
  const debounceSearchRef = useRef(null);
  const prevLinesRef = useRef([]);

  const flash = (msg) => { setMessage(msg); setTimeout(() => setMessage(""), 2500); };

  const openHistory = async () => {
    setShowHistory(true);
    if (history.length) return;
    setHistoryLoading(true);
    try {
      // Get saved foods + recent log history via search
      const [savedRes, histRes] = await Promise.all([
        axios.get("/api/foods"),
        axios.get("/api/foods/search?q=e"), // broad search to get history entries
      ]);
      // Merge: saved foods first, then history not already in saved
      const saved = savedRes.data || [];
      const savedNames = new Set(saved.map(f => f.name.toLowerCase()));
      const fromHist = (histRes.data || []).filter(f => f._fromLog && !savedNames.has(f.name.toLowerCase()));
      setHistory([...saved, ...fromHist].slice(0, 50));
    } catch {}
    setHistoryLoading(false);
  };

  const insertFromHistory = (item) => {
    const qty = item.qty || item.servingSize || 100;
    const unit = item.unit || "g";
    const line = `${item.name} ${qty}${unit}`;
    setText(prev => {
      const trimmed = prev.trimEnd();
      return trimmed ? trimmed + "\n" + line : line;
    });
    setShowHistory(false);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  // ── Load existing logs for this date ──────────────────────────────────────
  useEffect(() => {
    if (!logsReady) return;
    const saved = logs
      .filter(l => l.source === "journal")
      .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));

    const newMap = {};
    const lines = saved.map(log => {
      const raw = log.raw || log.name;
      const id = log.lineKey?.split("|")[1] || newId();
      const base = {
        calories: log.baseCalories ?? log.calories ?? 0,
        protein: log.baseProtein ?? log.protein ?? 0,
        carbs: log.baseCarbs ?? log.carbs ?? 0,
        fat: log.baseFat ?? log.fat ?? 0,
        qty: log.baseQty ?? log.qty ?? 100,
        unit: log.unit || "g",
      };
      const result = {
        status: log.estimated ? "estimated" : "matched",
        name: log.name, qty: log.qty, unit: log.unit,
        calories: log.calories, protein: log.protein,
        carbs: log.carbs, fat: log.fat, base,
      };
      const payload = JSON.stringify(makePayload(date, id, raw, result, base));
      newMap[raw] = { id, result, override: null, previous: null, dbId: log._id, dbPayload: payload };
      return raw;
    });

    lineMapRef.current = newMap;
    setText(lines.join("\n"));
    prevLinesRef.current = lines;
    setEditingIdx(null);
    setShowEditForm(false);
    setMessage("");
  }, [date, logsReady]);

  // ── Sync scroll between textarea and overlay ──────────────────────────────
  const syncScroll = () => {
    if (overlayRef.current && textareaRef.current) {
      overlayRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  // ── Resolve a single line ─────────────────────────────────────────────────
  const resolveLine = useCallback(async (lineText) => {
    if (!lineText.trim()) return;
    const existing = lineMapRef.current[lineText];
    if (existing && RESOLVED.has(existing.result?.status)) return; // already resolved

    // Mark as pending
    lineMapRef.current = {
      ...lineMapRef.current,
      [lineText]: { ...(existing || { id: newId() }), result: { status: "pending" } },
    };
    // Force re-render
    setText(t => t);

    try {
      const res = await axios.post("/api/foodlog/resolve", { lines: [lineText] });
      const result = res.data.results?.[0];
      if (!result) return;

      const entry = lineMapRef.current[lineText] || { id: newId() };
      if (RESOLVED.has(result.status) && result.qty != null) {
        // Write to DB
        const payload = makePayload(date, entry.id, lineText, result, result.base);
        const hash = JSON.stringify(payload);
        try {
          let dbId = entry.dbId;
          if (dbId) {
            await axios.put(`/api/foodlog/${dbId}`, payload);
          } else {
            const r = await axios.post("/api/foodlog", payload);
            dbId = r.data._id;
          }
          lineMapRef.current = {
            ...lineMapRef.current,
            [lineText]: { ...entry, result, dbId, dbPayload: hash },
          };
          onLogsChanged?.();
        } catch { /* non-fatal */ }
      } else {
        lineMapRef.current = { ...lineMapRef.current, [lineText]: { ...entry, result } };
      }
    } catch {
      const entry = lineMapRef.current[lineText] || { id: newId() };
      lineMapRef.current = { ...lineMapRef.current, [lineText]: { ...entry, result: { status: "failed" } } };
    }
    setText(t => t); // trigger re-render
  }, [date, onLogsChanged]);

  // ── Handle textarea changes ───────────────────────────────────────────────
  const handleChange = (e) => {
    const val = e.target.value;
    setText(val);

    const lines = val.split("\n");
    const cursorLine = (() => {
      let pos = e.target.selectionStart;
      let idx = 0;
      for (let i = 0; i < lines.length; i++) {
        idx += lines[i].length + 1;
        if (pos < idx) return i;
      }
      return lines.length - 1;
    })();

    // Resolve lines that are no longer the cursor line and have changed
    lines.forEach((line, i) => {
      if (i === cursorLine) return; // don't resolve while typing
      if (!line.trim()) return;
      const existing = lineMapRef.current[line];
      if (existing && RESOLVED.has(existing.result?.status)) return;

      clearTimeout(debounceResolveRef.current[line]);
      debounceResolveRef.current[line] = setTimeout(() => resolveLine(line), 400);
    });

    // Delete DB records for lines that were removed
    const prevLines = prevLinesRef.current;
    const removed = prevLines.filter(pl => pl.trim() && !lines.includes(pl));
    removed.forEach(async (line) => {
      const entry = lineMapRef.current[line];
      if (entry?.dbId) {
        try { await axios.delete(`/api/foodlog/${entry.dbId}`); } catch {}
        onLogsChanged?.();
      }
      const newMap = { ...lineMapRef.current };
      delete newMap[line];
      lineMapRef.current = newMap;
    });

    prevLinesRef.current = lines;

    // Autocomplete for current line
    const currentLineText = lines[cursorLine] || "";
    const q = currentLineText.trim().replace(/\s+\d.*$/, "").trim();
    clearTimeout(debounceSearchRef.current);
    if (q.length >= 2) {
      debounceSearchRef.current = setTimeout(async () => {
        try {
          const res = await axios.get(`/api/foods/search?q=${encodeURIComponent(q)}`);
          setSuggestions(res.data.slice(0, 6));
          setSuggIdx(-1);
        } catch { setSuggestions([]); }
      }, 180);
    } else {
      setSuggestions([]);
    }
  };

  // ── Handle key events ─────────────────────────────────────────────────────
  const handleKey = (e) => {
    if (suggestions.length > 0) {
      if (e.key === "ArrowDown") { e.preventDefault(); setSuggIdx(i => Math.min(i + 1, suggestions.length - 1)); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setSuggIdx(i => Math.max(i - 1, -1)); return; }
      if (e.key === "Tab" || (e.key === "Enter" && suggIdx >= 0)) {
        e.preventDefault();
        applySuggestion(suggestions[suggIdx >= 0 ? suggIdx : 0]);
        return;
      }
      if (e.key === "Escape") { setSuggestions([]); setSuggIdx(-1); return; }
    }

    // On Enter: resolve the current line, start new line
    if (e.key === "Enter") {
      const ta = textareaRef.current;
      const lines = text.split("\n");
      let pos = ta.selectionStart;
      let idx = 0;
      for (let i = 0; i < lines.length; i++) {
        idx += lines[i].length + 1;
        if (pos < idx) {
          const line = lines[i];
          if (line.trim()) {
            clearTimeout(debounceResolveRef.current[line]);
            resolveLine(line);
          }
          break;
        }
      }
      setSuggestions([]);
    }
  };

  // ── Apply autocomplete suggestion ─────────────────────────────────────────
  const applySuggestion = (item) => {
    const qty = item.qty || item.servingSize || 100;
    const unit = item.unit || "g";
    const suggestion = `${item.name} ${qty}${unit}`;
    const ta = textareaRef.current;
    if (!ta) return;

    const lines = text.split("\n");
    let pos = ta.selectionStart;
    let charCount = 0;
    for (let i = 0; i < lines.length; i++) {
      const lineEnd = charCount + lines[i].length;
      if (pos <= lineEnd + 1) {
        lines[i] = suggestion;
        break;
      }
      charCount += lines[i].length + 1;
    }
    const newText = lines.join("\n");
    setText(newText);
    setSuggestions([]);
    setSuggIdx(-1);
    setTimeout(() => ta.focus(), 0);
  };

  // ── Insert from outside (saved meals etc) ────────────────────────────────
  useEffect(() => {
    if (!insert?.seq || !insert.text) return;
    setText(prev => {
      const trimmed = prev.trimEnd();
      return trimmed ? trimmed + "\n" + insert.text : insert.text;
    });
  }, [insert?.seq]);

  // ── Save edit override ────────────────────────────────────────────────────
  const saveEdit = async (lineText, f) => {
    const entry = lineMapRef.current[lineText];
    if (!entry) return;
    const qty = parseFloat(f.qty) || 100;
    const ratio = 100 / qty;
    const base = {
      calories: (Number(f.calories) || 0) * ratio,
      protein: (Number(f.protein) || 0) * ratio,
      carbs: (Number(f.carbs) || 0) * ratio,
      fat: (Number(f.fat) || 0) * ratio,
      qty: 100, unit: f.unit || "g",
    };
    const override = {
      name: f.name || lineText,
      qty, unit: f.unit || "g",
      calories: Number(f.calories) || 0,
      protein: Number(f.protein) || 0,
      carbs: Number(f.carbs) || 0,
      fat: Number(f.fat) || 0,
      base,
    };
    const payload = makePayload(date, entry.id, lineText, override, base);
    const hash = JSON.stringify(payload);
    try {
      let dbId = entry.dbId;
      if (dbId) {
        await axios.put(`/api/foodlog/${dbId}`, payload);
      } else {
        const r = await axios.post("/api/foodlog", payload);
        dbId = r.data._id;
      }
      lineMapRef.current = {
        ...lineMapRef.current,
        [lineText]: { ...entry, override, dbId, dbPayload: hash },
      };
      onLogsChanged?.();
      flash("Updated.");
    } catch { flash("Error saving."); }
    setEditingIdx(null);
    setText(t => t);
  };

  // ── Re-lookup ─────────────────────────────────────────────────────────────
  const reLookup = async (lineText) => {
    const entry = lineMapRef.current[lineText];
    const previous = { result: entry?.result, override: entry?.override };
    lineMapRef.current = { ...lineMapRef.current, [lineText]: { ...(entry || { id: newId() }), result: { status: "pending" }, override: null, previous } };
    setText(t => t);
    try {
      const name = entry?.result?.name || lineText;
      const qty = entry?.result?.qty || 100;
      const unit = entry?.result?.unit || "g";
      const res = await axios.post("/api/foodlog/lookup", { name, qty, unit });
      const result = res.data;
      const updatedEntry = lineMapRef.current[lineText];
      const payload = makePayload(date, updatedEntry.id, lineText, result, result.base);
      const hash = JSON.stringify(payload);
      let dbId = updatedEntry.dbId;
      if (dbId) { await axios.put(`/api/foodlog/${dbId}`, payload); }
      else { const r = await axios.post("/api/foodlog", payload); dbId = r.data._id; }
      lineMapRef.current = { ...lineMapRef.current, [lineText]: { ...updatedEntry, result, override: null, previous, dbId, dbPayload: hash } };
      onLogsChanged?.();
      flash("Re-lookup complete.");
    } catch {
      const updatedEntry = lineMapRef.current[lineText];
      lineMapRef.current = { ...lineMapRef.current, [lineText]: { ...updatedEntry, result: previous.result, override: previous.override } };
      flash("Re-lookup failed.");
    }
    setText(t => t);
  };

  const revertLookup = async (lineText) => {
    const entry = lineMapRef.current[lineText];
    if (!entry?.previous) return;
    const { result, override } = entry.previous;
    lineMapRef.current = { ...lineMapRef.current, [lineText]: { ...entry, result, override, previous: null } };
    setText(t => t);
    flash("Reverted.");
  };

  const saveToLibrary = async (lineText) => {
    const entry = lineMapRef.current[lineText];
    const shown = entry?.override || entry?.result || {};
    const qty = shown.qty || 100;
    const base = shown.base || { calories: (shown.calories || 0) / qty * 100, protein: (shown.protein || 0) / qty * 100, carbs: (shown.carbs || 0) / qty * 100, fat: (shown.fat || 0) / qty * 100, qty: 100, unit: shown.unit || "g" };
    try {
      await axios.post("/api/foods", { name: shown.name || lineText, calories: fmt(base.calories), protein: fmt(base.protein), carbs: fmt(base.carbs), fat: fmt(base.fat), servingSize: base.qty || 100, unit: base.unit || "g" });
      flash(`"${shown.name || lineText}" saved to library.`);
    } catch { flash("Could not save to library."); }
  };

  const removeEntry = async (lineText) => {
    const entry = lineMapRef.current[lineText];
    if (entry?.dbId) {
      try { await axios.delete(`/api/foodlog/${entry.dbId}`); } catch {}
    }
    const newMap = { ...lineMapRef.current };
    delete newMap[lineText];
    lineMapRef.current = newMap;
    // Remove line from text
    const lines = text.split("\n").filter(l => l !== lineText);
    setText(lines.join("\n"));
    prevLinesRef.current = lines;
    onLogsChanged?.();
    setEditingIdx(null);
    setShowEditForm(false);
  };

  // ── Derived display data ──────────────────────────────────────────────────
  const lines = text.split("\n");
  const s = summary || {};
  const t = s.totals || { cal: 0, pro: 0, carb: 0, fat: 0 };
  const b = burn || {};

  const macroAnnotation = (lineText) => {
    if (!lineText.trim()) return null;
    const entry = lineMapRef.current[lineText];
    if (!entry) return null;
    const shown = entry.override || entry.result;
    if (!shown) return null;
    const status = shown.status;
    if (status === "pending") return { text: "...", color: "var(--dim)", opacity: 0.5 };
    if (status === "failed") return { text: "ERR", color: "var(--error)", opacity: 0.8 };
    if (status === "unresolved") return { text: "?", color: "var(--warn)", opacity: 0.8 };
    if (status === "incomplete") return { text: "add qty", color: "var(--warn)", opacity: 0.7 };
    if (shown.calories != null) {
      const isMobile = window.innerWidth <= 540;
      return {
        text: isMobile
          ? `${shown.calories}`
          : `${shown.calories} kcal  ${fmt(shown.protein)}p  ${fmt(shown.carbs)}c  ${fmt(shown.fat)}f`,
        color: "var(--dim)",
        opacity: 0.7,
      };
    }
    return null;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", background: "var(--bg)", fontFamily: FONT }}>
      {/* Summary bar */}
      <div style={{ padding: "10px 14px 8px", borderBottom: "1px solid var(--border)" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          {/* Helios image */}
          <div style={{ width: 90, height: 90, flexShrink: 0, borderRadius: 2, overflow: "hidden" }}>
            <img
              src="/helioslogo2.png"
              alt="Helios"
              style={{
                width: "100%", height: "100%",
                objectFit: "cover",
                objectPosition: "center 20%",
                transform: "scale(1.4)",
                transformOrigin: "center 30%",
                display: "block",
              }}
            />
          </div>
          {/* Stats */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: "var(--accent2)", fontSize: 13, letterSpacing: 3, textShadow: "var(--glow-accent)", marginBottom: 2 }}>
              HELIOS FOOD JOURNAL
            </div>
            <div style={{ ...DIM, fontSize: 13 }}>
              INTAKE <span style={{ color: "var(--accent2)" }}>{t.cal} kcal</span>
              {"  |  "}NET <span style={{ color: s.over ? "var(--error)" : "var(--accent2)" }}>{s.netCal} / {s.target}</span>
              {"  |  "}REM <span style={{ color: (s.remaining ?? 0) < 0 ? "var(--error)" : "var(--text)" }}>{s.remaining}</span>
            </div>
            <div style={{ ...DIM, fontSize: 12 }}>
              P <span style={{ color: "var(--accent2)" }}>{fmt(t.pro)}g / {s.proTarget}g</span>
              {"  "}C <span style={{ color: "var(--text)" }}>{fmt(t.carb)}g</span>
              {"  "}F <span style={{ color: "var(--text)" }}>{fmt(t.fat)}g</span>
            </div>
            <div className="progress-bar" style={{ margin: "5px 0 0" }}>
              <div className={`progress-fill ${s.over ? "over" : ""}`}
                style={{ width: `${Math.min(((s.netCal || 0) / (s.target || 1)) * 100, 100)}%` }} />
            </div>
          </div>
        </div>
        {message && <div style={{ color: "var(--accent2)", fontSize: 12, marginTop: 4 }}>{message}</div>}
      </div>

      {/* Notepad editor */}
      <div style={{ position: "relative", flex: 1 }}>

        {/* + History button — bottom right corner */}
        <button
          onClick={openHistory}
          style={{
            position: "absolute", bottom: 10, right: 10,
            zIndex: 10, width: 36, height: 36,
            borderRadius: "50%", padding: 0,
            fontSize: 22, lineHeight: 1,
            background: "var(--surface2)",
            border: "1px solid var(--accent)",
            color: "var(--accent)",
            boxShadow: "0 0 10px var(--glow)",
            display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer",
          }}
        >+</button>

        {/* History panel — slides up from bottom */}
        {showHistory && (
          <div style={{
            position: "absolute", bottom: 0, left: 0, right: 0,
            background: "var(--surface)", border: "1px solid var(--border)",
            borderRadius: "4px 4px 0 0",
            zIndex: 15, maxHeight: 280, display: "flex", flexDirection: "column",
          }}>
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "8px 14px", borderBottom: "1px solid var(--border)",
            }}>
              <span style={{ color: "var(--accent2)", fontSize: 12, letterSpacing: 2 }}>RECENT FOODS</span>
              <button className="dim-btn" style={{ fontSize: 11, padding: "2px 8px" }}
                onClick={() => setShowHistory(false)}>CLOSE</button>
            </div>
            <div style={{ overflowY: "auto", flex: 1, WebkitOverflowScrolling: "touch" }}>
              {historyLoading && (
                <div style={{ padding: "12px 14px", color: "var(--dim)", fontSize: 13 }}>Loading...</div>
              )}
              {!historyLoading && history.length === 0 && (
                <div style={{ padding: "12px 14px", color: "var(--dim)", fontSize: 13 }}>No history yet.</div>
              )}
              {history.map((item, i) => {
                const qty = item.qty || item.servingSize || 100;
                const unit = item.unit || "g";
                return (
                  <div key={i}
                    onMouseDown={e => { e.preventDefault(); insertFromHistory(item); }}
                    style={{
                      display: "flex", justifyContent: "space-between", alignItems: "center",
                      padding: "8px 14px", borderBottom: "1px solid var(--dimmer)",
                      cursor: "pointer",
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = "var(--surface2)"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                  >
                    <span style={{ color: "var(--text)", fontSize: 14 }}>{item.name}</span>
                    <span style={{ color: "var(--dim)", fontSize: 11, letterSpacing: 1 }}>
                      {qty}{unit} · {item.calories} kcal
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Autocomplete dropdown */}
        {suggestions.length > 0 && (
          <div style={{
            position: "absolute", top: 0, left: 0, right: 0,
            background: "var(--surface)", border: "1px solid var(--border)",
            zIndex: 20, maxHeight: 200, overflowY: "auto",
          }}>
            {suggestions.map((item, i) => {
              const qty = item.qty || item.servingSize || 100;
              const unit = item.unit || "g";
              return (
                <div key={i}
                  onMouseDown={e => { e.preventDefault(); applySuggestion(item); }}
                  style={{
                    padding: "6px 14px", cursor: "pointer",
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    background: i === suggIdx ? "var(--surface2)" : "transparent",
                    borderBottom: "1px solid var(--dimmer)",
                  }}
                >
                  <span style={{ color: "var(--text)", fontSize: 14 }}>{item.name}</span>
                  <span style={{ color: "var(--dim)", fontSize: 11, letterSpacing: 1 }}>
                    {qty}{unit} · {item.calories} kcal {item._fromLog ? "" : "· SAVED"}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* The editor itself — textarea + overlay */}
        <div style={{ position: "relative", minHeight: 320 }}>

          {/* Transparent textarea — user types here */}
          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKey}
            onScroll={syncScroll}
            onBlur={() => {
              // Resolve all non-empty lines on blur
              text.split("\n").forEach(line => {
                if (!line.trim()) return;
                const entry = lineMapRef.current[line];
                if (!entry || !RESOLVED.has(entry.result?.status)) resolveLine(line);
              });
              setTimeout(() => setSuggestions([]), 150);
            }}
            placeholder={"milo 24g\nbrown sugar 10g\nwhite rice 140g"}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            className="journal-textarea"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              minHeight: 320,
              background: "transparent",
              color: "var(--accent2)",
              caretColor: "var(--accent)",
              border: "none",
              outline: "none",
              resize: "none",
              fontFamily: FONT,
              fontSize: 15,
              lineHeight: `${LINE_HEIGHT}px`,
              padding: "10px 14px",
              paddingRight: "44%",
              zIndex: 2,
              overflowY: "auto",
              WebkitOverflowScrolling: "touch",
            }}
          />

          <div
            ref={overlayRef}
            className="journal-overlay"
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              fontFamily: FONT,
              fontSize: 15,
              lineHeight: `${LINE_HEIGHT}px`,
              padding: "10px 14px",
              overflowY: "hidden",
              zIndex: 3,
            }}
          >
          {lines.map((line, i) => {
              const ann = macroAnnotation(line);
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", height: LINE_HEIGHT }}>
                  {/* Invisible spacer matching the text */}
                  <span style={{ color: "transparent", whiteSpace: "pre", flexShrink: 0, maxWidth: "55%", overflow: "hidden" }}>
                    {line || " "}
                  </span>
                  {/* Push annotation to the right */}
                  <span style={{ flex: 1 }} />
                  {/* Annotation — right-aligned, clearly dimmer */}
                  {ann && (
                    <span style={{
                      color: ann.color || "var(--dim)",
                      opacity: ann.opacity,
                      fontSize: 11,
                      letterSpacing: 0.5,
                      marginRight: 28, // leave room for ▼
                      whiteSpace: "nowrap",
                      pointerEvents: "auto",
                      cursor: "pointer",
                      fontFamily: "'Share Tech Mono', monospace",
                      textShadow: "none",
                    }}
                      onClick={() => setEditingIdx(editingIdx === i ? null : i)}
                    >
                      {ann.text}
                    </span>
                  )}
                  {/* Expand arrow */}
                  {line.trim() && lineMapRef.current[line]?.result && (
                    <span style={{
                      color: "var(--dim)", fontSize: 10,
                      opacity: 0.4, pointerEvents: "auto", cursor: "pointer",
                      position: "absolute", right: 14,
                    }}
                      onClick={() => setEditingIdx(editingIdx === i ? null : i)}
                    >
                      {editingIdx === i ? "▲" : "▼"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Expanded edit panel for selected line */}
        {editingIdx !== null && lines[editingIdx] && lineMapRef.current[lines[editingIdx]] && (
          <div style={{ borderTop: "1px solid var(--border)", padding: "12px 14px 14px" }}>
            {(() => {
              const lineText = lines[editingIdx];
              const entry = lineMapRef.current[lineText];
              const shown = entry?.override || entry?.result || {};
              const status = shown.status;

              const sourceLabel = {
                matched:      `I found "${shown.name}" in your saved foods library. Macros are based on your saved data, scaled to ${shown.qty}${shown.unit}.`,
                history:      `I recognized "${shown.name}" from your food history. I used the macros from a previous log and scaled them to ${shown.qty}${shown.unit}.`,
                groq:         `I estimated the nutrition for "${shown.name}" using my training data. I calculated macros per 100g then scaled to ${shown.qty}${shown.unit}. This is an estimate — click RE-LOOKUP for a web search if it looks off.`,
                "tavily+groq":`I searched the web for "${shown.name}" and found relevant nutrition data. I extracted the macros and scaled them to ${shown.qty}${shown.unit}. Results are saved so I won't search again.`,
                cached:       `I found "${shown.name}" in my local cache from a previous web lookup. Macros were scaled to ${shown.qty}${shown.unit}. Hit RE-LOOKUP to refresh from the web.`,
                estimated:    `I estimated "${shown.name}" using AI. This is a best guess — click EDIT to correct if the numbers look wrong.`,
              }[status] || `Macros were entered manually for "${shown.name}".`;

              return (
                <>
                  {/* Line label */}
                  <div style={{ ...DIM, fontSize: 11, letterSpacing: 1, marginBottom: 10 }}>
                    <span style={{ color: "var(--accent2)" }}>{lineText}</span>
                  </div>

                  {/* Macros summary */}
                  {shown.calories != null && (
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 6 }}>
                        <div>
                          <div style={{ color: "var(--dim)", fontSize: 10, letterSpacing: 2 }}>CALORIES</div>
                          <div style={{ color: "var(--accent2)", fontSize: 20, letterSpacing: 1, textShadow: "var(--glow-accent)" }}>{shown.calories}</div>
                        </div>
                        <div>
                          <div style={{ color: "var(--dim)", fontSize: 10, letterSpacing: 2 }}>PROTEIN</div>
                          <div style={{ color: "var(--text)", fontSize: 18 }}>{fmt(shown.protein)}g</div>
                        </div>
                        <div>
                          <div style={{ color: "var(--dim)", fontSize: 10, letterSpacing: 2 }}>CARBS</div>
                          <div style={{ color: "var(--text)", fontSize: 18 }}>{fmt(shown.carbs)}g</div>
                        </div>
                        <div>
                          <div style={{ color: "var(--dim)", fontSize: 10, letterSpacing: 2 }}>FAT</div>
                          <div style={{ color: "var(--text)", fontSize: 18 }}>{fmt(shown.fat)}g</div>
                        </div>
                      </div>
                      {/* AI analysis */}
                      <div style={{
                        background: "var(--surface2)", border: "1px solid var(--border)",
                        borderRadius: 3, padding: "8px 10px", fontSize: 12,
                        color: "var(--text)", opacity: 0.8, letterSpacing: 0.5, lineHeight: 1.7,
                      }}>
                        <div style={{ color: "var(--accent)", fontSize: 11, letterSpacing: 2, marginBottom: 4, opacity: 1 }}>
                          ELI'S THOUGHTS
                        </div>
                        {sourceLabel}
                      </div>
                    </div>
                  )}

                  {/* Action buttons */}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: showEditForm ? 10 : 0 }}>
                    <button className="dim-btn" style={{ fontSize: 11, padding: "3px 10px" }}
                      onClick={() => setShowEditForm(v => !v)}>
                      {showEditForm ? "HIDE EDIT" : "EDIT"}
                    </button>
                    <button className="dim-btn" style={{ fontSize: 11, padding: "3px 10px" }} onClick={() => reLookup(lineText)}>RE-LOOKUP</button>
                    {entry?.previous && (
                      <button className="dim-btn" style={{ fontSize: 11, padding: "3px 10px" }} onClick={() => revertLookup(lineText)}>REVERT</button>
                    )}
                    <button className="dim-btn" style={{ fontSize: 11, padding: "3px 10px" }} onClick={() => saveToLibrary(lineText)}>SAVE TO LIBRARY</button>
                    <button className="danger dim-btn" style={{ fontSize: 11, padding: "3px 8px" }} onClick={() => removeEntry(lineText)}>REMOVE</button>
                  </div>

                  {/* Edit form — toggled */}
                  {showEditForm && (
                    <EditForm
                      lineText={lineText}
                      result={entry?.override || entry?.result}
                      onSave={f => { saveEdit(lineText, f); setShowEditForm(false); }}
                      onCancel={() => setShowEditForm(false)}
                    />
                  )}
                </>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
