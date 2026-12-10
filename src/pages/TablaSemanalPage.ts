import type { Locator, Page } from "@playwright/test";
import type { Group } from "../data/catalog";

/** Inicio: tabla semanal de consumos por grado (`/?fecha=&grado=`). */
export class TablaSemanalPage {
  readonly dayHeaders: Locator;
  readonly previousWeek: Locator;
  readonly nextWeek: Locator;
  readonly activeGrade: Locator;

  constructor(private readonly page: Page) {
    // Encabezados entre «Estudiante» y las columnas de totales.
    this.dayHeaders = page.locator("thead th").filter({ hasText: /^(Lun|Mar|Mié|Jue|Vie|Sáb|Dom) \d{2}\/\d{2}$/ });
    this.previousWeek = page.getByTitle("Semana anterior");
    this.nextWeek = page.getByTitle("Semana siguiente");
    this.activeGrade = page.locator('a[aria-current="page"]');
  }

  async goto(monday: string, gradeId: Group) {
    await this.page.goto(`/?fecha=${monday}&grado=${gradeId}`);
  }

  row(fullName: string): Locator {
    return this.page.getByRole("row").filter({ hasText: fullName });
  }

  /** Etiqueta del día dentro de cada celda de consumo de la fila (solo visible en celulares). */
  cellDayLabels(fullName: string): Locator {
    return this.row(fullName).locator('a[href^="/consumos/"] > span:first-child');
  }

  gradeTab(name: string): Locator {
    return this.page.getByRole("link", { name, exact: true });
  }

  /** Textos de la fila: celdas de cada día visible y los totales (Subtotal, D Ante, Pagos, Total). */
  async readRow(fullName: string): Promise<{ days: string[]; subtotal: string; previousDebt: string; payments: string; total: string }> {
    // «Total:» y el importe van separados por margen CSS, no por un espacio: se normaliza.
    const cells = (await this.row(fullName).getByRole("cell").allInnerTexts()).map((c) =>
      c.replace(/\s+/g, " ").replace(/Total:\s*/g, "Total: ").trim(),
    );
    const [subtotal, previousDebt, payments, total] = cells.slice(-4);
    return { days: cells.slice(1, -4), subtotal, previousDebt, payments, total };
  }
}
