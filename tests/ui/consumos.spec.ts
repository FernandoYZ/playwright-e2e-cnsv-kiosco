import { expect, test } from "../../src/fixtures";
import { ConsumoPage } from "../../src/pages/ConsumoPage";
import { RegistroPage } from "../../src/pages/RegistroPage";
import { products } from "../../src/data/catalog";

const { gelatina, chaufa } = products;

test.describe("Registro de consumos", () => {
  test("el cajero registra consumos y vuelve a la lista del sector", async ({ page, signIn, student }) => {
    const registro = new RegistroPage(page);
    const editor = new ConsumoPage(page);

    await signIn("cashier");
    await registro.goto();
    await registro.openSector(student.sector);
    await registro.student(student.fullName).click();
    await expect(editor.heading(student.fullName)).toBeVisible();

    await editor.add(gelatina.name, 2);
    await editor.add(chaufa.name);
    await expect(editor.quantity(gelatina.name)).toHaveValue("2");
    await expect(editor.quantity(chaufa.name)).toHaveValue("1");
    await expect(editor.total).toHaveText((2 * gelatina.price + chaufa.price).toFixed(2));

    await editor.save.click();
    await expect(page).toHaveURL(new RegExp(`/registro/${student.sector}`));
    await expect(registro.savedMessage).toBeVisible();

    // Lo guardado se conserva al volver a abrir el editor.
    await registro.student(student.fullName).click();
    await expect(editor.quantity(gelatina.name)).toHaveValue("2");
    await expect(editor.quantity(chaufa.name)).toHaveValue("1");
  });

  test("quitar unidades no baja de cero", async ({ page, signIn, student }) => {
    const editor = new ConsumoPage(page);
    await signIn("cashier");
    await page.goto(`/consumos/${student.id}`);

    await editor.add(gelatina.name);
    await editor.remove(gelatina.name, 2);
    await expect(editor.quantity(gelatina.name)).toHaveValue("0");
    await expect(editor.total).toHaveText("0.00");
  });

  test("el resumen del día muestra lo registrado por estudiante", async ({ page, signIn, api, student }) => {
    // Arrange por API, verificación por UI.
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);
    const saved = await cashier.saveConsumption(student.id, date, { [gelatina.name]: 2, [chaufa.name]: 1 });
    expect(saved.status()).toBe(303);

    await signIn("cashier");
    await page.goto(`/resumen/${student.sector}?fecha=${date}`);
    await expect(page.getByRole("heading", { name: "Resumen del Día" })).toBeVisible();

    const card = page.getByRole("article").filter({ hasText: student.fullName });
    await expect(card).toContainText(new RegExp(`${gelatina.name}\\s*×2`));
    await expect(card).toContainText(chaufa.name);
    await expect(card).toContainText("2 ítem(s)");
  });
});
