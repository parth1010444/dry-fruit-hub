import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { OAuth2Client } from "google-auth-library";

const stateCookie = "dfh_google_state";
function safeNext(value: string | null) { return value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : "/account"; }

export async function GET(request: NextRequest) {
  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  const redirectUri = process.env.AUTH_GOOGLE_REDIRECT_URI;
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (!clientId || !clientSecret || !redirectUri) {
    const target = new URL("/account", request.url);
    target.searchParams.set("next", next);
    target.searchParams.set("error", "google_not_configured");
    return NextResponse.redirect(target);
  }
  const state = randomBytes(32).toString("hex");
  (await cookies()).set(stateCookie, `${state}|${next}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  const client = new OAuth2Client(clientId, clientSecret, redirectUri);
  const target = client.generateAuthUrl({ access_type: "online", prompt: "select_account", response_type: "code", scope: ["openid", "email", "profile"], state });
  return NextResponse.redirect(target);
}
