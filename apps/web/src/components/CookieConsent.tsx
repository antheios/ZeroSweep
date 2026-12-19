"use client";

import { useEffect, useState } from "react";

/**
 * Cookie consent banner. ZeroSweep sets essential cookies only — the
 * HttpOnly session cookie that keeps a user signed in, two small
 * sign-in state markers (zs_v / zs_a) the middleware uses to render the
 * right page first, and the consent cookie itself. There are no
 * tracking, advertising or analytics cookies, so the banner says
 * exactly that and records the visitor's choice in a real cookie
 * (zs_consent, one year, SameSite=Lax, Secure on https) mirrored to
 * localStorage; declining changes nothing functionally because every
 * cookie here is required for sign-in to work, and the text says so
 * plainly.
 */
const STORAGE_KEY = "zs_cookie_consent";
const CONSENT_COOKIE = "zs_consent";
const CONSENT_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [details, setDetails] = useState(false);

  useEffect(() => {
    let decided = false;
    try {
      decided = Boolean(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      decided = false;
    }
    if (!decided) {
      const t = window.setTimeout(() => setVisible(true), 600);
      return () => window.clearTimeout(t);
    }
  }, []);

  function choose(choice: "accepted" | "declined") {
    // The consent cookie is set by the server as HttpOnly; the banner
    // itself remembers the choice in localStorage.
    void fetch("/consent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ choice }),
    }).catch(() => undefined);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice, at: new Date().toISOString() }));
    } catch {
      // localStorage is the banner record; the cookie is the server record.
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="zs-cookie-banner fixed inset-x-2 bottom-0 z-50 mx-auto max-h-[86vh] max-w-[1060px] overflow-y-auto rounded-t-[18px] border border-b-0 border-white/10 text-[#f5f6f6] shadow-[0_18px_44px_rgba(0,0,0,0.42)] sm:inset-x-6 sm:rounded-t-[20px]"
      style={{ background: "linear-gradient(180deg, rgba(28,30,32,0.72), rgba(20,21,22,0.82) 22%)", backdropFilter: "blur(18px) saturate(150%)", WebkitBackdropFilter: "blur(18px) saturate(150%)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <style>{`@keyframes zs-cookie-in { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
.zs-cookie-banner { animation: zs-cookie-in 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
@media (prefers-reduced-motion: reduce) { .zs-cookie-banner { animation: none; } }`}</style>
      <div aria-hidden="true" className="mx-auto mt-1.5 h-1 w-9 rounded-full bg-white/[0.18] sm:mt-2 sm:w-11" />
      <div className="flex w-full flex-col gap-3 px-4 pb-[18px] pt-2.5 sm:flex-row sm:items-center sm:gap-9 sm:px-7 sm:pb-6 sm:pt-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-base font-semibold tracking-tight text-[#f5f6f6] sm:text-[21px]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#222a2d] text-[#e8eeee]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M21.2 13.1A9.5 9.5 0 1 1 10.9 2.8a3.6 3.6 0 0 0 4.4 4.4 3.6 3.6 0 0 0 5.9 5.9Z" />
                <circle cx="8.5" cy="10" r="0.6" fill="currentColor" />
                <circle cx="12" cy="15.5" r="0.6" fill="currentColor" />
                <circle cx="15.5" cy="11.5" r="0.6" fill="currentColor" />
              </svg>
            </span>
            Cookies on ZeroSweep
          </p>
          <p className="mt-2 text-left text-[10px] font-bold uppercase tracking-[0.16em] text-[#f5f6f6] sm:mt-3 sm:text-[11px]">
            Essential only
          </p>
          <p className="mt-[7px] text-[13.5px] leading-[1.45] text-[#eef1f1] sm:mt-3 sm:text-[17px] sm:leading-[1.55]">
              One cookie keeps you signed in, two remember your sign-in state, one remembers this choice.
              No tracking, no ads. Needed for the site to work, so they stay either way.{" "}
              <button
                type="button"
                onClick={() => setDetails((d) => !d)}
                aria-expanded={details}
                className="font-semibold text-white underline underline-offset-2"
              >
                {details ? "Hide details" : "See details"}
              </button>
            </p>
            {details && (
              <div className="mt-4 max-h-[52vh] space-y-4 overflow-y-auto pr-1 text-sm leading-relaxed text-[#aeb6b9]">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#f5f6f6]">We care about your privacy</h3>
                  <p className="mt-1">ZeroSweep stores cookies on your device <b className="text-[#f5f6f6]">only to run your account and keep it secure</b>. Selecting <b className="text-[#f5f6f6]">Accept</b> records your consent. Selecting <b className="text-[#f5f6f6]">Decline</b> records your refusal; the essential cookies below stay either way, because the site cannot work or keep you signed in without them.</p>
                  <p className="mt-2"><b className="text-[#f5f6f6]">No tracking, no ads.</b> ZeroSweep has no advertising or analytics partners, uses no cross-site tracking cookies, and does not sell your personal data.</p>
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#f5f6f6]">What we collect and why</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    <li><b className="text-[#f5f6f6]">Account and session data</b> to keep you signed in securely.</li>
                    <li><b className="text-[#f5f6f6]">Sign-in state</b> so pages load directly without repeated checks.</li>
                    <li><b className="text-[#f5f6f6]">Your cookie choice</b> so we do not ask again on every visit.</li>
                    <li><b className="text-[#f5f6f6]">Device, browser, IP address and security logs</b> to prevent abuse, fraud and unauthorised access.</li>
                  </ul>
                  <p className="mt-2">Scan targets and results are stored in your workspace so you can review them later.</p>
                </div>
                <div className="overflow-hidden rounded-xl border border-[#262d30] bg-[#0c1113]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5">
                    <span className="rounded-md bg-[#222a2d] px-1.5 py-0.5 font-mono text-[12px] text-white">zerosweep_session</span>
                    <span>Keeps you signed in</span>
                    <span className="ml-auto shrink-0 rounded-full bg-[#222a2d] px-2.5 py-1 text-[11px] font-semibold text-[#45b8cc]">7 days</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#262d30] px-3.5 py-2.5">
                    <span className="rounded-md bg-[#222a2d] px-1.5 py-0.5 font-mono text-[12px] text-white">zs_v, zs_a</span>
                    <span>Remember sign-in state so pages load directly</span>
                    <span className="ml-auto shrink-0 rounded-full bg-[#222a2d] px-2.5 py-1 text-[11px] font-semibold text-[#45b8cc]">1 minute</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#262d30] px-3.5 py-2.5">
                    <span className="rounded-md bg-[#222a2d] px-1.5 py-0.5 font-mono text-[12px] text-white">zs_consent</span>
                    <span>Remembers your cookie choice</span>
                    <span className="ml-auto shrink-0 rounded-full bg-[#222a2d] px-2.5 py-1 text-[11px] font-semibold text-[#45b8cc]">1 year</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#f5f6f6]">Who receives your data</h3>
                  <p className="mt-1">Only ZeroSweep and the hosting infrastructure needed to operate it. Nothing is shared with advertisers, analytics companies or data brokers. Data may be disclosed only where required by law.</p>
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#f5f6f6]">How long we keep it</h3>
                  <p className="mt-1">Each cookie expires after the period shown above. Account data is kept while your account is active. You can clear cookies anytime in your browser settings; clearing them signs you out.</p>
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#f5f6f6]">Effect of declining</h3>
                  <p className="mt-1">Declining records your refusal and nothing optional is switched on. Essential cookies remain, so sign-in and security continue to work. No feature is blocked for declining.</p>
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#f5f6f6]">Your rights and choices</h3>
                  <p className="mt-1">You can change or withdraw consent at any time by clearing cookies in your browser; withdrawal does not affect processing already done. You may also request access, correction or deletion of your personal data, and raise a grievance, through the contact in our <a href="/legal/privacy" className="font-semibold text-white underline underline-offset-2">Privacy Policy</a>.</p>
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-[#f5f6f6]">Purposes</h3>
                  <div className="mt-2 space-y-3">
                    <div className="border-t border-[#262d30] pt-3"><p className="flex items-center justify-between gap-3"><b className="text-[#f5f6f6]">Essential</b><span className="text-[11px] font-bold uppercase tracking-wide text-[#45b8cc]">Always on</span></p><p className="mt-1">Keeps you signed in, maintains your session and remembers this cookie choice.</p><p className="mt-1 text-[12.5px] text-[#8d979c]">Data: session identifier, sign-in state, consent record. Shared with: no one. Retention: 1 minute to 1 year, per cookie above.</p></div>
                    <div className="border-t border-[#262d30] pt-3"><p className="flex items-center justify-between gap-3"><b className="text-[#f5f6f6]">Security</b><span className="text-[11px] font-bold uppercase tracking-wide text-[#45b8cc]">Always on</span></p><p className="mt-1">Detects abuse, brute-force sign-in attempts and unauthorised access.</p><p className="mt-1 text-[12.5px] text-[#8d979c]">Data: IP address, device/browser signals, security logs. Shared with: no one. Retention: only as long as needed for security and legal duties.</p></div>
                    <div className="border-t border-[#262d30] pt-3"><p className="flex items-center justify-between gap-3"><b className="text-[#f5f6f6]">Preferences</b><span className="text-[11px] font-bold uppercase tracking-wide text-[#8d979c]">Off, not used</span></p><p className="mt-1">ZeroSweep does not currently use preference cookies. This stays off; if that ever changes, it will require your consent first.</p><p className="mt-1 text-[12.5px] text-[#8d979c]">Data: none collected. Shared with: no one.</p></div>
                    <div className="border-t border-[#262d30] pt-3"><p className="flex items-center justify-between gap-3"><b className="text-[#f5f6f6]">Analytics</b><span className="text-[11px] font-bold uppercase tracking-wide text-[#8d979c]">Off, not used</span></p><p className="mt-1">ZeroSweep does not use analytics cookies or analytics companies. This stays off.</p><p className="mt-1 text-[12.5px] text-[#8d979c]">Data: none collected. Shared with: no one.</p></div>
                    <div className="border-t border-[#262d30] pt-3"><p className="flex items-center justify-between gap-3"><b className="text-[#f5f6f6]">Advertising and partners</b><span className="text-[11px] font-bold uppercase tracking-wide text-[#8d979c]">Off, none</span></p><p className="mt-1">No advertising cookies, no cross-site tracking and no partner or vendor list, because ZeroSweep has no advertising partners and does not sell personal data.</p><p className="mt-1 text-[12.5px] text-[#8d979c]">Data: none collected. Shared with: no one.</p></div>
                  </div>
                  <p className="mt-4 text-[13px]"><a href="/legal/privacy" className="font-semibold text-white underline underline-offset-2">Privacy Policy</a></p>
                </div>
              </div>
            )}
        </div>
        <div className="flex shrink-0 gap-2.5 sm:flex-col lg:flex-row">
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="min-h-11 flex-1 rounded-full bg-[#f5f6f6] px-10 text-[15px] font-semibold sm:text-sm text-[#111111] transition hover:opacity-85 active:scale-[0.98] sm:flex-none"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => choose("declined")}
            className="min-h-11 flex-1 rounded-full border border-[#394144] px-10 text-[15px] font-semibold sm:text-sm text-[#f5f6f6] transition hover:bg-[#222a2d] active:scale-[0.98] sm:flex-none"
          >
            Decline
          </button>
        </div>
      </div>
    </div>
  );
}
