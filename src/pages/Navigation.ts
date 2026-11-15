import type { Locator, Page } from "@playwright/test";

/** Elementos comunes a las pantallas con sesión. */
export class Navigation {
  /** Botón de cierre de sesión: "Cerrar sesión" en Inicio, "Salir" en Registro. */
  readonly logoutButton: Locator;

  constructor(page: Page) {
    // Solo el botón visible en el tamaño de pantalla actual (escritorio o celular).
    this.logoutButton = page.getByRole("button", { name: /^(Cerrar sesión|Salir)$/ });
  }

  async logout() {
    await this.logoutButton.click();
  }
}
