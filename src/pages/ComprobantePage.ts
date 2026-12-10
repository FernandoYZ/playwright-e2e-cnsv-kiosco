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
  /** «Grado:» de un estudiante; un profesor lleva «Tipo: Profesor» en su lugar. */
  readonly grade: Locator;
  readonly type: Locator;
  readonly noConsumption: Locator;
  readonly backLink: Locator;
  /** Flechas para cambiar de semana, fuera del recuadro que se convierte en imagen. */
  readonly previousWeek: Locator;
  readonly nextWeek: Locator;
  readonly copyButton: Locator;
  /** Solo aparece donde el navegador puede compartir archivos (Web Share). */
  readonly shareButton: Locator;
  /** El recuadro de la nota de venta: es la imagen que se comparte con la familia. */
  readonly receipt: Locator;
  /** Fila «Cliente» completa (etiqueta y nombre), de ancho fijo. */
  readonly clientRow: Locator;

  constructor(private readonly page: Page) {
    this.subtotal = this.valueOf("Subtotal semana:");
    this.previousDebt = this.valueOf("Deuda anterior:");
    this.payments = this.valueOf("Pagos realizados:");
    this.total = this.valueOf("Total a pagar:");
    this.favorBalance = this.valueOf("Saldo a favor:");
    this.previousFavorBalance = this.valueOf("Saldo a favor anterior:");
    this.period = this.valueOf("Periodo:");
    this.grade = this.valueOf("Grado:");
    this.type = this.valueOf("Tipo:");
    this.noConsumption = page.getByText("No hay consumos en esta semana");
    // El primer enlace de la página es el de volver.
    this.backLink = page.getByRole("link").first();
    this.previousWeek = page.getByRole("link", { name: "Semana anterior", exact: true });
    this.nextWeek = page.getByRole("link", { name: "Semana siguiente", exact: true });
    this.copyButton = page.getByRole("button", { name: /Copiar/ });
    this.shareButton = page.getByRole("button", { name: /Compartir/ });
    this.receipt = page.locator("#comprobante");
    this.clientRow = page.getByText("Cliente:", { exact: true }).locator("xpath=..");
  }

  /** Importe o texto que acompaña a una etiqueta del comprobante. */
  private valueOf(label: string): Locator {
    return this.page.getByText(label, { exact: true }).locator("xpath=following-sibling::span[1]");
  }

  async goto(studentId: number, monday: string, from?: "cobranza") {
    await this.page.goto(`/comprobante/${studentId}?fecha=${monday}${from ? `&desde=${from}` : ""}`);
  }
}
