import type { Locator, Page } from "@playwright/test";

/** Lo común a las pantallas de gestión: la página y los avisos tras guardar. */
export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  /** Aviso que muestra la app después de una acción, por ejemplo «Abono registrado». */
  message(text: string): Locator {
    return this.page.getByText(text);
  }
}
