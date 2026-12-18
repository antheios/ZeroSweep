"use client";

// Sign-in / sign-up page, split layout (owner reference 2026-12-17):
// purple gradient panel with steps on the left, form on the right.
// Phone layout (owner reference 2026-12-17 evening): black page, logo
// header with Sign up pill, Welcome back, pill inputs and buttons.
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
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signupsEnabled, setSignupsEnabled] = useState<boolean | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 560px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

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
        : await api.register(`${firstName.trim()} ${lastName.trim()}`, email, password, organizationName, ageConfirmed);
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
        .zs-auth-mobile-icon{display:none}
        .zs-auth-check{appearance:none;-webkit-appearance:none;width:18px;height:18px;flex:none;border:1.5px solid #555;border-radius:4px;background:#000;cursor:pointer;position:relative;margin:0}
        .zs-auth-check:checked{background:#000;border-color:#fff}
        .zs-auth-check:checked::after{content:'';position:absolute;left:5px;top:1px;width:5px;height:10px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}
        .zs-auth-card .zs-auth-left h1{font-size:2rem !important; letter-spacing:-0.02em}
        .zs-auth-card .zs-auth-left p{color:rgba(255,255,255,0.65) !important}
        .zs-auth-form .zs-auth-title{font-size:1.6rem !important; letter-spacing:-0.02em; margin-bottom:0.35rem !important}
        .zs-auth-form .zs-auth-subtitle{color:#777 !important; font-size:0.82rem !important; margin-bottom:1.6rem !important}
        .zs-auth-form .zs-auth-google{background:transparent !important; border-color:#333 !important; color:#ccc !important}
        .zs-auth-form .zs-auth-or{margin:1.1rem 0 !important}
        .zs-auth-form .zs-auth-or span:nth-child(2){color:#666 !important; font-size:0.75rem !important}
        .zs-auth-form .zs-auth-fields{gap:0.9rem !important}
        .zs-auth-form .zs-auth-fields label:not(.zs-auth-terms){font-size:0.7rem !important; color:#888 !important; font-weight:600}
        .zs-auth-form .zs-auth-input{background:#101010 !important; border-color:#262626 !important}
        .zs-auth-form .zs-auth-input:focus{border-color:#5a5a5a !important}
        .zs-auth-form .zs-auth-input::placeholder{color:#6f6f6f}
        .zs-auth-form .zs-auth-hint{color:#6f6f6f !important; font-size:0.75rem !important}
        .zs-auth-signup .zs-auth-terms{color:#888 !important; font-size:0.8rem !important}
        .zs-auth-form .zs-auth-submit{padding:0.95rem !important; font-weight:700 !important; font-size:1rem !important}
        .zs-auth-form .zs-auth-toggle{margin-top:1.2rem !important; color:#8a8a8a !important}
        .zs-auth-form .zs-auth-legal{color:#444 !important; font-size:0.68rem !important}
        .zs-auth-form .zs-auth-legal a{color:#666 !important}
        @media (max-width: 560px){
          .zs-auth-left{display:none !important}
          .zs-auth-wrap{padding:0 !important; background:#000 !important}
          .zs-auth-card{max-width:520px !important; margin:0 auto; border:none !important; border-radius:0 !important; min-height:100dvh; background:#000 !important}
          .zs-auth-form{justify-content:flex-start !important; padding:1.1rem 1.4rem 1.6rem !important}
          .zs-auth-mobile-icon{display:block; width:56px; height:56px; border-radius:14px; object-fit:cover; margin:12dvh auto 1.1rem}
          .zs-auth-signup .zs-auth-mobile-icon{margin-top:4dvh}
          .zs-auth-title{font-size:1.9rem !important; letter-spacing:-0.02em}
          .zs-auth-subtitle{font-size:1rem !important; color:#a3a3a3 !important; margin-bottom:2rem !important}
          .zs-auth-google{background:#2b2b2b !important; border:none !important; border-radius:999px !important; padding:1rem !important; font-size:0.95rem !important}
          .zs-auth-or{margin:1.5rem 0 !important}
          .zs-auth-or span:first-child,.zs-auth-or span:last-child{background:#2e2e2e !important}
          .zs-auth-or span:nth-child(2){text-transform:lowercase; color:#8a8a8a !important}
          .zs-auth-fields{gap:0.9rem !important}
          .zs-auth-fields label{position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap}
          .zs-auth-fields label.zs-auth-terms{position:static; width:auto; height:auto; overflow:visible; clip:auto; white-space:normal}
          .zs-auth-input{background:#2b2b2b !important; border:none !important; border-radius:999px !important; padding:1rem 1.4rem !important; font-size:1rem !important}
          .zs-auth-input::placeholder{color:#9a9a9a}
          .zs-auth-hint{padding-left:1.4rem}
          .zs-auth-submit{background:#ffffff !important; color:#000 !important; border-radius:999px !important; padding:1rem !important; font-size:1rem !important; font-weight:500 !important}
          .zs-auth-error{text-align:center}
          .zs-auth-toggle{margin-top:1.7rem !important; color:#a3a3a3 !important; font-size:0.95rem !important}
          .zs-auth-legal{margin-top:auto !important; padding-top:2.2rem}
          .zs-auth-legal-extra{display:none !important}
          .zs-auth-signup .zs-auth-mobile-icon{width:40px; height:40px; border-radius:11px; margin:2.5dvh auto 0.8rem}
          .zs-auth-login .zs-auth-mobile-icon{width:40px; height:40px; border-radius:11px; margin:10dvh auto 0.8rem}
          .zs-auth-form .zs-auth-title{font-size:2rem !important}
          .zs-auth-form .zs-auth-subtitle{font-size:0.9rem !important; color:#777 !important; margin-bottom:1.9rem !important}
          .zs-auth-form .zs-auth-google{background:transparent !important; border:1px solid #333 !important; color:#ccc !important; padding:0.9rem !important}
          .zs-auth-form .zs-auth-or{margin:1.2rem 0 !important}
          .zs-auth-form .zs-auth-fields{gap:0.75rem !important}
          .zs-auth-form .zs-auth-input{background:#1c1c1c !important; border:1px solid #2a2a2a !important; padding:0.95rem 1.4rem !important}
          .zs-auth-form .zs-auth-input::placeholder{color:#777}
          .zs-auth-form .zs-auth-hint{font-size:0.78rem !important}
          .zs-auth-signup .zs-auth-terms{font-size:0.82rem !important; padding:0 0.2rem}
          .zs-auth-form .zs-auth-submit{padding:1.15rem !important; font-weight:700 !important; font-size:1.05rem !important; margin-top:0.5rem}
          .zs-auth-form .zs-auth-toggle{margin-top:1.3rem !important; font-size:0.92rem !important}
          .zs-auth-form .zs-auth-legal{padding-top:1.6rem}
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

        <div className={isLogin ? "zs-auth-form zs-auth-login" : "zs-auth-form zs-auth-signup"} style={{ flex: "1 1 48%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "2.5rem 2.2rem", boxSizing: "border-box" }}>
          <img className="zs-auth-mobile-icon" src="/zerosweep-logo.png" alt="ZeroSweep" width={56} height={56} />
          <h2 className="zs-auth-title" style={{ fontSize: "1.45rem", fontWeight: 700, margin: "0 0 0.45rem", textAlign: "center" }}>
            {isLogin ? (isMobile ? "Welcome back" : "Sign In Account") : (isMobile ? "Create account" : "Sign Up Account")}
          </h2>
          <p className="zs-auth-subtitle" style={{ color: "#999", fontSize: "0.85rem", margin: "0 0 1.6rem", textAlign: "center" }}>
            {isLogin
              ? (isMobile ? "Sign in to your account" : "Enter your details to sign in to your account.")
              : (isMobile ? "Sign up to ZeroSweep" : "Enter your personal data to create your account.")}
          </p>

          {googleEnabled ? (
            <>
              <div style={{ display: "flex", gap: "0.7rem" }}>
                <a className="zs-auth-google" href="/api/v1/auth/google" style={socialBtn}>
                  <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
                  {isMobile ? "Continue with Google" : "Google"}
                </a>
              </div>
              <div className="zs-auth-or" style={{ display: "flex", alignItems: "center", gap: "0.8rem", margin: "1.3rem 0" }}>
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
            <form className="zs-auth-fields" onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {!isLogin ? (
                <>
                  <div style={{ display: "flex", gap: "0.7rem" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <label style={label} htmlFor="zs-first-name">First Name</label>
                      <input className="zs-auth-input" id="zs-first-name" style={input} value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder={isMobile ? "First name" : "eg. Alex"} required autoComplete="given-name" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <label style={label} htmlFor="zs-last-name">Last Name</label>
                      <input className="zs-auth-input" id="zs-last-name" style={input} value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder={isMobile ? "Last name" : "eg. Carter"} required autoComplete="family-name" />
                    </div>
                  </div>
                  <div>
                    <label style={label} htmlFor="zs-org">Organization</label>
                    <input className="zs-auth-input" id="zs-org" style={input} value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder={isMobile ? "Organization" : "eg. Your workspace"} required autoComplete="organization" />
                  </div>
                </>
              ) : null}
              <div>
                <label style={label} htmlFor="zs-email">Email</label>
                <input className="zs-auth-input" id="zs-email" style={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={isMobile ? "Email" : "eg. you@example.com"} required autoComplete="email" />
              </div>
              <div>
                <label style={label} htmlFor="zs-password">Password</label>
                <input className="zs-auth-input" id="zs-password" style={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={isMobile ? "Password" : "Enter your password"} required autoComplete={isLogin ? "current-password" : "new-password"} />
                {!isLogin ? <p className="zs-auth-hint" style={{ color: "#777", fontSize: "0.78rem", margin: "0.45rem 0 0" }}>Must be at least 8 characters.</p> : null}
              </div>
              {!isLogin ? (
                <label className="zs-auth-terms" style={{ display: "flex", gap: "0.55rem", alignItems: "flex-start", fontSize: "0.82rem", color: "#bbb", lineHeight: 1.5 }}>
                  <input className="zs-auth-check" type="checkbox" checked={ageConfirmed} onChange={(e) => setAgeConfirmed(e.target.checked)} required style={{ marginTop: 3 }} />
                  <span>I am 18 or older and I accept the <Link href="/legal/terms" style={{ color: "#fff" }}>Terms</Link> and <Link href="/legal/privacy" style={{ color: "#fff" }}>Privacy Policy</Link>.</span>
                </label>
              ) : null}
              {error ? <p className="zs-auth-error" role="alert" style={{ color: "#f87171", fontSize: "0.85rem", margin: 0 }}>{error}</p> : null}
              <button className="zs-auth-submit" type="submit" disabled={busy} style={primaryBtn}>
                {busy ? "Please wait..." : isLogin ? "Sign In" : "Sign Up"}
              </button>
            </form>
          )}

          <p className="zs-auth-toggle" style={{ textAlign: "center", color: "#999", fontSize: "0.85rem", marginTop: "1.4rem" }}>
            {isLogin ? (
              <>Don&apos;t have an account?{" "}
                {signupsEnabled || isMobile ? (
                  <button type="button" onClick={() => switchMode(false)} style={{ color: "#fff", fontWeight: 600, background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: "inherit", fontFamily: "inherit" }}>Sign Up</button>
                ) : <span style={{ color: "#fff", fontWeight: 600 }}>Sign-up is not open yet</span>}
              </>
            ) : (
              <>Already have an account?{" "}
                <button type="button" onClick={() => switchMode(true)} style={{ color: "#fff", fontWeight: 600, background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: "inherit", fontFamily: "inherit" }}>Log in</button>
              </>
            )}
          </p>

          <div className="zs-auth-legal" style={{ marginTop: "1.2rem", fontSize: "0.72rem", color: "#666", lineHeight: 1.5, textAlign: "center" }}>
            Authorized VAPT platform — only assess targets you own or have explicit permission to test.
            <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.9rem", justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/legal/terms" style={{ color: "#888", textDecoration: "underline" }}>Terms</Link>
              <Link href="/legal/privacy" style={{ color: "#888", textDecoration: "underline" }}>Privacy</Link>
              <Link className="zs-auth-legal-extra" href="/legal/acceptable-use" style={{ color: "#888", textDecoration: "underline" }}>Acceptable Use</Link>
              <Link className="zs-auth-legal-extra" href="/legal/security" style={{ color: "#888", textDecoration: "underline" }}>Security</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
