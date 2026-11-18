import type { Locator, Page } from "@playwright/test";

/** Cobranza (`/cobranza`): estudiantes con deuda, de mayor a menor. */
export class CobranzaPage {
  readonly heading: Locator;
  readonly cards: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole("heading", { level: 1, name: "Cobranza" });
    this.cards = page.getByRole("article");
  }

  async goto() {
    await this.page.goto("/cobranza");
  }

  card(fullName: string): Locator {
    return this.cards.filter({ hasText: fullName });
  }

  shareButton(fullName: string): Locator {
    return this.card(fullName).getByRole("button", { name: /Compartir/ });
  }
}
