import { expect, test } from "../../../src/fixtures";
import { Navigation } from "../../../src/pages/Navigation";

test.describe("Auth › Sesión", () => {
  test("[AUTH-SES-002] una sesión cerrada en otra pestaña pide login en el siguiente clic", async ({
    page,
    context,
    signIn,
  }) => {
    await test.step("1. Iniciar sesión y abrir Cobranza en la primera pestaña", async () => {
      await signIn("editor");
      await page.goto("/cobranza");
    });
    await test.step("2. Cerrar sesión desde una segunda pestaña", async () => {
      const other = await context.newPage();
      await other.goto("/");
      await new Navigation(other).logout();
      await expect(other).toHaveURL(/\/login$/);
      await other.close();
    });
    await test.step("3. Navegar en la primera pestaña: pide login", async () => {
      await page.goto("/cierre");
      await expect(page).toHaveURL(/\/login$/);
    });
  });
});
