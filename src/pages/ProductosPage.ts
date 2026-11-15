import type { Locator, Page } from "@playwright/test";

/** Catálogo de productos (`/productos`): alta, edición y baja. */
export class ProductosPage {
  readonly newName: Locator;
  readonly newPrice: Locator;
  readonly add: Locator;

  constructor(private readonly page: Page) {
    this.newName = page.locator("#new-name");
    this.newPrice = page.locator("#new-price");
    this.add = page.getByRole("button", { name: "Agregar al Catálogo" });
  }

  async goto() {
    await this.page.goto("/productos");
  }

  message(text: string): Locator {
    return this.page.getByText(text);
  }

  async create(name: string, price: string) {
    await this.newName.fill(name);
    await this.newPrice.fill(price);
    await this.add.click();
  }

  row(name: string): Locator {
    return this.page
      .locator("div")
      .filter({ has: this.page.getByText(name, { exact: true }) })
      .filter({ has: this.page.getByRole("button", { name: /^(Desactivar|Activar)$/ }) })
      .last();
  }

  async deactivate(name: string) {
    this.page.once("dialog", (dialog) => dialog.accept());
    await this.row(name).getByRole("button", { name: "Desactivar" }).click();
  }

  async activate(name: string) {
    await this.row(name).getByRole("button", { name: "Activar" }).click();
  }
}
