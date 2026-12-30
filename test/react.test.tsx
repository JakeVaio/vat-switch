// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Price, useCartSummary, VatProvider, VatSwitch, type VatProviderProps } from "../src/react.js";

function clearCookie() {
  document.cookie = "vat-mode=; Path=/; Max-Age=0";
}
beforeEach(clearCookie);
afterEach(cleanup);

function shop(props: Partial<VatProviderProps> = {}) {
  return (
    <VatProvider {...props}>
      <VatSwitch />
      <p data-testid="price">
        <Price amount="120.00" currency="GBP" />
      </p>
    </VatProvider>
  );
}
const price = () => screen.getByTestId("price").textContent;

describe("VatSwitch", () => {
  it("changes every price and remembers the choice", () => {
    render(shop());
    const button = screen.getByRole("switch", { name: "Show prices with VAT" });
    expect(price()).toBe("£120.00 inc. VAT");
    expect(button.getAttribute("aria-checked")).toBe("true");

    fireEvent.click(button);
    expect(price()).toBe("£100.00 ex. VAT");
    expect(button.getAttribute("aria-checked")).toBe("false");
    expect(document.cookie).toContain("vat-mode=ex");

    cleanup();
    render(shop());
    expect(price()).toBe("£100.00 ex. VAT");
  });

  it("does not write a cookie when told not to", () => {
    render(shop({ cookieName: false }));
    fireEvent.click(screen.getByRole("switch"));
    expect(document.cookie).not.toContain("vat-mode");
  });

  it("ignores a cookie with a junk value", () => {
    document.cookie = "vat-mode=banana; Path=/";
    render(shop());
    expect(price()).toBe("£120.00 inc. VAT");
  });
});

describe("server rendering", () => {
  it("renders the saved choice on the server", () => {
    expect(renderToString(shop({ initialMode: "ex" }))).toContain("£100.00");
  });

  it("hydrates a static page without a mismatch, then applies the saved choice", async () => {
    document.cookie = "vat-mode=ex; Path=/";
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(shop());
    expect(container.textContent).toContain("£120.00");
    const root = await act(async () => hydrateRoot(container, shop()));
    expect(container.textContent).toContain("£100.00");
    expect(error).not.toHaveBeenCalled();
    act(() => root.unmount());
    container.remove();
    error.mockRestore();
  });
});

it("shows a discount with the old price crossed out", () => {
  const { container } = render(
    <VatProvider>
      <Price amount="149.00" currency="GBP" discountPercent={15} />
    </VatProvider>,
  );
  expect(container.querySelector("s")?.textContent).toBe("£149.00");
  expect(container.textContent).toBe("Was £149.00 £126.65 inc. VAT");
});

it("uses a per-product rate", () => {
  const { container } = render(
    <VatProvider initialMode="ex">
      <Price amount="12.00" currency="GBP" rate={0} showLabel={false} />
    </VatProvider>,
  );
  expect(container.textContent).toBe("£12.00");
});

it("gives cart rows that follow the switch", () => {
  const money = { amount: "120.00", currencyCode: "GBP" };
  const cart = {
    cost: { totalAmount: money },
    lines: { nodes: [{ cost: { subtotalAmount: money, totalAmount: money } }] },
  };
  function Rows() {
    const { subtotal, vat, total, format } = useCartSummary(cart);
    return <p>{[subtotal, vat, total].map(format).join(" ")}</p>;
  }
  const { container } = render(
    <VatProvider initialMode="ex">
      <Rows />
    </VatProvider>,
  );
  expect(container.textContent).toBe("£100.00 £20.00 £120.00");
});

it("explains a missing provider", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => render(<VatSwitch />)).toThrow("inside <VatProvider>");
  error.mockRestore();
});
