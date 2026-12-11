import { expect, test } from "../../../src/fixtures";
import { KioskApi } from "../../../src/api/KioskApi";
import { users } from "../../../src/data/users";
import { startAppInstance } from "../../../src/local/appInstance";

/** Clave de prueba con los caracteres que rompen un formulario mal codificado, y su hash argon2id (PHC). */
const SPECIAL_PASSWORD = 'E2e%&="Clave';
const SPECIAL_PASSWORD_HASH = "$argon2id$v=19$m=19456,t=2,p=1$/yV9dE92b8kOjE5F9ks3pw$l6TggVFQ7dr7HX4g9GU5gwsKmLN5DTEMXMdn7vkMw1A";

/** IP propia vía X-Forwarded-For (rango 10.x.x.x): el límite de intentos no afecta al resto de la suite. */
const ownIp = () =>
  `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

/** Clientes sin sesión desde la misma IP, cada uno con su propia cookie CSRF. */
const clientsFrom = (baseURL: string, ip: string, count: number) =>
  Promise.all(Array.from({ length: count }, () => KioskApi.anonymous(baseURL, { "X-Forwarded-For": ip })));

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

  test("[AUTH-LOG-011] tres logins correctos y tres incorrectos a la vez desde la misma IP: cada uno recibe su resultado y nadie queda bloqueado", async ({
    baseURL,
  }) => {
    const ip = ownIp();
    const clients = await clientsFrom(baseURL!, ip, 7);
    try {
      const [correct, wrong] = await test.step("1. Enviar a la vez 3 logins correctos y 3 con clave incorrecta", async () => {
        const attempts = await Promise.all(
          clients.slice(0, 6).map((client, i) =>
            i < 3
              ? client.tryLogin(i % 2 ? users.cashier.username : users.editor.username, i % 2 ? users.cashier.password : users.editor.password)
              : client.tryLogin(users.editor.username, "clave-incorrecta"),
          ),
        );
        return [attempts.slice(0, 3), attempts.slice(3)];
      });
      await test.step("2. Verificar: los 3 correctos entran", async () => {
        expect(correct.map((r) => r.status())).toEqual([303, 303, 303]);
        for (const r of correct) expect(r.headers().location).not.toContain("/login");
      });
      await test.step("3. Verificar: los 3 incorrectos reciben «credenciales incorrectas» (401), no un bloqueo", async () => {
        expect(wrong.map((r) => r.status())).toEqual([401, 401, 401]);
      });
      await test.step("4. Verificar: la IP no quedó bloqueada: otro login correcto entra", async () => {
        expect((await clients[6].tryLogin(users.editor.username, users.editor.password)).status()).toBe(303);
      });
    } finally {
      await Promise.all(clients.map((client) => client.dispose()));
    }
  });

  // Corregido en cnsv-kiosco v1.0.8: los intentos de una misma IP se procesan de a uno.
  test(
    "[AUTH-LOG-012] diez logins incorrectos a la vez desde la misma IP: solo se evalúan cinco y el resto queda bloqueado",
    async ({ baseURL }) => {
      const clients = await clientsFrom(baseURL!, ownIp(), 10);
      // Otra IP (172.16.x.x): los logins de los demás no cuentan para el límite de la IP atacante.
      const others = await clientsFrom(baseURL!, `172.16.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`, 10);
      try {
        const statuses = await test.step("1. Mientras otras 10 personas inician sesión, enviar a la vez 10 logins con clave incorrecta", async () => {
          const [, wrong] = await Promise.all([
            Promise.all(others.map((client) => client.tryLogin(users.cashier.username, users.cashier.password))),
            Promise.all(clients.map((client) => client.tryLogin(users.editor.username, "clave-incorrecta"))),
          ]);
          return wrong.map((r) => r.status());
        });
        await test.step("2. Verificar: a lo sumo 5 claves se evaluaron (401); el resto recibió el bloqueo (429)", async () => {
          expect(statuses.filter((s) => s === 401).length, `estados: ${statuses.join(", ")}`).toBeLessThanOrEqual(5);
          expect(statuses.filter((s) => s !== 401 && s !== 429), "solo 401 o 429").toEqual([]);
        });
      } finally {
        await Promise.all([...clients, ...others].map((client) => client.dispose()));
      }
    },
  );

  test("[AUTH-LOG-013] un login correcto no borra los intentos fallidos de otro usuario de la misma IP", async ({
    baseURL,
  }) => {
    const client = await KioskApi.anonymous(baseURL!, { "X-Forwarded-For": ownIp() });
    try {
      await test.step("1. Fallar 4 veces la clave del editor desde la IP", async () => {
        for (let i = 0; i < 4; i++) {
          expect((await client.tryLogin(users.editor.username, "clave-incorrecta")).status()).toBe(401);
        }
      });
      await test.step("2. El cajero entra desde la misma IP", async () => {
        expect((await client.tryLogin(users.cashier.username, users.cashier.password)).status()).toBe(303);
      });
      await test.step("3. Fallar una vez más la clave del editor", async () => {
        expect((await client.tryLogin(users.editor.username, "clave-incorrecta")).status()).toBe(401);
      });
      await test.step("Verificar: la IP queda bloqueada (429), también para el cajero", async () => {
        expect((await client.tryLogin(users.cashier.username, users.cashier.password)).status()).toBe(429);
      });
    } finally {
      await client.dispose();
    }
  });

  // La app no tiene pantalla de usuarios: el usuario se crea en la base de una instancia propia.
  test("[AUTH-LOG-009] una clave con caracteres especiales (%, &, =, \") funciona", async () => {
    test.skip(!!process.env.BASE_URL, "crea un usuario en una instancia propia de la app: solo en el ambiente local");
    const user = { username: "e2e-especial", password: SPECIAL_PASSWORD };
    const app = await startAppInstance("clave-especial", 3305);
    try {
      await test.step("1. Crear un cajero cuya clave tiene %, &, = y \" (en la base de la instancia)", async () => {
        expect(user.password).toMatch(/^(?=.*%)(?=.*&)(?=.*=)(?=.*")/);
        app.sql(
          `INSERT INTO usuarios (usuario, contrasenha, puede_editar) VALUES ('${user.username}', '${SPECIAL_PASSWORD_HASH}', 0)`,
        );
      });
      const client = await test.step("2. Iniciar sesión con esa clave (signIn exige 303)", async () =>
        KioskApi.signIn(app.url, user),
      );
      try {
        await test.step("3. Verificar: la sesión abre el Registro", async () => {
          expect((await client.http.get("/registro", { maxRedirects: 0 })).status()).toBe(200);
        });
        await test.step("4. Verificar: la misma clave sin el último carácter se rechaza", async () => {
          const other = await KioskApi.anonymous(app.url);
          try {
            expect((await other.tryLogin(user.username, user.password.slice(0, -1))).status()).toBe(401);
          } finally {
            await other.dispose();
          }
        });
      } finally {
        await client.dispose();
      }
    } finally {
      await app.stop();
    }
  });
});
