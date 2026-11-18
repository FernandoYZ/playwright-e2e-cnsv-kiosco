import type { Locator, Page } from "@playwright/test";
import type { Sector } from "../data/catalog";

/** Resumen del día de un sector (`/resumen/{sector}?fecha=`): una tarjeta por estudiante. */
export class ResumenPage {
  readonly heading: Locator;
  readonly cards: Locator;
  readonly daySelect: Locator;
  readonly productTotals: Locator;
  readonly empty: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole("heading", { level: 1, name: "Resumen del Día" });
    this.cards = page.getByRole("article");
    this.daySelect = page.getByRole("combobox", { name: "Día" });
    this.productTotals = page.locator("section", { has: page.getByRole("heading", { name: "Total por producto" }) });
    this.empty = page.getByText("Sin consumos registrados");
  }

  async goto(sector: Sector, date: string) {
    await this.page.goto(`/resumen/${sector}?fecha=${date}`);
  }

  /** Tarjeta de un estudiante; limitar las aserciones a ella evita cruzarse con otros tests. */
  card(fullName: string): Locator {
    return this.cards.filter({ hasText: fullName });
  }
}
