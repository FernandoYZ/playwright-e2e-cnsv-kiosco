import { expect, test } from "../../../src/fixtures";
import { request } from "@playwright/test";
import { KioskApi, setCookies } from "../../../src/api/KioskApi";
import { users } from "../../../src/data/users";
import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { startAppInstance } from "../../../src/local/appInstance";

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

  // Requiere libfaketime en WSL (paquete `faketime`); el binario de la app está enlazado dinámicamente,
  // así que carga LD_PRELOAD. La expiración vive firmada en la cookie y la valida el servidor, así que
  // mover el reloj del navegador no alcanza: hay que mover el del servidor.
  test("[AUTH-SES-003] la sesión vence a las 24 horas", async () => {
    test.skip(!!process.env.BASE_URL, "levanta una instancia propia de la app: solo en el ambiente local");
    const runDir = ".run/vencimiento";
    mkdirSync(runDir, { recursive: true });
    writeFileSync(`${runDir}/reloj`, "+0");
    const clock = execFileSync("wsl", ["-e", "wslpath", "-a", `${runDir}/reloj`], { encoding: "utf8" }).trim();
    const app = await startAppInstance("vencimiento", 3301, {
      LD_PRELOAD: "/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1",
      FAKETIME_TIMESTAMP_FILE: clock,
      FAKETIME_NO_CACHE: "1",
      // Solo el reloj de pared (con el que vence la sesión): adelantar también el monotónico
      // dispara de golpe los timers de tokio (el respaldo horario) y ensucia el log.
      FAKETIME_DONT_FAKE_MONOTONIC: "1",
    });
    try {
      const client = await KioskApi.signIn(app.url, users.cashier);
      try {
        // El cajero no puede abrir Inicio (`/`): su pantalla es el Registro.
        await test.step("1. Con el reloj del servidor a 23 h 59 min: la sesión sigue activa (el Registro abre)", async () => {
          writeFileSync(`${runDir}/reloj`, "+86340");
          expect((await client.http.get("/registro", { maxRedirects: 0 })).status()).toBe(200);
        });
        await test.step("2. Con el reloj a 24 h 1 min: la misma cookie lleva al login", async () => {
          writeFileSync(`${runDir}/reloj`, "+86460");
          const response = await client.http.get("/registro", { maxRedirects: 0 });
          expect(response.status()).toBe(303);
          expect(response.headers().location).toBe("/login");
        });
      } finally {
        await client.dispose();
      }
    } catch (error) {
      // Falló una vez bajo carga sin causa conocida: el log de la instancia queda en el reporte.
      await test.info().attach("app.log (instancia vencimiento)", { body: app.log(), contentType: "text/plain" });
      throw error;
    } finally {
      await app.stop();
    }
  });

  test("[AUTH-SES-004]iniciar sesión sobre una sesión ajena entrega una cookie nueva, del usuario que entra", async ({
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
