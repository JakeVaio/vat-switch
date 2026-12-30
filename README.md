# vat-switch

A switch that shows every price on your shop with or without VAT, for React and Next.js storefronts. It remembers each visitor's choice, and the basket always adds up to the penny.

![The same shop with VAT on and off. Every price changes and the total to pay stays the same.](docs/vat-switch.png)

## Which one do I need?

| Your store | Use |
| --- | --- |
| Is a **headless** site built with React, such as Next.js or Hydrogen. It has its own code and hosting | **This one** |
| Runs on a **Shopify theme**, such as Dawn or Horizon, or one from the Theme Store. You edit it under Online Store, Themes | [shopify-theme-vat-switch](https://github.com/JakeVaio/shopify-theme-vat-switch) |

Not sure? If you change how your shop looks with **Customize** in the Shopify admin, you have a theme and need the other one. In code, this one is for projects with `react` in `package.json`.

## What it does

- **Exact sums.** Works in whole pence, never floats. VAT is always the total minus the ex-VAT price, so the rows add up.
- **Made for Shopify carts.** Reads a Storefront API cart, trusts Shopify's total, and handles line discounts, order discounts and mixed VAT rates.
- **Trade pricing.** Rounds percentage discounts per unit, the way Shopify does.
- **No flash of the wrong price** when you read the cookie on the server.
- **No dependencies.** Any currency, any rate.

## Install with your coding agent

Paste this into Claude Code, Cursor, Codex or similar:

```text
Add a VAT switch to this storefront using the @jakevaio/vat-switch package.

1. Check this project uses React: look for react in package.json. If it is a
   Shopify theme instead, with a layout/theme.liquid file, stop and tell me to
   use https://github.com/JakeVaio/shopify-theme-vat-switch
2. Install it with this project's package manager:
     npm install github:JakeVaio/vat-switch
   npm 12 and later block GitHub packages by default. If npm refuses, add the
   line allow-git=root to .npmrc in the project root and try again. Tell me if
   you did this.
3. Read node_modules/@jakevaio/vat-switch/README.md before writing any code.
4. Find out, from the code or by asking me:
   - Do the prices from the API already include VAT? In Shopify this is the
     "Include sales tax in product price and shipping rate"
     setting, under Taxes and duties.
   - Which VAT rate applies, and are any products zero-rated or reduced-rate?
5. Wrap the app in VatProvider in the root layout. If the layout is already
   rendered per request, read the cookie on the server and pass initialMode.
   If pages are static, leave initialMode out, so they stay static.
6. Put VatSwitch in the header, and in the mobile menu if there is one. Use
   this project's own switch component with useVat() if it has one. Otherwise
   import @jakevaio/vat-switch/styles.css once.
7. Find every place that shows a price: product cards, product pages, search
   results, basket lines, basket summary. Replace the formatting with Price,
   usePrice or useCartSummary. Pass amounts as the original decimal strings.
   Never do VAT sums by hand.
8. Leave structured data (JSON-LD), feeds, analytics and anything sent to
   checkout on the original prices. Only what the visitor sees should change.
9. Check it: run the type check, linter and tests. Then run the app, flip the
   switch, and confirm that prices change on each of those pages, that the
   choice survives a reload, and that the total to pay does not change.

Finish by listing the files you changed and any price you left alone, and why.
```

## Install by hand

```bash
npm install github:JakeVaio/vat-switch
```

npm 12 and later block packages from GitHub unless your project allows them. If you see that error, add `allow-git=root` to your project's `.npmrc`.

## Use it

```tsx
// app/layout.tsx
import { cookies } from "next/headers";
import { DEFAULT_COOKIE_NAME, parseVatMode } from "@jakevaio/vat-switch";
import { VatProvider, VatSwitch } from "@jakevaio/vat-switch/react";
import "@jakevaio/vat-switch/styles.css";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const saved = (await cookies()).get(DEFAULT_COOKIE_NAME)?.value;
  return (
    <html lang="en-GB">
      <body>
        <VatProvider rate={20} initialMode={parseVatMode(saved)}>
          <header>
            <VatSwitch />
          </header>
          {children}
        </VatProvider>
      </body>
    </html>
  );
}
```

Reading a cookie makes Next.js render the page on each request. To keep pages static, leave out `initialMode`. The saved choice is then applied just after the page loads.

### Prices

```tsx
import { Price } from "@jakevaio/vat-switch/react";

<Price amount="149.00" currency="GBP" />
<Price amount="149.00" currency="GBP" quantity={3} />
<Price amount="149.00" currency="GBP" discountPercent={15} /> // crosses out the old price
<Price amount="12.00" currency="GBP" rate={0} />              // zero-rated
```

For your own markup, `usePrice()` takes the same values and returns `{ price, listPrice, discounted, label }`.

### Basket

```tsx
import { useCartSummary } from "@jakevaio/vat-switch/react";

const { mode, list, lineDiscount, orderDiscount, subtotal, otherCharges, vat, total, format } =
  useCartSummary(cart);
```

`cart` needs these Storefront API fields, and all of its lines:

```graphql
cost { totalAmount { amount currencyCode } }
lines(first: 250) {
  nodes {
    cost {
      subtotalAmount { amount currencyCode }
      totalAmount { amount currencyCode }
    }
    discountAllocations {
      ... on CartAutomaticDiscountAllocation { title }
      ... on CartCustomDiscountAllocation { title }
      ... on CartCodeDiscountAllocation { code }
    }
  }
}
```

With VAT off, `subtotal + otherCharges + vat` is always exactly `total`. `total` is Shopify's own figure and is never worked out again. With VAT on, the lines can differ from it by a rounding penny.

If your basket mixes VAT rates, pass a function: `useCartSummary(cart, (line) => (isBook(line) ? 0 : 20))`.

The cart summary expects prices that include VAT.

## Options

| `VatProvider` prop | Default | |
| --- | --- | --- |
| `rate` | `20` | VAT rate as a percentage. `17.5` is fine |
| `pricesIncludeVat` | `true` | Whether the prices you pass to `Price` include VAT |
| `locale` | `"en-GB"` | Used to format prices |
| `defaultMode` | `"inc"` | What a new visitor sees. `"inc"` or `"ex"` |
| `initialMode` | | The saved choice, read on the server |
| `cookieName` | `"vat-mode"` | `false` to not remember the choice |
| `labels` | `{ inc: "inc. VAT", ex: "ex. VAT" }` | Change these for GST, MwSt, TVA and so on |

To restyle the switch, set `--vat-switch-on` and `--vat-switch-off`, or build your own with `useVat()`, which gives you `mode` and `setMode`.

## Without React

The sums work anywhere, and take and return whole minor units (pence):

```ts
import { cartSummary, formatMinor, priceLine, splitInclusive } from "@jakevaio/vat-switch";

splitInclusive(12000, 20); // { inc: 12000, ex: 10000, vat: 2000 }
```

## Good to know

In the UK, prices shown to consumers must include VAT. Leaving `defaultMode` as `"inc"` and letting trade customers switch is the safe choice for a shop that sells to both.

Tested with Next.js 15 and 16, and React 19.

## Licence

MIT
