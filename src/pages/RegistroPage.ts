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

  get search(): Locator {
    return this.page.getByRole("searchbox", { name: "Buscar estudiante" });
  }

  /** Contador «encontrados: N». */
  get count(): Locator {
    return this.page.locator("[data-filter-count]");
  }

  get emptyState(): Locator {
    return this.page.locator("[data-filter-empty]");
  }

  gradePill(name: string): Locator {
    return this.page.locator(`[data-filter-grade="${name}"]`);
  }

  get daySelect(): Locator {
    return this.page.getByRole("combobox", { name: "Día" });
  }

  /** Filas visibles de la lista (las que no ocultó el filtro). */
  get visibleRows(): Locator {
    return this.page.locator("a[data-row]:not(.hidden)");
  }
}
