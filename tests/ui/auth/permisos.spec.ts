import { expect, test } from "../../../src/fixtures";

test.describe("Auth › Permisos", () => {
  test("[AUTH-PER-001] el editor puede abrir cobranza", { tag: "@smoke" }, async ({ page, signIn }) => {
    await test.step("1. Iniciar sesión como editor", async () => {
      await signIn("editor");
    });
    await test.step("2. Abrir Cobranza", async () => {
      await page.goto("/cobranza");
    });
    await test.step("3. Verificar: permanece en Cobranza", async () => {
      await expect(page).toHaveURL(/\/cobranza$/);
    });
  });

  test("[AUTH-PER-002] el cajero no puede abrir cobranza y vuelve al registro", { tag: "@smoke" }, async ({
    page,
    signIn,
  }) => {
    await test.step("1. Iniciar sesión como cajero (sin permiso de edición)", async () => {
      await signIn("cashier");
    });
    await test.step("2. Intentar abrir Cobranza", async () => {
      await page.goto("/cobranza");
    });
    await test.step("3. Verificar: vuelve al Registro de Consumos", async () => {
      await expect(page).toHaveURL(/\/registro$/);
      await expect(page.getByRole("heading", { name: "Registro de Consumos" })).toBeVisible();
    });
  });

  test("[AUTH-PER-005] el cajero no ve enlaces a Inicio, Cobranza ni Cierre", async ({ page, signIn }) => {
    await test.step("1. Iniciar sesión como cajero y abrir el Registro", async () => {
      await signIn("cashier");
      await page.goto("/registro");
    });
    await test.step("2. Verificar: no hay enlaces a pantallas que requieren permiso de edición", async () => {
      for (const href of ["/", "/cobranza", "/cierre"]) {
        await expect(page.locator(`a[href="${href}"]`), href).toHaveCount(0);
      }
    });
  });

  // Bug conocido: test.fail() espera que falle; Playwright avisa cuando la app lo corrija.
  test(
    "[AUTH-PER-009] el cajero ve la lista de productos sin opciones de edición",
    {
      tag: "@bug",
      annotation: {
        type: "bug",
        description:
          "cnsv-kiosco: /productos muestra al cajero «Agregar al Catálogo», «Editar» y «Desactivar»; al usarlos rebota a /registro sin mensaje",
      },
    },
    async ({ page, signIn }) => {
      test.fail();
      await test.step("1. Abrir Productos como cajero", async () => {
        await signIn("cashier");
        await page.goto("/productos");
        await expect(page).toHaveURL(/\/productos$/);
      });
      await test.step("2. Verificar: ve los productos, pero no el alta ni los botones de edición", async () => {
        await expect(page.getByText("Gelatina", { exact: true })).toBeVisible();
        await expect(page.getByRole("button", { name: "Agregar al Catálogo" })).toHaveCount(0, { timeout: 2_000 });
        await expect(page.getByRole("button", { name: "Desactivar" })).toHaveCount(0, { timeout: 2_000 });
      });
    },
  );
});
