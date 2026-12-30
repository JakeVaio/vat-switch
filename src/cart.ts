import { splitInclusive, toMinor } from "./money.js";
import type { VatMode } from "./mode.js";

interface Money {
  amount: string;
  currencyCode: string;
}

/** The parts of a Shopify Storefront API cart line that the summary reads. */
export interface CartLineLike {
  cost: { subtotalAmount: Money; totalAmount: Money };
  discountAllocations?: ReadonlyArray<{ title?: string | null; code?: string | null }>;
}

export interface CartLike<Line extends CartLineLike = CartLineLike> {
  cost: { totalAmount: Money };
  lines: { nodes: readonly Line[] };
}

export interface CartSummaryOptions<Line extends CartLineLike = CartLineLike> {
  mode: VatMode;
  /** One rate for every line, or a function for carts that mix rates. */
  rate: number | ((line: Line) => number);
}

/** Every figure is in minor units. Pass them to formatMinor to display them. */
export interface CartSummary {
  currency: string;
  mode: VatMode;
  /** Lines before discounts, in the chosen mode. */
  list: number;
  /** Discounts on the lines, in the chosen mode. */
  lineDiscount: number;
  /** A discount on the whole order that is not in the line totals. */
  orderDiscount: number;
  /** list - lineDiscount - orderDiscount. */
  subtotal: number;
  /** Anything in the cart total that is not in the lines, such as duties. */
  otherCharges: number;
  /** VAT within the total. The same figure in both modes. */
  vat: number;
  /** Shopify's own total. Never recalculated. */
  total: number;
  /** The discount's name, if all the discounted lines share one. */
  discountTitle: string | null;
}

export function lineAmounts(line: CartLineLike, mode: VatMode, rate: number) {
  const { subtotalAmount, totalAmount } = line.cost;
  const payInc = toMinor(totalAmount.amount, totalAmount.currencyCode);
  const listInc = Math.max(toMinor(subtotalAmount.amount, subtotalAmount.currencyCode), payInc);
  const list = splitInclusive(listInc, rate)[mode];
  const payable = splitInclusive(payInc, rate)[mode];
  return { list, payable, discount: list - payable };
}

/**
 * Summary rows for a cart whose prices include VAT.
 *
 * In "ex" mode: subtotal + otherCharges + vat === total, always.
 * The rows are the sum of the figures shown on each line, and any rounding
 * penny goes in the VAT row, so the column adds up to what Shopify charges.
 */
export function cartSummary<Line extends CartLineLike>(
  cart: CartLike<Line>,
  { mode, rate }: CartSummaryOptions<Line>,
): CartSummary {
  const lines = cart.lines.nodes;
  const { amount, currencyCode: currency } = cart.cost.totalAmount;
  const total = toMinor(amount, currency);

  let listInc = 0;
  let listEx = 0;
  let payInc = 0;
  let payEx = 0;
  const payIncByRate = new Map<number, number>();
  const titles = new Set<string>();

  for (const line of lines) {
    const lineRate = typeof rate === "function" ? rate(line) : rate;
    const inc = lineAmounts(line, "inc", lineRate);
    const ex = lineAmounts(line, "ex", lineRate);
    listInc += inc.list;
    listEx += ex.list;
    payInc += inc.payable;
    payEx += ex.payable;
    payIncByRate.set(lineRate, (payIncByRate.get(lineRate) ?? 0) + inc.payable);
    if (inc.discount > 0) {
      for (const { title, code } of line.discountAllocations ?? []) {
        const name = title || code;
        if (name) titles.add(name);
      }
    }
  }

  // Shopify's total can differ from the lines by a rounding penny per line.
  // A bigger gap is real money: an order discount, or an extra charge.
  const gap = payInc - total;
  const isRounding = Math.abs(gap) <= lines.length;
  const orderDiscountInc = !isRounding && gap > 0 ? gap : 0;
  const otherCharges = !isRounding && gap < 0 ? -gap : 0;
  const orderDiscountEx = spreadExVat(orderDiscountInc, payIncByRate, payInc);

  const subtotalEx = payEx - orderDiscountEx;
  const isEx = mode === "ex";

  return {
    currency,
    mode,
    list: isEx ? listEx : listInc,
    lineDiscount: isEx ? listEx - payEx : listInc - payInc,
    orderDiscount: isEx ? orderDiscountEx : orderDiscountInc,
    subtotal: isEx ? subtotalEx : payInc - orderDiscountInc,
    otherCharges,
    vat: total - otherCharges - subtotalEx,
    total,
    discountTitle: titles.size === 1 ? [...titles][0]! : null,
  };
}

// Shares an order discount between the VAT rates in the cart, in proportion to
// what each rate's lines cost, and returns the ex-VAT value of the whole.
function spreadExVat(
  discountInc: number,
  payIncByRate: ReadonlyMap<number, number>,
  payInc: number,
): number {
  if (discountInc === 0) return 0;
  let remaining = discountInc;
  let remainingPay = payInc;
  let ex = 0;
  for (const [rate, pay] of payIncByRate) {
    if (remainingPay <= 0) break;
    const share = pay === remainingPay ? remaining : Math.round((remaining * pay) / remainingPay);
    ex += splitInclusive(share, rate).ex;
    remaining -= share;
    remainingPay -= pay;
  }
  return ex;
}
