import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "../../../src/fixtures";
import { ConsumoPage } from "../../../src/pages/ConsumoPage";
import { RegistroPage } from "../../../src/pages/RegistroPage";

/** Violaciones graves (`serious` o `critical`) de la página actual, una línea por elemento afectado. */
async function seriousViolations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .flatMap((v) =>
      v.nodes.map((node) => {
        const detail = node.failureSummary?.split("\n").at(-1)?.trim() ?? "";
        return `${v.id} · ${node.target.join(" ")} · ${detail}`;
      }),
    );
}

test.describe("Calidad › Accesibilidad", () => {
  // Bug conocido: test.fail() espera que falle; Playwright avisa cuando la app lo corrija.
  test(
    "[ACC-AXE-001] login, registro y editor sin violaciones de accesibilidad graves",
    {
      tag: "@bug",
      annotation: {
        type: "bug",
        description:
          "cnsv-kiosco: la paleta estilo iOS no llega al contraste 4.5:1 de WCAG AA (#007aff sobre blanco 4.01; grises #8e8e93 y #99a1af entre 2.48 y 3.26)",
      },
    },
    async ({ page, loginPage, signIn, student }) => {
      test.fail();
      const found: Record<string, string[]> = {};

      await test.step("1. Analizar el login", async () => {
        await loginPage.goto();
        found["/login"] = await seriousViolations(page);
      });
      await test.step("2. Iniciar sesión como cajero y analizar el Registro", async () => {
        await signIn("cashier");
        await new RegistroPage(page).goto();
        found["/registro"] = await seriousViolations(page);
      });
      await test.step("3. Analizar el editor de consumos", async () => {
        const editor = new ConsumoPage(page);
        await editor.goto(student.id, { sector: student.sector });
        await expect(editor.heading(student.fullName)).toBeVisible();
        found["/consumos/{id}"] = await seriousViolations(page);
      });
      await test.step("4. Verificar: ninguna página tiene violaciones graves", async () => {
        expect(found).toEqual({ "/login": [], "/registro": [], "/consumos/{id}": [] });
      });
    },
  );
});
