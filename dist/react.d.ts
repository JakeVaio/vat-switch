import { type ComponentPropsWithoutRef, type ReactNode } from "react";
import { type CartLike, type CartLineLike } from "./cart.js";
import { type VatMode } from "./mode.js";
import { type PriceInput } from "./money.js";
interface VatContextValue {
    mode: VatMode;
    setMode: (mode: VatMode) => void;
    /** The label for the current mode, for example "ex. VAT". */
    label: string;
    rate: number;
    locale: string;
    pricesIncludeVat: boolean;
}
export interface VatProviderProps {
    children: ReactNode;
    /** VAT rate as a percentage. Default 20. */
    rate?: number;
    /** Used to format prices. Default "en-GB". */
    locale?: string;
    /** Whether the prices you pass in already include VAT. Default true. */
    pricesIncludeVat?: boolean;
    /** What a new visitor sees. Default "inc". */
    defaultMode?: VatMode;
    /**
     * The visitor's saved choice, read from the cookie on the server. Pass it
     * and the first paint is right. Leave it out on static pages and the saved
     * choice is applied just after the page loads.
     */
    initialMode?: VatMode;
    /** The cookie that remembers the choice, or false to not remember it. */
    cookieName?: string | false;
    labels?: Record<VatMode, string>;
}
export declare function VatProvider({ children, rate, locale, pricesIncludeVat, defaultMode, initialMode, cookieName, labels, }: VatProviderProps): import("react").JSX.Element;
export declare function useVat(): VatContextValue;
export interface VatSwitchProps extends Omit<ComponentPropsWithoutRef<"button">, "onClick" | "role" | "type"> {
    /** The visible text. Default "Show prices with VAT". */
    children?: ReactNode;
}
/** On means prices include VAT. A real button, so keyboards and screen readers work. */
export declare function VatSwitch({ children, className, ...props }: VatSwitchProps): import("react").JSX.Element;
export type UsePriceInput = Omit<PriceInput, "rate" | "pricesIncludeVat"> & {
    /** Overrides the provider's rate, for example 0 for zero-rated goods. */
    rate?: number;
};
/** Formatted prices in the visitor's chosen mode, for your own markup. */
export declare function usePrice(input: UsePriceInput): {
    price: string;
    listPrice: string;
    discounted: boolean;
    label: string;
};
export interface PriceProps extends UsePriceInput {
    className?: string;
    /** Show "inc. VAT" or "ex. VAT" after the price. Default true. */
    showLabel?: boolean;
    /** Read out before the crossed-out price by screen readers. Default "Was". */
    wasLabel?: string;
}
export declare function Price({ className, showLabel, wasLabel, ...input }: PriceProps): import("react").JSX.Element;
/** Cart summary rows in the visitor's chosen mode, in minor units, plus a formatter. */
export declare function useCartSummary<Line extends CartLineLike>(cart: CartLike<Line>, rate?: number | ((line: Line) => number)): {
    currency: string;
    mode: VatMode;
    list: number;
    lineDiscount: number;
    orderDiscount: number;
    subtotal: number;
    otherCharges: number;
    vat: number;
    total: number;
    discountTitle: string | null;
    format: (minor: number) => string;
};
export {};
