export type VatMode = "inc" | "ex";
export declare const DEFAULT_COOKIE_NAME = "vat-mode";
/** Reads a stored choice. Anything unexpected is undefined, so the default applies. */
export declare function parseVatMode(value: string | null | undefined): VatMode | undefined;
