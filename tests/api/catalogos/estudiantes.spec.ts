import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";
import { uniqueSuffix } from "../../../src/data/unique";

test.describe("Catálogos › Estudiantes (API)", () => {
  test("[CAT-EST-003] más de 100 caracteres se rechaza", async ({ api }) => {
    const editor = await api("editor");
    const apellidos = "A".repeat(101);

    await test.step("1. Registrar un estudiante con apellidos de 101 caracteres", async () => {
      const response = await editor.post("/estudiantes", { nombres: "Largo", apellidos, id_grado: 3 });
      expect(response.status()).toBe(400);
      expect(await response.text()).toContain("El campo «Apellidos» admite como máximo 100 caracteres.");
    });
    await test.step("2. Verificar: no se registró", async () => {
      expect(await editor.findStudentId("menor", apellidos, "Largo")).toBeNull();
    });
  });

  test("[CAT-EST-008] un grado inexistente se rechaza", async ({ api }) => {
    const editor = await api("editor");
    const apellidos = `E2E Grado ${uniqueSuffix().toUpperCase()}`;

    for (const [n, grado] of ["99", "0", "abc"].entries()) {
      await test.step(`${n + 1}. Registrar con grado «${grado}»: rechazado`, async () => {
        const response = await editor.post("/estudiantes", { nombres: "Sin", apellidos, id_grado: grado });
        expect(response.status()).toBe(400);
        expect(await response.text()).toContain("Selecciona un grado válido.");
      });
    }
  });

  test("[CAT-EST-009] dar de baja a un estudiante mientras un cajero le registra consumos no produce errores", async ({
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const editor = await api("editor");
    const date = await cashier.today(student.id);

    for (let round = 1; round <= 5; round++) {
      await test.step(`${round}. Guardar un consumo y dar de baja / reactivar a la vez`, async () => {
        const [save, estado] = await Promise.all([
          cashier.saveConsumption(student.id, date, { [products.gelatina.name]: round }),
          editor.setStudentActive(student.id, round % 2 === 0),
        ]);
        // Si la baja llegó primero, el guardado responde 404 (estudiante inactivo): nunca un error interno.
        expect([303, 404]).toContain(save.status());
        expect(estado.status()).toBe(303);
      });
    }
  });
});
