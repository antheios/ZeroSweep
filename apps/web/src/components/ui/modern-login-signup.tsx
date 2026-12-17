"use client";

// Sign-in / sign-up page, split layout (owner reference 2026-12-17):
// purple gradient panel with steps on the left, form on the right.
// Wired to the real API; Google button shows only when the deployment
// has Google OAuth configured. Sign-up form shows only while the
// admin sign-up switch is on.
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError, setToken } from "@/lib/api-client";

export default function Component() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signupsEnabled, setSignupsEnabled] = useState<boolean | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    if (err === "signup-closed") setError("Sign-up is not open yet.");
    else if (err) setError("Google sign-in did not complete. Please try again.");
    let live = true;
    api.registrationStatus()
      .then((r) => { if (live) { setSignupsEnabled(r.signupsEnabled); setGoogleEnabled(r.googleEnabled === true); } })
      .catch(() => { if (live) setSignupsEnabled(false); });
    return () => { live = false; };
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = isLogin
        ? await api.login(email, password)
        : await api.register(name, email, password, organizationName, ageConfirmed);
      setToken(res.accessToken);
      router.replace("/");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isLogin
            ? "Login failed. Is the API running?"
            : "Sign up failed. Is the API running?",
      );
    } finally {
      setBusy(false);
    }
  }

  function switchMode(login: boolean) {
    setIsLogin(login);
    setError(null);
  }

  const label: React.CSSProperties = { display: "block", fontSize: "0.8rem", color: "#ccc", marginBottom: "0.4rem", textAlign: "left" };
  const input: React.CSSProperties = {
    width: "100%", boxSizing: "border-box", padding: "0.7rem 0.85rem", borderRadius: 8,
    border: "1px solid #2a2a2a", background: "#1c1c1c", color: "#fff",
    fontSize: "0.875rem", outline: "none",
  };
  const primaryBtn: React.CSSProperties = {
    width: "100%", padding: "0.75rem", borderRadius: 8, border: "none",
    background: "#fff", color: "#000", fontWeight: 600, fontSize: "0.9rem",
    cursor: "pointer", opacity: busy ? 0.6 : 1,
  };
  const socialBtn: React.CSSProperties = {
    flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem",
    padding: "0.7rem", borderRadius: 8, border: "1px solid #2a2a2a", background: "#111",
    color: "#fff", fontWeight: 500, fontSize: "0.875rem", textDecoration: "none",
  };
  const steps = [
    isLogin ? "Sign in to your account" : "Sign up your account",
    "Set up your workspace",
    "Verify your target and scan",
  ];

  return (
    <div className="zs-auth-wrap" style={{ minHeight: "100dvh", background: "#000", color: "#fff", display: "flex", alignItems: "stretch", justifyContent: "center", padding: "1rem", boxSizing: "border-box" }}>
      <style>{`
        @media (max-width: 860px){
          .zs-auth-wrap{padding:0.5rem !important}
          .zs-auth-card{min-height:calc(100dvh - 1rem)}
          .zs-auth-left{margin:6px !important; padding:1.4rem 1rem !important}
          .zs-auth-left h1{font-size:1.25rem !important}
          .zs-auth-left p{font-size:0.78rem !important; margin-bottom:1rem !important}
          .zs-auth-form{padding:1.4rem 1.1rem !important}
          .zs-auth-form h2{font-size:1.15rem !important}
        }
        @media (max-width: 560px){
          .zs-auth-left{display:none !important}
          .zs-auth-card{max-width:520px !important; margin:0 auto; border:none !important; border-radius:0 !important; min-height:100dvh}
          .zs-auth-wrap{padding:0 !important}
          .zs-auth-form{justify-content:flex-start !important; padding:2.2rem 1.4rem 2rem !important}
        }
      `}</style>
      <div className="zs-auth-card" style={{ display: "flex", width: "100%", maxWidth: 1080, borderRadius: 16, overflow: "hidden", border: "1px solid #1e1e1e", background: "#000" }}>
        <div className="zs-auth-left" style={{
          flex: "1 1 52%", margin: 10, borderRadius: 14, position: "relative",
          background: "linear-gradient(180deg, #b18cff 0%, #7c3aed 28%, #2e1065 62%, #0a0618 100%)",
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end",
          padding: "2.5rem 2rem", boxSizing: "border-box", textAlign: "center",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
            <img src="/zerosweep-logo.png" alt="" width={26} height={26} style={{ width: 26, height: 26, borderRadius: 7, objectFit: "cover" }} />
            <span style={{ fontWeight: 600, fontSize: "0.95rem" }}>ZeroSweep</span>
          </div>
          <h1 style={{ fontSize: "1.9rem", fontWeight: 700, margin: "0 0 0.6rem" }}>Get Started with Us</h1>
          <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "0.9rem", margin: "0 0 1.8rem", maxWidth: 340, lineHeight: 1.5 }}>
            Complete these easy steps to {isLogin ? "sign in to" : "register"} your account.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", width: "100%", maxWidth: 340 }}>
            {steps.map((s, i) => (
              <div key={s} style={{
                display: "flex", alignItems: "center", gap: "0.7rem", padding: "0.8rem 1rem", borderRadius: 10,
                background: i === 0 ? "#fff" : "rgba(255,255,255,0.08)",
                color: i === 0 ? "#000" : "rgba(255,255,255,0.65)",
                fontSize: "0.875rem", fontWeight: i === 0 ? 600 : 400, textAlign: "left",
              }}>
                <span style={{
                  width: 20, height: 20, borderRadius: "50%", flexShrink: 0,
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.7rem", fontWeight: 700,
                  background: i === 0 ? "#000" : "rgba(255,255,255,0.15)", color: "#fff",
                }}>{i + 1}</span>
                {s}
              </div>
            ))}
          </div>
        </div>

        <div className="zs-auth-form" style={{ flex: "1 1 48%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "2.5rem 2.2rem", boxSizing: "border-box" }}>
          <h2 style={{ fontSize: "1.45rem", fontWeight: 700, margin: "0 0 0.45rem", textAlign: "center" }}>
            {isLogin ? "Sign In Account" : "Sign Up Account"}
          </h2>
          <p style={{ color: "#999", fontSize: "0.85rem", margin: "0 0 1.6rem", textAlign: "center" }}>
            {isLogin ? "Enter your details to sign in to your account." : "Enter your personal data to create your account."}
          </p>

          {googleEnabled ? (
            <>
              <div style={{ display: "flex", gap: "0.7rem" }}>
                <a href="/api/v1/auth/google" style={socialBtn}>
                  <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
                  Google
                </a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.8rem", margin: "1.3rem 0" }}>
                <span style={{ flex: 1, height: 1, background: "#262626" }} />
                <span style={{ color: "#777", fontSize: "0.8rem" }}>Or</span>
                <span style={{ flex: 1, height: 1, background: "#262626" }} />
              </div>
            </>
          ) : null}

          {!isLogin && signupsEnabled === false ? (
            <div style={{ textAlign: "center", color: "#bbb", fontSize: "0.9rem", lineHeight: 1.6 }}>
              <p>Sign-up is <strong style={{ color: "#fff" }}>closed right now</strong>.</p>
              <p>Existing accounts can sign in. <Link href="/invite" style={{ color: "#fff", textDecoration: "underline" }}>I have an invitation</Link></p>
            </div>
          ) : (
            <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {!isLogin ? (
                <>
                  <div>
                    <label style={label} htmlFor="zs-name">Full Name</label>
                    <input id="zs-name" style={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="eg. Your name" required autoComplete="name" />
                  </div>
                  <div>
                    <label style={label} htmlFor="zs-org">Organization</label>
                    <input id="zs-org" style={input} value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder="eg. Your workspace" required autoComplete="organization" />
                  </div>
                </>
              ) : null}
              <div>
                <label style={label} htmlFor="zs-email">Email</label>
                <input id="zs-email" style={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="eg. you@example.com" required autoComplete="email" />
              </div>
              <div>
                <label style={label} htmlFor="zs-password">Password</label>
                <input id="zs-password" style={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" required autoComplete={isLogin ? "current-password" : "new-password"} />
                {!isLogin ? <p style={{ color: "#777", fontSize: "0.78rem", margin: "0.45rem 0 0" }}>Must be at least 8 characters.</p> : null}
              </div>
              {!isLogin ? (
                <label style={{ display: "flex", gap: "0.55rem", alignItems: "flex-start", fontSize: "0.82rem", color: "#bbb", lineHeight: 1.5 }}>
                  <input type="checkbox" checked={ageConfirmed} onChange={(e) => setAgeConfirmed(e.target.checked)} required style={{ marginTop: 3 }} />
                  <span>I am 18 or older and I accept the <Link href="/legal/terms" style={{ color: "#fff" }}>Terms</Link> and <Link href="/legal/privacy" style={{ color: "#fff" }}>Privacy Policy</Link>.</span>
                </label>
              ) : null}
              {error ? <p role="alert" style={{ color: "#f87171", fontSize: "0.85rem", margin: 0 }}>{error}</p> : null}
              <button type="submit" disabled={busy} style={primaryBtn}>
                {busy ? "Please wait..." : isLogin ? "Sign In" : "Sign Up"}
              </button>
            </form>
          )}

          <p style={{ textAlign: "center", color: "#999", fontSize: "0.85rem", marginTop: "1.4rem" }}>
            {isLogin ? (
              <>Don&apos;t have an account?{" "}
                {signupsEnabled ? (
                  <button type="button" onClick={() => switchMode(false)} style={{ color: "#fff", fontWeight: 600, background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: "inherit", fontFamily: "inherit" }}>Sign Up</button>
                ) : <span style={{ color: "#fff", fontWeight: 600 }}>Sign-up is not open yet</span>}
              </>
            ) : (
              <>Already have an account?{" "}
                <button type="button" onClick={() => switchMode(true)} style={{ color: "#fff", fontWeight: 600, background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: "inherit", fontFamily: "inherit" }}>Log in</button>
              </>
            )}
          </p>

          <div style={{ marginTop: "1.2rem", fontSize: "0.72rem", color: "#666", lineHeight: 1.5, textAlign: "center" }}>
            Authorized VAPT platform — only assess targets you own or have explicit permission to test.
            <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.9rem", justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/legal/terms" style={{ color: "#888", textDecoration: "underline" }}>Terms</Link>
              <Link href="/legal/privacy" style={{ color: "#888", textDecoration: "underline" }}>Privacy</Link>
              <Link href="/legal/acceptable-use" style={{ color: "#888", textDecoration: "underline" }}>Acceptable Use</Link>
              <Link href="/legal/security" style={{ color: "#888", textDecoration: "underline" }}>Security</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
