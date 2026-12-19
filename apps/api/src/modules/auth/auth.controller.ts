import { Body, Controller, Get, Post, Query, Req, Res } from "@nestjs/common";
import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { CurrentUser, Public, type RequestUser } from "../../common/decorators/auth.decorators";
import { clientIp } from "../../common/middleware/request-id.middleware";
import { applySessionCookie, withoutSessionToken } from "../../common/session-cookie";
import { QueueService } from "../../queue/queue.service";
import { AuthService } from "./auth.service";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly queue: QueueService) {}

  // A10: the attempt buckets key on clientIp() — the edge-observed
  // address (see request-id.middleware: the last XFF hop is honored
  // only when the trusted proxy hop is configured, otherwise the
  // socket/Express peer address), never the client-supplied first
  // XFF entry.
  // A7: successful register/login responses also set the HttpOnly refresh
  // cookie (applySessionCookie mirrors the body's session credential);
  // an MFA-challenge response carries no session and sets nothing.
  // The session credential itself is stripped from the JSON body —
  // it travels only in the HttpOnly cookie.
  @Public()
  @Post("register")
  async register(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.register(body, clientIp(req));
    applySessionCookie(res, result);
    return withoutSessionToken(result as Record<string, unknown>);
  }

  @Public()
  @Get("registration-status")
  async registrationStatus() {
    return { signupsEnabled: await this.auth.signupsEnabled(), googleEnabled: this.auth.googleEnabled(), githubEnabled: this.auth.githubEnabled() };
  }

  /** Google sign-in: start the OAuth flow. A random state value in an
   *  HttpOnly cookie ties the callback to this browser (CSRF guard). */
  @Public()
  @Get("google")
  googleStart(@Res() res: Response) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId || !this.auth.googleEnabled()) return res.redirect("/login?error=google-unavailable");
    const state = randomBytes(24).toString("hex");
    res.cookie("zs_oauth_state", state, {
      httpOnly: true, sameSite: "lax", path: "/api/v1/auth", maxAge: 10 * 60 * 1000,
      secure: process.env.NODE_ENV === "production",
    });
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: googleRedirectUri(),
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    });
    return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  }

  /** Google OAuth callback: exchange the code, verify the ID token with
   *  Google, then mint our own session exactly like a password login. */
  @Public()
  @Get("google/callback")
  async googleCallback(
    @Query("code") code: string | undefined,
    @Query("state") state: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const fail = (reason: string) => res.redirect(`/login?error=${reason}`);
    const cookieState = readCookie(req, "zs_oauth_state");
    res.clearCookie("zs_oauth_state", { path: "/api/v1/auth" });
    if (!code || !state || !cookieState || !safeEqual(state, cookieState)) return fail("google-state");
    try {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID ?? "",
          client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
          redirect_uri: googleRedirectUri(),
          grant_type: "authorization_code",
        }),
      });
      if (!tokenRes.ok) return fail("google-token");
      const tokens = (await tokenRes.json()) as { id_token?: string };
      if (!tokens.id_token) return fail("google-token");
      const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokens.id_token)}`);
      if (!infoRes.ok) return fail("google-verify");
      const info = (await infoRes.json()) as { aud?: string; email?: string; email_verified?: string; name?: string; exp?: string };
      if (info.aud !== process.env.GOOGLE_CLIENT_ID || !info.email || info.email_verified !== "true") return fail("google-verify");
      if (info.exp && Number(info.exp) * 1000 < Date.now()) return fail("google-verify");
      const result = await this.auth.googleLogin(info.email, info.name ?? "", clientIp(req));
      applySessionCookie(res, result);
      return res.redirect("/");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      return fail(msg.includes("Sign-up is not open") ? "signup-closed" : "google-failed");
    }
  }

  /** GitHub sign-in: same state-cookie CSRF guard as Google. */
  @Public()
  @Get("github")
  githubStart(@Res() res: Response) {
    const clientId = process.env.GITHUB_CLIENT_ID;
    if (!clientId || !this.auth.githubEnabled()) return res.redirect("/login?error=github-unavailable");
    const state = randomBytes(24).toString("hex");
    res.cookie("zs_oauth_state", state, {
      httpOnly: true, sameSite: "lax", path: "/api/v1/auth", maxAge: 10 * 60 * 1000,
      secure: process.env.NODE_ENV === "production",
    });
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: githubRedirectUri(),
      scope: "read:user user:email",
      state,
    });
    return res.redirect(`https://github.com/login/oauth/authorize?${params}`);
  }

  /** GitHub OAuth callback: exchange the code, read the verified
   *  primary email from GitHub, then mint our own session. */
  @Public()
  @Get("github/callback")
  async githubCallback(
    @Query("code") code: string | undefined,
    @Query("state") state: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const fail = (reason: string) => res.redirect(`/login?error=${reason}`);
    const cookieState = readCookie(req, "zs_oauth_state");
    res.clearCookie("zs_oauth_state", { path: "/api/v1/auth" });
    if (!code || !state || !cookieState || !safeEqual(state, cookieState)) return fail("github-state");
    try {
      const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          code,
          client_id: process.env.GITHUB_CLIENT_ID ?? "",
          client_secret: process.env.GITHUB_CLIENT_SECRET ?? "",
          redirect_uri: githubRedirectUri(),
        }),
      });
      if (!tokenRes.ok) return fail("github-token");
      const tokens = (await tokenRes.json()) as { access_token?: string };
      if (!tokens.access_token) return fail("github-token");
      const gh = { authorization: `Bearer ${tokens.access_token}`, accept: "application/vnd.github+json", "user-agent": "ZeroSweep" };
      const [userRes, emailsRes] = await Promise.all([
        fetch("https://api.github.com/user", { headers: gh }),
        fetch("https://api.github.com/user/emails", { headers: gh }),
      ]);
      if (!userRes.ok || !emailsRes.ok) return fail("github-verify");
      const user = (await userRes.json()) as { login?: string; name?: string };
      const emails = (await emailsRes.json()) as Array<{ email?: string; primary?: boolean; verified?: boolean }>;
      const primary = emails.find((e) => e.primary && e.verified && e.email) ?? emails.find((e) => e.verified && e.email);
      if (!primary?.email) return fail("github-verify");
      const result = await this.auth.githubLogin(primary.email, user.name ?? user.login ?? "", clientIp(req));
      applySessionCookie(res, result);
      return res.redirect("/");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      return fail(msg.includes("Sign-up is not open") ? "signup-closed" : "github-failed");
    }
  }

  @Public()
  @Post("login")
  async login(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(body, clientIp(req));
    applySessionCookie(res, result);
    return withoutSessionToken(result as Record<string, unknown>);
  }

  @Get("me")
  async me(@CurrentUser() user: RequestUser) { return this.auth.meProfile(user); }

  /** Harmless queue smoke test — proves the job pipeline; runs no tool. */
  @Post("queue-smoke-test")
  async queueSmokeTest(@CurrentUser() user: RequestUser) {
    const enqueued = await this.queue.enqueuePlaceholder(user.id);
    return { enqueued, note: "Placeholder job only — no security tool is executed." };
  }
}

function googleRedirectUri(): string {
  const base = (process.env.WEB_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}/api/v1/auth/google/callback`;
}

function githubRedirectUri(): string {
  const base = (process.env.WEB_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}/api/v1/auth/github/callback`;
}

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie ?? "";
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return null;
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a); const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
