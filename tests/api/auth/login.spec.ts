import { expect, test } from "../../../src/fixtures";
import { KioskApi } from "../../../src/api/KioskApi";
import { users } from "../../../src/data/users";

test.describe("Auth › Login (API)", () => {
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
});
