import { expect, test } from "../../../src/fixtures";

const uniqueName = (prefix: string) => `E2E ${prefix} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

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
      const nombre = `E2E ${Date.now().toString(36)}`.padEnd(100, "x");
      expect((await editor.post("/productos", { nombre, precio_unitario: "1.00" })).status()).toBe(303);
      expect(await editor.findProductId(nombre)).not.toBeNull();
    });
  });
});
