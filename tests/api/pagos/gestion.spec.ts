import { expect, test } from "../../../src/fixtures";

test.describe("Pagos › Gestión de pagos (API)", () => {
  test("[PAG-GES-001] el mismo formulario de pago enviado 10 veces a la vez registra un solo pago", async ({
    api,
    student,
  }) => {
    const editor = await api("editor");
    const { token, date } = await editor.paymentForm(student.id);

    await test.step("1. Enviar 10 veces a la vez el mismo formulario (mismo token)", async () => {
      const responses = await Promise.all(
        Array.from({ length: 10 }, () =>
          editor.post(`/pagos/${student.id}`, { monto: "7.50", fecha_pago: date, token }),
        ),
      );
      for (const response of responses) expect(response.status()).toBeLessThan(500);
    });
    await test.step("2. Verificar: la semana tiene un solo pago", async () => {
      expect(await editor.paymentCount(student.id, date)).toBe(1);
    });
  });
});
