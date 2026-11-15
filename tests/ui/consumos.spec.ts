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

  test("bajar las unidades de un producto ya guardado deja la nueva cantidad", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);
    await cashier.saveConsumption(student.id, date, { [gelatina.name]: 3 });

    const editor = new ConsumoPage(page);
    await signIn("cashier");
    await page.goto(`/consumos/${student.id}?fecha=${date}&sector=${student.sector}`);
    await expect(editor.quantity(gelatina.name)).toHaveValue("3");

    await editor.remove(gelatina.name);
    await expect(editor.total).toHaveText((2 * gelatina.price).toFixed(2));
    await editor.save.click();
    await expect(new RegistroPage(page).savedMessage).toBeVisible();

    expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(2);
  });

  test("dejar un producto en cero lo quita del día y conserva los demás", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);
    await cashier.saveConsumption(student.id, date, { [gelatina.name]: 2, [chaufa.name]: 1 });

    const editor = new ConsumoPage(page);
    await signIn("cashier");
    await page.goto(`/consumos/${student.id}?fecha=${date}&sector=${student.sector}`);
    await editor.remove(gelatina.name, 2);
    await expect(editor.total).toHaveText(chaufa.price.toFixed(2));
    await editor.save.click();
    await expect(new RegistroPage(page).savedMessage).toBeVisible();

    await page.goto(`/resumen/${student.sector}?fecha=${date}`);
    const card = page.getByRole("article").filter({ hasText: student.fullName });
    await expect(card).toContainText(chaufa.name);
    await expect(card).not.toContainText(gelatina.name);
    await expect(card).toContainText("1 ítem(s)");
  });

  test("dejar todos los productos en cero quita al estudiante del resumen del día", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);
    await cashier.saveConsumption(student.id, date, { [gelatina.name]: 1 });

    const editor = new ConsumoPage(page);
    await signIn("cashier");
    await page.goto(`/consumos/${student.id}?fecha=${date}&sector=${student.sector}`);
    await editor.remove(gelatina.name);
    await editor.save.click();
    await expect(new RegistroPage(page).savedMessage).toBeVisible();

    await page.goto(`/resumen/${student.sector}?fecha=${date}`);
    await expect(page.getByRole("heading", { name: "Resumen del Día" })).toBeVisible();
    await expect(page.getByRole("article").filter({ hasText: student.fullName })).toHaveCount(0);
  });

  // Bug conocido: test.fail() espera que falle; Playwright avisa cuando la app lo corrija.
  test(
    "el cajero que abre el editor sin sector ve el mensaje de guardado",
    { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco: url_volver redirige a Inicio (/), que el cajero no puede ver; rebota a /registro y se pierde el mensaje" } },
    async ({ page, signIn, student }) => {
      test.fail();
      const editor = new ConsumoPage(page);
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}`);
      await editor.add(gelatina.name);
      await editor.save.click();
      await expect(new RegistroPage(page).savedMessage).toBeVisible({ timeout: 5_000 });
    },
  );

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
