import { expect, test } from "../../../src/fixtures";

test.describe("Registro › Lista del sector (API)", () => {
  test("[REG-LIS-006] un sector inexistente responde 404", async ({ api }) => {
    const cashier = await api("cashier");

    for (const [n, sector] of ["intermedio", "MENOR", "1"].entries()) {
      await test.step(`${n + 1}. Abrir /registro/${sector}: 404`, async () => {
        expect((await cashier.http.get(`/registro/${sector}`)).status()).toBe(404);
      });
    }
  });


  test("[REG-LIS-009] la lista de Profesores muestra solo a los profesores", async ({ api, student, teacher }) => {
    const cashier = await api("cashier");

    await test.step("1. Abrir /registro/profesores", async () => {
      await cashier.html("/registro/profesores");
    });
    await test.step("2. Verificar: está el profesor y no el estudiante", async () => {
      expect(await cashier.findStudentId("profesores", teacher.apellidos, teacher.nombres)).toBe(teacher.id);
      expect(await cashier.findStudentId("profesores", student.apellidos, student.nombres)).toBeNull();
    });
  });

  test("[REG-LIS-010] los sectores de estudiantes no muestran a los profesores", async ({ api, teacher }) => {
    const cashier = await api("cashier");

    for (const [n, sector] of (["menor", "mayor"] as const).entries()) {
      await test.step(`${n + 1}. Verificar: el profesor no aparece en /registro/${sector}`, async () => {
        expect(await cashier.findStudentId(sector, teacher.apellidos, teacher.nombres)).toBeNull();
      });
    }
  });
});
