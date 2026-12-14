import { NextRequest, NextResponse } from "next/server";

/**
 * Records the cookie-consent choice in an HttpOnly cookie
 * (zs_consent, one year, SameSite=Lax, Secure in production).
 * The banner remembers the choice in localStorage; this cookie is
 * the server-side record, set here so it can carry HttpOnly.
 */
export async function POST(req: NextRequest) {
  let choice = "";
  try {
    const body = (await req.json()) as { choice?: unknown };
    if (body.choice === "accepted" || body.choice === "declined") choice = body.choice;
  } catch {
    // fall through to the 400 below
  }
  if (!choice) return NextResponse.json({ error: "choice required" }, { status: 400 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set("zs_consent", choice, {
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });
  return res;
}
