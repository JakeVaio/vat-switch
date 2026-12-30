import { splitInclusive, toMinor } from "./money.js";
export function lineAmounts(line, mode, rate) {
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
export function cartSummary(cart, { mode, rate }) {
    const lines = cart.lines.nodes;
    const { amount, currencyCode: currency } = cart.cost.totalAmount;
    const total = toMinor(amount, currency);
    let listInc = 0;
    let listEx = 0;
    let payInc = 0;
    let payEx = 0;
    const payIncByRate = new Map();
    const titles = new Set();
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
                if (name)
                    titles.add(name);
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
        discountTitle: titles.size === 1 ? [...titles][0] : null,
    };
}
// Shares an order discount between the VAT rates in the cart, in proportion to
// what each rate's lines cost, and returns the ex-VAT value of the whole.
function spreadExVat(discountInc, payIncByRate, payInc) {
    if (discountInc === 0)
        return 0;
    let remaining = discountInc;
    let remainingPay = payInc;
    let ex = 0;
    for (const [rate, pay] of payIncByRate) {
        if (remainingPay <= 0)
            break;
        const share = pay === remainingPay ? remaining : Math.round((remaining * pay) / remainingPay);
        ex += splitInclusive(share, rate).ex;
        remaining -= share;
        remainingPay -= pay;
    }
    return ex;
}
