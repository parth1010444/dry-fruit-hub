import Razorpay from "razorpay";
import { createHmac, timingSafeEqual } from "node:crypto";

export function razorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret || keyId.includes("replace_me") || keySecret.startsWith("replace-")) {
    throw new Error("Razorpay test credentials are not configured.");
  }
  return { keyId, keySecret };
}

export function razorpayClient() {
  const { keyId, keySecret } = razorpayCredentials();
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function signatureMatches(expected: Buffer, suppliedHex: string) {
  if (!/^[a-f\d]{64}$/i.test(suppliedHex)) return false;
  const supplied = Buffer.from(suppliedHex, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest();
  return signatureMatches(expected, signature);
}

export function verifyWebhookSignature(rawBody: string, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  return signatureMatches(expected, signature);
}
