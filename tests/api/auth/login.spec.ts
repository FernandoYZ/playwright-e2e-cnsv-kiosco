import { expect, test } from "../../../src/fixtures";
import { KioskApi } from "../../../src/api/KioskApi";
import { users } from "../../../src/data/users";

test.describe("Auth › Login (API)", () => {
  test("[AUTH-LOG-008] cinco intentos fallidos bloquean el login 15 minutos aunque la clave sea correcta", async ({
    baseURL,
  }) => {
    // IP propia vía X-Forwarded-For: el bloqueo no afecta al resto de la suite.
    const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
    const client = await KioskApi.anonymous(baseURL!, { "X-Forwarded-For": ip });
    try {
      await test.step("1. Fallar el login 5 veces desde la misma IP", async () => {
        for (let i = 0; i < 5; i++) {
          expect((await client.tryLogin(users.editor.username, "clave-incorrecta")).status()).toBe(401);
        }
      });
      await test.step("2. Intentar con la clave correcta: bloqueado (429)", async () => {
        const blocked = await client.tryLogin(users.editor.username, users.editor.password);
        expect(blocked.status()).toBe(429);
        expect(await blocked.text()).toContain("Has realizado demasiados intentos de login");
      });
      await test.step("3. Verificar: otra IP sigue pudiendo entrar", async () => {
        // Otro rango (172.16.x.x): nunca coincide con la IP bloqueada (10.x.x.x).
        const otherIp = `172.16.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
        const other = await KioskApi.anonymous(baseURL!, { "X-Forwarded-For": otherIp });
        try {
          expect((await other.tryLogin(users.editor.username, users.editor.password)).status()).toBe(303);
        } finally {
          await other.dispose();
        }
      });
    } finally {
      await client.dispose();
    }
  });

  test("[AUTH-LOG-010] un login sin token CSRF muestra el aviso de seguridad y no abre sesión", async ({ baseURL }) => {
    const client = await KioskApi.anonymous(baseURL!);
    try {
      await test.step("1. Enviar usuario y clave correctos sin token CSRF", async () => {
        const response = await client.tryLogin(users.editor.username, users.editor.password, { csrf: false });
        expect(response.status()).toBe(303);
        expect(response.headers().location).toBe("/login?error=csrf");
      });
      await test.step("2. Verificar: el login muestra el aviso y no hay sesión", async () => {
        expect(await client.html("/login?error=csrf")).toContain("El token de seguridad ha expirado");
        expect((await client.http.get("/", { maxRedirects: 0 })).headers().location).toBe("/login");
      });
    } finally {
      await client.dispose();
    }
  });

  test("[AUTH-LOG-005] 30 usuarios iniciando sesión a la vez entran todos", async ({ baseURL }) => {
    let clients: KioskApi[] = [];
    try {
      await test.step("1. Iniciar 30 sesiones a la vez (editores y cajeros)", async () => {
        clients = await Promise.all(
          Array.from({ length: 30 }, (_, i) => KioskApi.signIn(baseURL!, i % 2 ? users.editor : users.cashier)),
        );
      });
      await test.step("2. Verificar: las 30 sesiones abren el Registro", async () => {
        const pages = await Promise.all(clients.map((client) => client.http.get("/registro")));
        expect(pages.map((p) => p.status())).toEqual(Array(30).fill(200));
      });
    } finally {
      await Promise.all(clients.map((client) => client.dispose()));
    }
  });

  // Pendiente de un prerrequisito externo: un usuario de prueba cuya clave tenga `%`, `&`, `=` y `"`,
  // configurado con E2E_SPECIAL_USER y E2E_SPECIAL_PASSWORD (la suite no puede crear usuarios).
  test.fixme("[AUTH-LOG-009] una clave con caracteres especiales (%, &, =, \") funciona", { tag: "@pendiente" }, async ({
    baseURL,
  }) => {
    const user = { username: process.env.E2E_SPECIAL_USER ?? "", password: process.env.E2E_SPECIAL_PASSWORD ?? "" };
    expect(user.password, "la clave debe tener %, &, = y \"").toMatch(/^(?=.*%)(?=.*&)(?=.*=)(?=.*")/);

    const client = await test.step("1. Iniciar sesión con esa clave (signIn exige 303)", async () =>
      KioskApi.signIn(baseURL!, user),
    );
    try {
      await test.step("2. Verificar: la sesión abre Inicio", async () => {
        expect((await client.http.get("/", { maxRedirects: 0 })).status()).toBe(200);
      });
    } finally {
      await client.dispose();
    }
  });
});
