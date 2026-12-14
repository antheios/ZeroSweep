"use client";

import { useState } from "react";
import Link from "next/link";
import "./freecheck.css";

/**
 * Free-check home — the public face of ZeroSweep for signed-out visitors
 * (owner order 2026-11-21: "replace ZeroSweep page with this", with a
 * backup of the replaced page taken first). This is the SiteGuard free
 * check — since the 2026-11-21 merge it is ZeroSweep's own Free Scan:
 * the engine serves /api/scan, /scan and /poc on this same domain. The
 * result card starts BLANK (owner order 2026-11-21: "this should be
 * blank, only get filled with details of scan") and fills with the REAL
 * scan result — no sample data anywhere. The full report + PoC stay
 * behind the classic /scan POST; the deep scan stays inside ZeroSweep
 * (sign up -> /invite). The previous v7 landing (LandingPage.tsx) is
 * kept in the repo and in the 2026-11-21 backup snapshot; restoring it
 * is a one-line change in app/page.tsx.
 */
// Merged (owner order 2026-11-21): SiteGuard is now ZeroSweep's Free
// Scan — its engine serves these paths on THIS domain, so every call
// below is same-origin. There is no SiteGuard domain anymore.

const GRADE_COLORS: Record<string, string> = {
  A: "#22a06b", B: "#65a30d", C: "#ca8a04", D: "#ea580c", F: "#dc2626",
};
const SEV_CLASS: Record<string, string> = {
  high: "crit", medium: "warn", low: "soft", info: "soft",
};

type Finding = { title: string; key: string; severity: string; label: string };
type ScanResult = {
  url: string; score: number; grade: string; complete: boolean;
  skipped: number; na: number; total: number; passed: number; failed: number;
  findings: Finding[];
};

export function FreeCheckPage() {
  const [url, setUrl] = useState("");
  const [phase, setPhase] = useState<"idle" | "scanning" | "done" | "error">("idle");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState("");

  const runScan = async (target: string) => {
    const u = target.trim();
    if (!u) {
      setError("Please enter a website address.");
      setPhase("error");
      return;
    }
    setPhase("scanning");
    setError("");
    try {
      const body = new URLSearchParams();
      body.set("url", u);
      const r = await fetch("/api/scan", { method: "POST", body });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Scan failed.");
      setResult(j as ScanResult);
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message
        : "Could not scan that site — check the address and try again.");
      setPhase("error");
    }
  };

  return (
    <div className="fc">
      <header className="topbar">
        <Link className="logo" href="/">
          <img src="/zerosweep-logo.png" alt="" width={30} height={30} />
          ZeroSweep
        </Link>
        <span className="spacer" />
        <Link className="signin" href="/login">Sign in</Link>
        <Link className="btn-dark" href="/invite">Sign up</Link>
      </header>

      <div className="wrap">
        <div className="intro">
          <div className="kicker">FREE SCAN · BY ZEROSWEEP</div>
          <h1>
            Check any website.
            <br />
            <em>Completely free.</em>
          </h1>
          <p className="sub">
            40+ surface checks on any public website. No account, no ownership
            proof — results in about a minute, right here.
          </p>
          <form
            className="scanbar"
            action="/scan"
            method="post"
            onSubmit={(e) => { e.preventDefault(); runScan(url); }}
          >
            <input
              name="url"
              placeholder="yourwebsite.com"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-label="Website address"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <button type="submit" disabled={phase === "scanning"}>
              {phase === "scanning" ? "Scanning…" : "Scan free"}
            </button>
          </form>
          <div className="chips">
            <span>Try one:</span>
            <button type="button" onClick={() => { setUrl("example.com"); runScan("example.com"); }}>example.com</button>
            <button type="button" onClick={() => { setUrl("github.com"); runScan("github.com"); }}>github.com</button>
            <button type="button" onClick={() => { setUrl("wikipedia.org"); runScan("wikipedia.org"); }}>wikipedia.org</button>
          </div>
          {phase === "scanning" && (
            <div className="spin">
              <div className="bar"><i /></div>
              <p>$ siteguard scan --target … probing 40+ checks, about 30 seconds</p>
            </div>
          )}
          <div className="micro">
            <span className="seg">PASSIVE ONLY</span><span className="sep">·</span><span className="seg">SSRF-GUARDED</span><span className="sep">·</span><span className="seg">10 SCANS/HR PER IP</span>
            <br />
            <span className="seg">SCORE 0–100</span><span className="sep">·</span><span className="seg">GRADE A–F</span>
          </div>
          <div className="stats">
            <div className="stat"><div className="n">40+</div><div className="l">CHECKS</div></div>
            <div className="stat"><div className="n">~1 min</div><div className="l">PER SCAN</div></div>
            <div className="stat"><div className="n">8</div><div className="l">SCAN TYPES</div></div>
          </div>
        </div>

        <div className="card" aria-live="polite">
          <div className="sample-head">
            <span className="t">SCAN RESULT</span>
            {phase === "done" && result && <span className="u">{result.url}</span>}
            {phase === "done" && <span className="chip-dark">SURFACE ONLY</span>}
          </div>

          {phase === "idle" && (
            <>
              <div className="score-row">
                <div className="score-block">
                  <div className="score-line">
                    <span className="score-num">0</span>
                    <span className="grade">Grade –</span>
                  </div>
                  <div className="score-cap">/ 100 security score</div>
                  <div className="score-cap">Run a scan above and the real result fills this card.</div>
                </div>
              </div>
              <div className="rc-stats">
                <div><div className="n">0</div><div className="l">PASSED</div></div>
                <div><div className="n">0</div><div className="l">NEED ATTENTION</div></div>
                <div><div className="n">0</div><div className="l">SKIPPED</div></div>
                <div><div className="n">40+</div><div className="l">CHECKS TOTAL</div></div>
              </div>
              {[0, 1, 2].map((i) => (
                <div key={i} className={i === 0 ? "finding first" : "finding"}>
                  <div className="f-name">
                    —
                    <small>—</small>
                  </div>
                  <span className="chip soft">—</span>
                </div>
              ))}
            </>
          )}
          {phase === "scanning" && (
            <div className="rc-empty">Scanning {url} — probing 40+ checks…</div>
          )}
          {phase === "error" && <div className="rc-error" role="alert">{error}</div>}

          {phase === "done" && result && (
            <>
              <div className="score-row">
                <div className="score-block">
                  <div className="score-line">
                    <span className="score-num" style={{ color: GRADE_COLORS[result.grade] || "#0b0b0c" }}>{result.score}</span>
                    <span className="grade">Grade {result.grade}</span>
                  </div>
                  <div className="score-cap">/ 100 security score</div>
                  {!result.complete && (
                    <div className="score-cap">partial scan, {result.skipped} checks skipped</div>
                  )}
                  {result.complete && result.na > 0 && (
                    <div className="score-cap">full scan · {result.na} checks don&rsquo;t apply to this site</div>
                  )}
                </div>
              </div>
              <div className="rc-stats">
                <div><div className="n">{result.passed}</div><div className="l">PASSED</div></div>
                <div><div className="n">{result.failed}</div><div className="l">NEED ATTENTION</div></div>
                <div><div className="n">{result.skipped}</div><div className="l">SKIPPED</div></div>
                <div><div className="n">{result.total}</div><div className="l">CHECKS TOTAL</div></div>
              </div>
              {result.findings.length === 0 && (
                <div className="finding first">
                  <div className="f-name">No problems found in the surface checks.</div>
                </div>
              )}
              {result.findings.map((f, i) => (
                <div key={f.key} className={i === 0 ? "finding first" : "finding"}>
                  <div className="f-name">
                    {f.title}
                    <small>{f.key}</small>
                  </div>
                  <span className={`chip ${SEV_CLASS[f.severity] || "soft"}`}>{f.label}</span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      <div className="deep">
        <div className="kicker">Deep scan</div>
        <h2>This was only the surface.</h2>
        {phase === "done" && result ? (
          <p>
            You just saw what a free look from the outside finds on{" "}
            <b>{result.url}</b> — {result.findings.length} issue
            {result.findings.length === 1 ? "" : "s"}, nothing touched, nothing
            tested. The deep scan is allowed to knock: <b>logins, APIs,
            uploads, injection points, forgotten subdomains.</b> It runs
            the full deep suite, and every finding comes with proof it is real.
          </p>
        ) : (
          <p>
            The free scan looks from the outside — nothing touched, nothing
            tested. The deep scan is allowed to knock: <b>logins, APIs,
            uploads, injection points, forgotten subdomains.</b> It runs
            the full deep suite, and every finding comes with proof it is real.
          </p>
        )}
        <div className="ticks">
          <div className="tick"><span className="box">✓</span><span><b>Proof, not warnings</b> — each deep finding ships a working proof of concept</span></div>
          <div className="tick"><span className="box">✓</span><span><b>The blind spots get covered</b> — the test categories this free scan is not allowed to run</span></div>
          <div className="tick"><span className="box">✓</span><span><b>Reviewed by hand</b> — deep scans run only on a site you verify as yours</span></div>
        </div>
        <Link className="btn-dark" href="/invite">Get the deep scan</Link>
        <div className="small">Paid · Your free result stays yours either way</div>
      </div>

      <footer className="foot">
        <div className="foot-grid">
          <div className="foot-brand">
            <span className="logo">
              <img src="/zerosweep-logo.png" alt="ZeroSweep logo" width={30} height={30} />
              ZeroSweep
            </span>
            <p>Authorized vulnerability assessment, governed by verified targets and approved scope.</p>
            <div className="foot-social">
              <a href="https://github.com/xorudra/ZeroSweep" target="_blank" rel="noreferrer" aria-label="ZeroSweep on GitHub"><svg viewBox="0 0 24 24" width={17} height={17} fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg></a>
              <a href="https://www.linkedin.com/in/rudra-pratap-singh-9699a938a/" target="_blank" rel="noreferrer" aria-label="Rudra on LinkedIn"><svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" /></svg></a>
            </div>
          </div>
          <nav className="foot-col" aria-label="Product">
            <b>Product</b>
            <Link href="/login">Sign in</Link>
          </nav>
          <nav className="foot-col" aria-label="Contact">
            <b>Contact</b>
            <a href="mailto:forapikeyonly2008@gmail.com">Email us</a>
            <a href="https://github.com/xorudra/ZeroSweep" target="_blank" rel="noreferrer">GitHub</a>
            <a href="https://www.linkedin.com/in/rudra-pratap-singh-9699a938a/" target="_blank" rel="noreferrer">LinkedIn</a>
          </nav>
          <nav className="foot-col" aria-label="Legal">
            <b>Legal</b>
            <Link href="/legal/terms">Terms of Service</Link>
            <Link href="/legal/privacy">Privacy Policy</Link>
            <Link href="/legal/acceptable-use">Acceptable Use</Link>
            <Link href="/legal/security">Security</Link>
          </nav>
        </div>
        <div className="foot-base">
          <span>© 2026 ZeroSweep. All rights reserved.</span>
          <span className="foot-note">Deep scans run only on verified, approved targets.</span>
          <a href="mailto:forapikeyonly2008@gmail.com">forapikeyonly2008@gmail.com</a>
          <button type="button" className="foot-top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Back to top ↑</button>
        </div>
      </footer>
    </div>
  );
}
