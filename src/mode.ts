export type VatMode = "inc" | "ex";

export const DEFAULT_COOKIE_NAME = "vat-mode";

/** Reads a stored choice. Anything unexpected is undefined, so the default applies. */
export function parseVatMode(value: string | null | undefined): VatMode | undefined {
  return value === "inc" || value === "ex" ? value : undefined;
}
