import { expect, test } from "../../../src/fixtures";
import { addDays } from "../../../src/data/dates";

const MONTO_FUERA_DE_RANGO = "«Monto» debe ser mayor que 0 y menor que 100000.";
const MONTO_NO_NUMERICO = "«Monto» debe ser un número.";

test.describe("Pagos › Gestión de pagos (API)", () => {
  test("[PAG-GES-001] el mismo formulario de pago enviado 10 veces a la vez registra un solo pago", async ({
    api,
    student,
  }) => {
    const editor = await api("editor");
    const { token, date } = await editor.paymentForm(student.id);

    await test.step("1. Enviar 10 veces a la vez el mismo formulario (mismo token)", async () => {
      const responses = await Promise.all(
        Array.from({ length: 10 }, () => editor.pay(student.id, "7.50", { token, date })),
      );
      expect(responses.map((r) => r.status())).toEqual(Array(10).fill(303));
      const outcomes = responses.map((r) => new URL(r.headers().location, "http://x").searchParams.get("ok"));
      expect(outcomes.filter((ok) => ok === "pago"), "una sola confirmación de pago").toHaveLength(1);
      expect(outcomes.filter((ok) => ok === "pago-duplicado"), "las otras 9 se avisan como duplicado").toHaveLength(9);
    });
    await test.step("2. Verificar: la semana tiene un solo pago", async () => {
      expect(await editor.paymentCount(student.id, date)).toBe(1);
    });
  });

  // ── Validación del monto: cada valor inválido se rechaza sin registrar ──

  for (const { id, caso, monto, mensaje } of [
    { id: "PAG-GES-005", caso: "un monto de 0 se rechaza sin registrar", monto: "0", mensaje: MONTO_FUERA_DE_RANGO },
    { id: "PAG-GES-006", caso: "un monto negativo se rechaza sin registrar", monto: "-5", mensaje: MONTO_FUERA_DE_RANGO },
    {
      id: "PAG-GES-007",
      caso: "un monto que redondea a 0.00 se rechaza (regresión v1.0.1)",
      monto: "0.001",
      mensaje: MONTO_FUERA_DE_RANGO,
    },
    {
      id: "PAG-GES-010",
      caso: "un monto mayor a 100 000 se rechaza",
      monto: "100000.01",
      mensaje: MONTO_FUERA_DE_RANGO,
    },
  ]) {
    test(`[${id}] ${caso}`, async ({ api, student }) => {
      const editor = await api("editor");
      const { date } = await editor.paymentForm(student.id);

      await test.step(`1. Registrar un abono de «${monto}»`, async () => {
        const response = await editor.pay(student.id, monto);
        expect(response.status()).toBe(400);
        expect(await response.text()).toContain(mensaje);
      });
      await test.step("2. Verificar: no se registró ningún pago", async () => {
        expect(await editor.paymentCount(student.id, date)).toBe(0);
      });
    });
  }

  test("[PAG-GES-008] un monto con coma decimal se registra como 7.50", async ({ api, student }) => {
    const editor = await api("editor");
    const { date } = await editor.paymentForm(student.id);

    await test.step("1. Registrar un abono de «7,50»", async () => {
      expect((await editor.pay(student.id, "7,50")).status()).toBe(303);
    });
    await test.step("2. Verificar: el histórico muestra un pago de S/ 7.50", async () => {
      expect(await editor.paymentCount(student.id, date)).toBe(1);
      expect(await editor.html(`/pagos/${student.id}?fecha=${date}`)).toContain("S/ 7.50");
    });
  });

  test("[PAG-GES-009] un monto con letras o símbolo de moneda se rechaza", async ({ api, student }) => {
    const editor = await api("editor");
    const { date } = await editor.paymentForm(student.id);

    for (const [n, monto] of ["S/ 5", "cinco"].entries()) {
      await test.step(`${n + 1}. Registrar un abono de «${monto}»: rechazado`, async () => {
        const response = await editor.pay(student.id, monto);
        expect(response.status()).toBe(400);
        expect(await response.text()).toContain(MONTO_NO_NUMERICO);
      });
    }
    await test.step("3. Verificar: no se registró ningún pago", async () => {
      expect(await editor.paymentCount(student.id, date)).toBe(0);
    });
  });

  test("[PAG-GES-011] una fecha de pago inválida se rechaza", async ({ api, student }) => {
    const editor = await api("editor");
    const { token, date } = await editor.paymentForm(student.id);

    await test.step("1. Registrar un abono con fecha «2026-02-30»", async () => {
      const response = await editor.pay(student.id, "5.00", { token, date: "2026-02-30" });
      expect(response.status()).toBe(400);
      expect(await response.text()).toContain("«Fecha» no es una fecha válida.");
    });
    await test.step("2. Verificar: no se registró ningún pago", async () => {
      expect(await editor.paymentCount(student.id, date)).toBe(0);
    });
  });

  test("[PAG-GES-012] reenviar un formulario ya usado no duplica el pago", async ({ api, student }) => {
    const editor = await api("editor");
    const { token, date } = await editor.paymentForm(student.id);

    await test.step("1. Registrar un abono", async () => {
      const first = await editor.pay(student.id, "4.00", { token, date });
      expect(first.headers().location).toContain("ok=pago");
    });
    await test.step("2. Reenviar el mismo formulario: se avisa y no se guarda", async () => {
      const again = await editor.pay(student.id, "4.00", { token, date });
      expect(again.status()).toBe(303);
      expect(again.headers().location).toContain("ok=pago-duplicado");
    });
    await test.step("3. Verificar: la semana tiene un solo pago", async () => {
      expect(await editor.paymentCount(student.id, date)).toBe(1);
    });
  });

  test("[PAG-GES-013] registrar sin token CSRF se rechaza y no escribe", async ({ api, student }) => {
    const editor = await api("editor");
    const { date } = await editor.paymentForm(student.id);

    await test.step("1. Registrar un abono sin token CSRF", async () => {
      const response = await editor.pay(student.id, "5.00", { csrf: false });
      expect(response.status()).toBe(403);
    });
    await test.step("2. Verificar: no se registró ningún pago", async () => {
      expect(await editor.paymentCount(student.id, date)).toBe(0);
    });
  });

  test("[PAG-GES-015] eliminar un pago que ya no existe responde 404, sin errores internos", async ({
    api,
    student,
  }) => {
    const editor = await api("editor");
    const { date } = await editor.paymentForm(student.id);
    let id = 0;

    await test.step("1. Registrar y eliminar un abono", async () => {
      await editor.recordPayment(student.id, "3.00");
      [id] = await editor.paymentIds(student.id, date);
      expect((await editor.deletePayment(student.id, id, date)).status()).toBe(303);
    });
    await test.step("2. Eliminarlo otra vez: 404", async () => {
      const again = await editor.deletePayment(student.id, id, date);
      expect(again.status()).toBe(404);
    });
  });

  test("[PAG-GES-016] dos editores eliminando el mismo pago a la vez no producen errores", async ({
    api,
    student,
  }) => {
    const [first, second] = await Promise.all([api("editor"), api("editor")]);
    const { date } = await first.paymentForm(student.id);

    await test.step("1. Registrar un abono", async () => {
      await first.recordPayment(student.id, "3.00");
    });
    await test.step("2. Eliminarlo desde dos sesiones a la vez: uno lo elimina, el otro recibe 404", async () => {
      const [id] = await first.paymentIds(student.id, date);
      const responses = await Promise.all(
        [first, second].map((client) => client.deletePayment(student.id, id, date)),
      );
      expect(responses.map((r) => r.status()).sort()).toEqual([303, 404]);
    });
    await test.step("3. Verificar: no queda ningún pago", async () => {
      expect(await first.paymentCount(student.id, date)).toBe(0);
    });
  });

  test("[PAG-GES-019] un monto inválido no gasta el formulario: corregido, se registra", async ({ api, student }) => {
    const editor = await api("editor");
    const { token, date } = await editor.paymentForm(student.id);

    await test.step("1. Enviar el formulario con monto «0»: rechazado", async () => {
      expect((await editor.pay(student.id, "0", { token, date })).status()).toBe(400);
    });
    await test.step("2. Reenviar el mismo formulario con «5.00»: se registra", async () => {
      const response = await editor.pay(student.id, "5.00", { token, date });
      expect(response.headers().location).toContain("ok=pago");
      expect(response.headers().location).not.toContain("duplicado");
    });
    await test.step("3. Verificar: la semana tiene un pago", async () => {
      expect(await editor.paymentCount(student.id, date)).toBe(1);
    });
  });

  // Bug conocido: el test describe lo decidido y falla mientras la app no lo cumpla;
  // cuando pase, Playwright lo avisa: quitar test.fail y @bug.
  test.fail("[PAG-GES-021] un abono con fecha futura se rechaza sin registrar", { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco registra abonos con fecha futura (decisión del 2026-11-29: rechazarlos)" } }, async ({
    api,
    student,
  }) => {
    const editor = await api("editor");
    const today = await editor.today(student.id);
    // El histórico se lista por semana: a 7 días, el abono futuro nunca cae en la semana de hoy.
    const nextWeek = addDays(today, 7);

    await test.step("1. Registrar un abono de S/ 1.00 con la fecha de hoy: se acepta", async () => {
      const { token } = await editor.paymentForm(student.id);
      expect((await editor.pay(student.id, "1.00", { date: today, token })).status()).toBe(303);
    });
    await test.step("2. Registrar un abono de S/ 2.00 con fecha de dentro de 7 días: se rechaza", async () => {
      const { token } = await editor.paymentForm(student.id);
      expect((await editor.pay(student.id, "2.00", { date: nextWeek, token })).status()).toBe(400);
    });
    await test.step("3. Verificar: la semana próxima no tiene pagos y el de hoy sigue registrado", async () => {
      expect(await editor.paymentCount(student.id, nextWeek)).toBe(0);
      expect(await editor.paymentCount(student.id, today)).toBe(1);
    });
  });

  test("[PAG-GES-022] un formulario con un token que el servidor no emitió no registra el abono y avisa que venció", async ({
    api,
    student,
  }) => {
    const editor = await api("editor");
    const { date } = await editor.paymentForm(student.id);
    let location = "";

    await test.step("1. Registrar un abono con un token inventado", async () => {
      const response = await editor.pay(student.id, "4.00", { token: "token-inventado-e2e", date });
      expect(response.status()).toBe(303);
      location = response.headers().location;
      expect(location).toContain("ok=pago-vencido");
    });
    await test.step("2. Verificar: la pantalla avisa que el formulario venció", async () => {
      expect(await editor.html(location)).toContain(
        "El formulario venció y el abono no se guardó: revisa los pagos y vuelve a registrarlo",
      );
    });
    await test.step("3. Verificar: no se registró ningún pago", async () => {
      expect(await editor.paymentCount(student.id, date)).toBe(0);
    });
  });

  test("[PAG-GES-024] un abono de mil o más se muestra con separador de miles", async ({ api, student }) => {
    const editor = await api("editor");
    const { date } = await editor.paymentForm(student.id);

    await test.step("1. Registrar un abono de 1500", async () => {
      await editor.recordPayment(student.id, "1500");
    });
    await test.step("2. Verificar: la pantalla de pagos lo muestra como «S/ 1,500.00»", async () => {
      const html = await editor.html(`/pagos/${student.id}?fecha=${date}`);
      expect(html).toContain("S/ 1,500.00");
      expect(html).not.toContain("1500.00");
    });
  });

  // Bugs conocidos: los tests describen lo decidido y fallan mientras la app no lo cumpla.
  for (const { id, caso, monto } of [
    { id: "PAG-GES-017", caso: "un monto con notación científica se rechaza sin registrar", monto: "1e3" },
    { id: "PAG-GES-018", caso: "un monto con más de dos decimales se rechaza sin registrar", monto: "1.999" },
  ]) {
    test.fail(`[${id}] ${caso}`, { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco no valida el formato del monto: acepta notación científica y más de dos decimales (decisión del 2026-11-29)" } }, async ({ api, student }) => {
      const editor = await api("editor");
      const { date } = await editor.paymentForm(student.id);

      await test.step(`1. Registrar un abono de «${monto}»: se rechaza`, async () => {
        expect((await editor.pay(student.id, monto)).status()).toBe(400);
      });
      await test.step("2. Verificar: no se registró ningún pago", async () => {
        expect(await editor.paymentCount(student.id, date)).toBe(0);
      });
    });
  }
});

test.describe("Pagos › Gestión de pagos de otro estudiante (API)", () => {
  test("[PAG-GES-025] un pago no se puede eliminar desde la ruta de otro estudiante", async ({
    api,
    student,
    newStudent,
  }) => {
    const editor = await api("editor");
    const other = await newStudent();
    const { date } = await editor.paymentForm(other.id);
    let otherPayment = 0;

    await test.step("1. Registrar un abono al estudiante B", async () => {
      await editor.recordPayment(other.id, "3.00");
      [otherPayment] = await editor.paymentIds(other.id, date);
    });
    await test.step("2. Eliminarlo con la ruta del estudiante A (/pagos/A/{pago de B}/eliminar): 404", async () => {
      const response = await editor.deletePayment(student.id, otherPayment, date);
      expect(response.status()).toBe(404);
    });
    await test.step("3. Verificar: el pago de B sigue registrado", async () => {
      expect(await editor.paymentIds(other.id, date)).toEqual([otherPayment]);
    });
  });
});
