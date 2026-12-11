import { expect, test } from "../../../src/fixtures";
import { KioskApi, setCookies } from "../../../src/api/KioskApi";
import { users } from "../../../src/data/users";

test.describe("Seguridad › Cookies y cabeceras (API)", () => {
  test("[SEG-COO-001] la cookie de sesión es HttpOnly y SameSite=Lax", async ({ baseURL }) => {
    const client = await KioskApi.anonymous(baseURL!);
    try {
      const login = await test.step("1. Iniciar sesión", async () => {
        const response = await client.tryLogin(users.editor.username, users.editor.password);
        expect(response.status()).toBe(303);
        return response;
      });
      await test.step("2. Verificar: la cookie de sesión no es legible por JavaScript y no viaja entre sitios", async () => {
        const session = setCookies(login).find((v) => v.startsWith("kiosco_session="));
        expect(session, "Set-Cookie de kiosco_session").toBeDefined();
        expect(session).toContain("HttpOnly");
        expect(session).toContain("SameSite=Lax");
        // En un ambiente HTTPS (producción) además debe ser Secure.
        if (baseURL!.startsWith("https://")) expect(session).toContain("Secure");
      });
    } finally {
      await client.dispose();
    }
  });

  test("[SEG-CAB-001] las páginas no se guardan en caché y los estáticos versionados sí", async ({ api }) => {
    const cashier = await api("cashier");
    let html = "";

    await test.step("1. Verificar: una página con datos responde Cache-Control: no-store", async () => {
      const page = await cashier.http.get("/registro");
      expect(page.headers()["cache-control"]).toContain("no-store");
      html = await page.text();
    });
    await test.step("2. Verificar: el CSS versionado (?v=) se guarda en caché por un año, inmutable", async () => {
      const css = html.match(/href="(\/public\/css\/app\.css\?v=[^"]+)"/)?.[1];
      expect(css, "enlace al CSS versionado").toBeDefined();
      const asset = await cashier.http.get(css!);
      expect(asset.status()).toBe(200);
      expect(asset.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
    });
  });

  test("[SEG-URL-001] un ?fecha= hostil no rompe ninguna pantalla ni se refleja", async ({ api }) => {
    const editor = await api("editor");
    // Cada valor en la URL y el fragmento que delataría que se reflejó (ni crudo ni escapado: la app vuelve a hoy).
    const hostiles = [
      ["%3Cscript%3Ealert(1)%3C%2Fscript%3E", "alert(1)"],
      ["%27%20OR%201%3D1%20--", "OR 1=1"],
      ["%F0%9F%93%85", "📅"],
      ["2026-02-30", "2026-02-30"],
    ];

    for (const [n, ruta] of ["/", "/registro/menor", "/resumen/menor", "/cierre"].entries()) {
      await test.step(`${n + 1}. ${ruta} con cada valor hostil: 200 y sin reflejarlo`, async () => {
        for (const [valor, rastro] of hostiles) {
          const response = await editor.http.get(`${ruta}?fecha=${valor}`);
          expect(response.status(), `${ruta}?fecha=${valor}`).toBe(200);
          expect(await response.text(), `${ruta}?fecha=${valor}`).not.toContain(rastro);
        }
      });
    }
  });

  // Bug conocido: el test describe lo decidido y falla mientras la app no lo cumpla;
  // cuando pase, Playwright lo avisa: quitar test.fail y @bug.
  test.fail("[SEG-URL-002] un ?fecha= fuera de 2020–2100 se trata como inválido: se ignora al mostrar y se rechaza al guardar", { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco acepta cualquier año de 0000 a 9999 en ?fecha= (decisión del 2026-11-29: solo 2020–2100)" } }, async ({
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const today = await cashier.today(student.id);

    for (const [n, fecha] of ["0000-01-01", "2019-12-31", "2101-01-01", "9999-12-31"].entries()) {
      await test.step(`${n + 1}. Con «${fecha}»: el editor abre en la fecha de hoy y guardar se rechaza`, async () => {
        const html = await cashier.html(`/consumos/${student.id}?fecha=${fecha}`);
        expect(html.match(/name="fecha" value="([^"]+)"/)?.[1]).toBe(today);
        expect((await cashier.post(`/consumos/${student.id}`, { fecha })).status()).toBe(400);
      });
    }
  });

  test("[SEG-URL-003] un ?grado= hostil no rompe ninguna pantalla ni se refleja", async ({ api, student }) => {
    const editor = await api("editor");
    // Cada valor en la URL y el fragmento que delataría que se reflejó (la app lo ignora y usa el grado propio o ninguno).
    const hostiles = [
      ["%3Cscript%3Ealert(1)%3C%2Fscript%3E", "alert(1)"],
      ["profesores%27%20OR%201%3D1%20--", "OR 1=1"],
      ["%F0%9F%93%85", "📅"],
      ["99", "grado=99"],
    ];
    const rutas = ["/", "/estudiantes", "/cobranza", `/comprobante/${student.id}`, `/pagos/${student.id}`];

    for (const [n, ruta] of rutas.entries()) {
      await test.step(`${n + 1}. ${ruta} con cada valor hostil: 200 y sin reflejarlo`, async () => {
        for (const [valor, rastro] of hostiles) {
          const url = `${ruta}${ruta.includes("?") ? "&" : "?"}grado=${valor}`;
          const response = await editor.http.get(url);
          expect(response.status(), url).toBe(200);
          expect(await response.text(), url).not.toContain(rastro);
        }
      });
    }
  });
});
