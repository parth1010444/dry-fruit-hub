import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyCheckoutSignature, verifyWebhookSignature } from "../src/lib/razorpay";

const secret = "test-only-secret";

test("accepts a valid Razorpay checkout signature and rejects tampering", () => {
  const signature = createHmac("sha256", secret).update("order_123|pay_456").digest("hex");
  assert.equal(verifyCheckoutSignature("order_123", "pay_456", signature, secret), true);
  assert.equal(verifyCheckoutSignature("order_123", "pay_999", signature, secret), false);
  assert.equal(verifyCheckoutSignature("order_123", "pay_456", "bad-signature", secret), false);
});

test("verifies webhook signatures against the exact raw body", () => {
  const body = '{"event":"payment.captured","payload":{}}';
  const signature = createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(verifyWebhookSignature(body, signature, secret), true);
  assert.equal(verifyWebhookSignature(`${body} `, signature, secret), false);
});
