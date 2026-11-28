import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import BootSequence from "../components/BootSequence";

const G  = "#b8860b";
const GB = "#6a4e06";
const BG = "#080600";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [booting, setBooting] = useState(false);
  const [destination, setDestination] = useState("/");
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const data = await login(username, password);
      setDestination(data.user.onboardingComplete ? "/" : "/onboarding");
      setBooting(true);
    } catch (err) {
      setError(err.response?.data?.msg || "ACCESS DENIED");
    }
  };

  if (booting) return <BootSequence onDone={() => navigate(destination)} />;

  const inputStyle = {
    flex: 1,
    background: BG,
    border: `1px solid ${G}`,
    color: G,
    fontFamily: "var(--font)",
    fontSize: 14,
    padding: "10px 12px",
    outline: "none",
    letterSpacing: 1,
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: BG,
      fontFamily: "var(--font)",
      padding: 12,
    }}>
      {/* Outer container — square-ish, dashed border */}
      <div style={{
        width: "100%",
        maxWidth: 580,
        border: `1px solid ${G}`,
        outline: `1px dashed ${GB}`,
        outlineOffset: -6,
        background: BG,
        position: "relative",
        overflow: "hidden",
      }}>

        {/* Top bar */}
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: `1px solid ${G}`,
          padding: "5px 14px",
          position: "relative",
          zIndex: 2,
        }}>
          <span style={{ color: G, fontSize: 12, letterSpacing: 2 }}>HELIOS OS v0.1.0 _</span>
          <span style={{ color: G, fontSize: 12, letterSpacing: 2 }}>
            [ SYSTEM ONLINE ]&nbsp;<span style={{ letterSpacing: 0, fontSize: 13 }}>▐▐▐</span>
          </span>
        </div>

        {/* Image — absolute, right half, full height of upper section */}
        <div style={{
          position: "absolute",
          top: 32, // below top bar
          right: 0,
          width: "58%",
          bottom: 220, // above form area
          zIndex: 0,
          overflow: "hidden",
        }}>
          <img
            src="/helios-eye.png"
            alt=""
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              objectPosition: "center center",
              opacity: 0.9,
              display: "block",
            }}
          />
          {/* Fade left edge into bg */}
          <div style={{
            position: "absolute", top: 0, left: 0, bottom: 0, width: "50%",
            background: `linear-gradient(to right, ${BG}, transparent)`,
          }} />
          {/* Fade bottom into bg */}
          <div style={{
            position: "absolute", bottom: 0, left: 0, right: 0, height: 80,
            background: `linear-gradient(to top, ${BG}, transparent)`,
          }} />
        </div>

        {/* Left content — taglines + title */}
        <div style={{
          position: "relative",
          zIndex: 2,
          padding: "28px 24px 20px",
          minHeight: 260,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          maxWidth: "55%",
        }}>
          {/* Taglines */}
          <div>
            {["> PERSONAL FITNESS OS", "> TRAIN. TRACK. IMPROVE.", "> POWERED BY HELIOS."].map((line, i) => (
              <div key={i} style={{ color: G, fontSize: 11, letterSpacing: 2, lineHeight: 2.2, opacity: 0.9 }}>
                {line}
              </div>
            ))}
          </div>

          {/* HELIOS_ */}
          <div>
            <div style={{
              color: G,
              fontSize: 68,
              letterSpacing: 8,
              fontWeight: 400,
              lineHeight: 1,
              fontFamily: "'Bebas Neue', var(--font)",
              textShadow: `0 0 20px ${G}66`,
            }}>
              HELIOS<span style={{ animation: "blink 1s step-end infinite" }}>_</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, maxWidth: 320 }}>
              <div style={{ flex: 1, height: 1, background: G, opacity: 0.5 }} />
              <span style={{ color: G, fontSize: 9, letterSpacing: 3, opacity: 0.75, whiteSpace: "nowrap" }}>
                PERSONAL FITNESS OS
              </span>
              <div style={{ flex: 1, height: 1, background: G, opacity: 0.5 }} />
            </div>
          </div>
        </div>

        {/* Login form — full width, below the image/text area */}
        <div style={{
          position: "relative",
          zIndex: 2,
          margin: "0 16px 16px",
          border: `1px solid ${G}`,
          borderRadius: 4,
          padding: "20px 24px",
          background: `${BG}ee`,
        }}>
          <form onSubmit={handleLogin}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
              <span style={{ color: G, fontSize: 13, letterSpacing: 2, minWidth: 76 }}>&gt; USER:</span>
              <input
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoFocus
                autoComplete="username"
                spellCheck={false}
                style={inputStyle}
              />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
              <span style={{ color: G, fontSize: 13, letterSpacing: 2, minWidth: 76 }}>&gt; PASS:</span>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
                style={inputStyle}
              />
            </div>

            {error && (
              <div style={{ color: "#cc3300", fontSize: 12, marginBottom: 12, letterSpacing: 1 }}>
                !! {error}
              </div>
            )}

            <button
              type="submit"
              style={{
                width: "100%",
                background: "transparent",
                border: `1px solid ${G}`,
                color: G,
                fontFamily: "var(--font)",
                fontSize: 15,
                letterSpacing: 8,
                padding: "11px 0",
                cursor: "pointer",
                textShadow: `0 0 8px ${G}88`,
                transition: "all 0.15s ease",
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = G;
                e.currentTarget.style.color = BG;
                e.currentTarget.style.textShadow = "none";
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.color = G;
                e.currentTarget.style.textShadow = `0 0 8px ${G}88`;
              }}
            >
              [ LOGIN ]
            </button>
          </form>
        </div>

        {/* Footer */}
        <div style={{
          borderTop: `1px solid ${GB}`,
          padding: "5px 14px",
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 4,
          position: "relative",
          zIndex: 2,
        }}>
          <span style={{ color: GB, fontSize: 11, letterSpacing: 2 }}>
            SYS: READY &nbsp;|&nbsp; MEM: OK &nbsp;|&nbsp; NET: CONNECTED
          </span>
          <span style={{ color: GB, fontSize: 11, letterSpacing: 2 }}>
            BE STRONGER. _
          </span>
        </div>

      </div>
    </div>
  );
}
