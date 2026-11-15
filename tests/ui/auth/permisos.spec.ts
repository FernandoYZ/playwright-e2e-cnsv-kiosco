import { expect, test } from "../../../src/fixtures";

test.describe("Auth › Permisos", () => {
  test("[AUTH-PER-001] el editor puede abrir cobranza", { tag: "@smoke" }, async ({ page, signIn }) => {
    await test.step("1. Iniciar sesión como editor", async () => {
      await signIn("editor");
    });
    await test.step("2. Abrir Cobranza", async () => {
      await page.goto("/cobranza");
    });
    await test.step("3. Verificar: permanece en Cobranza", async () => {
      await expect(page).toHaveURL(/\/cobranza$/);
    });
  });

  test("[AUTH-PER-002] el cajero no puede abrir cobranza y vuelve al registro", { tag: "@smoke" }, async ({
    page,
    signIn,
  }) => {
    await test.step("1. Iniciar sesión como cajero (sin permiso de edición)", async () => {
      await signIn("cashier");
    });
    await test.step("2. Intentar abrir Cobranza", async () => {
      await page.goto("/cobranza");
    });
    await test.step("3. Verificar: vuelve al Registro de Consumos", async () => {
      await expect(page).toHaveURL(/\/registro$/);
      await expect(page.getByRole("heading", { name: "Registro de Consumos" })).toBeVisible();
    });
  });
});
