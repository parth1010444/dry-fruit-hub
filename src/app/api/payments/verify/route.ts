import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { razorpayClient, razorpayCredentials, verifyCheckoutSignature } from "@/lib/razorpay";
import { savePaymentAttempt } from "@/lib/payment-state";

const schema = z.object({ orderId: z.string().min(1), razorpay_order_id: z.string().startsWith("order_"), razorpay_payment_id: z.string().startsWith("pay_"), razorpay_signature: z.string().regex(/^[a-f\d]{64}$/i) });

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Payment response is incomplete." }, { status: 400 });
  const order = await db.order.findUnique({ where: { id: parsed.data.orderId } });
  if (!order || !order.razorpayOrderId || order.razorpayOrderId !== parsed.data.razorpay_order_id) return NextResponse.json({ error: "Payment order could not be matched." }, { status: 404 });
  let credentials;
  try { credentials = razorpayCredentials(); }
  catch { return NextResponse.json({ error: "Payment verification is unavailable." }, { status: 503 }); }
  if (!verifyCheckoutSignature(order.razorpayOrderId, parsed.data.razorpay_payment_id, parsed.data.razorpay_signature, credentials.keySecret)) return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });

  try {
    const payment = await razorpayClient().payments.fetch(parsed.data.razorpay_payment_id);
    const expectedAmount = Math.round(Number(order.total) * 100);
    if (payment.order_id !== order.razorpayOrderId || payment.amount !== expectedAmount || payment.currency !== "INR") return NextResponse.json({ error: "Payment amount or order does not match." }, { status: 400 });
    if (payment.status === "failed") {
      await savePaymentAttempt({ orderId: order.id, providerOrderId: order.razorpayOrderId, providerPaymentId: payment.id, status: "FAILED", amount: (payment.amount / 100).toFixed(2), currency: payment.currency, errorCode: payment.error_code, errorDescription: payment.error_description });
      return NextResponse.json({ error: "The payment did not complete. You can retry from your bag." }, { status: 402 });
    }
    if (payment.status !== "captured" && payment.status !== "authorized") return NextResponse.json({ error: "Payment is still processing. Check back shortly." }, { status: 409 });
    const status = payment.status === "captured" ? "CAPTURED" : "AUTHORIZED";
    await savePaymentAttempt({ orderId: order.id, providerOrderId: order.razorpayOrderId, providerPaymentId: payment.id, status, amount: (payment.amount / 100).toFixed(2), currency: payment.currency, method: payment.method });
    return NextResponse.json({ verified: true, orderNumber: order.orderNumber, paymentStatus: status });
  } catch (error) {
    console.error("Razorpay payment verification failed", error);
    return NextResponse.json({ error: "Payment verification is still pending. Your order will update when Razorpay confirms it." }, { status: 503 });
  }
}
