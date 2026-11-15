import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";

const { gelatina, chaufa } = products;

// El cierre suma TODO lo del día: cada caso usa un día propio del pasado que ningún
// otro test toca, para que los totales sean exactos aunque los tests corran en paralelo.
test.describe("Reportes › Cierre del día (API)", () => {
  test("[REP-CIE-001] «Vendido» es la suma de los consumos del día", async ({ api, student, newStudent }) => {
    const day = "2025-02-03";
    const cashier = await api("cashier");
    const otro = await newStudent();

    await test.step("1. Registrar S/ 3.00 y S/ 3.50 de consumo a dos estudiantes ese día", async () => {
      await cashier.saveConsumption(student.id, day, { [gelatina.name]: 2 });
      await cashier.saveConsumption(otro.id, day, { [chaufa.name]: 1 });
    });
    await test.step("2. Verificar: el cierre del día vende S/ 6.50", async () => {
      expect((await (await api("editor")).dayClose(day)).sold).toBe("S/ 6.50");
    });
  });

  test("[REP-CIE-002] «Cobrado» es la suma de los pagos del día, y se listan", async ({
    api,
    student,
    newStudent,
  }) => {
    const day = "2025-02-04";
    const editor = await api("editor");
    const otro = await newStudent();

    await test.step("1. Registrar abonos de S/ 2.00 y S/ 1.50 de dos estudiantes con esa fecha", async () => {
      expect((await editor.pay(student.id, "2.00", { date: day })).status()).toBe(303);
      expect((await editor.pay(otro.id, "1.50", { date: day })).status()).toBe(303);
    });
    await test.step("2. Verificar: cobrado S/ 3.50 y ambos pagos en la lista del día", async () => {
      const cierre = await editor.dayClose(day);
      expect(cierre.collected).toBe("S/ 3.50");
      expect(cierre.payment(student.fullName)).toBe("S/ 2.00");
      expect(cierre.payment(otro.fullName)).toBe("S/ 1.50");
    });
  });

  test("[REP-CIE-003] el desglose por sector y producto suma lo mismo que el total", async ({
    api,
    newStudent,
  }) => {
    const day = "2025-02-05";
    const cashier = await api("cashier");
    const menor = await newStudent(3); // 1ro de Secundaria
    const mayor = await newStudent(6); // 4to de Secundaria

    await test.step("1. Registrar 2 gelatinas (sector menor) y 1 chaufa (sector mayor) ese día", async () => {
      await cashier.saveConsumption(menor.id, day, { [gelatina.name]: 2 });
      await cashier.saveConsumption(mayor.id, day, { [chaufa.name]: 1 });
    });
    await test.step("2. Verificar: S/ 3.00 en el menor, S/ 3.50 en el mayor y S/ 6.50 vendidos", async () => {
      const cierre = await (await api("editor")).dayClose(day);
      expect(cierre.lowerSector).toBe("S/ 3.00");
      expect(cierre.upperSector).toBe("S/ 3.50");
      expect(cierre.sold).toBe("S/ 6.50");
    });
    await test.step("3. Verificar: ventas por producto con unidades y totales", async () => {
      const cierre = await (await api("editor")).dayClose(day);
      expect(cierre.product(gelatina.name)).toEqual({ units: 2, total: "S/ 3.00" });
      expect(cierre.product(chaufa.name)).toEqual({ units: 1, total: "S/ 3.50" });
    });
  });
});
