import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";
import { uniqueName } from "../../../src/data/unique";
import { addDays } from "../../../src/data/dates";

const { gelatina, keke } = products;

test.describe("Registro › Editor de consumos (API)", () => {
  test("[REG-ED-022] el editor de un estudiante inexistente responde 404", async ({ api }) => {
    const cashier = await api("cashier");

    await test.step("1. Abrir /consumos/999999: 404", async () => {
      expect((await cashier.http.get("/consumos/999999")).status()).toBe(404);
    });
    await test.step("2. Guardar consumos para ese id: 404, sin errores internos", async () => {
      const response = await cashier.post("/consumos/999999", { fecha: "2026-10-19", cantidad_1: 1 });
      expect(response.status()).toBe(404);
    });
  });

  test("[REG-ED-007] guardar sin token CSRF se rechaza y no escribe", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Guardar 4 gelatinas sin token CSRF", async () => {
      const response = await cashier.saveConsumption(student.id, date, { [gelatina.name]: 4 }, { csrf: false });
      expect(response.status()).toBe(403);
      expect(await response.text()).toContain("Token de seguridad expirado");
    });
    await test.step("2. Verificar: no se guardó nada", async () => {
      expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(0);
    });
  });

  test("[REG-ED-008] guardar dos veces la misma celda deja la última cantidad, no la suma", async ({
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Guardar 2 gelatinas y después 3 gelatinas y 1 keke", async () => {
      expect((await cashier.saveConsumption(student.id, date, { [gelatina.name]: 2 })).status()).toBe(303);
      expect(
        (await cashier.saveConsumption(student.id, date, { [gelatina.name]: 3, [keke.name]: 1 })).status(),
      ).toBe(303);
    });
    await test.step("2. Verificar: el editor muestra 3 gelatinas y 1 keke", async () => {
      const quantities = await cashier.quantities(student.id, date);
      expect(quantities[gelatina.name]).toBe(3);
      expect(quantities[keke.name]).toBe(1);
    });
    await test.step("3. Verificar: la tarjeta del resumen tiene una sola línea de gelatina (×3)", async () => {
      // Otros tests escriben en el mismo día: solo cuenta la tarjeta de este estudiante.
      const card = await cashier.summaryCard(student.sector, date, student.fullName);
      expect(card.match(new RegExp(`${gelatina.name}<span[^>]*>×\\d+</span>`, "g"))).toHaveLength(1);
      expect(card).toMatch(new RegExp(`${gelatina.name}<span[^>]*>×3</span>`));
    });
  });

  test("[REG-ED-009] bajar la cantidad guardada reemplaza el valor", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Guardar 3 gelatinas y después 1", async () => {
      await cashier.recordConsumption(student.id, date, { [gelatina.name]: 3 });
      expect((await cashier.saveConsumption(student.id, date, { [gelatina.name]: 1 })).status()).toBe(303);
    });
    await test.step("2. Verificar: queda 1 gelatina", async () => {
      expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(1);
    });
  });

  test("[REG-ED-010] cantidad cero elimina el consumo del día", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Guardar 2 gelatinas y después 0", async () => {
      await cashier.recordConsumption(student.id, date, { [gelatina.name]: 2 });
      expect((await cashier.saveConsumption(student.id, date, { [gelatina.name]: 0 })).status()).toBe(303);
    });
    await test.step("2. Verificar: el editor muestra 0 y el estudiante sale del resumen", async () => {
      expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(0);
      expect(await cashier.html(`/resumen/${student.sector}?fecha=${date}`)).not.toContain(student.fullName);
    });
  });

  test("[REG-ED-011] una cantidad negativa se rechaza y no cambia lo guardado", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Guardar 2 gelatinas", async () => {
      await cashier.recordConsumption(student.id, date, { [gelatina.name]: 2 });
    });
    await test.step("2. Intentar guardar -1 y verificar el rechazo (400)", async () => {
      const response = await cashier.saveConsumption(student.id, date, { [gelatina.name]: -1 });
      expect(response.status()).toBe(400);
      expect(await response.text()).toContain("La cantidad «-1» no es válida");
    });
    await test.step("3. Verificar: siguen guardadas 2 gelatinas", async () => {
      expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(2);
    });
  });

  test("[REG-ED-012] una cantidad mayor a 999 se rechaza y no cambia lo guardado", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Guardar 2 gelatinas", async () => {
      await cashier.recordConsumption(student.id, date, { [gelatina.name]: 2 });
    });
    await test.step("2. Intentar guardar 1000 y verificar el rechazo (400)", async () => {
      const response = await cashier.saveConsumption(student.id, date, { [gelatina.name]: 1000 });
      expect(response.status()).toBe(400);
      expect(await response.text()).toContain("La cantidad «1000» no es válida");
    });
    await test.step("3. Verificar: siguen guardadas 2 gelatinas", async () => {
      expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(2);
    });
  });

  test("[REG-ED-013] dos cajeros guardando la misma celda a la vez dejan uno de los dos valores, sin errores", async ({
    api,
    student,
  }) => {
    const [first, second] = await Promise.all([api("cashier"), api("cashier")]);
    const date = await first.today(student.id);

    for (let round = 1; round <= 10; round++) {
      await test.step(`${round}. Guardar 2 y 5 gelatinas a la vez y verificar el resultado`, async () => {
        const responses = await Promise.all([
          first.saveConsumption(student.id, date, { [gelatina.name]: 2 }),
          second.saveConsumption(student.id, date, { [gelatina.name]: 5 }),
        ]);
        expect(responses.map((r) => r.status())).toEqual([303, 303]);
        expect([2, 5]).toContain((await first.quantities(student.id, date))[gelatina.name]);
      });
    }
  });

  test("[REG-ED-026] lo consumido de un producto dado de baja no se puede aumentar", async ({
    api,
    student,
  }) => {
    const editor = await api("editor");
    const cashier = await api("cashier");
    const nombre = uniqueName("Sin venta");
    const date = await cashier.today(student.id);

    await test.step("1. Registrar 3 unidades de un producto y darlo de baja (por API)", async () => {
      const id = await editor.createProduct(nombre, "2.00");
      await cashier.recordConsumption(student.id, date, { [nombre]: 3 });
      expect((await editor.setProductActive(id, false)).status()).toBe(303);
    });
    await test.step("2. Enviar 5 unidades saltándose la interfaz", async () => {
      expect((await cashier.saveConsumption(student.id, date, { [nombre]: 5 })).status()).toBe(303);
    });
    await test.step("3. Verificar: siguen siendo 3", async () => {
      expect((await cashier.quantities(student.id, date))[nombre]).toBe(3);
    });
  });

  // Bug conocido: el test describe lo decidido y falla mientras la app no lo cumpla;
  // cuando pase, Playwright lo avisa: quitar test.fail y @bug.
  test.fail("[REG-ED-027] un consumo con fecha futura se rechaza y no se guarda", { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco guarda consumos con fecha futura (decisión del 2026-11-29: rechazarlos)" } }, async ({
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const today = await cashier.today(student.id);
    const tomorrow = addDays(today, 1);

    await test.step("1. Guardar 1 gelatina con la fecha de hoy: se acepta", async () => {
      expect((await cashier.saveConsumption(student.id, today, { [gelatina.name]: 1 })).status()).toBe(303);
    });
    await test.step("2. Guardar 2 gelatinas con la fecha de mañana: se rechaza", async () => {
      expect((await cashier.saveConsumption(student.id, tomorrow, { [gelatina.name]: 2 })).status()).toBe(400);
    });
    await test.step("3. Verificar: mañana no tiene consumos y lo de hoy sigue igual", async () => {
      expect((await cashier.quantities(student.id, tomorrow))[gelatina.name]).toBe(0);
      expect((await cashier.quantities(student.id, today))[gelatina.name]).toBe(1);
    });
  });

  // Bug conocido: el test describe lo decidido y falla mientras la app no lo cumpla;
  // cuando pase, Playwright lo avisa: quitar test.fail y @bug.
  test.fail("[REG-ED-023] al editar una celda, las unidades ya registradas conservan su precio y solo las nuevas toman el vigente", { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco reprecia todas las unidades de la celda al editarla (decisión del 2026-11-29: conservar el precio de cada unidad)" } }, async ({
    api,
    student,
  }) => {
    const editor = await api("editor");
    const cashier = await api("cashier");
    const nombre = uniqueName("Precio");
    const semana = "2026-10-12"; // lunes
    const martes = "2026-10-13";
    const subtotal = async () =>
      (await editor.html(`/comprobante/${student.id}?fecha=${semana}`)).match(/Subtotal semana:<\/span><span[^>]*>(S\/ [\d.]+)</)?.[1];

    await test.step("1. Registrar 2 unidades a S/ 2.00 (S/ 4.00, por API)", async () => {
      const id = await editor.createProduct(nombre, "2.00");
      await cashier.recordConsumption(student.id, martes, { [nombre]: 2 });
      expect(await subtotal()).toBe("S/ 4.00");
      expect((await editor.updateProduct(id, nombre, "3.00")).status()).toBe(303);
    });
    await test.step("2. Con el precio ya en S/ 3.00, verificar: lo registrado no cambia", async () => {
      expect(await subtotal()).toBe("S/ 4.00");
    });
    await test.step("3. Subir la celda a 3 unidades", async () => {
      await cashier.recordConsumption(student.id, martes, { [nombre]: 3 });
    });
    await test.step("4. Verificar: 2 × S/ 2.00 + 1 × S/ 3.00 = S/ 7.00, no 3 × S/ 3.00", async () => {
      expect(await subtotal()).toBe("S/ 7.00");
    });
  });
});
