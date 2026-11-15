import { expect, type Locator, type Page } from "@playwright/test";
import type { User } from "../data/users";

export class LoginPage {
  readonly username: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly invalidCredentials: Locator;

  constructor(private readonly page: Page) {
    this.username = page.getByLabel("Usuario");
    this.password = page.getByLabel("Clave");
    this.submit = page.getByRole("button", { name: "Iniciar Sesión" });
    this.invalidCredentials = page.getByText("Usuario o contraseña incorrectos");
  }

  async goto() {
    await this.page.goto("/login");
    await expect(this.submit).toBeVisible();
  }

  async login(user: User) {
    await this.username.fill(user.username);
    await this.password.fill(user.password);
    await this.submit.click();
  }
}
