import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { savePaymentAttempt } from "@/lib/payment-state";
import { notifyCustomerOfOrderEvent } from "@/lib/notifications";

type RazorpayWebhook = { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string; status?: string; method?: string; error_code?: string | null; error_description?: string | null } }; order?: { entity?: { id?: string; amount_paid?: number; currency?: string } } } };

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  if (rawBody.length > 1_000_000) return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 });
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret || webhookSecret.startsWith("replace-")) return NextResponse.json({ error: "Webhook secret is not configured." }, { status: 503 });
  if (!verifyWebhookSignature(rawBody, signature, webhookSecret)) return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  let payload: RazorpayWebhook;
  try { payload = JSON.parse(rawBody) as RazorpayWebhook; }
  catch { return NextResponse.json({ error: "Invalid webhook JSON." }, { status: 400 }); }

  const eventId = request.headers.get("x-razorpay-event-id") || createHash("sha256").update(rawBody).digest("hex");
  const eventType = payload.event ?? "unknown";
  try { await db.webhookEvent.create({ data: { eventId, eventType } }); }
  catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return NextResponse.json({ received: true, duplicate: true });
    console.error("Could not record Razorpay webhook event", error);
    return NextResponse.json({ error: "Could not record webhook event." }, { status: 500 });
  }

  const payment = payload.payload?.payment?.entity;
  const providerOrderId = payment?.order_id ?? payload.payload?.order?.entity?.id;
  if (!providerOrderId) return NextResponse.json({ received: true });
  const order = await db.order.findUnique({ where: { razorpayOrderId: providerOrderId } });
  if (!order) return NextResponse.json({ received: true });

  try {
    if ((eventType === "payment.captured" || eventType === "order.paid") && payment?.id) {
      await savePaymentAttempt({ orderId: order.id, providerOrderId, providerPaymentId: payment.id, status: "CAPTURED", amount: ((payment.amount ?? Math.round(Number(order.total) * 100)) / 100).toFixed(2), currency: payment.currency ?? "INR", method: payment.method });
    } else if (eventType === "payment.authorized" && payment?.id) {
      await savePaymentAttempt({ orderId: order.id, providerOrderId, providerPaymentId: payment.id, status: "AUTHORIZED", amount: ((payment.amount ?? Math.round(Number(order.total) * 100)) / 100).toFixed(2), currency: payment.currency ?? "INR", method: payment.method });
    } else if (eventType === "payment.failed" && payment?.id) {
      await savePaymentAttempt({ orderId: order.id, providerOrderId, providerPaymentId: payment.id, status: "FAILED", amount: ((payment.amount ?? Math.round(Number(order.total) * 100)) / 100).toFixed(2), currency: payment.currency ?? "INR", method: payment.method, errorCode: payment.error_code, errorDescription: payment.error_description });
    } else if (eventType === "order.paid") {
      await db.$transaction(async (tx) => {
        await tx.payment.updateMany({ where: { orderId: order.id, status: { in: ["PENDING", "AUTHORIZED"] } }, data: { status: "CAPTURED" } });
        const changed = await tx.order.updateMany({ where: { id: order.id, status: "PENDING_PAYMENT" }, data: { status: "CONFIRMED", paymentStatus: "CAPTURED" } });
        if (changed.count) await tx.orderStatusHistory.create({ data: { orderId: order.id, previousStatus: "PENDING_PAYMENT", newStatus: "CONFIRMED", updatedBy: "RAZORPAY", remarks: "Razorpay order paid webhook." } });
      });
      const paidOrder = await db.order.findUnique({ where: { id: order.id }, select: { id: true, userId: true, customerEmail: true, customerPhone: true, orderNumber: true, status: true } });
      if (paidOrder?.userId && paidOrder.status === "CONFIRMED") {
        await notifyCustomerOfOrderEvent({ eventKey: `${paidOrder.id}:CONFIRMED`, userId: paidOrder.userId, orderId: paidOrder.id, email: paidOrder.customerEmail, phone: paidOrder.customerPhone, title: `Payment confirmed · ${paidOrder.orderNumber}`, body: `Your payment is confirmed and your order ${paidOrder.orderNumber} is now being prepared.` });
      }
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Razorpay webhook processing failed", error);
    // Remove the dedupe marker so Razorpay's retry can process this event.
    await db.webhookEvent.delete({ where: { eventId } }).catch(() => undefined);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
