import { expect, test } from "../../../src/fixtures";
import { ConsumoPage } from "../../../src/pages/ConsumoPage";
import { RegistroPage } from "../../../src/pages/RegistroPage";
import { products } from "../../../src/data/catalog";

const { gelatina, chaufa } = products;

test.describe("Registro › Editor de consumos", () => {
  test("[REG-ED-001] el cajero registra consumos y vuelve a la lista del sector", async ({
    page,
    signIn,
    student,
  }) => {
    const registro = new RegistroPage(page);
    const editor = new ConsumoPage(page);

    await test.step("1. Iniciar sesión como cajero", async () => {
      await signIn("cashier");
    });
    await test.step("2. Entrar al sector y abrir al estudiante", async () => {
      await registro.goto();
      await registro.openSector(student.sector);
      await registro.student(student.fullName).click();
      await expect(editor.heading(student.fullName)).toBeVisible();
    });
    await test.step("3. Agregar 2 gelatinas y 1 chaufa", async () => {
      await editor.add(gelatina.name, 2);
      await editor.add(chaufa.name);
      await expect(editor.quantity(gelatina.name)).toHaveValue("2");
      await expect(editor.quantity(chaufa.name)).toHaveValue("1");
    });
    await test.step("4. Verificar: el total del día se calcula", async () => {
      await expect(editor.total).toHaveText((2 * gelatina.price + chaufa.price).toFixed(2));
    });
    await test.step("5. Guardar y verificar: vuelve a la lista del sector con el mensaje", async () => {
      await editor.save.click();
      await expect(page).toHaveURL(new RegExp(`/registro/${student.sector}`));
      await expect(registro.savedMessage).toBeVisible();
    });
    await test.step("6. Verificar: lo guardado se conserva al volver a abrir el editor", async () => {
      await registro.student(student.fullName).click();
      await expect(editor.quantity(gelatina.name)).toHaveValue("2");
      await expect(editor.quantity(chaufa.name)).toHaveValue("1");
    });
  });

  test("[REG-ED-002] quitar unidades no baja de cero", async ({ page, signIn, student }) => {
    const editor = new ConsumoPage(page);
    await test.step("1. Abrir el editor del estudiante como cajero", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}`);
    });
    await test.step("2. Agregar 1 gelatina y quitar 2", async () => {
      await editor.add(gelatina.name);
      await editor.remove(gelatina.name, 2);
    });
    await test.step("3. Verificar: la cantidad y el total quedan en cero", async () => {
      await expect(editor.quantity(gelatina.name)).toHaveValue("0");
      await expect(editor.total).toHaveText("0.00");
    });
  });

  test("[REG-ED-003] bajar las unidades de un producto ya guardado deja la nueva cantidad", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const editor = new ConsumoPage(page);
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Registrar 3 gelatinas (por API)", async () => {
      await cashier.saveConsumption(student.id, date, { [gelatina.name]: 3 });
    });
    await test.step("2. Abrir el editor desde el enlace del sector", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?fecha=${date}&sector=${student.sector}`);
      await expect(editor.quantity(gelatina.name)).toHaveValue("3");
    });
    await test.step("3. Quitar 1 gelatina y guardar", async () => {
      await editor.remove(gelatina.name);
      await expect(editor.total).toHaveText((2 * gelatina.price).toFixed(2));
      await editor.save.click();
      await expect(new RegistroPage(page).savedMessage).toBeVisible();
    });
    await test.step("4. Verificar: quedaron 2 gelatinas guardadas", async () => {
      expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(2);
    });
  });

  test("[REG-ED-004] dejar un producto en cero lo quita del día y conserva los demás", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const editor = new ConsumoPage(page);
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Registrar 2 gelatinas y 1 chaufa (por API)", async () => {
      await cashier.saveConsumption(student.id, date, { [gelatina.name]: 2, [chaufa.name]: 1 });
    });
    await test.step("2. Abrir el editor, quitar las 2 gelatinas y guardar", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?fecha=${date}&sector=${student.sector}`);
      await editor.remove(gelatina.name, 2);
      await expect(editor.total).toHaveText(chaufa.price.toFixed(2));
      await editor.save.click();
      await expect(new RegistroPage(page).savedMessage).toBeVisible();
    });
    await test.step("3. Verificar: el resumen del día muestra solo la chaufa", async () => {
      await page.goto(`/resumen/${student.sector}?fecha=${date}`);
      const card = page.getByRole("article").filter({ hasText: student.fullName });
      await expect(card).toContainText(chaufa.name);
      await expect(card).not.toContainText(gelatina.name);
      await expect(card).toContainText("1 ítem(s)");
    });
  });

  test("[REG-ED-005] dejar todos los productos en cero quita al estudiante del resumen del día", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const editor = new ConsumoPage(page);
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Registrar 1 gelatina (por API)", async () => {
      await cashier.saveConsumption(student.id, date, { [gelatina.name]: 1 });
    });
    await test.step("2. Abrir el editor, quitar la gelatina y guardar", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?fecha=${date}&sector=${student.sector}`);
      await editor.remove(gelatina.name);
      await editor.save.click();
      await expect(new RegistroPage(page).savedMessage).toBeVisible();
    });
    await test.step("3. Verificar: el estudiante ya no aparece en el resumen del día", async () => {
      await page.goto(`/resumen/${student.sector}?fecha=${date}`);
      await expect(page.getByRole("heading", { name: "Resumen del Día" })).toBeVisible();
      await expect(page.getByRole("article").filter({ hasText: student.fullName })).toHaveCount(0);
    });
  });

  test("[REG-ED-018] un estudiante dado de baja muestra el aviso y no permite guardar", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const editor = new ConsumoPage(page);

    await test.step("1. Dar de baja al estudiante (por API)", async () => {
      expect((await (await api("editor")).setStudentActive(student.id, false)).status()).toBe(303);
    });
    await test.step("2. Abrir su editor de consumos como cajero", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?sector=${student.sector}`);
    });
    await test.step("3. Verificar: aviso de baja y «Guardar Cambios» deshabilitado", async () => {
      await expect(page.getByText("Este estudiante está dado de baja")).toBeVisible();
      await expect(editor.save).toBeDisabled();
    });
  });

  // Bug conocido: test.fail() espera que falle; Playwright avisa cuando la app lo corrija.
  test(
    "[REG-ED-006] el cajero que abre el editor sin sector ve el mensaje de guardado",
    {
      tag: "@bug",
      annotation: {
        type: "bug",
        description:
          "cnsv-kiosco: url_volver redirige a Inicio (/), que el cajero no puede ver; rebota a /registro y se pierde el mensaje",
      },
    },
    async ({ page, signIn, student }) => {
      test.fail();
      const editor = new ConsumoPage(page);
      await test.step("1. Abrir el editor sin el parámetro sector", async () => {
        await signIn("cashier");
        await page.goto(`/consumos/${student.id}`);
      });
      await test.step("2. Agregar 1 gelatina y guardar", async () => {
        await editor.add(gelatina.name);
        await editor.save.click();
      });
      await test.step("3. Verificar: se ve el mensaje de guardado", async () => {
        await expect(new RegistroPage(page).savedMessage).toBeVisible({ timeout: 5_000 });
      });
    },
  );
});
