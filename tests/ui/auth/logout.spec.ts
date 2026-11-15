import { expect, test } from "../../../src/fixtures";
import { Navigation } from "../../../src/pages/Navigation";

test.describe("Auth › Cerrar sesión", () => {
  test("[AUTH-OUT-001] cerrar sesión vuelve al login", { tag: "@smoke" }, async ({ page, signIn }) => {
    await test.step("1. Iniciar sesión como editor", async () => {
      await signIn("editor");
    });
    await test.step("2. Pulsar el botón de cerrar sesión", async () => {
      await new Navigation(page).logout();
    });
    await test.step("3. Verificar: queda en el login", async () => {
      await expect(page).toHaveURL(/\/login$/);
    });
    await test.step("4. Verificar: la sesión se cerró (Inicio vuelve a pedir login)", async () => {
      await page.goto("/");
      await expect(page).toHaveURL(/\/login$/);
    });
  });
});
