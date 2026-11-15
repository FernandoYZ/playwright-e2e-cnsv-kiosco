import type { Locator, Page } from "@playwright/test";

/** Gestión de pagos de un estudiante en una semana (`/pagos/{id}`). */
export class PagosPage {
  readonly amount: Locator;
  readonly date: Locator;
  readonly submit: Locator;
  readonly currentBalance: Locator;
  readonly deleteButtons: Locator;
  readonly emptyHistory: Locator;

  constructor(private readonly page: Page) {
    this.amount = page.getByLabel("Monto");
    this.date = page.getByLabel("Fecha");
    this.submit = page.getByRole("button", { name: "Registrar Abono" });
    // El importe que acompaña a la etiqueta «Saldo actual».
    this.currentBalance = page.getByText("Saldo actual", { exact: true }).locator("xpath=following-sibling::span[1]");
    this.deleteButtons = page.getByRole("button", { name: "Eliminar" });
    this.emptyHistory = page.getByText("Historial vacío");
  }

  async goto(studentId: number, date?: string) {
    await this.page.goto(`/pagos/${studentId}${date ? `?fecha=${date}` : ""}`);
  }

  message(text: string): Locator {
    return this.page.getByText(text);
  }

  /** Fila del histórico con ese importe (por ejemplo «S/ 1.50»). */
  payment(soles: string): Locator {
    return this.page.locator("p", { hasText: soles }).filter({ hasText: /^S\/ / });
  }

  async pay(amount: string) {
    await this.amount.fill(amount);
    await this.submit.click();
  }

  /** Elimina el primer pago aceptando la confirmación del navegador. */
  async deleteFirst() {
    this.page.once("dialog", (dialog) => dialog.accept());
    await this.deleteButtons.first().click();
  }
}
