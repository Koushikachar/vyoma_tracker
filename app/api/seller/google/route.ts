import { NextRequest, NextResponse } from "next/server";
import { googleAuthorizeUrl, googleEnabled, siteUrl, VERIFIER_COOKIE } from "@/lib/seller/google";
// Step 1: send the seller to Google via Supabase Auth. The PKCE verifier stays server-side in an httpOnly cookie.
export async function GET(req: NextRequest) {
  if (!googleEnabled()) return NextResponse.redirect(new URL("/seller/login?error=google_off", siteUrl(req.nextUrl.origin)));
  const { url, verifier } = googleAuthorizeUrl(req.nextUrl.origin);
  const res = NextResponse.redirect(url);
  res.cookies.set(VERIFIER_COOKIE, verifier, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/seller/google", maxAge: 600 });
  return res;
}
