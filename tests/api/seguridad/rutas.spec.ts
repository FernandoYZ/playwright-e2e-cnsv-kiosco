import { execFileSync } from "node:child_process";
import { request } from "@playwright/test";
import { expect, test } from "../../../src/fixtures";

/**
 * POST de un cuerpo grande enviado con curl desde dentro de WSL, donde corre la app local.
 * Desde Windows pasaría por el reenvío de localhost de WSL, que deja de entregar la respuesta
 * cuando la app rechaza el cuerpo sin leerlo, y además frena las demás conexiones de la suite.
 */
function postFromWsl(url: string, headers: Record<string, string>, body: string): number {
  const args = ["-e", "curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", "-m", "20", "-X", "POST"];
  for (const [name, value] of Object.entries(headers)) args.push("-H", `${name}: ${value}`);
  args.push("--data-binary", "@-", url);
  return Number(execFileSync("wsl", args, { input: body, encoding: "utf8" }));
}

/** Archivos del servidor que nunca deben salir por HTTP: la base, los backups, la configuración y el código. */
const PRIVATE_PATHS = [
  "/database/database.db",
  "/database.db",
  "/backups/",
  "/.env",
  "/.git/config",
  "/Cargo.toml",
  "/config.toml",
];

/** Intentos de salir de /public hacia la raíz del proyecto (con `..` codificado para que el cliente no lo resuelva). */
const TRAVERSAL_PATHS = [
  "/public/..%2f..%2fCargo.toml",
  "/public/%2e%2e/%2e%2e/Cargo.toml",
  "/public/..%2f..%2fdatabase%2fdatabase.db",
  "/public/%2e%2e%2f%2e%2e%2f.env",
];

test.describe("Seguridad › Rutas y archivos del servidor (API)", () => {
  test("[SEG-RUT-001] salir de /public con ../ no entrega archivos del servidor", async ({ api }) => {
    const editor = await api("editor");

    for (const [n, path] of TRAVERSAL_PATHS.entries()) {
      await test.step(`${n + 1}. GET ${path}: 404 sin contenido del archivo`, async () => {
        const response = await editor.http.get(path, { maxRedirects: 0 });
        expect(response.status()).toBe(404);
        const body = await response.text();
        expect(body).not.toContain("[package]");
        expect(body).not.toContain("SQLite format");
      });
    }
  });

  test("[SEG-RUT-002] la base de datos, los backups y la configuración no se pueden descargar", async ({
    api,
    baseURL,
  }) => {
    const editor = await api("editor");
    const anonymous = await request.newContext({ baseURL });
    try {
      for (const [n, path] of PRIVATE_PATHS.entries()) {
        await test.step(`${n + 1}. GET ${path} con sesión: 404; sin sesión: nunca 200`, async () => {
          expect((await editor.http.get(path, { maxRedirects: 0 })).status()).toBe(404);
          expect((await anonymous.get(path, { maxRedirects: 0 })).status()).not.toBe(200);
        });
      }
    } finally {
      await anonymous.dispose();
    }
  });

  test("[SEG-DOS-001] un formulario de 5 MB se rechaza sin tumbar la app", async ({ api, student, baseURL }) => {
    // El límite de la app es 2 MB. Envía 5 MB: solo contra el ambiente local, nunca contra producción.
    test.skip(!!process.env.BASE_URL, "envía un cuerpo de 5 MB: solo en el ambiente local");
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Guardar consumos con un campo de 5 MB: 413 (demasiado grande)", async () => {
      const { cookies } = await cashier.http.storageState();
      const csrf = cookies.find((c) => c.name === "kiosco_csrf")!.value;
      const status = postFromWsl(
        new URL(`/consumos/${student.id}`, baseURL).href,
        {
          "Content-Type": "application/x-www-form-urlencoded",
          Cookie: cookies.map((c) => `${c.name}=${c.value}`).join("; "),
          "X-CSRF-Token": csrf,
        },
        `fecha=${date}&relleno=${"a".repeat(5 * 1024 * 1024)}`,
      );
      expect(status).toBe(413);
    });
    await test.step("2. Verificar: la app sigue respondiendo y no guardó nada", async () => {
      expect((await cashier.http.get("/health")).status()).toBe(200);
      expect(Object.values(await cashier.quantities(student.id, date)).every((q) => q === 0)).toBe(true);
    });
  });
});
