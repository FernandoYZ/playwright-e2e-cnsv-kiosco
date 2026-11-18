import { expect, test } from "../../../src/fixtures";
import { sectorOf } from "../../../src/data/catalog";
import { uniqueSuffix } from "../../../src/data/unique";

test.describe("Auth › Permisos (API)", () => {
  test("[AUTH-PER-006] el cajero no puede abrir el comprobante ni la gestión de pagos", async ({ api, student }) => {
    const cashier = await api("cashier");

    for (const [n, ruta] of [`/comprobante/${student.id}`, `/pagos/${student.id}`].entries()) {
      await test.step(`${n + 1}. Abrir ${ruta}: vuelve al Registro`, async () => {
        const response = await cashier.http.get(ruta, { maxRedirects: 0 });
        expect(response.status()).toBe(303);
        expect(response.headers().location).toBe("/registro");
      });
    }
  });

  test("[AUTH-PER-007] el cajero no puede abrir el Cierre del día", async ({ api }) => {
    const cashier = await api("cashier");

    await test.step("1. Abrir /cierre: vuelve al Registro", async () => {
      const response = await cashier.http.get("/cierre", { maxRedirects: 0 });
      expect(response.status()).toBe(303);
      expect(response.headers().location).toBe("/registro");
    });
  });

  test("[AUTH-PER-008] el cajero no puede eliminar un pago", async ({ api, student }) => {
    const editor = await api("editor");
    const cashier = await api("cashier");
    const { date } = await editor.paymentForm(student.id);
    let id = 0;

    await test.step("1. Registrar un abono (como editor)", async () => {
      await editor.recordPayment(student.id, "4.00");
      [id] = await editor.paymentIds(student.id, date);
    });
    await test.step("2. Intentar eliminarlo como cajero: vuelve al Registro", async () => {
      const response = await cashier.post(`/pagos/${student.id}/${id}/eliminar`, { semana: date });
      expect(response.status()).toBe(303);
      expect(response.headers().location).toBe("/registro");
    });
    await test.step("3. Verificar: el pago sigue registrado", async () => {
      expect(await editor.paymentIds(student.id, date)).toEqual([id]);
    });
  });

  test("[AUTH-PER-003] el cajero no puede crear estudiantes", async ({ api }) => {
    const cashier = await api("cashier");
    const apellidos = `E2E Sin Permiso ${uniqueSuffix().toUpperCase()}`;

    await test.step("1. Enviar el alta de un estudiante como cajero", async () => {
      const response = await cashier.post("/estudiantes", { nombres: "Bloqueado", apellidos, id_grado: 3 });
      expect(response.status()).toBe(303);
      expect(response.headers().location).toBe("/registro");
    });
    await test.step("2. Verificar (como editor): el estudiante no existe", async () => {
      const editor = await api("editor");
      expect(await editor.findStudentId(sectorOf(3), apellidos, "Bloqueado")).toBeNull();
    });
  });

  test("[AUTH-PER-004] el cajero no puede crear productos", async ({ api }) => {
    const cashier = await api("cashier");
    const nombre = `E2E Producto ${uniqueSuffix().toUpperCase()}`;

    await test.step("1. Enviar el alta de un producto como cajero", async () => {
      const response = await cashier.post("/productos", { nombre, precio_unitario: "9.90" });
      expect(response.status()).toBe(303);
      expect(response.headers().location).toBe("/registro");
    });
    await test.step("2. Verificar (como editor): el producto no existe", async () => {
      const editor = await api("editor");
      expect(await editor.html("/productos")).not.toContain(nombre);
    });
  });
});
