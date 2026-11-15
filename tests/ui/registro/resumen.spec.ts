import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";

const { gelatina, chaufa } = products;

test.describe("Registro › Resumen del día", () => {
  test("[REG-RES-001] el resumen del día muestra lo registrado por estudiante", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Registrar 2 gelatinas y 1 chaufa (por API)", async () => {
      const saved = await cashier.saveConsumption(student.id, date, { [gelatina.name]: 2, [chaufa.name]: 1 });
      expect(saved.status()).toBe(303);
    });
    await test.step("2. Abrir el resumen del día como cajero", async () => {
      await signIn("cashier");
      await page.goto(`/resumen/${student.sector}?fecha=${date}`);
      await expect(page.getByRole("heading", { name: "Resumen del Día" })).toBeVisible();
    });
    await test.step("3. Verificar: la tarjeta del estudiante lista ambos productos", async () => {
      const card = page.getByRole("article").filter({ hasText: student.fullName });
      await expect(card).toContainText(new RegExp(`${gelatina.name}\\s*×2`));
      await expect(card).toContainText(chaufa.name);
      await expect(card).toContainText("2 ítem(s)");
    });
  });
});
