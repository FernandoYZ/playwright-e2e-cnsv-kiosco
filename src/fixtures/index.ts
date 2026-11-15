import { test as base, expect } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage";
import { users, type Role } from "../data/users";

type Fixtures = {
  loginPage: LoginPage;
  /** Inicia sesión con el rol indicado y deja la página en el destino posterior al login. */
  signIn: (role: Role) => Promise<void>;
};

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  signIn: async ({ page, loginPage }, use) => {
    await use(async (role) => {
      await loginPage.goto();
      await loginPage.login(users[role]);
      await expect(page).not.toHaveURL(/\/login/);
    });
  },
});

export { expect };
