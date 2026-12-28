import { NextRequest, NextResponse } from "next/server";
import { processPendingNotifications } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  const secret = process.env.NOTIFICATION_CRON_SECRET;
  if (!secret || secret.length < 32) return NextResponse.json({ error: "Notification delivery is not configured." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const emailConfigured = Boolean(process.env.RESEND_API_KEY && process.env.NOTIFICATION_FROM_EMAIL);
  const smsConfigured = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && (process.env.TWILIO_FROM_NUMBER || process.env.TWILIO_MESSAGING_SERVICE_SID));
  if (!emailConfigured && !smsConfigured) return NextResponse.json({ error: "Email and SMS delivery are not configured." }, { status: 503 });
  try {
    const result = await processPendingNotifications();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Notification email processing failed", error);
    return NextResponse.json({ error: "Could not process pending emails." }, { status: 503 });
  }
}
