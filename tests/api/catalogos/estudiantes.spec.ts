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

  // Bug conocido: el test describe lo decidido y falla mientras la app no lo cumpla;
  // cuando pase, Playwright lo avisa: quitar test.fail y @bug.
  test.fail("[CAT-EST-010] un nombre con saltos de línea o caracteres de control se rechaza; los espacios de los extremos se recortan", { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco acepta nombres con saltos de línea o caracteres de control (decisión del 2026-11-29: rechazarlos y recortar espacios)" } }, async ({
    api,
  }) => {
    const editor = await api("editor");
    const apellidos = `E2E Limpio ${uniqueSuffix().toUpperCase()}`;

    for (const [n, [caso, nombres]] of [
      ["un salto de línea", "Ana\nMaría"],
      ["un tabulador", "Ana\tMaría"],
      ["un carácter de control", "Ana\u0007María"],
    ].entries()) {
      await test.step(`${n + 1}. Registrar un nombre con ${caso}: se rechaza`, async () => {
        expect((await editor.post("/estudiantes", { nombres, apellidos, id_grado: 3 })).status()).toBe(400);
      });
    }
    await test.step("4. Registrar «  Ana  » con espacios en los extremos: se acepta recortado", async () => {
      expect((await editor.post("/estudiantes", { nombres: "  Ana  ", apellidos: `  ${apellidos}  `, id_grado: 3 })).status()).toBe(303);
      expect(await editor.findStudentId("menor", apellidos, "Ana")).not.toBeNull();
    });
  });

  // Bug conocido: el test describe lo decidido y falla mientras la app no lo cumpla;
  // cuando pase, Playwright lo avisa: quitar test.fail y @bug.
  test.fail("[CAT-EST-011] un estudiante con el mismo nombre y grado que otro se rechaza, sin distinguir mayúsculas ni espacios", { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco acepta estudiantes duplicados en el mismo grado (decisión del 2026-11-29: rechazarlos)" } }, async ({
    api,
  }) => {
    const editor = await api("editor");
    const apellidos = `E2E Duplicado ${uniqueSuffix().toUpperCase()}`;

    await test.step("1. Registrar al estudiante", async () => {
      expect((await editor.post("/estudiantes", { nombres: "Ana", apellidos, id_grado: 3 })).status()).toBe(303);
    });
    await test.step("2. Registrarlo otra vez en minúsculas y con espacios: se rechaza", async () => {
      const response = await editor.post("/estudiantes", { nombres: " ana ", apellidos: ` ${apellidos.toLowerCase()} `, id_grado: 3 });
      expect(response.status()).toBe(400);
    });
    await test.step("3. Verificar: hay un solo estudiante con ese nombre", async () => {
      const html = await editor.html("/estudiantes");
      expect(html.toLowerCase().split(apellidos.toLowerCase()).length - 1).toBe(1);
    });
  });
});
