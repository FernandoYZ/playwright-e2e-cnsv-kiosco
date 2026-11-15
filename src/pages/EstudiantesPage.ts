import type { Locator, Page } from "@playwright/test";

/** Gestión de estudiantes (`/estudiantes`): alta, edición y baja. */
export class EstudiantesPage {
  readonly newLastName: Locator;
  readonly newFirstName: Locator;
  readonly newGrade: Locator;
  readonly register: Locator;

  constructor(private readonly page: Page) {
    this.newLastName = page.locator("#new-last");
    this.newFirstName = page.locator("#new-first");
    this.newGrade = page.locator("#new-grade");
    this.register = page.getByRole("button", { name: "Registrar Estudiante" });
  }

  async goto(query = "") {
    await this.page.goto(`/estudiantes${query}`);
  }

  message(text: string): Locator {
    return this.page.getByText(text);
  }

  async create(data: { apellidos: string; nombres: string; gradeName: string }) {
    await this.newLastName.fill(data.apellidos);
    await this.newFirstName.fill(data.nombres);
    await this.newGrade.selectOption({ label: data.gradeName });
    await this.register.click();
  }

  /** Fila del estudiante: el contenedor más interno con su nombre y sus botones. */
  row(fullName: string): Locator {
    return this.page
      .locator("div")
      .filter({ has: this.page.getByText(fullName, { exact: true }) })
      .filter({ has: this.page.getByRole("button", { name: /^(Bajar|Activar)$/ }) })
      .last();
  }

  /** Formulario de edición abierto para un estudiante. */
  editForm(studentId: number): Locator {
    return this.page.locator(`form[action="/estudiantes/${studentId}"]`);
  }

  async deactivate(fullName: string) {
    this.page.once("dialog", (dialog) => dialog.accept());
    await this.row(fullName).getByRole("button", { name: "Bajar" }).click();
  }

  async activate(fullName: string) {
    await this.row(fullName).getByRole("button", { name: "Activar" }).click();
  }
}
