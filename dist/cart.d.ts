import type { VatMode } from "./mode.js";
interface Money {
    amount: string;
    currencyCode: string;
}
/** The parts of a Shopify Storefront API cart line that the summary reads. */
export interface CartLineLike {
    cost: {
        subtotalAmount: Money;
        totalAmount: Money;
    };
    discountAllocations?: ReadonlyArray<{
        title?: string | null;
        code?: string | null;
    }>;
}
export interface CartLike<Line extends CartLineLike = CartLineLike> {
    cost: {
        totalAmount: Money;
    };
    lines: {
        nodes: readonly Line[];
    };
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
export declare function lineAmounts(line: CartLineLike, mode: VatMode, rate: number): {
    list: number;
    payable: number;
    discount: number;
};
/**
 * Summary rows for a cart whose prices include VAT.
 *
 * In "ex" mode: subtotal + otherCharges + vat === total, always.
 * The rows are the sum of the figures shown on each line, and any rounding
 * penny goes in the VAT row, so the column adds up to what Shopify charges.
 */
export declare function cartSummary<Line extends CartLineLike>(cart: CartLike<Line>, { mode, rate }: CartSummaryOptions<Line>): CartSummary;
export {};
