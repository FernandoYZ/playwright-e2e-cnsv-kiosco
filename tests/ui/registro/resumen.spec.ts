import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";

const { gelatina, chaufa } = products;

test.describe("Registro › Resumen del día", () => {
  test("[REG-RES-002] «Total por producto» suma lo de todos los estudiantes del día", async ({
    page,
    signIn,
    api,
    newStudent,
  }, testInfo) => {
    const cashier = await api("cashier");
    // El total es de todo el sector y el día: cada proyecto usa su propio día del pasado.
    const dia = testInfo.project.name === "edge-mobile" ? "2025-04-08" : "2025-04-07";
    const [uno, otro] = [await newStudent(), await newStudent()];

    await test.step("1. Registrar 2 gelatinas a un estudiante y 3 a otro ese día", async () => {
      await cashier.saveConsumption(uno.id, dia, { [gelatina.name]: 2 });
      await cashier.saveConsumption(otro.id, dia, { [gelatina.name]: 3, [chaufa.name]: 1 });
    });
    await test.step("2. Abrir el resumen del sector menor de ese día", async () => {
      await signIn("cashier");
      await page.goto(`/resumen/menor?fecha=${dia}`);
    });
    await test.step("3. Verificar: «Total por producto» muestra Gelatina ×5 y Chaufa ×1", async () => {
      const totales = page.locator("section", { has: page.getByRole("heading", { name: "Total por producto" }) });
      await expect(totales).toContainText(new RegExp(`${gelatina.name}\\s*×5`));
      await expect(totales).toContainText(new RegExp(`${chaufa.name}\\s*×1`));
    });
  });

  test("[REG-RES-003] un día sin consumos muestra «Sin consumos registrados»", async ({ page, signIn }) => {
    await test.step("1. Abrir el resumen de un día sin movimientos", async () => {
      await signIn("cashier");
      await page.goto("/resumen/menor?fecha=2025-01-07");
    });
    await test.step("2. Verificar: aviso de día sin consumos y ninguna tarjeta", async () => {
      await expect(page.getByText("Sin consumos registrados")).toBeVisible();
      await expect(page.getByRole("article")).toHaveCount(0);
    });
  });

  test("[REG-RES-004] el selector de día muestra el resumen de otro día", async ({ page, signIn }) => {
    await test.step("1. Abrir el resumen del lunes 19/10/2026", async () => {
      await signIn("cashier");
      await page.goto("/resumen/menor?fecha=2026-10-19");
    });
    await test.step("2. Elegir el viernes en el selector", async () => {
      await page.getByRole("combobox", { name: "Día" }).selectOption({ label: "Viernes - 23/10" });
    });
    await test.step("3. Verificar: muestra el resumen del viernes 23/10", async () => {
      await expect(page).toHaveURL(/fecha=2026-10-23/);
      await expect(page.getByRole("combobox", { name: "Día" })).toHaveValue(/fecha=2026-10-23/);
      await expect(page.getByRole("heading", { level: 1, name: "Resumen del Día" })).toBeVisible();
    });
  });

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
