import { expect, test } from "../../../src/fixtures";

test.describe("Registro › Lista del sector (API)", () => {
  test("[REG-LIS-002] un estudiante dado de baja no aparece", async ({ api, student }) => {
    const editor = await api("editor");

    await test.step("1. Verificar que aparece en la lista de su sector", async () => {
      expect(await editor.findStudentId(student.sector, student.apellidos, student.nombres)).toBe(student.id);
    });
    await test.step("2. Darlo de baja", async () => {
      expect((await editor.setStudentActive(student.id, false)).status()).toBe(303);
    });
    await test.step("3. Verificar: ya no aparece", async () => {
      expect(await editor.findStudentId(student.sector, student.apellidos, student.nombres)).toBeNull();
    });
  });

  test("[REG-LIS-006] un sector inexistente responde 404", async ({ api }) => {
    const cashier = await api("cashier");

    for (const [n, sector] of ["intermedio", "MENOR", "1"].entries()) {
      await test.step(`${n + 1}. Abrir /registro/${sector}: 404`, async () => {
        expect((await cashier.http.get(`/registro/${sector}`)).status()).toBe(404);
      });
    }
  });
});
