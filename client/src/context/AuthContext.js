import React, { createContext, useContext, useState, useEffect } from "react";
import axios from "../api";

const AuthContext = createContext();

function hexToRgb(hex) {
  const r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return r ? `${parseInt(r[1],16)}, ${parseInt(r[2],16)}, ${parseInt(r[3],16)}` : "0, 255, 136";
}

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem("ae_token"));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const applyTheme = (theme) => {
    if (!theme) return;
    const r = document.documentElement;
    r.style.setProperty("--bg",          theme.bg);
    r.style.setProperty("--surface",     theme.surface  || theme.bg);
    r.style.setProperty("--surface2",    theme.surface2 || theme.bg);
    r.style.setProperty("--text",        theme.text);
    r.style.setProperty("--accent",      theme.accent);
    r.style.setProperty("--accent2",     theme.accent2  || theme.accent);
    r.style.setProperty("--dim",         theme.dim);
    r.style.setProperty("--dimmer",      theme.dimmer   || theme.dim);
    r.style.setProperty("--border",      theme.border   || theme.dim);
    r.style.setProperty("--glow",        `rgba(${hexToRgb(theme.accent)}, 0.15)`);
    r.style.setProperty("--glow-strong", `rgba(${hexToRgb(theme.accent)}, 0.35)`);
  };

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      axios.get("/api/user/me")
        .then(res => { setUser(res.data); applyTheme(res.data.theme); })
        .catch(() => logout())
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = async (username, password) => {
    const res = await axios.post("/api/auth/login", { username, password });
    localStorage.setItem("ae_token", res.data.token);
    axios.defaults.headers.common["Authorization"] = `Bearer ${res.data.token}`;
    setToken(res.data.token);
    setUser(res.data.user);
    applyTheme(res.data.user.theme);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem("ae_token");
    delete axios.defaults.headers.common["Authorization"];
    setToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    const res = await axios.get("/api/user/me");
    setUser(res.data);
    applyTheme(res.data.theme);
    return res.data;
  };

  return (
    <AuthContext.Provider value={{ token, user, loading, login, logout, refreshUser, applyTheme }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
