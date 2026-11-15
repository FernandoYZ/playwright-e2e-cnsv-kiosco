import { expect, test } from "../../../src/fixtures";
import { users } from "../../../src/data/users";

test.describe("Auth › Login", () => {
  test("[AUTH-LOG-001] sin sesión, cualquier pantalla redirige al login", { tag: "@smoke" }, async ({ page }) => {
    await test.step("1. Abrir una pantalla protegida sin sesión", async () => {
      await page.goto("/cobranza");
    });
    await test.step("2. Verificar: redirige al login", async () => {
      await expect(page).toHaveURL(/\/login$/);
    });
  });

  test("[AUTH-LOG-002] el editor inicia sesión y llega al inicio", { tag: "@smoke" }, async ({ page, signIn }) => {
    await test.step("1. Iniciar sesión como editor", async () => {
      await signIn("editor");
    });
    await test.step("2. Verificar: llega a Inicio con el título del kiosco", async () => {
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole("heading", { level: 1, name: /Kiosco/ })).toBeVisible();
    });
  });

  // Sin @smoke: los intentos fallidos cuentan para el límite de intentos del ambiente.
  test("[AUTH-LOG-003] credenciales incorrectas muestran el error y no abren sesión", async ({
    page,
    loginPage,
  }) => {
    await test.step("1. Enviar un usuario válido con clave incorrecta", async () => {
      await loginPage.goto();
      await loginPage.login({ username: users.editor.username, password: "clave-incorrecta" });
    });
    await test.step("2. Verificar: muestra el error de credenciales", async () => {
      await expect(loginPage.invalidCredentials).toBeVisible();
    });
    await test.step("3. Verificar: no quedó sesión abierta", async () => {
      await page.goto("/");
      await expect(page).toHaveURL(/\/login$/);
    });
  });

  test("[AUTH-LOG-004] un usuario inexistente recibe el mismo mensaje", async ({ loginPage }) => {
    await test.step("1. Enviar un usuario que no existe", async () => {
      await loginPage.goto();
      await loginPage.login({ username: "usuario-inexistente", password: "cualquiera" });
    });
    await test.step("2. Verificar: mismo mensaje que con clave incorrecta (no revela usuarios)", async () => {
      await expect(loginPage.invalidCredentials).toBeVisible();
    });
  });
});
