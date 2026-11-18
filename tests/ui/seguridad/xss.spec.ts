import type { Page } from "@playwright/test";
import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";
import { uniqueName, uniqueSuffix } from "../../../src/data/unique";

// Si el HTML no se escapara, estas cargas ejecutarían JavaScript (window.__xss) y crearían una imagen rota.
const PAYLOAD_ESTUDIANTE = "<img src=x onerror=window.__xss=1>";
const PAYLOAD_PRODUCTO = "<img src=x onerror=window.__xss=2>";

/** Abre una pantalla y verifica que el texto malicioso se muestre como texto, sin ejecutarse. */
async function expectEscaped(page: Page, path: string, visibleText: string) {
  await page.goto(path);
  await expect(page.getByText(visibleText).first(), `${path}: el texto se ve literal`).toBeVisible();
  expect(await page.evaluate(() => (window as { __xss?: number }).__xss), `${path}: no se ejecutó JS`).toBeUndefined();
  await expect(page.locator('img[src="x"]'), `${path}: no se inyectó la etiqueta`).toHaveCount(0);
}

test.describe("Seguridad › XSS", () => {
  test("[SEG-XSS-001] un estudiante con HTML en el nombre se muestra escapado en todas las pantallas", async ({
    page,
    signIn,
    api,
  }) => {
    const editor = await api("editor");
    const cashier = await api("cashier");
    const apellidos = `E2E XSS ${uniqueSuffix().toUpperCase()}`;
    const dialogs: string[] = [];
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });

    const student = await test.step("1. Registrar un estudiante llamado «<img src=x onerror=…>» con consumo y un abono hoy", async () => {
      const created = await editor.createStudent({ nombres: PAYLOAD_ESTUDIANTE, apellidos, gradeId: 3 });
      const today = await cashier.today(created.id);
      await cashier.saveConsumption(created.id, today, { [products.gelatina.name]: 2 });
      expect((await editor.pay(created.id, "1.00", { date: today })).status()).toBe(303);
      return { ...created, today };
    });

    await test.step("2. Verificar cada pantalla donde aparece el nombre", async () => {
      await signIn("editor");
      const t = student.today;
      for (const path of [
        "/estudiantes",
        "/registro/menor",
        `/consumos/${student.id}?sector=menor`,
        `/resumen/menor?fecha=${t}`,
        `/?fecha=${t}&grado=3`,
        `/pagos/${student.id}?fecha=${t}`,
        `/comprobante/${student.id}?fecha=${t}`,
        "/cobranza",
        `/cierre?fecha=${t}`,
      ]) {
        await test.step(path, async () => expectEscaped(page, path, PAYLOAD_ESTUDIANTE));
      }
    });
    await test.step("3. Verificar: ninguna pantalla abrió diálogos", async () => {
      expect(dialogs).toEqual([]);
    });
  });

  test("[SEG-XSS-002] un producto con HTML en el nombre se muestra escapado", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const editor = await api("editor");
    const cashier = await api("cashier");
    const nombre = uniqueName(PAYLOAD_PRODUCTO);
    let productId = 0;
    const today = await cashier.today(student.id);

    await test.step("1. Crear el producto y registrar 1 unidad hoy (por API)", async () => {
      productId = await editor.createProduct(nombre, "1.00");
      await cashier.saveConsumption(student.id, today, { [nombre]: 1 });
    });
    try {
      await test.step("2. Verificar las pantallas donde aparece el producto", async () => {
        await signIn("editor");
        for (const path of [
          "/productos",
          `/consumos/${student.id}?fecha=${today}&sector=${student.sector}`,
          `/resumen/${student.sector}?fecha=${today}`,
          `/comprobante/${student.id}?fecha=${today}`,
          `/cierre?fecha=${today}`,
        ]) {
          await test.step(path, async () => expectEscaped(page, path, nombre));
        }
      });
    } finally {
      // El catálogo es compartido: se desactiva para no ensuciar los editores de otros tests.
      await editor.setProductActive(productId, false);
    }
  });
});
