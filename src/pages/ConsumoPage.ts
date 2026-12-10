import type { Locator, Page } from "@playwright/test";
import type { Group } from "../data/catalog";

/** Editor de consumos de un estudiante en un día. */
export class ConsumoPage {
  readonly total: Locator;
  readonly save: Locator;

  constructor(private readonly page: Page) {
    this.total = page.locator("[data-total]");
    this.save = page.getByRole("button", { name: "Guardar Cambios" });
  }

  /**
   * Abre el editor. Con `sector` (o `grado`), como lo enlaza la lista del sector, al
   * guardar vuelve a esa lista; sin ellos vuelve a la tabla semanal.
   */
  async goto(studentId: number, query: { fecha?: string; sector?: string; grado?: Group } = {}) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value !== undefined) params.set(key, String(value));
    const search = params.toString();
    await this.page.goto(`/consumos/${studentId}${search ? `?${search}` : ""}`);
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
