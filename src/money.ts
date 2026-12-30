// All sums are done in whole minor units (pence, cents) so that nothing drifts.
// BigInt is used for the multiplications, so large totals stay exact too.

/** VAT rates and discounts are percentages: 20 means 20%, 17.5 means 17.5%. */
const PERCENT_SCALE = 10_000;
const HUNDRED_PERCENT = 100 * PERCENT_SCALE;

export interface VatSplit {
  /** Price including VAT, in minor units. */
  inc: number;
  /** Price excluding VAT, in minor units. */
  ex: number;
  /** The VAT itself. Always exactly `inc - ex`. */
  vat: number;
}

function scaledPercent(percent: number, name: string): bigint {
  if (!Number.isFinite(percent) || percent < 0) {
    throw new RangeError(`${name} must be a percentage of 0 or more, got ${percent}`);
  }
  return BigInt(Math.round(percent * PERCENT_SCALE));
}

function assertMinor(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Expected a whole number of minor units, got ${value}`);
  }
}

/** Divides, rounding halves away from zero. The divisor must be positive. */
function divideRounded(numerator: bigint, divisor: bigint): number {
  const negative = numerator < 0n;
  const absolute = negative ? -numerator : numerator;
  const rounded = Number((absolute * 2n + divisor) / (divisor * 2n));
  return negative && rounded !== 0 ? -rounded : rounded;
}

const digitsByCurrency = new Map<string, number>();

/** Decimal places a currency uses: 2 for GBP, 0 for JPY, 3 for KWD. */
export function currencyDigits(currency: string): number {
  let digits = digitsByCurrency.get(currency);
  if (digits === undefined) {
    digits =
      new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? 2;
    digitsByCurrency.set(currency, digits);
  }
  return digits;
}

/**
 * "123.45" becomes 12345. Reads the decimal digits directly instead of going
 * through a float. Throws on anything that is not a plain decimal number,
 * because showing a broken price as 0.00 is worse than an error.
 */
export function toMinor(amount: string | number, currency: string): number {
  const text = String(amount).trim();
  const match = /^(-?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (!match || !(match[2] || match[3])) {
    throw new TypeError(`Not a decimal amount: "${text}"`);
  }
  const [, sign, whole = "", fraction = ""] = match;
  const digits = currencyDigits(currency);
  const scale = 10n ** BigInt(fraction.length);
  const value = BigInt(`${whole}${fraction}` || "0") * 10n ** BigInt(digits);
  return divideRounded(sign ? -value : value, scale);
}

export function formatMinor(minor: number, currency: string, locale = "en-GB"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(
    minor / 10 ** currencyDigits(currency),
  );
}

/** Splits a VAT-inclusive amount. VAT is the remainder, so the parts always add up. */
export function splitInclusive(inc: number, rate: number): VatSplit {
  assertMinor(inc);
  const scaled = scaledPercent(rate, "rate");
  const ex = divideRounded(
    BigInt(inc) * BigInt(HUNDRED_PERCENT),
    BigInt(HUNDRED_PERCENT) + scaled,
  );
  return { inc, ex, vat: inc - ex };
}

/** Adds VAT to an amount that excludes it. */
export function addVat(ex: number, rate: number): VatSplit {
  assertMinor(ex);
  const vat = divideRounded(BigInt(ex) * scaledPercent(rate, "rate"), BigInt(HUNDRED_PERCENT));
  return { inc: ex + vat, ex, vat };
}

/**
 * The discount on ONE unit, rounded down to the minor unit. This is how Shopify
 * applies an automatic percentage discount: work it out per unit, round the
 * discount down, then multiply by the quantity. Rounding the whole line instead
 * is a few pence out on larger quantities.
 */
export function unitDiscount(unit: number, percent: number): number {
  assertMinor(unit);
  if (unit <= 0) return 0;
  const discount = Number(
    (BigInt(unit) * scaledPercent(percent, "discountPercent")) / BigInt(HUNDRED_PERCENT),
  );
  return Math.min(discount, unit);
}

export interface PriceInput {
  /** The price of one unit, as Shopify returns it, for example "123.45". */
  amount: string | number;
  currency: string;
  /** VAT rate as a percentage. */
  rate: number;
  /** Whether `amount` already includes VAT. Default true. */
  pricesIncludeVat?: boolean;
  quantity?: number;
  /** Percentage off each unit, for trade or member pricing. */
  discountPercent?: number;
}

export interface LinePrice {
  /** Before any discount. */
  list: VatSplit;
  /** What the customer pays. */
  payable: VatSplit;
  /** True only if the price really is lower. A tiny discount can round away. */
  discounted: boolean;
}

export function priceLine({
  amount,
  currency,
  rate,
  pricesIncludeVat = true,
  quantity = 1,
  discountPercent = 0,
}: PriceInput): LinePrice {
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new RangeError(`quantity must be a whole number of 0 or more, got ${quantity}`);
  }
  const unit = toMinor(amount, currency);
  const off = unitDiscount(unit, discountPercent);
  const split = pricesIncludeVat ? splitInclusive : addVat;
  return {
    list: split(unit * quantity, rate),
    payable: split((unit - off) * quantity, rate),
    discounted: off > 0 && quantity > 0,
  };
}
