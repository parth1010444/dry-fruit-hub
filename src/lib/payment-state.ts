import { db } from "@/lib/db";
import { PaymentStatus } from "@prisma/client";

export async function savePaymentAttempt(input: { orderId: string; providerOrderId: string; providerPaymentId: string; status: PaymentStatus; amount: string; currency: string; method?: string | null; errorCode?: string | null; errorDescription?: string | null }) {
  await db.$transaction(async (tx) => {
    await tx.payment.upsert({
      where: { providerPaymentId: input.providerPaymentId },
      create: { orderId: input.orderId, providerOrderId: input.providerOrderId, providerPaymentId: input.providerPaymentId, status: input.status, amount: input.amount, currency: input.currency, method: input.method ?? null, errorCode: input.errorCode ?? null, errorDescription: input.errorDescription ?? null },
      update: { status: input.status, method: input.method ?? undefined, errorCode: input.errorCode ?? undefined, errorDescription: input.errorDescription ?? undefined },
    });
    const order = await tx.order.findUnique({ where: { id: input.orderId }, select: { status: true, paymentStatus: true } });
    if (!order) throw new Error("Order not found while saving payment.");
    if (input.status === "CAPTURED") {
      const changed = await tx.order.updateMany({ where: { id: input.orderId, status: "PENDING_PAYMENT" }, data: { status: "CONFIRMED", paymentStatus: "CAPTURED" } });
      if (changed.count) await tx.orderStatusHistory.create({ data: { orderId: input.orderId, previousStatus: "PENDING_PAYMENT", newStatus: "CONFIRMED", updatedBy: "RAZORPAY", remarks: "Payment captured." } });
      else if (order.status === "CONFIRMED") await tx.order.update({ where: { id: input.orderId }, data: { paymentStatus: "CAPTURED" } });
    } else if (input.status === "AUTHORIZED" && order.status === "PENDING_PAYMENT") {
      await tx.order.update({ where: { id: input.orderId }, data: { paymentStatus: "AUTHORIZED" } });
    }
  });
}
