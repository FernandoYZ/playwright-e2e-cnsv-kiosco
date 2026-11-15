import type { Locator, Page } from "@playwright/test";

/** Editor de consumos de un estudiante en un día. */
export class ConsumoPage {
  readonly total: Locator;
  readonly save: Locator;

  constructor(private readonly page: Page) {
    this.total = page.locator("[data-total]");
    this.save = page.getByRole("button", { name: "Guardar Cambios" });
  }

  heading(fullName: string): Locator {
    return this.page.getByRole("heading", { level: 1, name: fullName });
  }

  // exact: "Chaufa" no debe coincidir con "Chaufa especial".
  quantity(product: string): Locator {
    return this.page.getByLabel(`Cantidad de ${product}`, { exact: true });
  }

  addButton(product: string): Locator {
    return this.page.getByRole("button", { name: `Agregar ${product}`, exact: true });
  }

  async add(product: string, times = 1) {
    for (let i = 0; i < times; i++) await this.addButton(product).click();
  }

  async remove(product: string, times = 1) {
    const button = this.page.getByRole("button", { name: `Quitar ${product}`, exact: true });
    for (let i = 0; i < times; i++) await button.click();
  }
}
