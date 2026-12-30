export interface VatSplit {
    /** Price including VAT, in minor units. */
    inc: number;
    /** Price excluding VAT, in minor units. */
    ex: number;
    /** The VAT itself. Always exactly `inc - ex`. */
    vat: number;
}
/** Decimal places a currency uses: 2 for GBP, 0 for JPY, 3 for KWD. */
export declare function currencyDigits(currency: string): number;
/**
 * "123.45" becomes 12345. Reads the decimal digits directly instead of going
 * through a float. Throws on anything that is not a plain decimal number,
 * because showing a broken price as 0.00 is worse than an error.
 */
export declare function toMinor(amount: string | number, currency: string): number;
export declare function formatMinor(minor: number, currency: string, locale?: string): string;
/** Splits a VAT-inclusive amount. VAT is the remainder, so the parts always add up. */
export declare function splitInclusive(inc: number, rate: number): VatSplit;
/** Adds VAT to an amount that excludes it. */
export declare function addVat(ex: number, rate: number): VatSplit;
/**
 * The discount on ONE unit, rounded down to the minor unit. This is how Shopify
 * applies an automatic percentage discount: work it out per unit, round the
 * discount down, then multiply by the quantity. Rounding the whole line instead
 * is a few pence out on larger quantities.
 */
export declare function unitDiscount(unit: number, percent: number): number;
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
export declare function priceLine({ amount, currency, rate, pricesIncludeVat, quantity, discountPercent, }: PriceInput): LinePrice;
