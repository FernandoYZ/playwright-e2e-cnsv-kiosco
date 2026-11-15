import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";

const { gelatina } = products;

test.describe("Reportes › Cobranza", () => {
  test("[REP-COB-001] solo aparecen los estudiantes con deuda", async ({ page, signIn, api, student, newStudent }) => {
    const cashier = await api("cashier");
    const sinDeuda = await newStudent();

    await test.step("1. Registrar S/ 3.00 de consumo a un estudiante; el otro, sin movimientos", async () => {
      await cashier.saveConsumption(student.id, await cashier.today(student.id), { [gelatina.name]: 2 });
    });
    await test.step("2. Abrir Cobranza como editor", async () => {
      await signIn("editor");
      await page.goto("/cobranza");
    });
    await test.step("3. Verificar: aparece el deudor con su saldo, y no el estudiante sin deuda", async () => {
      await expect(page.getByRole("article").filter({ hasText: student.fullName })).toContainText("S/ 3.00");
      await expect(page.getByRole("article").filter({ hasText: sinDeuda.fullName })).toHaveCount(0);
    });
  });

  test("[REP-COB-002] los estudiantes están ordenados de mayor a menor deuda", async ({
    page,
    signIn,
    api,
    newStudent,
  }) => {
    const cashier = await api("cashier");
    const [poca, mucha, media] = [await newStudent(), await newStudent(), await newStudent()];

    await test.step("1. Registrar deudas de S/ 1.50, S/ 6.00 y S/ 3.00 (en ese orden)", async () => {
      const today = await cashier.today(poca.id);
      await cashier.saveConsumption(poca.id, today, { [gelatina.name]: 1 });
      await cashier.saveConsumption(mucha.id, today, { [gelatina.name]: 4 });
      await cashier.saveConsumption(media.id, today, { [gelatina.name]: 2 });
    });
    await test.step("2. Abrir Cobranza como editor", async () => {
      await signIn("editor");
      await page.goto("/cobranza");
    });
    await test.step("3. Verificar: aparecen en orden S/ 6.00, S/ 3.00, S/ 1.50", async () => {
      const filas = await page.getByRole("article").allInnerTexts();
      const posicion = (fullName: string) => filas.findIndex((fila) => fila.includes(fullName));
      expect(posicion(mucha.fullName)).toBeGreaterThanOrEqual(0);
      expect(posicion(mucha.fullName)).toBeLessThan(posicion(media.fullName));
      expect(posicion(media.fullName)).toBeLessThan(posicion(poca.fullName));
    });
  });

  test("[REP-COB-003] quien paga toda su deuda sale de la lista", async ({ page, signIn, api, student }) => {
    const cashier = await api("cashier");
    const editor = await api("editor");

    await test.step("1. Registrar S/ 3.00 de consumo y verificar que aparece en Cobranza", async () => {
      await cashier.saveConsumption(student.id, await cashier.today(student.id), { [gelatina.name]: 2 });
      await signIn("editor");
      await page.goto("/cobranza");
      await expect(page.getByRole("article").filter({ hasText: student.fullName })).toHaveCount(1);
    });
    await test.step("2. Registrar un abono de S/ 3.00 (por API)", async () => {
      expect((await editor.pay(student.id, "3.00")).status()).toBe(303);
    });
    await test.step("3. Verificar: ya no aparece en Cobranza", async () => {
      await page.reload();
      await expect(page.getByRole("article").filter({ hasText: student.fullName })).toHaveCount(0);
    });
  });

  test("[REP-COB-004] el mensaje para compartir incluye el nombre, el grado y el monto", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const cashier = await api("cashier");

    await test.step("1. Registrar S/ 3.00 de consumo (por API)", async () => {
      await cashier.saveConsumption(student.id, await cashier.today(student.id), { [gelatina.name]: 2 });
    });
    await test.step("2. Abrir Cobranza como editor", async () => {
      await signIn("editor");
      await page.goto("/cobranza");
    });
    await test.step("3. Verificar: el botón «Compartir» lleva el mensaje para la familia", async () => {
      const share = page
        .getByRole("article")
        .filter({ hasText: student.fullName })
        .getByRole("button", { name: /Compartir/ });
      await expect(share).toHaveAttribute(
        "data-share-text",
        `Hola, le saludamos del Kiosco del Valle. ${student.nombres} ${student.apellidos} (1ro Secundaria) ` +
          "tiene un saldo pendiente de S/ 3.00. ¡Gracias por su preferencia!",
      );
    });
  });

  test("[REP-COB-005] un estudiante con saldo a favor no aparece en Cobranza", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const cashier = await api("cashier");
    const editor = await api("editor");

    await test.step("1. Registrar S/ 3.00 de consumo y un abono de S/ 5.00 (por API)", async () => {
      await cashier.saveConsumption(student.id, await cashier.today(student.id), { [gelatina.name]: 2 });
      expect((await editor.pay(student.id, "5.00")).status()).toBe(303);
    });
    await test.step("2. Verificar: no aparece en Cobranza", async () => {
      await signIn("editor");
      await page.goto("/cobranza");
      await expect(page.getByRole("heading", { level: 1, name: "Cobranza" })).toBeVisible();
      await expect(page.getByRole("article").filter({ hasText: student.fullName })).toHaveCount(0);
    });
  });
});
