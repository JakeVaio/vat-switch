import { describe, expect, it } from "vitest";
import {
  addVat,
  formatMinor,
  priceLine,
  splitInclusive,
  toMinor,
  unitDiscount,
} from "../src/index.js";

describe("toMinor", () => {
  it.each([
    ["123.45", "GBP", 12345],
    ["123.4", "GBP", 12340],
    ["123", "GBP", 12300],
    [".5", "GBP", 50],
    ["-4.20", "GBP", -420],
    ["61.725", "GBP", 6173],
    ["1.005", "GBP", 101], // 1.005 * 100 is 100.49999999999999 as a float
    ["1500", "JPY", 1500],
    ["1500.0", "JPY", 1500],
    ["1.234", "KWD", 1234],
    [19.99, "EUR", 1999],
  ])("reads %s %s", (amount, currency, expected) => {
    expect(toMinor(amount, currency)).toBe(expected);
  });

  it.each(["", ".", "abc", "£10", "1,000.00", "1e3", NaN])("throws on %s", (amount) => {
    expect(() => toMinor(amount, "GBP")).toThrow(TypeError);
  });
});

describe("splitInclusive", () => {
  it.each([
    [12000, 20, 10000],
    [61730, 20, 51442],
    [7173, 20, 5978],
    [3, 20, 3], // 2.5 rounds up
    [1190, 19, 1000],
    [11750, 17.5, 10000],
    [500, 0, 500],
    [-12000, 20, -10000],
    [0, 20, 0],
  ])("%i at %d%%", (inc, rate, ex) => {
    expect(splitInclusive(inc, rate)).toEqual({ inc, ex, vat: inc - ex });
  });

  it("agrees with a plain fraction for every price up to £100 at 20%", () => {
    for (let inc = 0; inc <= 10_000; inc += 1) {
      expect(splitInclusive(inc, 20).ex).toBe(Math.floor((inc * 5 + 3) / 6));
    }
  });

  it("stays exact on very large totals", () => {
    expect(splitInclusive(9_007_199_254_740_990, 20).ex).toBe(7_505_999_378_950_825);
  });

  it("rejects fractions of a penny and nonsense rates", () => {
    expect(() => splitInclusive(1.5, 20)).toThrow(RangeError);
    expect(() => splitInclusive(100, -1)).toThrow(RangeError);
    expect(() => splitInclusive(100, NaN)).toThrow(RangeError);
  });
});

it("addVat adds VAT to an ex-VAT price", () => {
  expect(addVat(10000, 20)).toEqual({ inc: 12000, ex: 10000, vat: 2000 });
  expect(addVat(999, 17.5)).toEqual({ inc: 1174, ex: 999, vat: 175 });
});

describe("discounts follow Shopify's per-unit rounding", () => {
  it("rounds the discount down", () => {
    expect(unitDiscount(12345, 50)).toBe(6172);
    expect(unitDiscount(9995, 12.5)).toBe(1249);
    expect(unitDiscount(1, 50)).toBe(0);
    expect(unitDiscount(1000, 150)).toBe(1000);
  });

  it("multiplies the discounted unit instead of rounding the line", () => {
    const line = priceLine({
      amount: "123.45",
      currency: "GBP",
      rate: 20,
      quantity: 10,
      discountPercent: 50,
    });
    expect(line.payable.inc).toBe(61730); // rounding the line would give 61725
    expect(line.list.inc).toBe(123450);
    expect(line.discounted).toBe(true);
  });

  it("is not discounted when the discount rounds away to nothing", () => {
    const line = priceLine({ amount: "0.01", currency: "GBP", rate: 20, discountPercent: 50 });
    expect(line.discounted).toBe(false);
  });

  it("handles stores whose prices exclude VAT", () => {
    const line = priceLine({ amount: "10.00", currency: "GBP", rate: 20, pricesIncludeVat: false });
    expect(line.payable).toEqual({ inc: 1200, ex: 1000, vat: 200 });
  });

  it.each([-1, 1.5, NaN])("rejects a quantity of %s", (quantity) => {
    expect(() => priceLine({ amount: "1", currency: "GBP", rate: 20, quantity })).toThrow(RangeError);
  });
});

it("formats by currency and locale", () => {
  expect(formatMinor(12345, "GBP")).toBe("£123.45");
  expect(formatMinor(1500, "JPY", "en-US")).toBe("¥1,500");
  expect(formatMinor(123456, "EUR", "de-DE")).toMatch(/^1\.234,56\s€$/);
});
