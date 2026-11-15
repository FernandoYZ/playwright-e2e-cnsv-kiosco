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
});
