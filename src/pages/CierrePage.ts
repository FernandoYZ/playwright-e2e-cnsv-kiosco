import type { Locator, Page } from "@playwright/test";

/** Cierre del día (`/cierre?fecha=`): vendido, cobrado y pagos de esa fecha. */
export class CierrePage {
  readonly heading: Locator;
  readonly sold: Locator;
  readonly collected: Locator;
  readonly noPayments: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole("heading", { level: 1, name: "Cierre del día" });
    this.sold = this.valueOf("Vendido");
    this.collected = this.valueOf("Cobrado");
    this.noPayments = page.getByText("No hay pagos con esta fecha.");
  }

  async goto(date: string) {
    await this.page.goto(`/cierre?fecha=${date}`);
  }

  /** Importe que acompaña a una etiqueta del cierre. */
  private valueOf(label: string): Locator {
    return this.page.getByText(label, { exact: true }).locator("xpath=following-sibling::p[1]");
  }
}
