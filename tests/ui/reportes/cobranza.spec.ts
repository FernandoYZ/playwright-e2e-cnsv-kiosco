import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";
import { CobranzaPage, toCents } from "../../../src/pages/CobranzaPage";
import { TEACHERS } from "../../../src/data/catalog";

const { gelatina, chaufa } = products;

test.describe("Reportes › Cobranza", () => {
  test("[REP-COB-001] solo aparecen los estudiantes con deuda", async ({ page, signIn, api, student, newStudent }) => {
    const cobranza = new CobranzaPage(page);
    const cashier = await api("cashier");
    const sinDeuda = await newStudent();

    await test.step("1. Registrar S/ 3.00 de consumo a un estudiante; el otro, sin movimientos", async () => {
      await cashier.recordConsumption(student.id, await cashier.today(student.id), { [gelatina.name]: 2 });
    });
    await test.step("2. Abrir Cobranza como editor", async () => {
      await signIn("editor");
      await cobranza.goto();
    });
    await test.step("3. Verificar: aparece el deudor con su saldo, y no el estudiante sin deuda", async () => {
      await expect(cobranza.card(student.fullName)).toContainText("S/ 3.00");
      await expect(cobranza.card(sinDeuda.fullName)).toHaveCount(0);
    });
  });

  test("[REP-COB-002] los estudiantes están ordenados de mayor a menor deuda", async ({
    page,
    signIn,
    api,
    newStudent,
  }) => {
    const cobranza = new CobranzaPage(page);
    const cashier = await api("cashier");
    const [poca, mucha, media] = [await newStudent(), await newStudent(), await newStudent()];

    await test.step("1. Registrar deudas de S/ 1.50, S/ 6.00 y S/ 3.00 (en ese orden)", async () => {
      const today = await cashier.today(poca.id);
      await cashier.recordConsumption(poca.id, today, { [gelatina.name]: 1 });
      await cashier.recordConsumption(mucha.id, today, { [gelatina.name]: 4 });
      await cashier.recordConsumption(media.id, today, { [gelatina.name]: 2 });
    });
    await test.step("2. Abrir Cobranza como editor", async () => {
      await signIn("editor");
      await cobranza.goto();
    });
    await test.step("3. Verificar: aparecen en orden S/ 6.00, S/ 3.00, S/ 1.50", async () => {
      const filas = await cobranza.cards.allInnerTexts();
      const posicion = (fullName: string) => filas.findIndex((fila) => fila.includes(fullName));
      expect(posicion(mucha.fullName)).toBeGreaterThanOrEqual(0);
      expect(posicion(mucha.fullName)).toBeLessThan(posicion(media.fullName));
      expect(posicion(media.fullName)).toBeLessThan(posicion(poca.fullName));
    });
  });

  test("[REP-COB-003] quien paga toda su deuda sale de la lista", async ({ page, signIn, api, student }) => {
    const cobranza = new CobranzaPage(page);
    const cashier = await api("cashier");
    const editor = await api("editor");

    await test.step("1. Registrar S/ 3.00 de consumo y verificar que aparece en Cobranza", async () => {
      await cashier.recordConsumption(student.id, await cashier.today(student.id), { [gelatina.name]: 2 });
      await signIn("editor");
      await cobranza.goto();
      await expect(cobranza.card(student.fullName)).toHaveCount(1);
    });
    await test.step("2. Registrar un abono de S/ 3.00 (por API)", async () => {
      await editor.recordPayment(student.id, "3.00");
    });
    await test.step("3. Verificar: ya no aparece en Cobranza", async () => {
      await page.reload();
      await expect(cobranza.card(student.fullName)).toHaveCount(0);
    });
  });

  test("[REP-COB-004] el mensaje para compartir incluye el nombre, el grado y el monto", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const cobranza = new CobranzaPage(page);
    const cashier = await api("cashier");

    await test.step("1. Registrar S/ 3.00 de consumo (por API)", async () => {
      await cashier.recordConsumption(student.id, await cashier.today(student.id), { [gelatina.name]: 2 });
    });
    await test.step("2. Abrir Cobranza como editor", async () => {
      await signIn("editor");
      await cobranza.goto();
    });
    await test.step("3. Verificar: el botón «Compartir» lleva el mensaje para la familia", async () => {
      const share = cobranza.shareButton(student.fullName);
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
    const cobranza = new CobranzaPage(page);
    const cashier = await api("cashier");
    const editor = await api("editor");

    await test.step("1. Registrar S/ 3.00 de consumo y un abono de S/ 5.00 (por API)", async () => {
      await cashier.recordConsumption(student.id, await cashier.today(student.id), { [gelatina.name]: 2 });
      await editor.recordPayment(student.id, "5.00");
    });
    await test.step("2. Verificar: no aparece en Cobranza", async () => {
      await signIn("editor");
      await cobranza.goto();
      await expect(cobranza.heading).toBeVisible();
      await expect(cobranza.card(student.fullName)).toHaveCount(0);
    });
  });
  test("[REP-COB-007] el «Total por cobrar» es la suma de las deudas listadas, también filtrando por grado", async ({
    page,
    signIn,
    api,
    newStudent,
  }) => {
    const cobranza = new CobranzaPage(page);
    const cashier = await api("cashier");
    const editor = await api("editor");
    const [deudor, otroDeudor, aFavor] = [await newStudent(4), await newStudent(4), await newStudent(4)];

    await test.step("1. Dos deudores (S/ 3.00 y S/ 3.50) y uno con S/ 5.00 a favor en el mismo grado (por API)", async () => {
      const today = await cashier.today(deudor.id);
      await cashier.recordConsumption(deudor.id, today, { [gelatina.name]: 2 });
      await cashier.recordConsumption(otroDeudor.id, today, { [chaufa.name]: 1 });
      await editor.recordPayment(aFavor.id, "5.00");
    });

    // Cada lectura sale de una sola carga de la página: aunque otros tests escriban en
    // paralelo, el total y las tarjetas son la misma foto del servidor.
    const expectTotalMatchesCards = async () => {
      const amounts = await cobranza.cardAmountsInCents();
      expect(amounts.length).toBeGreaterThan(0);
      await expect(cobranza.debtorsBadge).toHaveText(`${amounts.length} con deuda`);
      const sum = amounts.reduce((a, b) => a + b, 0);
      expect(toCents(await cobranza.total.innerText())).toBe(sum);
    };

    await test.step("2. Verificar: con «Todos», el total es la suma de las tarjetas y el contador, su cantidad", async () => {
      await signIn("editor");
      await cobranza.goto();
      await expect(cobranza.card(deudor.fullName)).toContainText("S/ 3.00");
      await expect(cobranza.card(aFavor.fullName)).toHaveCount(0);
      await expectTotalMatchesCards();
    });
    await test.step("3. Verificar: filtrando por el grado, el total suma solo las tarjetas de ese grado", async () => {
      await cobranza.goto(deudor.gradeId);
      await expect(cobranza.card(otroDeudor.fullName)).toContainText(`S/ ${chaufa.price.toFixed(2)}`);
      await expect(cobranza.cards.filter({ hasNotText: "2do Secundaria" })).toHaveCount(0);
      await expectTotalMatchesCards();
    });
  });

  test("[REP-COB-006] un estudiante dado de baja con deuda sigue en Cobranza, marcado «Dado de baja», y su deuda suma en el total", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const cobranza = new CobranzaPage(page);
    const cashier = await api("cashier");

    await test.step("1. Registrar S/ 3.00 de consumo y dar de baja al estudiante (por API)", async () => {
      await cashier.recordConsumption(student.id, await cashier.today(student.id), { [gelatina.name]: 2 });
      expect((await (await api("editor")).setStudentActive(student.id, false)).status()).toBe(303);
    });
    await test.step("2. Abrir Cobranza como editor", async () => {
      await signIn("editor");
      await cobranza.goto();
    });
    await test.step("3. Verificar: sigue con su deuda y marcado «Dado de baja»", async () => {
      await expect(cobranza.card(student.fullName)).toContainText("S/ 3.00");
      await expect(cobranza.card(student.fullName)).toContainText("Dado de baja");
    });
    await test.step("4. Verificar: el «Total por cobrar» es la suma de las tarjetas, incluida la suya", async () => {
      const sum = (await cobranza.cardAmountsInCents()).reduce((a, b) => a + b, 0);
      expect(toCents(await cobranza.total.innerText())).toBe(sum);
    });
  });

  test("[REP-COB-008] el filtro «Profesores» muestra solo a los profesores con deuda", async ({
    page,
    signIn,
    api,
    student,
    teacher,
  }) => {
    const cobranza = new CobranzaPage(page);

    await test.step("1. Registrar S/ 3.00 de consumo a un profesor y a un estudiante (por API)", async () => {
      const cashier = await api("cashier");
      const today = await cashier.today(teacher.id);
      await cashier.recordConsumption(teacher.id, today, { [gelatina.name]: 2 });
      await cashier.recordConsumption(student.id, today, { [gelatina.name]: 2 });
    });
    await test.step("2. Abrir Cobranza filtrada por «Profesores» como editor", async () => {
      await signIn("editor");
      await cobranza.goto();
      await page.getByRole("link", { name: "Profesores", exact: true }).click();
      await expect(page).toHaveURL(/\/cobranza\?grado=profesores$/);
    });
    await test.step("3. Verificar: está el profesor con su deuda y no el estudiante", async () => {
      await expect(cobranza.card(teacher.fullName)).toContainText("S/ 3.00");
      await expect(cobranza.card(student.fullName)).toHaveCount(0);
    });
  });

  test("[REP-COB-009] el mensaje para compartir de un profesor va dirigido a él", async ({
    page,
    signIn,
    api,
    teacher,
  }) => {
    const cobranza = new CobranzaPage(page);

    await test.step("1. Registrar S/ 3.00 de consumo al profesor (por API)", async () => {
      const cashier = await api("cashier");
      await cashier.recordConsumption(teacher.id, await cashier.today(teacher.id), { [gelatina.name]: 2 });
    });
    await test.step("2. Abrir Cobranza como editor", async () => {
      await signIn("editor");
      await cobranza.goto(TEACHERS);
    });
    await test.step("3. Verificar: el botón «Compartir» le habla al profesor, sin grado", async () => {
      await expect(cobranza.shareButton(teacher.fullName)).toHaveAttribute(
        "data-share-text",
        `Hola, ${teacher.nombres} ${teacher.apellidos}, le saludamos del Kiosco del Valle. ` +
          "Tiene un saldo pendiente de S/ 3.00. ¡Gracias por su preferencia!",
      );
    });
  });
});
