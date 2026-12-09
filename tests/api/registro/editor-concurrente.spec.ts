import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";

const { gelatina, keke } = products;

// Desde cnsv-kiosco v1.0.7 el editor envía la cantidad que mostró al abrirse y un token de un
// solo uso: la app guarda solo la diferencia y no aplica dos veces el mismo formulario.
test.describe("Registro › Editor abierto en dos dispositivos (API)", () => {
  test("[REG-ED-029] dos cajeros con el mismo estudiante abierto no se pisan las ventas", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);
    await cashier.recordConsumption(student.id, date, { [gelatina.name]: 1 });

    const [a, b] = await test.step("1. Los dos cajeros abren el editor del estudiante (1 gelatina)", async () =>
      Promise.all([cashier.openEditor(student.id, date), cashier.openEditor(student.id, date)]),
    );
    await test.step("2. A sube la gelatina a 2 y guarda", async () => {
      expect((await cashier.saveEditor(a, { [gelatina.name]: 2 })).status()).toBe(303);
    });
    await test.step("3. B, que todavía ve 1 gelatina, agrega 1 keke y guarda", async () => {
      expect((await cashier.saveEditor(b, { [keke.name]: 1 })).status()).toBe(303);
    });
    await test.step("4. Verificar: quedan las dos ventas (2 gelatinas y 1 keke)", async () => {
      const quantities = await cashier.quantities(student.id, date);
      expect(quantities[gelatina.name]).toBe(2);
      expect(quantities[keke.name]).toBe(1);
    });
  });

  test("[REG-ED-030] reenviar el mismo formulario del editor no suma la venta dos veces", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);
    const form = await cashier.openEditor(student.id, date);

    await test.step("1. Guardar 1 gelatina", async () => {
      const response = await cashier.saveEditor(form, { [gelatina.name]: 1 });
      expect(response.headers().location).toMatch(/ok=consumo$/);
    });
    await test.step("2. Enviar otra vez el mismo formulario (reintento tras un corte de red): avisa que ya estaba guardado", async () => {
      const response = await cashier.saveEditor(form, { [gelatina.name]: 1 });
      expect(response.status()).toBe(303);
      expect(response.headers().location).toMatch(/ok=consumo-duplicado$/);
      expect(await cashier.html(response.headers().location!)).toContain(
        "Ese consumo ya estaba guardado: no se guardó de nuevo",
      );
    });
    await test.step("3. Verificar: el estudiante tiene 1 gelatina, no 2", async () => {
      expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(1);
    });
  });

  test("[REG-ED-031] un formulario del editor con un token inválido no guarda nada y avisa", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);
    const form = await cashier.openEditor(student.id, date);

    await test.step("1. Guardar 1 gelatina con un token inventado: avisa que el formulario venció", async () => {
      const response = await cashier.saveEditor(form, { [gelatina.name]: 1 }, { token: "inventado" });
      expect(response.status()).toBe(303);
      expect(response.headers().location).toMatch(/ok=consumo-vencido$/);
      expect(await cashier.html(response.headers().location!)).toContain(
        "El formulario venció y el consumo no se guardó: vuelve a abrir al estudiante y regístralo",
      );
    });
    await test.step("2. Verificar: no se guardó la gelatina", async () => {
      expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(0);
    });
  });
});
