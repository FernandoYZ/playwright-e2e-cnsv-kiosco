import { expect, test } from "../../../src/fixtures";
import type { KioskApi, Student } from "../../../src/api/KioskApi";
import { ComprobantePage } from "../../../src/pages/ComprobantePage";
import { products } from "../../../src/data/catalog";
import { TablaSemanalPage } from "../../../src/pages/TablaSemanalPage";

const { gelatina, chaufa } = products;

// Semanas fijas del pasado: el resultado no depende del día en que corre el test.
const SEMANA = "2026-10-12"; // lunes
const SEMANA_ANTERIOR = { martes: "2026-10-06", miercoles: "2026-10-07" };
const ESTA_SEMANA = { martes: "2026-10-13", miercoles: "2026-10-14" };

/**
 * Deuda anterior S/ 4.00 (6.00 consumido − 2.00 pagado), subtotal S/ 6.50 y
 * pagos de la semana S/ 1.50: total a pagar S/ 9.00.
 */
async function arrangeWeek(cashier: KioskApi, editor: KioskApi, student: Student) {
  await cashier.saveConsumption(student.id, SEMANA_ANTERIOR.martes, { [gelatina.name]: 4 });
  expect((await editor.pay(student.id, "2.00", { date: SEMANA_ANTERIOR.miercoles })).status()).toBe(303);
  await cashier.saveConsumption(student.id, ESTA_SEMANA.martes, { [gelatina.name]: 2, [chaufa.name]: 1 });
  expect((await editor.pay(student.id, "1.50", { date: ESTA_SEMANA.miercoles })).status()).toBe(303);
}

test.describe("Pagos › Comprobante", () => {
  test("[PAG-COM-001] total a pagar = deuda anterior + consumos de la semana − pagos de la semana", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Registrar consumos y abonos en la semana anterior y en esta (por API)", async () => {
      await arrangeWeek(await api("cashier"), await api("editor"), student);
    });
    await test.step("2. Abrir el comprobante de la semana como editor", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
    });
    await test.step("3. Verificar cada línea y el total: 6.50 + 4.00 − 1.50 = 9.00", async () => {
      await expect(comprobante.subtotal).toHaveText("S/ 6.50");
      await expect(comprobante.previousDebt).toHaveText("S/ 4.00");
      await expect(comprobante.payments).toHaveText("- S/ 1.50");
      await expect(comprobante.total).toHaveText("S/ 9.00");
    });
  });

  test("[PAG-COM-002] los montos del comprobante coinciden con la tabla semanal", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const comprobante = new ComprobantePage(page);
    let receipt: string[] = [];

    await test.step("1. Registrar consumos y abonos en la semana anterior y en esta (por API)", async () => {
      await arrangeWeek(await api("cashier"), await api("editor"), student);
    });
    await test.step("2. Leer subtotal, deuda anterior, pagos y total del comprobante", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
      receipt = [
        await comprobante.subtotal.innerText(),
        await comprobante.previousDebt.innerText(),
        (await comprobante.payments.innerText()).replace(/^- /, ""),
        await comprobante.total.innerText(),
      ];
    });
    await test.step("3. Verificar: la fila del estudiante en la tabla semanal muestra lo mismo", async () => {
      const tabla = new TablaSemanalPage(page);
      await tabla.goto(SEMANA, student.gradeId);
      const { subtotal, previousDebt, payments, total } = await tabla.readRow(student.fullName);
      expect([subtotal, previousDebt, payments, total]).toEqual(receipt);
    });
  });

  test("[PAG-COM-003] una semana sin movimientos muestra ceros", async ({ page, signIn, student }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante de un estudiante sin movimientos", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
    });
    await test.step("2. Verificar: aviso de semana sin consumos y todo en S/ 0.00", async () => {
      await expect(comprobante.noConsumption).toBeVisible();
      await expect(comprobante.subtotal).toHaveText("S/ 0.00");
      await expect(comprobante.previousDebt).toHaveText("S/ 0.00");
      await expect(comprobante.payments).toHaveText("- S/ 0.00");
      await expect(comprobante.total).toHaveText("S/ 0.00");
    });
  });

  test("[PAG-COM-004] el período de una semana dentro de un mes es correcto", async ({ page, signIn, student }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante de la semana del lunes 12/10/2026", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
    });
    await test.step("2. Verificar: período de lunes a sábado", async () => {
      await expect(comprobante.period).toHaveText("12-17/Octubre/2026");
    });
  });

  test("[PAG-COM-005] una semana que cruza dos meses nombra ambos meses", async ({ page, signIn, student }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante de la semana del lunes 30/11/2026", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, "2026-11-30");
    });
    await test.step("2. Verificar: el período nombra noviembre y diciembre", async () => {
      await expect(comprobante.period).toHaveText("30/Noviembre-5/Diciembre/2026");
    });
  });

  test("[PAG-COM-009] pagar de más muestra «Saldo a favor», nunca un monto negativo", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Registrar un abono de S/ 2.00 en una semana sin consumos (por API)", async () => {
      expect((await (await api("editor")).pay(student.id, "2.00", { date: ESTA_SEMANA.miercoles })).status()).toBe(303);
    });
    await test.step("2. Verificar: el comprobante de esa semana dice «Saldo a favor: S/ 2.00»", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
      await expect(comprobante.favorBalance).toHaveText("S/ 2.00");
      await expect(comprobante.total).toHaveCount(0);
    });
    await test.step("3. Verificar: la semana siguiente lo descuenta como «Saldo a favor anterior»", async () => {
      await comprobante.goto(student.id, "2026-10-19");
      await expect(comprobante.previousFavorBalance).toHaveText("- S/ 2.00");
      await expect(comprobante.previousDebt).toHaveCount(0);
      await expect(comprobante.favorBalance).toHaveText("S/ 2.00");
      await expect(page.getByText("S/ -2.00")).toHaveCount(0);
    });
  });

  test("[PAG-COM-006] abierto desde Cobranza, «Volver» lleva a Cobranza", async ({ page, signIn, student }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante como lo enlaza Cobranza (desde=cobranza)", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA, "cobranza");
    });
    await test.step("2. Pulsar «Volver»", async () => {
      await expect(comprobante.backLink).toHaveAttribute("href", "/cobranza");
      await comprobante.backLink.click();
    });
    await test.step("3. Verificar: queda en Cobranza", async () => {
      await expect(page).toHaveURL(/\/cobranza$/);
    });
  });

  test("[PAG-COM-007] el botón para copiar el comprobante está disponible", async ({ page, signIn, student }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
    });
    await test.step("2. Verificar: el botón «Copiar» está visible", async () => {
      await expect(comprobante.copyButton).toBeVisible();
    });
  });
});
