import { expect, test } from "../../../src/fixtures";

test.describe("Reportes › Cierre del día", () => {
  test("[REP-CIE-004] un día sin movimientos muestra ceros", async ({ page, signIn }) => {
    // Día del pasado que ningún test usa.
    const day = "2025-01-06";

    await test.step("1. Abrir el cierre de un día sin movimientos como editor", async () => {
      await signIn("editor");
      await page.goto(`/cierre?fecha=${day}`);
      await expect(page.getByRole("heading", { level: 1, name: "Cierre del día" })).toBeVisible();
    });
    await test.step("2. Verificar: vendido y cobrado en S/ 0.00, sin pagos", async () => {
      for (const label of ["Vendido", "Cobrado"]) {
        await expect(
          page.getByText(label, { exact: true }).locator("xpath=following-sibling::p[1]"),
          label,
        ).toHaveText("S/ 0.00");
      }
      await expect(page.getByText("No hay pagos con esta fecha.")).toBeVisible();
    });
  });
});
