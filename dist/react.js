"use client";
import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, } from "react";
import { cartSummary } from "./cart.js";
import { DEFAULT_COOKIE_NAME, parseVatMode } from "./mode.js";
import { formatMinor, priceLine } from "./money.js";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const VatContext = createContext(null);
const DEFAULT_LABELS = { inc: "inc. VAT", ex: "ex. VAT" };
function readCookie(name) {
    const prefix = `${name}=`;
    return document.cookie
        .split("; ")
        .find((part) => part.startsWith(prefix))
        ?.slice(prefix.length);
}
export function VatProvider({ children, rate = 20, locale = "en-GB", pricesIncludeVat = true, defaultMode = "inc", initialMode, cookieName = DEFAULT_COOKIE_NAME, labels = DEFAULT_LABELS, }) {
    const [mode, setModeState] = useState(initialMode ?? defaultMode);
    // Runs after hydration, so the server and browser HTML match first.
    useEffect(() => {
        if (initialMode || !cookieName)
            return;
        const saved = parseVatMode(readCookie(cookieName));
        if (saved)
            setModeState(saved);
    }, [initialMode, cookieName]);
    const setMode = useCallback((next) => {
        setModeState(next);
        if (!cookieName)
            return;
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${cookieName}=${next}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
    }, [cookieName]);
    const label = labels[mode];
    const value = useMemo(() => ({ mode, setMode, label, rate, locale, pricesIncludeVat }), [mode, setMode, label, rate, locale, pricesIncludeVat]);
    return _jsx(VatContext.Provider, { value: value, children: children });
}
export function useVat() {
    const context = useContext(VatContext);
    if (!context)
        throw new Error("useVat must be used inside <VatProvider>");
    return context;
}
/** On means prices include VAT. A real button, so keyboards and screen readers work. */
export function VatSwitch({ children = "Show prices with VAT", className, ...props }) {
    const { mode, setMode } = useVat();
    const on = mode === "inc";
    return (_jsxs("button", { ...props, type: "button", role: "switch", "aria-checked": on, className: ["vat-switch", className].filter(Boolean).join(" "), onClick: () => setMode(on ? "ex" : "inc"), children: [_jsx("span", { className: "vat-switch__track", "aria-hidden": "true", children: _jsx("span", { className: "vat-switch__thumb" }) }), _jsx("span", { children: children })] }));
}
/** Formatted prices in the visitor's chosen mode, for your own markup. */
export function usePrice(input) {
    const { mode, label, locale, rate, pricesIncludeVat } = useVat();
    const line = priceLine({ pricesIncludeVat, ...input, rate: input.rate ?? rate });
    return {
        price: formatMinor(line.payable[mode], input.currency, locale),
        listPrice: formatMinor(line.list[mode], input.currency, locale),
        // Compared in the mode on screen, so the same figure is never crossed out.
        discounted: line.payable[mode] < line.list[mode],
        label,
    };
}
export function Price({ className, showLabel = true, wasLabel = "Was", ...input }) {
    const { price, listPrice, discounted, label } = usePrice(input);
    return (_jsxs("span", { className: ["vat-price", className].filter(Boolean).join(" "), children: [discounted ? (_jsxs(_Fragment, { children: [_jsxs("span", { className: "vat-price__sr", children: [wasLabel, " "] }), _jsx("s", { className: "vat-price__was", children: listPrice }), " "] })) : null, _jsx("span", { className: "vat-price__amount", children: price }), showLabel ? (_jsxs(_Fragment, { children: [" ", _jsx("span", { className: "vat-price__label", children: label })] })) : null] }));
}
/** Cart summary rows in the visitor's chosen mode, in minor units, plus a formatter. */
export function useCartSummary(cart, rate) {
    const context = useVat();
    const summary = cartSummary(cart, { mode: context.mode, rate: rate ?? context.rate });
    return {
        ...summary,
        format: (minor) => formatMinor(minor, summary.currency, context.locale),
    };
}
