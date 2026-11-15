import { expect, test } from "../../src/fixtures";
import { KioskApi } from "../../src/api/KioskApi";
import { products } from "../../src/data/catalog";
import { users } from "../../src/data/users";

const { gelatina } = products;

// Varios clientes HTTP a la vez, como varios dispositivos del kiosco.
test.describe("API · concurrencia", () => {
  test("dos cajeros guardando la misma celda a la vez dejan uno de los dos valores, sin errores", async ({
    api,
    student,
  }) => {
    const [first, second] = await Promise.all([api("cashier"), api("cashier")]);
    const date = await first.today(student.id);

    for (let round = 0; round < 10; round++) {
      const responses = await Promise.all([
        first.saveConsumption(student.id, date, { [gelatina.name]: 2 }),
        second.saveConsumption(student.id, date, { [gelatina.name]: 5 }),
      ]);
      expect(responses.map((r) => r.status()), `ronda ${round}`).toEqual([303, 303]);
      expect([2, 5], `ronda ${round}`).toContain((await first.quantities(student.id, date))[gelatina.name]);
    }
  });

  test("el mismo formulario de pago enviado 10 veces a la vez registra un solo pago", async ({
    api,
    student,
  }) => {
    const editor = await api("editor");
    const { token, date } = await editor.paymentForm(student.id);

    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        editor.post(`/pagos/${student.id}`, { monto: "7.50", fecha_pago: date, token }),
      ),
    );
    for (const response of responses) expect(response.status()).toBeLessThan(500);

    expect(await editor.paymentCount(student.id, date)).toBe(1);
  });

  test("30 usuarios iniciando sesión a la vez entran todos", async ({ baseURL }) => {
    const clients = await Promise.all(
      Array.from({ length: 30 }, (_, i) => KioskApi.signIn(baseURL!, i % 2 ? users.editor : users.cashier)),
    );
    try {
      const pages = await Promise.all(clients.map((client) => client.http.get("/registro")));
      expect(pages.map((p) => p.status())).toEqual(Array(30).fill(200));
    } finally {
      await Promise.all(clients.map((client) => client.dispose()));
    }
  });
});
