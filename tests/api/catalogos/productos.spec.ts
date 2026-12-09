import { expect, test } from "../../../src/fixtures";
import { uniqueName, uniqueSuffix } from "../../../src/data/unique";

test.describe("Catálogos › Productos (API)", () => {
  test("[CAT-PRO-002] un precio inválido se rechaza sin crear el producto", async ({ api }) => {
    const editor = await api("editor");
    const casos = [
      { precio: "0", mensaje: "«Precio» debe ser mayor que 0 y menor que 100000." },
      { precio: "-1", mensaje: "«Precio» debe ser mayor que 0 y menor que 100000." },
      { precio: "0.001", mensaje: "«Precio» debe ser mayor que 0 y menor que 100000." },
      { precio: "abc", mensaje: "«Precio» debe ser un número." },
    ];

    for (const [n, { precio, mensaje }] of casos.entries()) {
      await test.step(`${n + 1}. Crear un producto con precio «${precio}»: rechazado`, async () => {
        const nombre = uniqueName("Precio");
        const response = await editor.post("/productos", { nombre, precio_unitario: precio });
        expect(response.status()).toBe(400);
        expect(await response.text()).toContain(mensaje);
        expect(await editor.findProductId(nombre)).toBeNull();
      });
    }
  });

  test("[CAT-PRO-003] el nombre es obligatorio y admite hasta 100 caracteres", async ({ api }) => {
    const editor = await api("editor");

    await test.step("1. Nombre de solo espacios: rechazado", async () => {
      const response = await editor.post("/productos", { nombre: "   ", precio_unitario: "1.00" });
      expect(response.status()).toBe(400);
      expect(await response.text()).toContain("El campo «Nombre» es obligatorio.");
    });
    await test.step("2. Nombre de 101 caracteres: rechazado", async () => {
      const response = await editor.post("/productos", { nombre: "P".repeat(101), precio_unitario: "1.00" });
      expect(response.status()).toBe(400);
      expect(await response.text()).toContain("El campo «Nombre» admite como máximo 100 caracteres.");
    });
    await test.step("3. Nombre de exactamente 100 caracteres: aceptado", async () => {
      const nombre = `E2E ${uniqueSuffix()}`.padEnd(100, "x");
      expect((await editor.post("/productos", { nombre, precio_unitario: "1.00" })).status()).toBe(303);
      expect(await editor.findProductId(nombre)).not.toBeNull();
    });
  });

  // Bug conocido: el test describe lo decidido y falla mientras la app no lo cumpla;
  // cuando pase, Playwright lo avisa: quitar test.fail y @bug.
  test.fail("[CAT-PRO-006] un producto con el mismo nombre que otro activo se rechaza, sin distinguir mayúsculas ni espacios", { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco acepta productos con el mismo nombre que otro activo (decisión del 2026-11-29: rechazarlos)" } }, async ({
    api,
  }) => {
    const editor = await api("editor");
    const nombre = uniqueName("Repetido");

    await test.step("1. Crear el producto a S/ 1.00", async () => {
      await editor.createProduct(nombre, "1.00");
    });
    await test.step("2. Crear otro con el mismo nombre en minúsculas, con espacios y otro precio: se rechaza", async () => {
      const response = await editor.post("/productos", { nombre: `  ${nombre.toLowerCase()}  `, precio_unitario: "2.00" });
      expect(response.status()).toBe(400);
    });
    await test.step("3. Verificar: hay un solo producto con ese nombre", async () => {
      const html = await editor.html("/productos");
      expect(html.toLowerCase().split(`>${nombre.toLowerCase()}</p>`).length - 1).toBe(1);
    });
  });
});
