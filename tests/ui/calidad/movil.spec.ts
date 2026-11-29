import type { Page } from "@playwright/test";
import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";

const { gelatina, chaufa } = products;
const SEMANA = "2026-10-12"; // lunes
const MARTES = "2026-10-13";

/**
 * Elementos que se salen del ancho de la pantalla. Los que están dentro de un
 * contenedor con scroll horizontal propio (por ejemplo, una tabla ancha) no cuentan:
 * ese scroll es intencional y no mueve la página.
 */
async function horizontalOverflow(page: Page): Promise<{ scrollWidth: number; width: number; offenders: string[] }> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scrollsSideways = (el: Element | null): boolean => {
      for (let node = el?.parentElement; node && node !== document.body; node = node.parentElement) {
        const overflowX = getComputedStyle(node).overflowX;
        if (overflowX === "auto" || overflowX === "scroll" || overflowX === "hidden") return true;
      }
      return false;
    };
    const offenders = [...document.body.querySelectorAll("*")]
      .filter((el) => el.getBoundingClientRect().right > width + 1 && !scrollsSideways(el))
      .slice(0, 5)
      .map((el) => `<${el.tagName.toLowerCase()} class="${el.getAttribute("class") ?? ""}">`);
    return { scrollWidth: document.documentElement.scrollWidth, width, offenders };
  });
}

test.describe("Calidad › Celular", () => {
  test("[VIS-MOV-001] en celular ninguna pantalla tiene desplazamiento horizontal", async ({
    page,
    signIn,
    api,
    student,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "edge-mobile", "solo aplica al ancho de un celular");

    await test.step("1. Registrar consumos y un abono para que las pantallas tengan datos (por API)", async () => {
      await (await api("cashier")).recordConsumption(student.id, MARTES, { [gelatina.name]: 2, [chaufa.name]: 1 });
      await (await api("editor")).recordPayment(student.id, "2.00", { date: MARTES });
    });

    const screens = [
      `/registro`,
      `/registro/${student.sector}?fecha=${MARTES}`,
      `/consumos/${student.id}?fecha=${MARTES}&sector=${student.sector}`,
      `/resumen/${student.sector}?fecha=${MARTES}`,
      `/?fecha=${SEMANA}&grado=${student.gradeId}`,
      `/pagos/${student.id}?fecha=${SEMANA}`,
      `/comprobante/${student.id}?fecha=${SEMANA}`,
      `/cobranza`,
      `/cierre?fecha=${MARTES}`,
      `/estudiantes`,
      `/productos`,
    ];

    await test.step("2. Verificar: el login cabe en el ancho de la pantalla", async () => {
      await page.goto("/login");
      expect(await horizontalOverflow(page)).toMatchObject({ offenders: [] });
    });
    await signIn("editor");
    for (const path of screens) {
      await test.step(`3. Verificar: ${path} cabe en el ancho de la pantalla`, async () => {
        await page.goto(path);
        const { scrollWidth, width, offenders } = await horizontalOverflow(page);
        expect.soft(offenders, `${path}: elementos que se salen`).toEqual([]);
        expect.soft(scrollWidth, `${path}: ancho del documento`).toBeLessThanOrEqual(width);
      });
    }
  });
});
