import { expect, test } from "../../../src/fixtures";
import { CierrePage } from "../../../src/pages/CierrePage";

test.describe("Reportes › Cierre del día", () => {
  test("[REP-CIE-004] un día sin movimientos muestra ceros", async ({ page, signIn }) => {
    const cierre = new CierrePage(page);
    // Día del pasado que ningún test usa.
    const day = "2025-01-06";

    await test.step("1. Abrir el cierre de un día sin movimientos como editor", async () => {
      await signIn("editor");
      await cierre.goto(day);
      await expect(cierre.heading).toBeVisible();
    });
    await test.step("2. Verificar: vendido y cobrado en S/ 0.00, sin pagos", async () => {
      await expect(cierre.sold, "Vendido").toHaveText("S/ 0.00");
      await expect(cierre.collected, "Cobrado").toHaveText("S/ 0.00");
      await expect(cierre.noPayments).toBeVisible();
    });
  });
});
