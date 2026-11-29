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
  // Bug conocido: pasa mientras las únicas violaciones graves sean de contraste, y falla en cuanto
  // aparezca otra (regresión) o el contraste se corrija (aviso para quitar @bug y exigir cero).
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
      const all = Object.values(found).flat();
      await test.step("4. Verificar: ninguna página tiene violaciones graves salvo el contraste conocido", async () => {
        expect(all.filter((v) => !v.startsWith("color-contrast ")), JSON.stringify(found, null, 2)).toEqual([]);
      });
      await test.step("5. Verificar: el bug de contraste sigue presente (si falla, se corrigió: quitar @bug)", async () => {
        expect(all.length, "violaciones de contraste").toBeGreaterThan(0);
      });
    },
  );
});
