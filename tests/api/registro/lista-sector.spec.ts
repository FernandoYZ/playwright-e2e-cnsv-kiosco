import { expect, test } from "../../../src/fixtures";

test.describe("Registro › Lista del sector (API)", () => {
  test("[REG-LIS-006] un sector inexistente responde 404", async ({ api }) => {
    const cashier = await api("cashier");

    for (const [n, sector] of ["intermedio", "MENOR", "1"].entries()) {
      await test.step(`${n + 1}. Abrir /registro/${sector}: 404`, async () => {
        expect((await cashier.http.get(`/registro/${sector}`)).status()).toBe(404);
      });
    }
  });
});
