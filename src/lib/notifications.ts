import { db } from "@/lib/db";

type OrderNotice = {
  eventKey: string;
  userId: string;
  orderId: string;
  email: string;
  phone: string;
  title: string;
  body: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

export async function notifyCustomerOfOrderEvent(notice: OrderNotice) {
  if (!notice.userId) return;
  let notification;
  try {
    notification = await db.notification.create({ data: { eventKey: notice.eventKey, userId: notice.userId, orderId: notice.orderId, title: notice.title, body: notice.body } });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return;
    console.error("Could not create customer notification", error);
    return;
  }
  await Promise.all([
    deliverNotificationEmail(notification.id, notice.email).catch((error) => console.error("Could not deliver customer notification email", error)),
    deliverNotificationSms(notification.id, notice.phone).catch((error) => console.error("Could not deliver customer notification SMS", error)),
  ]);
}

export async function deliverNotificationEmail(notificationId: string, recipient?: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFICATION_FROM_EMAIL;
  if (!apiKey || !from) return false;
  const notification = await db.notification.findUnique({ where: { id: notificationId }, include: { user: { select: { email: true } } } });
  if (!notification || notification.emailStatus === "SENT") return notification?.emailStatus === "SENT";
  if (notification.emailStatus !== "PENDING") return false;
  const claim = await db.notification.updateMany({ where: { id: notificationId, emailStatus: "PENDING" }, data: { emailStatus: "SENDING", emailAttemptedAt: new Date() } });
  if (!claim.count) return false;
  const to = recipient ?? notification.user.email;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject: notification.title,
        text: `${notification.body}\n\nSaanjh Dry Fruit Hub`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#193b2b"><h1 style="font-size:24px">${escapeHtml(notification.title)}</h1><p style="font-size:15px;line-height:1.6">${escapeHtml(notification.body)}</p><p style="font-size:12px;color:#68756d">Saanjh Dry Fruit Hub</p></div>`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 450);
      await db.notification.update({ where: { id: notificationId }, data: { emailStatus: "PENDING", emailError: `Resend ${response.status}: ${detail}` } });
      return false;
    }
    await db.notification.update({ where: { id: notificationId }, data: { emailStatus: "SENT", emailSentAt: new Date(), emailError: null } });
    return true;
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(0, 450) : "Email delivery failed.";
    await db.notification.update({ where: { id: notificationId }, data: { emailStatus: "PENDING", emailError: detail } }).catch(() => undefined);
    return false;
  }
}

export async function deliverNotificationSms(notificationId: string, recipient?: string) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
  if (!accountSid || !authToken || (!from && !messagingServiceSid)) return false;
  const notification = await db.notification.findUnique({ where: { id: notificationId }, include: { order: { select: { customerPhone: true } } } });
  if (!notification || notification.smsStatus === "SENT") return notification?.smsStatus === "SENT";
  if (notification.smsStatus !== "PENDING") return false;
  const claim = await db.notification.updateMany({ where: { id: notificationId, smsStatus: "PENDING" }, data: { smsStatus: "SENDING", smsAttemptedAt: new Date() } });
  if (!claim.count) return false;
  const phone = recipient ?? notification.order?.customerPhone ?? "";
  const digits = phone.replace(/\D/g, "");
  const to = digits.length === 10 ? `+91${digits}` : digits.length === 12 && digits.startsWith("91") ? `+${digits}` : null;
  if (!to) {
    await db.notification.update({ where: { id: notificationId }, data: { smsStatus: "FAILED", smsError: "Customer phone number is not a valid Indian mobile number." } });
    return false;
  }
  const parameters = new URLSearchParams({ To: to, Body: `Saanjh: ${notification.title}\n${notification.body}` });
  if (messagingServiceSid) parameters.set("MessagingServiceSid", messagingServiceSid);
  else parameters.set("From", from!);
  try {
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: parameters,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 450);
      await db.notification.update({ where: { id: notificationId }, data: { smsStatus: "PENDING", smsError: `Twilio ${response.status}: ${detail}` } });
      return false;
    }
    await db.notification.update({ where: { id: notificationId }, data: { smsStatus: "SENT", smsSentAt: new Date(), smsError: null } });
    return true;
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(0, 450) : "SMS delivery failed.";
    await db.notification.update({ where: { id: notificationId }, data: { smsStatus: "PENDING", smsError: detail } }).catch(() => undefined);
    return false;
  }
}

export async function processPendingNotifications(limit = 50) {
  const staleBefore = new Date(Date.now() - 15 * 60 * 1000);
  await Promise.all([
    db.notification.updateMany({ where: { emailStatus: "SENDING", emailAttemptedAt: { lt: staleBefore } }, data: { emailStatus: "PENDING" } }),
    db.notification.updateMany({ where: { smsStatus: "SENDING", smsAttemptedAt: { lt: staleBefore } }, data: { smsStatus: "PENDING" } }),
  ]);
  const pending = await db.notification.findMany({ where: { OR: [{ emailStatus: "PENDING" }, { smsStatus: "PENDING" }] }, select: { id: true }, orderBy: { createdAt: "asc" }, take: limit });
  let emailsSent = 0;
  let smsSent = 0;
  for (const item of pending) {
    const [emailSent, textSent] = await Promise.all([deliverNotificationEmail(item.id), deliverNotificationSms(item.id)]);
    if (emailSent) emailsSent += 1;
    if (textSent) smsSent += 1;
  }
  return { attempted: pending.length, emailsSent, smsSent };
}
