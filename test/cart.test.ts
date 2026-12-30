import { describe, expect, it } from "vitest";
import { cartSummary, type CartLineLike } from "../src/index.js";

const gbp = (minor: number) => ({ amount: (minor / 100).toFixed(2), currencyCode: "GBP" });

function line(list: number, pay = list, title?: string): CartLineLike {
  return {
    cost: { subtotalAmount: gbp(list), totalAmount: gbp(pay) },
    discountAllocations: title ? [{ title }] : [],
  };
}

function cart<L extends CartLineLike>(lines: L[], total?: number) {
  const sum = lines.reduce((t, l) => t + Math.round(Number(l.cost.totalAmount.amount) * 100), 0);
  return { cost: { totalAmount: gbp(total ?? sum) }, lines: { nodes: lines } };
}

describe("cartSummary", () => {
  it("shows inc-VAT rows", () => {
    const summary = cartSummary(cart([line(12000, 6000, "Trade"), line(1200)]), {
      mode: "inc",
      rate: 20,
    });
    expect(summary).toMatchObject({
      list: 13200,
      lineDiscount: 6000,
      subtotal: 7200,
      vat: 1200,
      total: 7200,
      discountTitle: "Trade",
    });
  });

  it("shows ex-VAT rows with the same VAT and total", () => {
    const summary = cartSummary(cart([line(12000, 6000, "Trade"), line(1200)]), {
      mode: "ex",
      rate: 20,
    });
    expect(summary).toMatchObject({
      list: 11000,
      lineDiscount: 5000,
      subtotal: 6000,
      vat: 1200,
      total: 7200,
    });
  });

  it("puts a one-penny Shopify difference in the VAT row", () => {
    const summary = cartSummary(cart([line(3333, 1667), line(4999, 2500)], 4168), {
      mode: "ex",
      rate: 20,
    });
    expect(summary).toMatchObject({ subtotal: 3472, vat: 696, total: 4168, orderDiscount: 0 });
  });

  it("does not mistake an order discount for less VAT", () => {
    const options = { mode: "ex", rate: 20 } as const;
    expect(cartSummary(cart([line(12000)], 9600), options)).toMatchObject({
      list: 10000,
      orderDiscount: 2000,
      subtotal: 8000,
      vat: 1600,
      total: 9600,
    });
  });

  it("shares an order discount between VAT rates", () => {
    const lines = [
      { ...line(12000), taxRate: 20 },
      { ...line(12000), taxRate: 0 },
    ];
    const summary = cartSummary(cart(lines, 21600), { mode: "ex", rate: (l) => l.taxRate });
    expect(summary).toMatchObject({
      list: 22000,
      orderDiscount: 2200,
      subtotal: 19800,
      vat: 1800,
      total: 21600,
    });
  });

  it("keeps extra charges out of the VAT", () => {
    expect(cartSummary(cart([line(12000)], 12500), { mode: "ex", rate: 20 })).toMatchObject({
      otherCharges: 500,
      vat: 2000,
      total: 12500,
    });
  });

  it("gives no title when discounts differ, and accepts codes", () => {
    const two = cart([line(1000, 500, "A"), line(1000, 500, "B")]);
    expect(cartSummary(two, { mode: "inc", rate: 20 }).discountTitle).toBeNull();
    const code = cart([{ ...line(1000, 500), discountAllocations: [{ code: "TRADE10" }] }]);
    expect(cartSummary(code, { mode: "inc", rate: 20 }).discountTitle).toBe("TRADE10");
  });

  it("handles an empty cart", () => {
    expect(cartSummary(cart([]), { mode: "ex", rate: 20 })).toMatchObject({ list: 0, vat: 0, total: 0 });
  });

  it("always adds up, for 5,000 random carts", () => {
    let seed = 42;
    const random = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % max;
    };
    for (let i = 0; i < 5000; i += 1) {
      const lines = Array.from({ length: 1 + random(6) }, () => {
        const list = 1 + random(50_000);
        return { ...line(list, random(list + 1)), taxRate: [0, 5, 17.5, 20][random(4)]! };
      });
      const paid = lines.reduce((t, l) => t + Math.round(Number(l.cost.totalAmount.amount) * 100), 0);
      const totals = [paid, paid + 1, Math.max(0, paid - random(paid + 1)), paid + random(2000)];
      const total = totals[random(4)]!;
      const input = cart(lines, total);
      const ex = cartSummary(input, { mode: "ex", rate: (l) => l.taxRate });
      const inc = cartSummary(input, { mode: "inc", rate: (l) => l.taxRate });
      expect(ex.subtotal + ex.otherCharges + ex.vat).toBe(total);
      expect(ex.list - ex.lineDiscount - ex.orderDiscount).toBe(ex.subtotal);
      expect(inc.vat).toBe(ex.vat);
      expect(Math.abs(inc.subtotal + inc.otherCharges - total)).toBeLessThanOrEqual(lines.length);
    }
  });
});
