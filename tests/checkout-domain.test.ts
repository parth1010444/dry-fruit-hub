import test from "node:test";
import assert from "node:assert/strict";
import { calculateSubtotalPaise, hasQuantityOverLimit, isPaymentAmountValid, mergeCheckoutLines } from "../src/lib/checkout-domain";

test("merges repeated pack sizes before checkout", () => {
  const merged = mergeCheckoutLines([{ variantId: "almond-100g", quantity: 2 }, { variantId: "walnut-250g", quantity: 1 }, { variantId: "almond-100g", quantity: 3 }]);
  assert.deepEqual([...merged], [["almond-100g", 5], ["walnut-250g", 1]]);
});

test("enforces the per-pack checkout limit after merging", () => {
  assert.equal(hasQuantityOverLimit(mergeCheckoutLines([{ variantId: "pista-500g", quantity: 12 }, { variantId: "pista-500g", quantity: 9 }])), true);
  assert.equal(hasQuantityOverLimit(mergeCheckoutLines([{ variantId: "pista-500g", quantity: 20 }])), false);
});

test("calculates server totals as integer paise", () => {
  const total = calculateSubtotalPaise([{ variantId: "almond-100g", quantity: 3 }, { variantId: "dates-250g", quantity: 2 }], (variantId) => variantId === "almond-100g" ? 123.45 : 275);
  assert.equal(total, 92035);
});

test("enforces Razorpay's one-rupee payment minimum", () => {
  assert.equal(isPaymentAmountValid(99), false);
  assert.equal(isPaymentAmountValid(100), true);
  assert.equal(isPaymentAmountValid(100.5), false);
});
