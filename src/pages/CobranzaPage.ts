import type { Locator, Page } from "@playwright/test";
import type { Group } from "../data/catalog";

/** Cobranza (`/cobranza`): estudiantes con deuda, de mayor a menor. */
export class CobranzaPage {
  readonly heading: Locator;
  readonly cards: Locator;
  /** Importe grande bajo la etiqueta «Total por cobrar». */
  readonly total: Locator;
  /** Insignia «N con deuda». */
  readonly debtorsBadge: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole("heading", { level: 1, name: "Cobranza" });
    this.cards = page.getByRole("article");
    this.total = page.getByText("Total por cobrar", { exact: true }).locator("xpath=following-sibling::p[1]");
    this.debtorsBadge = page.getByText(/^\d+ con deuda$/);
  }

  async goto(gradeId?: Group) {
    await this.page.goto(`/cobranza${gradeId ? `?grado=${gradeId}` : ""}`);
  }

  card(fullName: string): Locator {
    return this.cards.filter({ hasText: fullName });
  }

  /** Deuda que muestra cada tarjeta, en céntimos (evita sumar con decimales flotantes). */
  async cardAmountsInCents(): Promise<number[]> {
    const texts = await this.cards.getByText(/^S\/ \d+\.\d{2}$/).allInnerTexts();
    return texts.map(toCents);
  }

  shareButton(fullName: string): Locator {
    return this.card(fullName).getByRole("button", { name: /Compartir/ });
  }
}

/** «S/ 12.50» → 1250. */
export function toCents(soles: string): number {
  const [whole, cents] = soles.replace("S/ ", "").split(".");
  return Number(whole) * 100 + Number(cents);
}
