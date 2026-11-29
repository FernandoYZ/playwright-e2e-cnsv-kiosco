import { request } from "@playwright/test";
import { expect, test } from "../../../src/fixtures";

test.describe("Auth › Cerrar sesión (API)", () => {
  test("[AUTH-OUT-004] GET /logout (un enlace o imagen en otro sitio) no cierra la sesión", async ({ api }) => {
    const editor = await api("editor");

    await test.step("1. Pedir /logout con GET", async () => {
      expect((await editor.http.get("/logout", { maxRedirects: 0 })).status()).toBe(405);
    });
    await test.step("2. Verificar: la sesión sigue abierta", async () => {
      const inicio = await editor.http.get("/", { maxRedirects: 0 });
      expect(inicio.status()).toBe(200);
    });
  });

  test("[AUTH-OUT-005] POST /logout sin token CSRF no cierra la sesión", async ({ api }) => {
    const editor = await api("editor");

    await test.step("1. Enviar POST /logout sin token CSRF", async () => {
      expect((await editor.post("/logout", {}, { csrf: false })).status()).toBe(403);
    });
    await test.step("2. Verificar: la sesión sigue abierta", async () => {
      expect((await editor.http.get("/", { maxRedirects: 0 })).status()).toBe(200);
    });
  });

  // Pendiente hasta la release de cnsv-kiosco que invalide la sesión en el servidor (decisión del 2026-11-29).
  test.fixme("[AUTH-OUT-006] una cookie copiada antes de cerrar sesión ya no sirve después", { tag: "@pendiente" }, async ({
    api,
    baseURL,
  }) => {
    const editor = await api("editor");
    const copied = (await editor.http.storageState()).cookies.find((c) => c.name === "kiosco_session")?.value;
    expect(copied).toBeTruthy();

    await test.step("1. Cerrar sesión", async () => {
      expect((await editor.post("/logout", {})).status()).toBe(303);
    });
    await test.step("2. Verificar: la cookie copiada lleva al login", async () => {
      const thief = await request.newContext({ baseURL, extraHTTPHeaders: { Cookie: `kiosco_session=${copied}` } });
      try {
        const response = await thief.get("/", { maxRedirects: 0 });
        expect(response.status()).toBe(303);
        expect(response.headers().location).toBe("/login");
      } finally {
        await thief.dispose();
      }
    });
  });
});
