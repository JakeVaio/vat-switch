"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cartSummary, type CartLike, type CartLineLike } from "./cart.js";
import { DEFAULT_COOKIE_NAME, parseVatMode, type VatMode } from "./mode.js";
import { formatMinor, priceLine, type PriceInput } from "./money.js";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

interface VatContextValue {
  mode: VatMode;
  setMode: (mode: VatMode) => void;
  /** The label for the current mode, for example "ex. VAT". */
  label: string;
  rate: number;
  locale: string;
  pricesIncludeVat: boolean;
}

const VatContext = createContext<VatContextValue | null>(null);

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

const DEFAULT_LABELS: Record<VatMode, string> = { inc: "inc. VAT", ex: "ex. VAT" };

function readCookie(name: string): string | undefined {
  const prefix = `${name}=`;
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

export function VatProvider({
  children,
  rate = 20,
  locale = "en-GB",
  pricesIncludeVat = true,
  defaultMode = "inc",
  initialMode,
  cookieName = DEFAULT_COOKIE_NAME,
  labels = DEFAULT_LABELS,
}: VatProviderProps) {
  const [mode, setModeState] = useState<VatMode>(initialMode ?? defaultMode);

  // Runs after hydration, so the server and browser HTML match first.
  useEffect(() => {
    if (initialMode || !cookieName) return;
    const saved = parseVatMode(readCookie(cookieName));
    if (saved) setModeState(saved);
  }, [initialMode, cookieName]);

  const setMode = useCallback(
    (next: VatMode) => {
      setModeState(next);
      if (!cookieName) return;
      const secure = window.location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `${cookieName}=${next}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
    },
    [cookieName],
  );

  const label = labels[mode];
  const value = useMemo(
    () => ({ mode, setMode, label, rate, locale, pricesIncludeVat }),
    [mode, setMode, label, rate, locale, pricesIncludeVat],
  );
  return <VatContext.Provider value={value}>{children}</VatContext.Provider>;
}

export function useVat(): VatContextValue {
  const context = useContext(VatContext);
  if (!context) throw new Error("useVat must be used inside <VatProvider>");
  return context;
}

export interface VatSwitchProps
  extends Omit<ComponentPropsWithoutRef<"button">, "onClick" | "role" | "type"> {
  /** The visible text. Default "Show prices with VAT". */
  children?: ReactNode;
}

/** On means prices include VAT. A real button, so keyboards and screen readers work. */
export function VatSwitch({
  children = "Show prices with VAT",
  className,
  ...props
}: VatSwitchProps) {
  const { mode, setMode } = useVat();
  const on = mode === "inc";
  return (
    <button
      {...props}
      type="button"
      role="switch"
      aria-checked={on}
      className={["vat-switch", className].filter(Boolean).join(" ")}
      onClick={() => setMode(on ? "ex" : "inc")}
    >
      <span className="vat-switch__track" aria-hidden="true">
        <span className="vat-switch__thumb" />
      </span>
      <span>{children}</span>
    </button>
  );
}

export type UsePriceInput = Omit<PriceInput, "rate" | "pricesIncludeVat"> & {
  /** Overrides the provider's rate, for example 0 for zero-rated goods. */
  rate?: number;
};

/** Formatted prices in the visitor's chosen mode, for your own markup. */
export function usePrice(input: UsePriceInput) {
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

export interface PriceProps extends UsePriceInput {
  className?: string;
  /** Show "inc. VAT" or "ex. VAT" after the price. Default true. */
  showLabel?: boolean;
  /** Read out before the crossed-out price by screen readers. Default "Was". */
  wasLabel?: string;
}

export function Price({ className, showLabel = true, wasLabel = "Was", ...input }: PriceProps) {
  const { price, listPrice, discounted, label } = usePrice(input);
  return (
    <span className={["vat-price", className].filter(Boolean).join(" ")}>
      {discounted ? (
        <>
          <span className="vat-price__sr">{wasLabel} </span>
          <s className="vat-price__was">{listPrice}</s>{" "}
        </>
      ) : null}
      <span className="vat-price__amount">{price}</span>
      {showLabel ? (
        <>
          {" "}
          <span className="vat-price__label">{label}</span>
        </>
      ) : null}
    </span>
  );
}

/** Cart summary rows in the visitor's chosen mode, in minor units, plus a formatter. */
export function useCartSummary<Line extends CartLineLike>(
  cart: CartLike<Line>,
  rate?: number | ((line: Line) => number),
) {
  const context = useVat();
  const summary = cartSummary(cart, { mode: context.mode, rate: rate ?? context.rate });
  return {
    ...summary,
    format: (minor: number) => formatMinor(minor, summary.currency, context.locale),
  };
}
