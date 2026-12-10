import { expect, test } from "../../../src/fixtures";
import { PagosPage } from "../../../src/pages/PagosPage";
import { products } from "../../../src/data/catalog";
import { TablaSemanalPage } from "../../../src/pages/TablaSemanalPage";

const { gelatina } = products;

test.describe("Pagos › Gestión de pagos", () => {
  test("[PAG-GES-020] pagar de más muestra el saldo actual «a favor», en verde", async ({ page, signIn, api, student }) => {
    const pagos = new PagosPage(page);

    await test.step("1. Registrar un abono de S/ 2.00 en una semana sin consumos (por API)", async () => {
      await (await api("editor")).recordPayment(student.id, "2.00", { date: "2026-10-14" });
    });
    await test.step("2. Abrir la gestión de pagos de esa semana como editor", async () => {
      await signIn("editor");
      await pagos.goto(student.id, "2026-10-12");
    });
    await test.step("3. Verificar: el saldo actual dice «S/ 2.00 a favor», en verde y sin montos negativos", async () => {
      await expect(pagos.currentBalance).toHaveText("S/ 2.00 a favor");
      await expect(pagos.currentBalance).toHaveClass(/green/);
      await expect(page.getByText("S/ -2.00")).toHaveCount(0);
    });
  });

  test("[PAG-GES-002] registrar un abono lo muestra en los pagos de la semana", async ({ page, signIn, student }) => {
    const pagos = new PagosPage(page);

    await test.step("1. Abrir la gestión de pagos del estudiante como editor", async () => {
      await signIn("editor");
      await pagos.goto(student.id);
      await expect(pagos.emptyHistory).toBeVisible();
    });
    await test.step("2. Registrar un abono de S/ 1.50", async () => {
      await pagos.pay("1.50");
    });
    await test.step("3. Verificar: mensaje de confirmación y el abono en el histórico", async () => {
      await expect(pagos.message("Abono registrado")).toBeVisible();
      await expect(pagos.payment("S/ 1.50")).toBeVisible();
      await expect(pagos.deleteButtons).toHaveCount(1);
    });
  });

  test("[PAG-GES-003] el abono reduce la deuda del estudiante", async ({ page, signIn, api, student }) => {
    const pagos = new PagosPage(page);
    const cashier = await api("cashier");
    const today = await cashier.today(student.id);

    await test.step("1. Registrar 2 gelatinas en el día (S/ 3.00, por API)", async () => {
      await cashier.recordConsumption(student.id, today, { [gelatina.name]: 2 });
    });
    await test.step("2. Verificar: el saldo actual es S/ 3.00", async () => {
      await signIn("editor");
      await pagos.goto(student.id, today);
      await expect(pagos.currentBalance).toHaveText("S/ 3.00");
    });
    await test.step("3. Registrar un abono de S/ 1.00", async () => {
      await pagos.pay("1.00");
      await expect(pagos.message("Abono registrado")).toBeVisible();
    });
    await test.step("4. Verificar: el saldo actual baja a S/ 2.00", async () => {
      await expect(pagos.currentBalance).toHaveText("S/ 2.00");
    });
  });

  test("[PAG-GES-004] eliminar un abono lo quita y la deuda vuelve a subir", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const pagos = new PagosPage(page);
    const cashier = await api("cashier");
    const editor = await api("editor");
    const today = await cashier.today(student.id);

    await test.step("1. Registrar S/ 3.00 de consumo y un abono de S/ 1.00 (por API)", async () => {
      await cashier.recordConsumption(student.id, today, { [gelatina.name]: 2 });
      await editor.recordPayment(student.id, "1.00");
    });
    await test.step("2. Abrir la gestión de pagos: saldo S/ 2.00 y un abono", async () => {
      await signIn("editor");
      await pagos.goto(student.id, today);
      await expect(pagos.currentBalance).toHaveText("S/ 2.00");
      await expect(pagos.deleteButtons).toHaveCount(1);
    });
    await test.step("3. Eliminar el abono confirmando el diálogo", async () => {
      await pagos.deleteFirst();
    });
    await test.step("4. Verificar: mensaje, histórico vacío y saldo de vuelta en S/ 3.00", async () => {
      await expect(pagos.message("Pago eliminado")).toBeVisible();
      await expect(pagos.emptyHistory).toBeVisible();
      await expect(pagos.currentBalance).toHaveText("S/ 3.00");
    });
  });

  test("[PAG-GES-014] doble clic en «Registrar Abono» registra un solo pago", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const pagos = new PagosPage(page);

    await test.step("1. Abrir la gestión de pagos como editor", async () => {
      await signIn("editor");
      await pagos.goto(student.id);
    });
    await test.step("2. Escribir S/ 2.00 y hacer doble clic en «Registrar Abono»", async () => {
      await pagos.amount.fill("2.00");
      await pagos.submit.dblclick();
      await expect(pagos.message("Abono registrado")).toBeVisible();
    });
    await test.step("3. Verificar: la semana tiene un solo pago", async () => {
      const editor = await api("editor");
      const { date } = await editor.paymentForm(student.id);
      expect(await editor.paymentCount(student.id, date)).toBe(1);
    });
  });

  test("[PAG-GES-026] un abono a un profesor descuenta su deuda", async ({ page, signIn, api, teacher }) => {
    const pagos = new PagosPage(page);

    await test.step("1. Registrar S/ 3.00 de consumo al profesor (por API)", async () => {
      const cashier = await api("cashier");
      await cashier.recordConsumption(teacher.id, await cashier.today(teacher.id), { [gelatina.name]: 2 });
    });
    await test.step("2. Registrar un abono de S/ 1.00 como editor", async () => {
      await signIn("editor");
      await pagos.goto(teacher.id);
      await pagos.pay("1.00");
    });
    await test.step("3. Verificar: el abono aparece y el saldo actual baja a S/ 2.00", async () => {
      await expect(pagos.payment("S/ 1.00")).toBeVisible();
      await expect(pagos.currentBalance).toHaveText("S/ 2.00");
    });
  });

  test("[PAG-GES-027] «Volver» desde los pagos de un profesor regresa a la pestaña «Profesores»", async ({
    page,
    signIn,
    teacher,
  }) => {
    const pagos = new PagosPage(page);
    const semanal = new TablaSemanalPage(page);

    await test.step("1. Abrir los pagos de un profesor como editor", async () => {
      await signIn("editor");
      await pagos.goto(teacher.id, "2026-10-14");
    });
    await test.step("2. Volver a la semana", async () => {
      await page.getByRole("link", { name: /Volver|Atrás/ }).first().click();
    });
    await test.step("3. Verificar: la tabla semanal abre en la pestaña «Profesores» con el profesor", async () => {
      await expect(page).toHaveURL(/grado=profesores/);
      await expect(semanal.activeGrade).toHaveText("Profesores");
      await expect(semanal.row(teacher.fullName)).toBeVisible();
    });
  });
});
