import { expect, test } from "../../../src/fixtures";
import { request } from "@playwright/test";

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
        const deleted = response
          .headersArray()
          .filter((h) => h.name.toLowerCase() === "set-cookie")
          .some((h) => h.value.startsWith("kiosco_session=;") && h.value.includes("Max-Age=0"));
        expect(deleted).toBe(true);
      });
    } finally {
      await http.dispose();
    }
  });
});
