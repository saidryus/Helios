import { useEffect, useRef, useState } from "react";

export function userKey(user, name) {
  return `helios:${user?._id || "anon"}:${name}`;
}

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

export function clearUserState(user) {
  try {
    const prefix = `helios:${user?._id || "anon"}:`;
    Object.keys(localStorage).filter(k => k.startsWith(prefix)).forEach(k => localStorage.removeItem(k));
  } catch { /* ignore */ }
}

// React state that is written to localStorage on every change, so a PWA that is
// suspended or terminated can restore without waiting for an unload event.
export function usePersistentState(key, initial) {
  const [value, setValue] = useState(() => readJSON(key, initial));
  const keyRef = useRef(key);
  keyRef.current = key;

  useEffect(() => { writeJSON(keyRef.current, value); }, [key, value]);

  const set = (next) => {
    setValue(prev => {
      const resolved = typeof next === "function" ? next(prev) : next;
      writeJSON(keyRef.current, resolved);
      return resolved;
    });
  };

  return [value, set];
}

// iOS can suspend or kill a PWA without firing beforeunload. Save on every
// lifecycle hint and reconcile once when the app becomes visible again.
export function useLifecycle({ onHide, onShow } = {}) {
  const hideRef = useRef(onHide);
  const showRef = useRef(onShow);
  hideRef.current = onHide;
  showRef.current = onShow;

  useEffect(() => {
    let lastShow = 0;
    const hide = () => hideRef.current?.();
    const show = () => {
      const now = Date.now();
      if (now - lastShow < 300) return; // ignore duplicate focus/pageshow pairs
      lastShow = now;
      showRef.current?.();
    };
    const onVisibility = () => (document.visibilityState === "visible" ? show() : hide());

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    window.addEventListener("blur", hide);
    window.addEventListener("focus", show);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
      window.removeEventListener("blur", hide);
      window.removeEventListener("focus", show);
    };
  }, []);
}

// A timer based on an absolute end timestamp, not a decrementing interval.
// It stays accurate across suspension because remaining time is recomputed
// from the clock whenever the page is visible again.
export function useEndTimestamp(endAt) {
  const [remaining, setRemaining] = useState(() => Math.max(0, (endAt || 0) - Date.now()));

  useEffect(() => {
    const recalc = () => setRemaining(Math.max(0, (endAt || 0) - Date.now()));
    recalc();
    if (!endAt) return undefined;

    const id = setInterval(() => {
      if (document.visibilityState === "visible") recalc();
    }, 1000);
    document.addEventListener("visibilitychange", recalc);
    window.addEventListener("focus", recalc);
    window.addEventListener("pageshow", recalc);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", recalc);
      window.removeEventListener("focus", recalc);
      window.removeEventListener("pageshow", recalc);
    };
  }, [endAt]);

  return remaining;
}
