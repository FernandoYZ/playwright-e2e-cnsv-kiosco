import type { Locator, Page } from "@playwright/test";
import { CatalogRow } from "./catalogRow";

/** Catálogo de productos (`/productos`): alta, edición y baja. */
export class ProductosPage {
  readonly newName: Locator;
  readonly newPrice: Locator;
  readonly add: Locator;
  private readonly rows: CatalogRow;

  constructor(private readonly page: Page) {
    this.newName = page.locator("#new-name");
    this.newPrice = page.locator("#new-price");
    this.add = page.getByRole("button", { name: "Agregar al Catálogo" });
    this.rows = new CatalogRow(page, "Desactivar");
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
    return this.rows.row(name);
  }

  async deactivate(name: string) {
    await this.rows.deactivate(name);
  }

  async activate(name: string) {
    await this.rows.activate(name);
  }
}
