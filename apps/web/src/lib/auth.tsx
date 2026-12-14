"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, clearToken, getToken, refreshAccessToken } from "./api-client";

interface AuthState { ready: boolean; authenticated: boolean; logout: () => void; }
const AuthContext = createContext<AuthState>({ ready: false, authenticated: false, logout: () => undefined });
export const useAuth = () => useContext(AuthContext);

/** Auth boundary: dashboard routes require a session; /login, the
 *  invitation-acceptance page (/invite) and the legal pages (/legal/*)
 *  are public — anyone must be able to read the
 *  Terms, Privacy Policy and the other published documents without an
 *  account (they are linked from the sign-in card for exactly that
 *  reason). The home page (/) is public too: signed-out visitors get
 *  the public landing there, signed-in visitors the Overview — the page
 *  itself decides from the auth state, so no redirect applies. The
 *  backend re-checks the JWT (and its server-side session,
 *  A7) on every request — this guard is UX only, never the security
 *  control. Access tokens live in memory only, so on a fresh page load
 *  the session is restored with one silent cookie refresh before
 *  deciding. */
const isPublicPath = (p: string) => p === "/" || p === "/login" || p === "/invite" || p === "/legal" || p.startsWith("/legal/");

export function AuthProvider({ children, initialAuth }: { children: ReactNode; initialAuth?: "valid" | "anon" | null }) {
  // The middleware's verdict (via the layout) lets the very first paint —
  // including the server render — be the right page. It is trusted exactly
  // once, for this load; later navigations run the normal check below.
  const serverDecided = useRef(initialAuth === "valid" || initialAuth === "anon");
  const [state, setState] = useState<{ ready: boolean; authenticated: boolean }>({
    ready: serverDecided.current,
    authenticated: initialAuth === "valid",
  });
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (serverDecided.current) {
      serverDecided.current = false;
      return;
    }
    let live = true;
    (async () => {
      let authenticated: boolean;
      if (getToken()) {
        authenticated = true;
      } else {
        authenticated = await refreshAccessToken();
      }
      if (!live) return;
      setState({ ready: true, authenticated });
      if (!authenticated && !isPublicPath(pathname)) router.replace("/login");
      if (authenticated && pathname === "/login") router.replace("/");
    })();
    return () => { live = false; };
  }, [pathname, router]);

  const logout = () => {
    // A7: revoke server-side too — that kills the session, every JWT
    // minted for it, and the refresh cookie. Best effort: the local
    // state clears regardless of the outcome.
    void apiFetch("/auth/logout", { method: "POST", body: JSON.stringify({}) }).catch(() => undefined);
    clearToken();
    setState({ ready: true, authenticated: false });
    router.replace("/login");
  };
  return (
    <AuthContext.Provider value={{ ...state, logout }}>
      {/* First-paint gate. The middleware already routes full page loads
          server-side (no session -> /login, valid session -> the page, so
          the spinner never shows in normal flows). This gate is the
          backstop: it holds protected pages until the auth check
          completes, and trusts the middleware's short-lived markers so a
          decided load paints instantly — zs_v (validated) for the page,
          zs_a (no live session) for the login form. /invite and /legal/*
          still paint instantly — no redirect-away applies there. The home
          page (/) paints instantly too: the page renders the landing for
          signed-out visitors and the Overview for signed-in ones. */}
      {state.ready || isPublicPath(pathname) ? (
        children
      ) : (
        <div
          role="status"
          aria-label="Loading"
          className="flex min-h-screen items-center justify-center bg-[#eef3f6]"
        >
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1b6c80]/25 border-t-[#1b6c80]" />
        </div>
      )}
    </AuthContext.Provider>
  );
}
