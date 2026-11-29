import { expect, test } from "../../../src/fixtures";
import { TablaSemanalPage } from "../../../src/pages/TablaSemanalPage";

test.describe("PWA › Instalación", () => {
  test("[PWA-INS-001] la app es instalable: manifest completo y service worker activo en todo el sitio", async ({
    page,
    request,
  }) => {
    await test.step("1. Verificar: el manifest declara nombre, inicio, modo app e íconos de 192 y 512", async () => {
      await page.goto("/login");
      const href = await page.locator('link[rel="manifest"]').getAttribute("href");
      const response = await request.get(href!);
      expect(response.headers()["content-type"]).toContain("application/json");
      const manifest = await response.json();
      expect(manifest).toMatchObject({ start_url: "/", scope: "/", display: "standalone" });
      expect(manifest.name).toBeTruthy();
      expect(manifest.short_name).toBeTruthy();
      const sizes = manifest.icons.map((icon: { sizes: string; purpose?: string }) => `${icon.sizes} ${icon.purpose ?? "any"}`);
      expect(sizes).toEqual(expect.arrayContaining(["192x192 any", "512x512 any", "512x512 maskable"]));
    });
    await test.step("2. Verificar: el service worker queda activo con alcance en todo el sitio", async () => {
      const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
      expect(scope).toBe(new URL("/", page.url()).href);
    });
  });

  test("[PWA-INS-003] sin conexión se muestra «Sin conexión», nunca saldos guardados de antes", async ({
    page,
    context,
    signIn,
    student,
  }) => {
    const tabla = new TablaSemanalPage(page);

    await test.step("1. Abrir la tabla semanal con el service worker activo", async () => {
      await signIn("editor");
      await tabla.goto("2026-10-12", student.gradeId);
      await expect(tabla.row(student.fullName)).toBeVisible();
      await page.evaluate(async () => navigator.serviceWorker.ready);
    });
    await test.step("2. Quedarse sin conexión y recargar", async () => {
      await context.setOffline(true);
      await page.reload();
    });
    await test.step("3. Verificar: aviso «Sin conexión» con «Reintentar», sin la tabla anterior", async () => {
      await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible();
      await expect(page.getByText(student.fullName)).toHaveCount(0);
    });
    await test.step("4. Volver a tener conexión y pulsar «Reintentar»: vuelve la tabla", async () => {
      await context.setOffline(false);
      await page.getByRole("button", { name: "Reintentar" }).click();
      await expect(tabla.row(student.fullName)).toBeVisible();
    });
  });
});
