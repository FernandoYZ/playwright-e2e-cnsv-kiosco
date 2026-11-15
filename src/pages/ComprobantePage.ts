import type { Locator, Page } from "@playwright/test";

/** Nota de venta semanal de un estudiante (`/comprobante/{id}`). */
export class ComprobantePage {
  readonly subtotal: Locator;
  readonly previousDebt: Locator;
  readonly payments: Locator;
  readonly total: Locator;
  readonly favorBalance: Locator;
  readonly previousFavorBalance: Locator;
  readonly period: Locator;
  readonly noConsumption: Locator;
  readonly backLink: Locator;
  readonly copyButton: Locator;

  constructor(private readonly page: Page) {
    this.subtotal = this.valueOf("Subtotal semana:");
    this.previousDebt = this.valueOf("Deuda anterior:");
    this.payments = this.valueOf("Pagos realizados:");
    this.total = this.valueOf("Total a pagar:");
    this.favorBalance = this.valueOf("Saldo a favor:");
    this.previousFavorBalance = this.valueOf("Saldo a favor anterior:");
    this.period = this.valueOf("Periodo:");
    this.noConsumption = page.getByText("No hay consumos en esta semana");
    // El primer enlace de la página es el de volver.
    this.backLink = page.getByRole("link").first();
    this.copyButton = page.getByRole("button", { name: /Copiar/ });
  }

  /** Importe o texto que acompaña a una etiqueta del comprobante. */
  private valueOf(label: string): Locator {
    return this.page.getByText(label, { exact: true }).locator("xpath=following-sibling::span[1]");
  }

  async goto(studentId: number, monday: string, from?: "cobranza") {
    await this.page.goto(`/comprobante/${studentId}?fecha=${monday}${from ? `&desde=${from}` : ""}`);
  }
}
