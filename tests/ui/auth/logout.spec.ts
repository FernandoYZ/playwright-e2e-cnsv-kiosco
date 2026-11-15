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

  test("[AUTH-OUT-002] el cajero cierra sesión con «Salir» desde el Registro", { tag: "@smoke" }, async ({
    page,
    signIn,
  }) => {
    await test.step("1. Iniciar sesión como cajero: queda en el Registro", async () => {
      await signIn("cashier");
      await page.goto("/registro");
    });
    await test.step("2. Pulsar «Salir»", async () => {
      await page.getByRole("button", { name: "Salir", exact: true }).click();
    });
    await test.step("3. Verificar: queda en el login y la sesión se cerró", async () => {
      await expect(page).toHaveURL(/\/login$/);
      await page.goto("/registro");
      await expect(page).toHaveURL(/\/login$/);
    });
  });

  test("[AUTH-OUT-003] después de cerrar sesión, el botón Atrás no muestra datos", async ({ page, signIn }) => {
    await test.step("1. Iniciar sesión y abrir Cobranza", async () => {
      await signIn("editor");
      await page.goto("/cobranza");
      await expect(page.getByRole("heading", { level: 1, name: "Cobranza" })).toBeVisible();
    });
    await test.step("2. Cerrar sesión", async () => {
      await page.goto("/");
      await new Navigation(page).logout();
      await expect(page).toHaveURL(/\/login$/);
    });
    await test.step("3. Volver atrás con el navegador: no se ve Cobranza", async () => {
      await page.goBack();
      await page.goBack();
      await expect(page.getByRole("heading", { level: 1, name: "Cobranza" })).toHaveCount(0);
      await expect(page).toHaveURL(/\/login/);
    });
  });
});
