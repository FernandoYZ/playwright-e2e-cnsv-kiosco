import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { CatalogRow } from "./catalogRow";

/** Gestión de estudiantes (`/estudiantes`): alta, edición y baja. */
export class EstudiantesPage extends BasePage {
  readonly newLastName: Locator;
  readonly newFirstName: Locator;
  readonly newGrade: Locator;
  readonly register: Locator;
  private readonly rows: CatalogRow;

  constructor(page: Page) {
    super(page);
    this.newLastName = page.locator("#new-last");
    this.newFirstName = page.locator("#new-first");
    this.newGrade = page.locator("#new-grade");
    this.register = page.getByRole("button", { name: "Registrar", exact: true });
    this.rows = new CatalogRow(page, "Bajar");
  }

  async goto(query = "") {
    await this.page.goto(`/estudiantes${query}`);
  }

  async create(data: { apellidos: string; nombres: string; gradeName: string }) {
    await this.newLastName.fill(data.apellidos);
    await this.newFirstName.fill(data.nombres);
    await this.newGrade.selectOption({ label: data.gradeName });
    await this.register.click();
  }

  row(fullName: string): Locator {
    return this.rows.row(fullName);
  }

  /** Formulario de edición abierto para un estudiante. */
  editForm(studentId: number): Locator {
    return this.page.locator(`form[action="/estudiantes/${studentId}"]`);
  }

  async deactivate(fullName: string) {
    await this.rows.deactivate(fullName);
  }

  async activate(fullName: string) {
    await this.rows.activate(fullName);
  }
}
