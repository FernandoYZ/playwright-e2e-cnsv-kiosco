import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";

const { gelatina } = products;

test.describe("Registro › Resumen del día (API)", () => {
  test("[REG-RES-005] el resumen de Profesores lista solo los consumos de profesores", async ({
    api,
    student,
    teacher,
  }) => {
    const cashier = await api("cashier");
    const today = await cashier.today(teacher.id);

    await test.step("1. Registrar 1 gelatina a un profesor y a un estudiante, hoy", async () => {
      await cashier.recordConsumption(teacher.id, today, { [gelatina.name]: 1 });
      await cashier.recordConsumption(student.id, today, { [gelatina.name]: 1 });
    });
    await test.step("2. Verificar: el resumen de Profesores tiene al profesor y no al estudiante", async () => {
      expect(await cashier.summaryCard("profesores", today, teacher.fullName)).toContain(gelatina.name);
      expect(await cashier.summaryCard("profesores", today, student.fullName)).toBe("");
    });
    await test.step("3. Verificar: el resumen del sector del estudiante no tiene al profesor", async () => {
      expect(await cashier.summaryCard(student.sector, today, teacher.fullName)).toBe("");
    });
  });
});
