import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { razorpayClient, razorpayCredentials } from "@/lib/razorpay";
import { getCustomer } from "@/lib/customer-auth";
import { notifyCustomerOfOrderEvent } from "@/lib/notifications";
import { calculateSubtotalPaise, hasQuantityOverLimit, isPaymentAmountValid, mergeCheckoutLines } from "@/lib/checkout-domain";

const checkoutSchema = z.object({
  idempotencyKey: z.string().uuid(),
  customer: z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254), phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.") }),
  address: z.object({ line1: z.string().trim().min(3).max(150), line2: z.string().trim().max(150).optional(), landmark: z.string().trim().max(100).optional(), city: z.string().trim().min(2).max(80), state: z.string().trim().min(2).max(80), postalCode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code."), type: z.enum(["HOME", "OFFICE", "OTHER"]) }),
  items: z.array(z.object({ variantId: z.string().min(1), quantity: z.number().int().min(1).max(20) })).min(1).max(30),
});

const paise = (value: number) => Math.round(value * 100);

export async function POST(request: NextRequest) {
  const parsed = checkoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check your contact, delivery address, and cart details.", details: parsed.error.flatten() }, { status: 400 });

  const signedInCustomer = await getCustomer();
  if (!signedInCustomer) return NextResponse.json({ error: "Sign in or create an account before checkout." }, { status: 401 });
  if (signedInCustomer.email !== parsed.data.customer.email.toLowerCase()) return NextResponse.json({ error: "Checkout email must match your signed-in account." }, { status: 403 });

  let keyId: string;
  try { ({ keyId } = razorpayCredentials()); }
  catch { return NextResponse.json({ error: "Online payment is not configured yet. Add Razorpay test keys to .env and restart the server." }, { status: 503 }); }

  const merged = mergeCheckoutLines(parsed.data.items);
  if (hasQuantityOverLimit(merged)) return NextResponse.json({ error: "You can order at most 20 of each pack size." }, { status: 400 });

  const existing = await db.order.findUnique({ where: { checkoutKey: parsed.data.idempotencyKey } });
  if (existing?.razorpayOrderId) return NextResponse.json({ orderId: existing.id, orderNumber: existing.orderNumber, amount: paise(Number(existing.total)), currency: existing.currency, razorpayOrderId: existing.razorpayOrderId, keyId });
  if (existing) return NextResponse.json({ error: "This checkout is already being prepared. Try again in a moment." }, { status: 409 });

  const ids = [...merged.keys()];
  const variants = await db.variant.findMany({ where: { id: { in: ids }, active: true, product: { active: true } }, include: { product: { select: { id: true, name: true, image: true } } } });
  if (variants.length !== ids.length) return NextResponse.json({ error: "One or more products are no longer available. Refresh your bag and try again." }, { status: 409 });
  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  for (const [id, quantity] of merged) if ((byId.get(id)?.stock ?? 0) < quantity) return NextResponse.json({ error: `${byId.get(id)?.product.name ?? "A product"} does not have enough stock for that quantity.` }, { status: 409 });

  const totalPaise = calculateSubtotalPaise([...merged].map(([variantId, quantity]) => ({ variantId, quantity })), (variantId) => Number(byId.get(variantId)!.price));
  if (!isPaymentAmountValid(totalPaise)) return NextResponse.json({ error: "The order total must be at least ₹1.00 for online payment." }, { status: 400 });
  const total = totalPaise / 100;
  const orderNumber = `SAA-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
  let order;
  try {
    order = await db.$transaction(async (tx) => {
      for (const [variantId, quantity] of merged) {
        const reserved = await tx.variant.updateMany({ where: { id: variantId, active: true, stock: { gte: quantity } }, data: { stock: { decrement: quantity } } });
        if (!reserved.count) throw new Error("STOCK_CHANGED");
      }
      const created = await tx.order.create({ data: {
        orderNumber, checkoutKey: parsed.data.idempotencyKey, userId: signedInCustomer.id,
        customerName: parsed.data.customer.name, customerEmail: parsed.data.customer.email.toLowerCase(), customerPhone: parsed.data.customer.phone,
        addressLine1: parsed.data.address.line1, addressLine2: parsed.data.address.line2 || null, landmark: parsed.data.address.landmark || null,
        city: parsed.data.address.city, state: parsed.data.address.state, postalCode: parsed.data.address.postalCode, addressType: parsed.data.address.type,
        subtotal: total.toFixed(2), total: total.toFixed(2), deliveryFee: "0.00", discount: "0.00",
        items: { create: [...merged].map(([variantId, quantity]) => { const v = byId.get(variantId)!; const unitPaise = paise(Number(v.price)); return { productId: v.product.id, variantId, productName: v.product.name, variantLabel: v.label, grams: v.grams, quantity, unitPrice: (unitPaise / 100).toFixed(2), lineTotal: ((unitPaise * quantity) / 100).toFixed(2) }; }) },
        statusHistory: { create: { previousStatus: null, newStatus: "PENDING_PAYMENT", updatedBy: "SYSTEM", remarks: "Checkout started; inventory reserved." } },
      }, include: { items: true } });
      await tx.inventoryMovement.createMany({ data: [...merged].map(([variantId, quantity]) => ({ variantId, orderId: created.id, type: "ORDER_RESERVED", delta: -quantity, reason: "Reserved for checkout payment.", updatedBy: "SYSTEM" })) });
      return created;
    });
  } catch (error) {
    if (error instanceof Error && error.message === "STOCK_CHANGED") return NextResponse.json({ error: "Stock changed while checking out. Refresh your bag and try again." }, { status: 409 });
    const duplicate = await db.order.findUnique({ where: { checkoutKey: parsed.data.idempotencyKey } }).catch(() => null);
    if (duplicate?.razorpayOrderId) return NextResponse.json({ orderId: duplicate.id, orderNumber: duplicate.orderNumber, amount: paise(Number(duplicate.total)), currency: duplicate.currency, razorpayOrderId: duplicate.razorpayOrderId, keyId });
    console.error("Checkout order creation failed", error);
    return NextResponse.json({ error: "Could not create your order. Please try again." }, { status: 500 });
  }

  try {
    const razorpayOrder = await razorpayClient().orders.create({ amount: totalPaise, currency: "INR", receipt: orderNumber, notes: { local_order_id: order.id } });
    await db.$transaction([
      db.order.update({ where: { id: order.id }, data: { razorpayOrderId: razorpayOrder.id } }),
      db.payment.create({ data: { orderId: order.id, providerOrderId: razorpayOrder.id, amount: total.toFixed(2), currency: "INR", status: "PENDING" } }),
    ]);
    await notifyCustomerOfOrderEvent({ eventKey: `${order.id}:PLACED`, userId: order.userId!, orderId: order.id, email: order.customerEmail, phone: order.customerPhone, title: `Order received · ${order.orderNumber}`, body: `We received order ${order.orderNumber}. Complete payment to confirm it; we will update you as it moves through fulfillment.` });
    return NextResponse.json({ orderId: order.id, orderNumber, amount: totalPaise, currency: "INR", razorpayOrderId: razorpayOrder.id, keyId });
  } catch (error) {
    console.error("Razorpay order creation failed", error);
    await db.$transaction(async (tx) => {
      for (const line of order.items) if (line.variantId) {
        await tx.variant.update({ where: { id: line.variantId }, data: { stock: { increment: line.quantity } } });
        await tx.inventoryMovement.create({ data: { variantId: line.variantId, orderId: order.id, type: "ORDER_RELEASED", delta: line.quantity, reason: "Razorpay order creation failed; reservation released.", updatedBy: "SYSTEM" } });
      }
      await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED", paymentStatus: "FAILED", statusHistory: { create: { previousStatus: "PENDING_PAYMENT", newStatus: "CANCELLED", updatedBy: "SYSTEM", remarks: "Payment order could not be created; reserved inventory released." } } } });
    });
    await notifyCustomerOfOrderEvent({ eventKey: `${order.id}:PAYMENT_SETUP_FAILED`, userId: order.userId!, orderId: order.id, email: order.customerEmail, phone: order.customerPhone, title: `Payment could not start · ${order.orderNumber}`, body: `We could not start payment for order ${order.orderNumber}, so it was cancelled and the reserved items were returned to stock. Please try checkout again.` });
    return NextResponse.json({ error: "The payment service could not start. Your items were returned to stock; please try again." }, { status: 502 });
  }
}
