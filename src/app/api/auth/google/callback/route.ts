import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { OAuth2Client } from "google-auth-library";
import { db } from "@/lib/db";
import { createCustomerSession } from "@/lib/customer-auth";

const stateCookie = "dfh_google_state";
const safeNext = (value: string) => value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : "/account";

function redirectWithError(request: NextRequest, next: string, reason: string) {
  const target = new URL("/account", request.url);
  target.searchParams.set("next", safeNext(next));
  target.searchParams.set("error", reason);
  return NextResponse.redirect(target);
}

export async function GET(request: NextRequest) {
  const jar = await cookies();
  const savedState = jar.get(stateCookie)?.value ?? "";
  jar.delete(stateCookie);
  const [expectedState, next = "/account"] = savedState.split("|");
  const params = request.nextUrl.searchParams;
  if (params.has("error")) return redirectWithError(request, next, "google_cancelled");
  const code = params.get("code");
  if (!code || !expectedState || params.get("state") !== expectedState) return redirectWithError(request, next, "google_state_invalid");

  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  const redirectUri = process.env.AUTH_GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri || !process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) return redirectWithError(request, next, "google_not_configured");
  try {
    const client = new OAuth2Client(clientId, clientSecret, redirectUri);
    const { tokens } = await client.getToken(code);
    if (!tokens.id_token) return redirectWithError(request, next, "google_profile_missing");
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
    const profile = ticket.getPayload();
    const email = profile?.email?.toLowerCase();
    if (!profile?.sub || !email || profile.email_verified !== true) return redirectWithError(request, next, "google_email_unverified");

    let user = await db.user.findUnique({ where: { email } });
    if (user && user.role !== "CUSTOMER") return redirectWithError(request, next, "google_account_unavailable");
    if (!user) {
      try {
        user = await db.user.create({ data: { email, name: profile.name?.trim() || email.split("@")[0], role: "CUSTOMER" } });
      } catch (error) {
        if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "P2002") throw error;
        user = await db.user.findUnique({ where: { email } });
        if (!user || user.role !== "CUSTOMER") return redirectWithError(request, next, "google_account_unavailable");
      }
    }
    await createCustomerSession(user.id);
    return NextResponse.redirect(new URL(safeNext(next), request.url));
  } catch (error) {
    console.error("Google account sign-in failed", error);
    return redirectWithError(request, next, "google_signin_failed");
  }
}
