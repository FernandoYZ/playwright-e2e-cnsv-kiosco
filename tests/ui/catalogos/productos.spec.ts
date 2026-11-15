import { expect, test } from "../../../src/fixtures";
import { ProductosPage } from "../../../src/pages/ProductosPage";
import { ConsumoPage } from "../../../src/pages/ConsumoPage";

const uniqueName = (prefix: string) => `E2E ${prefix} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

test.describe("Catálogos › Productos", () => {
  test("[CAT-PRO-001] dar de alta un producto lo muestra en el editor de consumos", async ({
    page,
    signIn,
    student,
  }) => {
    const productos = new ProductosPage(page);
    const nombre = uniqueName("Alta");

    await test.step("1. Agregar un producto de S/ 2.50 al catálogo como editor", async () => {
      await signIn("editor");
      await productos.goto();
      await productos.create(nombre, "2.50");
    });
    await test.step("2. Verificar: mensaje de confirmación y el producto en la lista", async () => {
      await expect(productos.message("Producto agregado")).toBeVisible();
      await expect(productos.row(nombre)).toContainText("S/ 2.50");
    });
    await test.step("3. Verificar: aparece en el editor de consumos y suma a su precio", async () => {
      const editor = new ConsumoPage(page);
      await page.goto(`/consumos/${student.id}?sector=${student.sector}`);
      await editor.add(nombre, 2);
      await expect(editor.total).toHaveText("5.00");
    });
  });

  test("[CAT-PRO-004] dar de baja un producto lo quita del editor y conserva los consumos ya registrados", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const productos = new ProductosPage(page);
    const editor = await api("editor");
    const cashier = await api("cashier");
    const nombre = uniqueName("Baja");
    const date = await cashier.today(student.id);

    await test.step("1. Crear el producto y registrar 2 unidades al estudiante (por API)", async () => {
      await editor.createProduct(nombre, "2.00");
      await cashier.saveConsumption(student.id, date, { [nombre]: 2 });
    });
    await test.step("2. Desactivar el producto confirmando el diálogo", async () => {
      await signIn("editor");
      await productos.goto();
      await productos.deactivate(nombre);
      await expect(productos.message("Estado del producto actualizado")).toBeVisible();
    });
    await test.step("3. Verificar: ya no se puede vender (sin «Agregar», y ausente en un día sin consumo)", async () => {
      const consumo = new ConsumoPage(page);
      await page.goto(`/consumos/${student.id}?fecha=${date}&sector=${student.sector}`);
      await expect(consumo.addButton(nombre)).toHaveCount(0);
      await page.goto(`/consumos/${student.id}?fecha=2026-10-01&sector=${student.sector}`);
      await expect(consumo.quantity(nombre)).toHaveCount(0);
    });
    await test.step("4. Verificar: el consumo ya registrado sigue en el resumen del día", async () => {
      await page.goto(`/resumen/${student.sector}?fecha=${date}`);
      await expect(page.getByRole("article").filter({ hasText: student.fullName })).toContainText(nombre);
    });
  });

  test("[CAT-PRO-005] reactivar un producto lo devuelve al editor", async ({ page, signIn, api, student }) => {
    const productos = new ProductosPage(page);
    const editor = await api("editor");
    const nombre = uniqueName("Reactivar");

    await test.step("1. Crear el producto y desactivarlo (por API)", async () => {
      const id = await editor.createProduct(nombre, "1.00");
      expect((await editor.setProductActive(id, false)).status()).toBe(303);
    });
    await test.step("2. Pulsar «Activar» en el catálogo", async () => {
      await signIn("editor");
      await productos.goto();
      await productos.activate(nombre);
      await expect(productos.message("Estado del producto actualizado")).toBeVisible();
    });
    await test.step("3. Verificar: vuelve a aparecer en el editor de consumos", async () => {
      await page.goto(`/consumos/${student.id}?sector=${student.sector}`);
      await expect(new ConsumoPage(page).quantity(nombre)).toHaveCount(1);
    });
  });
});
