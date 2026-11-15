import { expect, test } from "../../../src/fixtures";
import { sectorOf } from "../../../src/data/catalog";

test.describe("Auth › Permisos (API)", () => {
  test("[AUTH-PER-003] el cajero no puede crear estudiantes", async ({ api }) => {
    const cashier = await api("cashier");
    const apellidos = `E2E Sin Permiso ${Date.now().toString(36).toUpperCase()}`;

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
    const nombre = `E2E Producto ${Date.now().toString(36).toUpperCase()}`;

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
