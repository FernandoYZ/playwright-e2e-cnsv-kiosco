import type { Locator, Page } from "@playwright/test";
import { sectors, type Sector } from "../data/catalog";

export class RegistroPage {
  readonly heading: Locator;
  readonly savedMessage: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole("heading", { name: "Registro de Consumos" });
    this.savedMessage = page.getByText("Consumo guardado");
  }

  async goto() {
    await this.page.goto("/registro");
  }

  async openSector(sector: Sector) {
    await this.page.getByRole("link", { name: new RegExp(sectors[sector].label) }).click();
  }

  /** Fila del estudiante en la lista del sector. */
  student(fullName: string): Locator {
    return this.page.getByRole("link").filter({ hasText: fullName });
  }
}
