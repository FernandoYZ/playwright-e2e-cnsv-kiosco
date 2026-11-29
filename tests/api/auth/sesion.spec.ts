import { expect, test } from "../../../src/fixtures";
import { request } from "@playwright/test";
import { KioskApi, setCookies } from "../../../src/api/KioskApi";
import { users } from "../../../src/data/users";

test.describe("Auth › Sesión (API)", () => {
  test("[AUTH-SES-001] una cookie de sesión alterada lleva al login y se borra", async ({ baseURL }) => {
    const http = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Cookie: "kiosco_session=1.9999999999.firma-falsa" },
    });
    try {
      const response = await test.step("1. Abrir Inicio con una cookie de sesión falsificada", async () =>
        http.get("/", { maxRedirects: 0 }),
      );
      await test.step("2. Verificar: redirige al login", async () => {
        expect(response.status()).toBe(303);
        expect(response.headers().location).toBe("/login");
      });
      await test.step("3. Verificar: la cookie falsificada se borra", async () => {
        const deleted = setCookies(response).some((v) => v.startsWith("kiosco_session=;") && v.includes("Max-Age=0"));
        expect(deleted).toBe(true);
      });
    } finally {
      await http.dispose();
    }
  });

  test("[AUTH-SES-004] iniciar sesión sobre una sesión ajena entrega una cookie nueva, del usuario que entra", async ({
    baseURL,
  }) => {
    // El navegador ya trae la sesión de otra persona (el cajero): por ejemplo, plantada a propósito.
    const browser = await KioskApi.signIn(baseURL!, users.cashier);
    const sessionOf = async () => (await browser.http.storageState()).cookies.find((c) => c.name === "kiosco_session")?.value;
    try {
      const planted = await sessionOf();
      expect(planted).toBeTruthy();

      await test.step("1. Iniciar sesión como editor desde ese navegador", async () => {
        const response = await browser.tryLogin(users.editor.username, users.editor.password);
        expect(response.status()).toBe(303);
        expect(setCookies(response).some((v) => v.startsWith("kiosco_session=") && v.includes("HttpOnly"))).toBe(true);
      });
      await test.step("2. Verificar: la cookie cambió y ahora tiene los permisos del editor", async () => {
        expect(await sessionOf()).not.toBe(planted);
        expect((await browser.http.get("/cobranza", { maxRedirects: 0 })).status()).toBe(200);
      });
      await test.step("3. Verificar: la cookie plantada sigue siendo la del cajero, sin permisos de editor", async () => {
        const other = await request.newContext({ baseURL, extraHTTPHeaders: { Cookie: `kiosco_session=${planted}` } });
        try {
          expect((await other.get("/cobranza", { maxRedirects: 0 })).status()).not.toBe(200);
        } finally {
          await other.dispose();
        }
      });
    } finally {
      await browser.dispose();
    }
  });
});
