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

  test("[REG-ED-014] escribir la cantidad a mano actualiza el total y se guarda", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const editor = new ConsumoPage(page);

    await test.step("1. Abrir el editor del estudiante como cajero", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?sector=${student.sector}`);
    });
    await test.step("2. Escribir 4 en la cantidad de gelatina", async () => {
      await editor.quantity(gelatina.name).fill("4");
      await expect(editor.total).toHaveText((4 * gelatina.price).toFixed(2));
    });
    await test.step("3. Guardar y verificar: quedaron 4 gelatinas", async () => {
      await editor.save.click();
      await expect(new RegistroPage(page).savedMessage).toBeVisible();
      const cashier = await api("cashier");
      expect((await cashier.quantities(student.id, await cashier.today(student.id)))[gelatina.name]).toBe(4);
    });
  });

  test("[REG-ED-015] una cantidad decimal o negativa escrita a mano no se envía", async ({ page, signIn, student }) => {
    const editor = new ConsumoPage(page);

    await test.step("1. Abrir el editor del estudiante como cajero", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?sector=${student.sector}`);
    });
    for (const [n, valor, regla] of [
      [2, "1.5", "stepMismatch"],
      [3, "-1", "rangeUnderflow"],
    ] as const) {
      await test.step(`${n}. Escribir «${valor}» y guardar: el navegador bloquea el envío`, async () => {
        await editor.quantity(gelatina.name).fill(valor);
        await editor.save.click();
        await expect(page).toHaveURL(new RegExp(`/consumos/${student.id}`));
        await expect(editor.quantity(gelatina.name)).toHaveJSProperty(`validity.${regla}`, true);
      });
    }
  });

  test("[REG-ED-016] escribir 1000 en la cantidad no se envía", async ({ page, signIn, student }) => {
    const editor = new ConsumoPage(page);

    await test.step("1. Abrir el editor del estudiante como cajero", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?sector=${student.sector}`);
    });
    await test.step("2. Escribir 1000 y guardar: el navegador bloquea el envío (máximo 999)", async () => {
      await editor.quantity(gelatina.name).fill("1000");
      await editor.save.click();
      await expect(page).toHaveURL(new RegExp(`/consumos/${student.id}`));
      await expect(editor.quantity(gelatina.name)).toHaveJSProperty("validity.rangeOverflow", true);
    });
  });

  test("[REG-ED-017] un producto dado de baja no aparece en el editor", async ({ page, signIn, student }) => {
    const editor = new ConsumoPage(page);

    await test.step("1. Abrir el editor del estudiante como cajero", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?sector=${student.sector}`);
      await expect(editor.quantity(gelatina.name)).toBeVisible();
    });
    await test.step("2. Verificar: los productos inactivos del catálogo no se ofrecen", async () => {
      for (const inactivo of ["Agua mineral", "Arroz con pollo"]) {
        await expect(editor.quantity(inactivo), inactivo).toHaveCount(0);
      }
    });
  });

  test("[REG-ED-019] registrar consumos en un día pasado", async ({ page, signIn, student }) => {
    const editor = new ConsumoPage(page);
    const dia = "2026-10-20";

    await test.step("1. Abrir el editor del estudiante para el martes 20/10/2026", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?fecha=${dia}&sector=${student.sector}`);
      await expect(page.getByText("martes, 20 de octubre de 2026")).toBeVisible();
    });
    await test.step("2. Agregar 1 gelatina y guardar", async () => {
      await editor.add(gelatina.name);
      await editor.save.click();
      await expect(new RegistroPage(page).savedMessage).toBeVisible();
    });
    await test.step("3. Verificar: el resumen de ese día muestra el consumo", async () => {
      await page.goto(`/resumen/${student.sector}?fecha=${dia}`);
      await expect(page.getByRole("article").filter({ hasText: student.fullName })).toContainText(gelatina.name);
    });
  });

  test("[REG-ED-020] «Cancelar y Volver» no guarda los cambios", async ({ page, signIn, api, student }) => {
    const editor = new ConsumoPage(page);

    await test.step("1. Abrir el editor, agregar 3 gelatinas y pulsar «Cancelar y Volver»", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?sector=${student.sector}`);
      await editor.add(gelatina.name, 3);
      await page.getByRole("link", { name: "Cancelar y Volver" }).click();
      await expect(page).toHaveURL(new RegExp(`/registro/${student.sector}`));
    });
    await test.step("2. Verificar: no se guardó nada", async () => {
      const cashier = await api("cashier");
      expect((await cashier.quantities(student.id, await cashier.today(student.id)))[gelatina.name]).toBe(0);
    });
  });

  test("[REG-ED-021] doble clic en «Guardar Cambios» guarda una sola vez y sin errores", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const editor = new ConsumoPage(page);

    await test.step("1. Abrir el editor y agregar 2 gelatinas", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?sector=${student.sector}`);
      await editor.add(gelatina.name, 2);
    });
    await test.step("2. Hacer doble clic en «Guardar Cambios»", async () => {
      await editor.save.dblclick();
      await expect(new RegistroPage(page).savedMessage).toBeVisible();
    });
    await test.step("3. Verificar: quedaron exactamente 2 gelatinas", async () => {
      const cashier = await api("cashier");
      expect((await cashier.quantities(student.id, await cashier.today(student.id)))[gelatina.name]).toBe(2);
    });
  });

  test("[REG-ED-025] lo consumido de un producto dado de baja se puede reducir desde «Histórico»", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const consumo = new ConsumoPage(page);
    const editor = await api("editor");
    const cashier = await api("cashier");
    const nombre = `E2E Histórico ${Date.now().toString(36)}`;
    const date = await cashier.today(student.id);

    await test.step("1. Registrar 3 unidades de un producto y darlo de baja (por API)", async () => {
      const id = await editor.createProduct(nombre, "2.00");
      await cashier.saveConsumption(student.id, date, { [nombre]: 3 });
      expect((await editor.setProductActive(id, false)).status()).toBe(303);
    });
    await test.step("2. Abrir el editor: aparece en «Histórico» con sus 3 unidades y sin «Agregar»", async () => {
      await signIn("cashier");
      await page.goto(`/consumos/${student.id}?fecha=${date}&sector=${student.sector}`);
      await expect(page.getByText("Histórico", { exact: true })).toBeVisible();
      await expect(consumo.quantity(nombre)).toHaveValue("3");
      await expect(consumo.addButton(nombre)).toHaveCount(0);
    });
    await test.step("3. Quitar una unidad y guardar", async () => {
      await consumo.remove(nombre);
      await expect(consumo.total).toHaveText("4.00");
      await consumo.save.click();
      await expect(page).toHaveURL(new RegExp(`/registro/${student.sector}`));
    });
    await test.step("4. Verificar: quedan 2 unidades", async () => {
      expect((await cashier.quantities(student.id, date))[nombre]).toBe(2);
    });
  });

  test("[REG-ED-026] lo consumido de un producto dado de baja no se puede aumentar", async ({ api, student }) => {
    const editor = await api("editor");
    const cashier = await api("cashier");
    const nombre = `E2E Sin venta ${Date.now().toString(36)}`;
    const date = await cashier.today(student.id);

    await test.step("1. Registrar 3 unidades de un producto y darlo de baja (por API)", async () => {
      const id = await editor.createProduct(nombre, "2.00");
      await cashier.saveConsumption(student.id, date, { [nombre]: 3 });
      expect((await editor.setProductActive(id, false)).status()).toBe(303);
    });
    await test.step("2. Enviar 5 unidades saltándose la interfaz", async () => {
      expect((await cashier.saveConsumption(student.id, date, { [nombre]: 5 })).status()).toBe(303);
    });
    await test.step("3. Verificar: siguen siendo 3", async () => {
      expect((await cashier.quantities(student.id, date))[nombre]).toBe(3);
    });
  });

  test("[REG-ED-024] un consumo del domingo hace aparecer el domingo en la tabla semanal", async ({
    page,
    signIn,
    student,
  }) => {
    const editor = new ConsumoPage(page);
    const domingo = "2026-08-30";

    await test.step("1. Registrar 1 gelatina el domingo 30/08/2026 desde el editor", async () => {
      await signIn("editor");
      await page.goto(`/consumos/${student.id}?fecha=${domingo}&grado=${student.gradeId}`);
      await editor.add(gelatina.name);
      await editor.save.click();
    });
    await test.step("2. Verificar: vuelve a la tabla semanal, que ahora muestra el domingo con el consumo", async () => {
      // Abierto desde la tabla (con grado), al guardar la app vuelve sola a la semana del consumo.
      await expect(page).toHaveURL(new RegExp(`fecha=${domingo}`));
      await expect(page.locator("thead th", { hasText: "Dom 30/08" })).toBeVisible();
      await expect(page.getByRole("row").filter({ hasText: student.fullName })).toContainText("S/ 1.50");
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

  // Regresión: este caso encontró el bug; ahora vigila que no vuelva.
  test(
    "[REG-ED-006] el cajero que abre el editor sin sector ve el mensaje de guardado",
    {
      annotation: {
        type: "regresión",
        description:
          "Bug corregido en cnsv-kiosco 65acf3e: sin sector ni grado, guardar iba a Inicio (que el cajero no puede ver) y se perdía el mensaje",
      },
    },
    async ({ page, signIn, student }) => {
      const editor = new ConsumoPage(page);
      await test.step("1. Abrir el editor sin el parámetro sector", async () => {
        await signIn("cashier");
        await page.goto(`/consumos/${student.id}`);
      });
      await test.step("2. Agregar 1 gelatina y guardar", async () => {
        await editor.add(gelatina.name);
        await editor.save.click();
      });
      await test.step("3. Verificar: vuelve a la lista de su sector con el mensaje de guardado", async () => {
        await expect(new RegistroPage(page).savedMessage).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/registro/${student.sector}`));
      });
    },
  );
});
