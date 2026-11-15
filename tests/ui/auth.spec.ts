import { expect, test } from "../../src/fixtures";
import { users } from "../../src/data/users";
import { Navigation } from "../../src/pages/Navigation";

test.describe("Autenticación", () => {
  test("sin sesión, cualquier pantalla redirige al login", { tag: "@smoke" }, async ({ page }) => {
    await page.goto("/cobranza");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("el editor inicia sesión y llega al inicio", { tag: "@smoke" }, async ({ page, signIn }) => {
    await signIn("editor");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: /Kiosco/ })).toBeVisible();
  });

  test("cerrar sesión vuelve al login", { tag: "@smoke" }, async ({ page, signIn }) => {
    await signIn("editor");
    await new Navigation(page).logout();
    await expect(page).toHaveURL(/\/login$/);

    // La sesión quedó cerrada: las pantallas protegidas vuelven a pedir login.
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });

  // Sin @smoke: los intentos fallidos cuentan para el límite de intentos del ambiente.
  test("credenciales incorrectas muestran el error y no abren sesión", async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.login({ username: users.editor.username, password: "clave-incorrecta" });
    await expect(loginPage.invalidCredentials).toBeVisible();

    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("un usuario inexistente recibe el mismo mensaje", async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.login({ username: "usuario-inexistente", password: "cualquiera" });
    await expect(loginPage.invalidCredentials).toBeVisible();
  });
});

test.describe("Permisos", () => {
  test("el editor puede abrir cobranza", { tag: "@smoke" }, async ({ page, signIn }) => {
    await signIn("editor");
    await page.goto("/cobranza");
    await expect(page).toHaveURL(/\/cobranza$/);
  });

  test("el cajero no puede abrir cobranza y vuelve al registro", { tag: "@smoke" }, async ({ page, signIn }) => {
    await signIn("cashier");
    await page.goto("/cobranza");
    await expect(page).toHaveURL(/\/registro$/);
    await expect(page.getByRole("heading", { name: "Registro de Consumos" })).toBeVisible();
  });
});
