import type { Locator, Page } from "@playwright/test";

/**
 * Fila de un catálogo (estudiantes o productos) con su botón de baja/alta: el contenedor
 * más interno que tiene el nombre y uno de esos botones.
 */
export class CatalogRow {
  constructor(
    private readonly page: Page,
    /** Texto del botón de baja: «Bajar» en estudiantes, «Desactivar» en productos. */
    private readonly deactivateLabel: string,
  ) {}

  row(name: string): Locator {
    return this.page
      .locator("div")
      .filter({ has: this.page.getByText(name, { exact: true }) })
      .filter({ has: this.page.getByRole("button", { name: new RegExp(`^(${this.deactivateLabel}|Activar)$`) }) })
      .last();
  }

  /** Da de baja aceptando la confirmación del navegador. */
  async deactivate(name: string) {
    this.page.once("dialog", (dialog) => dialog.accept());
    await this.row(name).getByRole("button", { name: this.deactivateLabel }).click();
  }

  async activate(name: string) {
    await this.row(name).getByRole("button", { name: "Activar" }).click();
  }
}
