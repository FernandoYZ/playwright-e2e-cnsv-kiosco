import type { APIResponse } from "@playwright/test";
import { expect, test } from "../../../src/fixtures";
import { sectorOf } from "../../../src/data/catalog";
import { uniqueSuffix } from "../../../src/data/unique";

/** Sin permiso de edición, la app redirige al Registro sin hacer nada. */
function expectBouncedToRegistro(response: APIResponse) {
  expect(response.status()).toBe(303);
  expect(response.headers().location).toBe("/registro");
}

test.describe("Auth › Permisos (API)", () => {
  test("[AUTH-PER-006] el cajero no puede abrir el comprobante ni la gestión de pagos", async ({ api, student }) => {
    const cashier = await api("cashier");

    for (const [n, ruta] of [`/comprobante/${student.id}`, `/pagos/${student.id}`].entries()) {
      await test.step(`${n + 1}. Abrir ${ruta}: vuelve al Registro`, async () => {
        const response = await cashier.http.get(ruta, { maxRedirects: 0 });
        expectBouncedToRegistro(response);
      });
    }
  });

  test("[AUTH-PER-007] el cajero no puede abrir el Cierre del día", async ({ api }) => {
    const cashier = await api("cashier");

    await test.step("1. Abrir /cierre: vuelve al Registro", async () => {
      const response = await cashier.http.get("/cierre", { maxRedirects: 0 });
      expectBouncedToRegistro(response);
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
      const response = await cashier.deletePayment(student.id, id, date);
      expectBouncedToRegistro(response);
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
      expectBouncedToRegistro(response);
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
      expectBouncedToRegistro(response);
    });
    await test.step("2. Verificar (como editor): el producto no existe", async () => {
      const editor = await api("editor");
      expect(await editor.html("/productos")).not.toContain(nombre);
    });
  });
});

test.describe("Auth › Permisos con peticiones armadas a mano (API)", () => {
  test("[AUTH-PER-011] el cajero no puede editar ni dar de baja productos o estudiantes enviando el formulario directo", async ({
    api,
    student,
  }) => {
    const editor = await api("editor");
    const cashier = await api("cashier");
    const nombre = `E2E Producto ${uniqueSuffix().toUpperCase()}`;
    const productId = await editor.createProduct(nombre, "2.00");

    await test.step("1. Cambiar el nombre y el precio del producto como cajero: vuelve al Registro", async () => {
      expectBouncedToRegistro(await cashier.updateProduct(productId, `${nombre} Hackeado`, "0.10"));
    });
    await test.step("2. Desactivar el producto como cajero: vuelve al Registro", async () => {
      expectBouncedToRegistro(await cashier.setProductActive(productId, false));
    });
    await test.step("3. Cambiar el nombre del estudiante como cajero: vuelve al Registro", async () => {
      expectBouncedToRegistro(
        await cashier.post(`/estudiantes/${student.id}`, {
          nombres: "Hackeado",
          apellidos: student.apellidos,
          id_grado: student.gradeId,
        }),
      );
    });
    await test.step("4. Dar de baja al estudiante como cajero: vuelve al Registro", async () => {
      expectBouncedToRegistro(await cashier.setStudentActive(student.id, false));
    });
    await test.step("5. Verificar (como editor): el producto y el estudiante siguen igual y activos", async () => {
      const productos = await editor.html("/productos");
      expect(productos).toContain(`>${nombre}</p>`);
      expect(productos).not.toContain("Hackeado");
      expect(await editor.findProductId(nombre)).toBe(productId);
      expect(await editor.findStudentId(student.sector, student.apellidos, student.nombres)).toBe(student.id);
    });
  });

  test("[AUTH-PER-012] el cajero no gana permisos agregando campos como puede_editar o id_usuario", async ({
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Guardar un consumo agregando puede_editar=1 e id_usuario=1 al formulario", async () => {
      const response = await cashier.post(`/consumos/${student.id}`, {
        fecha: date,
        puede_editar: 1,
        id_usuario: 1,
        usuario: "admin",
      });
      expect(response.status()).toBe(303);
    });
    await test.step("2. Verificar: el cajero sigue sin poder abrir Cobranza ni Cierre", async () => {
      for (const ruta of ["/cobranza", "/cierre"]) {
        expectBouncedToRegistro(await cashier.http.get(ruta, { maxRedirects: 0 }));
      }
    });
  });
});
