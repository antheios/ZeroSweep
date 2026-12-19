"use client";

// Sign-in / sign-up page, Aurora design (owner-approved preview
// 2026-12-18): two columns on desktop — aurora video hero with steps
// on the left, form on the right; form only on phone/tablet with a
// centered logo and heading. Reskin only: wired to the same real API
// contract as before. Google button shows only when the deployment
// has Google OAuth configured; the sign-up form shows only while the
// admin sign-up switch is on. Video and Inter font are self-hosted
// (the site CSP allows same-origin assets only). Styling is scoped
// CSS, not Tailwind colour utilities, so the global dark-mode remap
// in globals.css cannot repaint this page.
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, ApiError, setToken } from "@/lib/api-client";

// Google/GitHub buttons show only when the deployment has that OAuth
// provider configured (registration-status reports both flags).

const CSS = `
@font-face{
  font-family:'Inter';font-style:normal;font-weight:400 700;font-display:swap;
  src:url('/fonts/inter-latin.woff2') format('woff2');
}
.zsa-root{font-family:'Inter',ui-sans-serif,system-ui,sans-serif;background:#000;color:#fff;-webkit-font-smoothing:antialiased}
.zsa-root ::selection{background:rgba(255,255,255,0.3)}
.zsa-main{display:flex;min-height:100dvh;width:100%;background:#000;padding:8px;box-sizing:border-box}
.zsa-hero{display:none}
.zsa-form-section{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow-y:auto;padding:32px 16px;box-sizing:border-box}
.zsa-mobile-logo{margin-bottom:24px;display:flex;width:100%;max-width:576px;align-items:center;justify-content:center}
.zsa-logo-tile{display:block;overflow:hidden}
.zsa-logo-tile img{width:100%;height:100%;object-fit:cover;transform:scale(1.45)}
.zsa-form{width:100%;max-width:576px;display:flex;flex-direction:column;gap:24px;animation:zsaFadeIn 0.8s ease-out both}
.zsa-head{text-align:center}
.zsa-head h2{font-size:30px;font-weight:500;letter-spacing:-0.025em;margin:0;line-height:1.2}
.zsa-head p{font-size:14px;color:rgba(255,255,255,0.4);margin:8px 0 0}
.zsa-social{display:flex;gap:16px}
.zsa-social-btn{flex:1;display:flex;height:48px;align-items:center;justify-content:center;gap:10px;border-radius:12px;border:1px solid rgba(255,255,255,0.1);background:#000;color:#fff;font-size:14px;font-weight:500;text-decoration:none;transition:background 0.15s;box-sizing:border-box}
.zsa-social-btn:hover{background:rgba(255,255,255,0.05)}
.zsa-divider{display:flex;align-items:center}
.zsa-divider-line{flex:1;border-top:1px solid rgba(255,255,255,0.1)}
.zsa-divider span{padding:0 16px;font-size:12px;font-weight:500;text-transform:uppercase;letter-spacing:0.1em;color:rgba(255,255,255,0.4)}
.zsa-fields{display:flex;flex-direction:column;gap:20px}
.zsa-grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.zsa-field label{display:block;font-size:14px;font-weight:500;color:#fff;margin-bottom:8px}
.zsa-input{width:100%;height:44px;box-sizing:border-box;border:none;border-radius:12px;background:#1a1a1a;padding:0 16px;color:#fff;font-size:16px;font-family:inherit;outline:none}
.zsa-input::placeholder{color:rgba(255,255,255,0.2)}
.zsa-input:focus{box-shadow:0 0 0 2px rgba(255,255,255,0.2)}
.zsa-pw-wrap{position:relative}
.zsa-pw-wrap .zsa-input{padding-right:44px}
.zsa-eye{position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;padding:0;cursor:pointer;color:rgba(255,255,255,0.4);display:flex;transition:color 0.15s}
.zsa-eye:hover{color:#fff}
.zsa-hint{font-size:12px;color:rgba(255,255,255,0.4);margin:8px 0 0}
.zsa-check-row{display:flex;cursor:pointer;align-items:flex-start;gap:12px;font-size:14px;color:rgba(255,255,255,0.7);line-height:1.5}
.zsa-check-row a{color:#fff;text-decoration:none}
.zsa-check-row a:hover{text-decoration:underline}
.zsa-check{appearance:none;-webkit-appearance:none;width:16px;height:16px;flex-shrink:0;margin:2px 0 0;background:#000;border:1px solid #666;border-radius:4px;cursor:pointer;position:relative}
.zsa-check:checked{background:#000 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='20 6 9 17 4 12'/%3E%3C/svg%3E") center/11px no-repeat;border-color:#999}
.zsa-remember{display:flex;align-items:center;gap:10px}
.zsa-remember .zsa-check{margin-top:0}
.zsa-submit{width:100%;height:56px;margin-top:16px;border:none;border-radius:12px;background:#fff;color:#000;font-size:16px;font-weight:600;font-family:inherit;cursor:pointer;transition:background 0.15s,transform 0.1s}
.zsa-submit:hover:not(:disabled){background:rgba(255,255,255,0.9)}
.zsa-submit:active:not(:disabled){transform:scale(0.98)}
.zsa-submit:disabled{opacity:0.45;cursor:not-allowed}
.zsa-error{color:#f87171;font-size:14px;margin:0}
.zsa-closed{text-align:center;color:rgba(255,255,255,0.7);font-size:15px;line-height:1.6}
.zsa-closed strong{color:#fff}
.zsa-closed a{color:#fff}
.zsa-toggle{text-align:center;font-size:14px;color:rgba(255,255,255,0.4);margin:0}
.zsa-toggle button{color:#fff;font-weight:500;background:none;border:none;padding:0;cursor:pointer;font-size:inherit;font-family:inherit}
.zsa-toggle button:hover{text-decoration:underline}
@keyframes zsaFadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
@keyframes zsaFadeIn{from{opacity:0}to{opacity:1}}
@media (min-width:640px){
  .zsa-form-section{padding-left:48px;padding-right:48px}
  .zsa-form{gap:32px}
}
@media (min-width:1024px){
  .zsa-main{height:100dvh;overflow:hidden;padding:16px}
  .zsa-hero{position:relative;display:flex;height:100%;width:52%;flex-direction:column;align-items:center;justify-content:flex-end;overflow:hidden;border-radius:24px;padding:0 48px 128px;box-sizing:border-box;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);background:#1a0b2e url('/auth-aurora-poster.jpg') center/cover no-repeat}
  .zsa-hero video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .zsa-hero-content{position:relative;z-index:1;width:100%;max-width:320px;text-align:center;display:flex;flex-direction:column;gap:32px}
  .zsa-hero-child{opacity:0;animation:zsaFadeUp 0.5s ease-out forwards}
  .zsa-hero-brand{display:flex;align-items:center;justify-content:center;gap:10px}
  .zsa-hero-brand span{font-size:20px;font-weight:600;letter-spacing:-0.025em}
  .zsa-hero-head h1{font-size:36px;font-weight:500;letter-spacing:-0.025em;margin:0;white-space:nowrap;line-height:1.15}
  .zsa-hero-head p{font-size:14px;line-height:1.6;color:rgba(255,255,255,0.6);margin:12px 0 0;padding:0 16px}
  .zsa-steps{display:flex;flex-direction:column;gap:12px;text-align:left}
  .zsa-step{display:flex;align-items:center;gap:12px;border-radius:999px;padding:12px 16px;font-size:14px;font-weight:500}
  .zsa-step-active{background:#fff;color:#000;border:1px solid #fff}
  .zsa-step-idle{background:#1a1a1a;color:#fff}
  .zsa-step-num{width:24px;height:24px;flex-shrink:0;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600}
  .zsa-step-active .zsa-step-num{background:#000;color:#fff}
  .zsa-step-idle .zsa-step-num{background:rgba(255,255,255,0.1);color:rgba(255,255,255,0.4)}
  .zsa-form-section{overflow:hidden;padding:24px 64px}
  .zsa-mobile-logo{display:none}
  .zsa-form{gap:24px}
  .zsa-head{text-align:left}
}
@media (min-width:1280px){
  .zsa-form-section{padding-left:96px;padding-right:96px}
}
/* Sign-up only: tighter vertical rhythm (owner order 2026-12-19,
   "create page account have soo much space reduce it"). Sign-in
   spacing is unchanged. */
.zsa-form.zsa-signup{gap:16px}
.zsa-signup .zsa-fields{gap:14px}
.zsa-signup .zsa-grid2{gap:12px}
.zsa-signup .zsa-field label{margin-bottom:6px}
.zsa-signup .zsa-head p{margin-top:6px}
.zsa-signup .zsa-hint{margin-top:6px}
.zsa-signup .zsa-submit{margin-top:4px}
.zsa-signup-mode .zsa-mobile-logo{margin-bottom:16px}
@media (max-width:1023px){
  .zsa-form-section.zsa-signup-mode{padding-top:20px;padding-bottom:20px}
}
@media (prefers-reduced-motion:reduce){
  .zsa-form,.zsa-hero-child{animation:none;opacity:1}
}
/* Mobile welcome screen (owner-approved preview 2026-12-19): shown
   first on phone/tablet only; desktop never sees it. Get Started
   opens sign-up, Log in opens sign-in. */
.zsa-welcome{display:none}
@media (max-width:1023px){
  .zsa-main.zsa-welcome-mode{padding:0}
  .zsa-welcome-mode .zsa-hero,.zsa-welcome-mode .zsa-form-section{display:none}
  .zsa-welcome-mode .zsa-welcome{position:relative;display:flex;flex-direction:column;width:100%;min-height:100dvh;overflow:hidden;background:#0a0a0c;padding:40vh 32px 40px;box-sizing:border-box}
  .zsa-welcome::after{content:'';position:absolute;inset:0;opacity:0.85;mix-blend-mode:overlay;pointer-events:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.8'/%3E%3C/svg%3E")}
  .zsa-welcome-bg{position:absolute;left:0;right:0;top:0;height:58vh;-webkit-mask-image:linear-gradient(to bottom,black 55%,transparent 100%);mask-image:linear-gradient(to bottom,black 55%,transparent 100%)}
  .zsa-welcome-bg img{width:100%;height:100%;object-fit:cover;object-position:top;opacity:0.9;display:block}
  .zsa-welcome-shade{position:absolute;inset:0;background:linear-gradient(to right,rgba(0,0,0,0.45),rgba(0,0,0,0.1) 50%,transparent)}
  .zsa-welcome-body{position:relative;z-index:1;flex:1;display:flex;flex-direction:column;align-items:center;text-align:center}
  .zsa-welcome-logo{width:56px;height:56px;object-fit:cover}
  .zsa-welcome h1{margin:20px 0 0;font-size:27px;font-weight:700;white-space:nowrap;line-height:1.25;letter-spacing:-0.025em}
  .zsa-welcome-sub{margin:12px 0 0;max-width:320px;font-size:15px;line-height:1.625;color:rgba(255,255,255,0.7)}
  .zsa-welcome-cta{margin-top:32px;display:flex;height:56px;width:100%;align-items:center;justify-content:center;border:none;border-radius:999px;background:#fff;color:#000;font-size:16px;font-weight:600;font-family:inherit;cursor:pointer;transition:background 0.15s}
  .zsa-welcome-cta:hover{background:rgba(255,255,255,0.9)}
  .zsa-welcome-login{margin:20px 0 0;font-size:15px;color:rgba(255,255,255,0.7)}
  .zsa-welcome-login button{color:#fff;font-weight:600;background:none;border:none;padding:0;cursor:pointer;font-size:inherit;font-family:inherit}
  .zsa-welcome-login button:hover{text-decoration:underline}
  .zsa-welcome-terms{margin:auto 0 0;padding-top:56px;text-align:center;font-size:13px;line-height:1.625;color:rgba(255,255,255,0.45)}
  .zsa-welcome-terms a{color:rgba(255,255,255,0.7);text-decoration:none}
  .zsa-welcome-terms a:hover{text-decoration:underline}
}
`;

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571.001-.001.002-.001.003-.002l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function EyeIcon({ off }: { off: boolean }) {
  return off ? (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" /><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" /><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" /><line x1="2" x2="22" y1="2" y2="22" />
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />
    </svg>
  );
}

const STEPS = ["Create your account", "Verify your target", "Run your first scan"];

export default function Component() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [organizationName, setOrganizationName] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  // Sessions already stay logged in (HttpOnly cookie + refresh), so
  // Remember me starts ticked to reflect that; it does not change
  // session behavior.
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signupsEnabled, setSignupsEnabled] = useState<boolean | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [githubEnabled, setGithubEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  // Mobile welcome screen first; dismissed by Get Started / Log in,
  // and skipped entirely when arriving with an auth error (deep link
  // back from an OAuth flow must land on the form, not the welcome).
  const [showWelcome, setShowWelcome] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    if (err) setShowWelcome(false);
    if (err === "signup-closed") setError("Sign-up is not open yet.");
    else if (err) setError("Sign-in did not complete. Please try again.");
    let live = true;
    api.registrationStatus()
      .then((r) => { if (live) { setSignupsEnabled(r.signupsEnabled); setGoogleEnabled(r.googleEnabled === true); setGithubEnabled(r.githubEnabled === true); } })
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

  const submitDisabled = busy || (!isLogin && !ageConfirmed);

  return (
    <div className="zsa-root">
      <style>{CSS}</style>
      <main className={`zsa-main${showWelcome ? " zsa-welcome-mode" : ""}`}>
        {/* Mobile welcome screen (hidden on desktop by CSS) */}
        <section className="zsa-welcome">
          <div className="zsa-welcome-bg" aria-hidden="true">
            <img src="/welcome-bg.jpg" alt="" />
            <div className="zsa-welcome-shade" />
          </div>
          <div className="zsa-welcome-body">
            <img className="zsa-welcome-logo" src="/logo-transparent.png" alt="ZeroSweep" />
            <h1>Welcome to ZeroSweep</h1>
            <p className="zsa-welcome-sub">Find your website&apos;s weak points before attackers do.</p>
            <button
              type="button"
              className="zsa-welcome-cta"
              onClick={() => { switchMode(false); setShowWelcome(false); }}
            >
              Get Started
            </button>
            <p className="zsa-welcome-login">
              Already have an account?{" "}
              <button type="button" onClick={() => { switchMode(true); setShowWelcome(false); }}>Log in</button>
            </p>
            <p className="zsa-welcome-terms">
              By tapping Get Started, I agree with the{" "}
              <Link href="/legal/terms">Terms of Service</Link> and{" "}
              <Link href="/legal/privacy">Privacy Policy</Link>.
            </p>
          </div>
        </section>

        {/* Left column: hero (desktop only) */}
        <section className="zsa-hero">
          <video autoPlay muted loop playsInline poster="/auth-aurora-poster.jpg" aria-hidden="true">
            <source src="/auth-aurora.mp4" type="video/mp4" />
          </video>
          <div className="zsa-hero-content">
            <div className="zsa-hero-child zsa-hero-brand" style={{ animationDelay: "0.2s" }}>
              <span className="zsa-logo-tile" style={{ width: 40, height: 40, borderRadius: 12 }}>
                <img src="/zerosweep-logo.png" alt="ZeroSweep logo" />
              </span>
              <span>ZeroSweep</span>
            </div>
            <div className="zsa-hero-child zsa-hero-head" style={{ animationDelay: "0.35s" }}>
              <h1>{isLogin ? "Welcome to ZeroSweep" : "Join ZeroSweep"}</h1>
              <p>{isLogin ? "Your targets, scans and reports are waiting." : "Follow these 3 quick steps to start scanning."}</p>
            </div>
            <div className="zsa-steps">
              {STEPS.map((s, i) => (
                <div key={s} className="zsa-hero-child" style={{ animationDelay: `${0.5 + i * 0.15}s` }}>
                  <div className={`zsa-step ${i === 0 ? "zsa-step-active" : "zsa-step-idle"}`}>
                    <span className="zsa-step-num">{i + 1}</span>
                    {s}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right column: form */}
        <section className={`zsa-form-section${isLogin ? "" : " zsa-signup-mode"}`}>
          <div className="zsa-mobile-logo">
            <span className="zsa-logo-tile" style={{ width: 36, height: 36, borderRadius: 10 }}>
              <img src="/zerosweep-logo.png" alt="ZeroSweep logo" />
            </span>
          </div>

          <div className={`zsa-form${isLogin ? "" : " zsa-signup"}`}>
            <div className="zsa-head">
              <h2>{isLogin ? "Welcome Back" : "Create New Profile"}</h2>
              <p>{isLogin ? "Sign in to your ZeroSweep account." : "Input your basic details to begin the journey."}</p>
            </div>

            {googleEnabled || githubEnabled ? (
              <>
                <div className="zsa-social">
                  {googleEnabled ? (
                    <a className="zsa-social-btn" href="/api/v1/auth/google">
                      <GoogleIcon /> Google
                    </a>
                  ) : null}
                  {githubEnabled ? (
                    <a className="zsa-social-btn" href="/api/v1/auth/github">
                      <GithubIcon /> Github
                    </a>
                  ) : null}
                </div>
                <div className="zsa-divider">
                  <div className="zsa-divider-line" />
                  <span>Or</span>
                  <div className="zsa-divider-line" />
                </div>
              </>
            ) : null}

            {!isLogin && signupsEnabled === false ? (
              <div className="zsa-closed">
                <p>Sign-up is <strong>closed right now</strong>.</p>
                <p>Existing accounts can sign in. <Link href="/invite">I have an invitation</Link></p>
              </div>
            ) : (
              <form className="zsa-fields" onSubmit={onSubmit}>
                {!isLogin ? (
                  <>
                    <div className="zsa-grid2">
                      <div className="zsa-field">
                        <label htmlFor="zs-first-name">First Name</label>
                        <input className="zsa-input" id="zs-first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Jane" required autoComplete="given-name" />
                      </div>
                      <div className="zsa-field">
                        <label htmlFor="zs-last-name">Last Name</label>
                        <input className="zsa-input" id="zs-last-name" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Doe" required autoComplete="family-name" />
                      </div>
                    </div>
                    <div className="zsa-field">
                      <label htmlFor="zs-org">Organization</label>
                      <input className="zsa-input" id="zs-org" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder="Your company or workspace" required autoComplete="organization" />
                    </div>
                  </>
                ) : null}
                <div className="zsa-field">
                  <label htmlFor="zs-email">Email</label>
                  <input className="zsa-input" id="zs-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@example.com" required autoComplete="email" />
                </div>
                <div className="zsa-field">
                  <label htmlFor="zs-password">Password</label>
                  <div className="zsa-pw-wrap">
                    <input
                      className="zsa-input"
                      id="zs-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isLogin ? "Enter your password" : "Create a password"}
                      required
                      autoComplete={isLogin ? "current-password" : "new-password"}
                    />
                    <button
                      type="button"
                      className="zsa-eye"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="Toggle password visibility"
                    >
                      <EyeIcon off={showPassword} />
                    </button>
                  </div>
                  {!isLogin ? <p className="zsa-hint">Requires at least 8 symbols.</p> : null}
                </div>
                {!isLogin ? (
                  <label className="zsa-check-row">
                    <input
                      className="zsa-check"
                      type="checkbox"
                      checked={ageConfirmed}
                      onChange={(e) => setAgeConfirmed(e.target.checked)}
                      required
                    />
                    <span>
                      I confirm I am 18 years or older and agree to the{" "}
                      <Link href="/legal/terms" target="_blank" rel="noopener">Terms of Service</Link> and{" "}
                      <Link href="/legal/privacy" target="_blank" rel="noopener">Privacy Policy</Link>
                    </span>
                  </label>
                ) : (
                  <label className="zsa-check-row zsa-remember">
                    <input
                      className="zsa-check"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember me</span>
                  </label>
                )}
                {error ? <p className="zsa-error" role="alert">{error}</p> : null}
                <button className="zsa-submit" type="submit" disabled={submitDisabled}>
                  {busy ? "Please wait..." : isLogin ? "Sign In" : "Create Account"}
                </button>
              </form>
            )}

            <p className="zsa-toggle">
              {isLogin ? (
                <>New to ZeroSweep?{" "}
                  {signupsEnabled || isMobile ? (
                    <button type="button" onClick={() => switchMode(false)}>Create account</button>
                  ) : <span style={{ color: "#fff", fontWeight: 500 }}>Sign-up is not open yet</span>}
                </>
              ) : (
                <>Member of the team?{" "}
                  <button type="button" onClick={() => switchMode(true)}>Log in</button>
                </>
              )}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
