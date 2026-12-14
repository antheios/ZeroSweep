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

function readConsentCookie(): string | null {
  for (const part of document.cookie.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === CONSENT_COOKIE) return part.slice(eq + 1).trim();
  }
  return null;
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [details, setDetails] = useState(false);

  useEffect(() => {
    let decided = false;
    try {
      decided = Boolean(readConsentCookie() || window.localStorage.getItem(STORAGE_KEY));
    } catch {
      decided = false;
    }
    if (!decided) {
      const t = window.setTimeout(() => setVisible(true), 600);
      return () => window.clearTimeout(t);
    }
  }, []);

  function choose(choice: "accepted" | "declined") {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie =
      `${CONSENT_COOKIE}=${choice}; Path=/; SameSite=Lax${secure}; Max-Age=${CONSENT_MAX_AGE_SECONDS}`;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice, at: new Date().toISOString() }));
    } catch {
      // The cookie above is the record; localStorage is only a mirror.
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="zs-cookie-banner fixed inset-x-4 bottom-6 z-50 mx-auto max-w-2xl rounded-3xl border border-[#e8eaec] bg-white p-4 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.35)] ring-1 ring-black/5 sm:inset-x-6 sm:bottom-8 sm:p-5"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <style>{`@keyframes zs-cookie-in { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
.zs-cookie-banner { animation: zs-cookie-in 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
@media (prefers-reduced-motion: reduce) { .zs-cookie-banner { animation: none; } }`}</style>
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-base font-semibold tracking-tight text-[#131416]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ebedee] text-[#1b6c80]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M21.2 13.1A9.5 9.5 0 1 1 10.9 2.8a3.6 3.6 0 0 0 4.4 4.4 3.6 3.6 0 0 0 5.9 5.9Z" />
                <circle cx="8.5" cy="10" r="0.6" fill="currentColor" />
                <circle cx="12" cy="15.5" r="0.6" fill="currentColor" />
                <circle cx="15.5" cy="11.5" r="0.6" fill="currentColor" />
              </svg>
            </span>
            Cookies on ZeroSweep
          </p>
          <p className="mt-1.5 text-left text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1b6c80]">
            Essential only
          </p>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#5d5f60]">
              One cookie keeps you signed in, two remember your sign-in state, one remembers this choice.
              No tracking, no ads. Needed for the site to work, so they stay either way.{" "}
              <button
                type="button"
                onClick={() => setDetails((d) => !d)}
                aria-expanded={details}
                className="font-medium text-[#131416] underline underline-offset-2"
              >
                {details ? "Hide details" : "See details"}
              </button>
            </p>
            {details && (
              <div className="mt-3 overflow-hidden rounded-xl border border-[#e8eaec] bg-[#fafafa] text-sm">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5">
                  <span className="rounded-md bg-[#ebedee] px-1.5 py-0.5 font-mono text-[12px] text-[#131416]">zerosweep_session</span>
                  <span className="text-[#5d5f60]">Keeps you signed in</span>
                  <span className="ml-auto shrink-0 rounded-full bg-[#ebedee] px-2.5 py-1 text-[11px] font-semibold text-[#1b6c80]">7 days</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#e8eaec] px-3.5 py-2.5">
                  <span className="rounded-md bg-[#ebedee] px-1.5 py-0.5 font-mono text-[12px] text-[#131416]">zs_v, zs_a</span>
                  <span className="text-[#5d5f60]">Remember sign-in state so pages load directly</span>
                  <span className="ml-auto shrink-0 rounded-full bg-[#ebedee] px-2.5 py-1 text-[11px] font-semibold text-[#1b6c80]">1 minute</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#e8eaec] px-3.5 py-2.5">
                  <span className="rounded-md bg-[#ebedee] px-1.5 py-0.5 font-mono text-[12px] text-[#131416]">zs_consent</span>
                  <span className="text-[#5d5f60]">Remembers your cookie choice</span>
                  <span className="ml-auto shrink-0 rounded-full bg-[#ebedee] px-2.5 py-1 text-[11px] font-semibold text-[#1b6c80]">1 year</span>
                </div>
                <p className="border-t border-[#e8eaec] px-3.5 py-2.5 leading-relaxed text-[#5d5f60]">
                  Nothing is shared with advertisers or analytics companies.
                  You can clear cookies anytime in your browser settings;
                  clearing them signs you out. Full detail in our{" "}
                  <a href="/legal/privacy" className="font-medium text-[#131416] underline underline-offset-2">
                    Privacy Policy
                  </a>
                  .
                </p>
              </div>
            )}
        </div>
        <div className="flex shrink-0 gap-2 sm:flex-col lg:flex-row">
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="min-h-11 flex-1 rounded-full bg-[#131416] px-6 text-sm font-semibold text-white transition hover:opacity-85 active:scale-[0.98] sm:flex-none"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => choose("declined")}
            className="min-h-11 flex-1 rounded-full border border-[#e8eaec] px-6 text-sm font-semibold text-[#131416] transition hover:bg-[#ebedee] active:scale-[0.98] sm:flex-none"
          >
            Decline
          </button>
        </div>
      </div>
    </div>
  );
}
