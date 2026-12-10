import { expect, test } from "../../../src/fixtures";
import { RegistroPage } from "../../../src/pages/RegistroPage";

test.describe("Registro › Sectores", () => {
  test("[REG-SEC-001] muestra los sectores de estudiantes con los grados que agrupa cada uno", { tag: "@smoke" }, async ({
    page,
    signIn,
  }) => {
    await test.step("1. Abrir el Registro como cajero", async () => {
      await signIn("cashier");
      await new RegistroPage(page).goto();
    });
    await test.step("2. Verificar: Sector Menor (primaria y bajos de secundaria) y Sector Mayor (3ro a 5to)", async () => {
      await expect(page.getByRole("link", { name: /Sector Menor/ })).toContainText("Primaria y Bajos");
      await expect(page.getByRole("link", { name: /Sector Mayor/ })).toContainText("3ro a 5to de");
    });
  });

  test("[REG-SEC-002] el cajero llega al Registro después de iniciar sesión", { tag: "@smoke" }, async ({
    page,
    signIn,
  }) => {
    await test.step("1. Iniciar sesión como cajero", async () => {
      await signIn("cashier");
    });
    await test.step("2. Verificar: su pantalla de inicio es el Registro de Consumos", async () => {
      await expect(page).toHaveURL(/\/registro$/);
      await expect(new RegistroPage(page).heading).toBeVisible();
    });
  });

  test("[REG-SEC-003] la tarjeta Profesores lleva a la lista de profesores", { tag: "@smoke" }, async ({ page, signIn }) => {
    const registro = new RegistroPage(page);

    await test.step("1. Abrir el Registro como cajero", async () => {
      await signIn("cashier");
      await registro.goto();
    });
    await test.step("2. Entrar a «Profesores»", async () => {
      await registro.openSector("profesores");
    });
    await test.step("3. Verificar: es la lista de profesores", async () => {
      await expect(page).toHaveURL(/\/registro\/profesores$/);
      await expect(page.getByText(/Selecciona un profesor para registrar/)).toBeVisible();
    });
  });
});
