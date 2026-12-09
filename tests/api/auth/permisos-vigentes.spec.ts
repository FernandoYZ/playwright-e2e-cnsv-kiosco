import { expect, test } from "../../../src/fixtures";
import { KioskApi, setCookies } from "../../../src/api/KioskApi";
import { users } from "../../../src/data/users";
import { startAppInstance } from "../../../src/local/appInstance";

// The app has no screen to manage users: these cases change them directly in the
// base of an instance of their own, so the shared users of the suite stay intact.
test.skip(!!process.env.BASE_URL, "modifica usuarios en una instancia propia de la app: solo en el ambiente local");

const EDITOR = users.editor.username.replaceAll("'", "''");

test.describe("Auth › Permisos vigentes (API)", () => {
  test("[AUTH-PER-010] un permiso de edición quitado o dado rige desde la siguiente petición, sin volver a iniciar sesión", async () => {
    const app = await startAppInstance("permiso-vigente", 3303);
    try {
      const editor = await KioskApi.signIn(app.url, users.editor);

      await test.step("1. Con permiso de edición, Cobranza abre", async () => {
        expect((await editor.http.get("/cobranza", { maxRedirects: 0 })).status()).toBe(200);
      });
      await test.step("2. Quitarle el permiso: la siguiente petición vuelve al Registro", async () => {
        app.sql(`UPDATE usuarios SET puede_editar = 0 WHERE usuario = '${EDITOR}'`);
        const response = await editor.http.get("/cobranza", { maxRedirects: 0 });
        expect(response.status()).toBe(303);
        expect(response.headers().location).toBe("/registro");
      });
      await test.step("3. Devolverle el permiso: la siguiente petición abre Cobranza otra vez", async () => {
        app.sql(`UPDATE usuarios SET puede_editar = 1 WHERE usuario = '${EDITOR}'`);
        expect((await editor.http.get("/cobranza", { maxRedirects: 0 })).status()).toBe(200);
      });
      await editor.dispose();
    } finally {
      await app.stop();
    }
    expect(app.log(), "errores en el log de la instancia").not.toMatch(/\bERROR\b|panicked/);
  });

  test("[AUTH-SES-005] la sesión de un usuario eliminado lleva al login y se borra", async () => {
    const app = await startAppInstance("usuario-eliminado", 3304);
    try {
      const editor = await KioskApi.signIn(app.url, users.editor);

      await test.step("1. Eliminar al usuario mientras tiene la sesión abierta", async () => {
        app.sql(`DELETE FROM usuarios WHERE usuario = '${EDITOR}'`);
      });
      const response = await test.step("2. Abrir Inicio con su sesión", async () => editor.http.get("/", { maxRedirects: 0 }));
      await test.step("3. Verificar: redirige al login", async () => {
        expect(response.status()).toBe(303);
        expect(response.headers().location).toBe("/login");
      });
      await test.step("4. Verificar: la cookie de sesión se borra", async () => {
        const deleted = setCookies(response).some((v) => v.startsWith("kiosco_session=;") && v.includes("Max-Age=0"));
        expect(deleted).toBe(true);
      });
      await editor.dispose();
    } finally {
      await app.stop();
    }
    expect(app.log(), "errores en el log de la instancia").not.toMatch(/\bERROR\b|panicked/);
  });
});
