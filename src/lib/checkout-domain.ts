export type CheckoutLine = { variantId: string; quantity: number };

export function mergeCheckoutLines(lines: CheckoutLine[]) {
  const merged = new Map<string, number>();
  for (const line of lines) merged.set(line.variantId, (merged.get(line.variantId) ?? 0) + line.quantity);
  return merged;
}

export function hasQuantityOverLimit(lines: Map<string, number>, limit = 20) {
  return [...lines.values()].some((quantity) => quantity > limit);
}

export function calculateSubtotalPaise(lines: CheckoutLine[], getUnitPrice: (variantId: string) => number) {
  return lines.reduce((sum, line) => sum + Math.round(getUnitPrice(line.variantId) * 100) * line.quantity, 0);
}

export function isPaymentAmountValid(amountPaise: number, minimumPaise = 100) {
  return Number.isInteger(amountPaise) && amountPaise >= minimumPaise;
}
