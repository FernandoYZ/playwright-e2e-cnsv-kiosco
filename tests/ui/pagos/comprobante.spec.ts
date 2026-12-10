import { readFileSync } from "node:fs";
import { expect, test } from "../../../src/fixtures";
import type { KioskApi, Student } from "../../../src/api/KioskApi";
import { ComprobantePage } from "../../../src/pages/ComprobantePage";
import { products } from "../../../src/data/catalog";
import { TablaSemanalPage } from "../../../src/pages/TablaSemanalPage";
import { mondayOf } from "../../../src/data/dates";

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
  await cashier.recordConsumption(student.id, SEMANA_ANTERIOR.martes, { [gelatina.name]: 4 });
  await editor.recordPayment(student.id, "2.00", { date: SEMANA_ANTERIOR.miercoles });
  await cashier.recordConsumption(student.id, ESTA_SEMANA.martes, { [gelatina.name]: 2, [chaufa.name]: 1 });
  await editor.recordPayment(student.id, "1.50", { date: ESTA_SEMANA.miercoles });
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
      await (await api("editor")).recordPayment(student.id, "2.00", { date: ESTA_SEMANA.miercoles });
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

  test("[PAG-COM-010] una semana que cruza de año nombra ambos años y arrastra la deuda del año anterior", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const comprobante = new ComprobantePage(page);
    const previousDebt = 2 * gelatina.price;
    const subtotal = chaufa.price;

    await test.step("1. Registrar 2 gelatinas el martes 23/12/2025 y 1 chaufa el sábado 03/01/2026 (por API)", async () => {
      const cashier = await api("cashier");
      await cashier.recordConsumption(student.id, "2025-12-23", { [gelatina.name]: 2 });
      await cashier.recordConsumption(student.id, "2026-01-03", { [chaufa.name]: 1 });
    });
    await test.step("2. Abrir el comprobante de la semana del lunes 29/12/2025", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, "2025-12-29");
    });
    await test.step("3. Verificar: el período nombra los dos años", async () => {
      await expect(comprobante.period).toHaveText("29/Diciembre/2025-3/Enero/2026");
    });
    await test.step("4. Verificar: la deuda de 2025 pasa como deuda anterior y el consumo de 2026 suma en la semana", async () => {
      await expect(comprobante.previousDebt).toHaveText(`S/ ${previousDebt.toFixed(2)}`);
      await expect(comprobante.subtotal).toHaveText(`S/ ${subtotal.toFixed(2)}`);
      await expect(comprobante.total).toHaveText(`S/ ${(previousDebt + subtotal).toFixed(2)}`);
    });
  });

  test("[PAG-COM-008] la nota de venta se ve igual que la referencia aprobada", async ({ page, signIn, api, student }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Registrar consumos y abonos en la semana anterior y en esta (por API)", async () => {
      await arrangeWeek(await api("cashier"), await api("editor"), student);
    });
    await test.step("2. Abrir el comprobante de la semana como editor", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
      await expect(comprobante.total).toHaveText("S/ 9.00");
    });
    await test.step("3. Verificar: la nota de venta coincide con la captura de referencia (sin la fila del cliente: el nombre es único por test y su ancho varía)", async () => {
      await expect(comprobante.receipt).toHaveScreenshot("nota-de-venta.png", { mask: [comprobante.clientRow] });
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

  test("[PAG-COM-011] donde el navegador no puede compartir ni copiar imágenes, «Compartir» no aparece y «Copiar» descarga la imagen", async ({
    page,
    signIn,
    student,
  }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante en un navegador sin compartir archivos ni copiar imágenes", async () => {
      await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, "canShare", { value: undefined, configurable: true });
        Object.defineProperty(window, "ClipboardItem", { value: undefined, configurable: true });
      });
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
    });
    await test.step("2. Verificar: «Compartir» no aparece", async () => {
      await expect(comprobante.copyButton).toBeVisible();
      await expect(comprobante.shareButton).toBeHidden();
    });
    await test.step("3. Tocar «Copiar»: se descarga la imagen de la nota de venta", async () => {
      const [download] = await Promise.all([page.waitForEvent("download"), comprobante.copyButton.click()]);
      expect(download.suggestedFilename()).toMatch(/^nota-venta-.+\.png$/);
      // The "✓ Descargado" label lasts 2 s and the download event can arrive later: check the file instead.
      const png = readFileSync(await download.path());
      expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    });
  });

  test("[PAG-COM-012] donde el navegador puede compartir archivos, «Compartir» envía la imagen con el mensaje para la familia", async ({
    page,
    signIn,
    student,
  }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante en un navegador que comparte archivos", async () => {
      await page.addInitScript(() => {
        const shared: unknown[] = [];
        Object.assign(window, { __shared: shared });
        Object.defineProperty(Navigator.prototype, "canShare", { value: () => true, configurable: true });
        Object.defineProperty(Navigator.prototype, "share", {
          configurable: true,
          value: async (data: ShareData) => {
            shared.push({ files: (data.files ?? []).map((f) => ({ name: f.name, type: f.type, size: f.size })), text: data.text });
          },
        });
      });
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
    });
    await test.step("2. Tocar «Compartir»", async () => {
      await comprobante.shareButton.click();
    });
    await test.step("3. Verificar: se compartió una imagen PNG con el mensaje de la nota de venta", async () => {
      // La app genera la imagen (dos pasadas de html-to-image) al cargar la página y el tap la espera:
      // con la suite en paralelo puede tardar más que los 5 s por defecto de expect.
      await expect
        .poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared.length), { timeout: 20_000 })
        .toBe(1);
      const [shared] = await page.evaluate(
        () => (window as unknown as { __shared: { files: { name: string; type: string; size: number }[]; text: string }[] }).__shared,
      );
      expect(shared.files).toHaveLength(1);
      expect(shared.files[0]).toMatchObject({ name: expect.stringMatching(/^nota-venta-.+\.png$/), type: "image/png" });
      expect(shared.files[0].size).toBeGreaterThan(0);
      expect(shared.text).toContain(`Nota de venta semanal de ${student.nombres}`);
    });
  });

  test("[PAG-COM-013] el comprobante de un profesor dice «Tipo: Profesor» en lugar del grado", async ({
    page,
    signIn,
    teacher,
  }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante semanal de un profesor como editor", async () => {
      await signIn("editor");
      await comprobante.goto(teacher.id, SEMANA);
    });
    await test.step("2. Verificar: «Tipo: Profesor» y ninguna fila «Grado:»", async () => {
      await expect(comprobante.type).toHaveText("Profesor");
      await expect(comprobante.grade).toHaveCount(0);
    });
  });

  test("[PAG-COM-014] las flechas cambian a la semana anterior y a la siguiente conservando el grado", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Registrar 4 gelatinas la semana anterior y nada esta semana (por API)", async () => {
      await (await api("cashier")).recordConsumption(student.id, SEMANA_ANTERIOR.martes, { [gelatina.name]: 4 });
    });
    await test.step("2. Abrir el comprobante de esta semana como editor: sin consumos", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
      await expect(comprobante.noConsumption).toBeVisible();
    });
    await test.step("3. Tocar ‹: el comprobante de la semana anterior, con las 4 gelatinas y el mismo grado", async () => {
      await comprobante.previousWeek.click();
      await expect(page).toHaveURL(`/comprobante/${student.id}?fecha=2026-10-05&grado=${student.gradeId}`);
      await expect(comprobante.subtotal).toHaveText(`S/ ${(4 * gelatina.price).toFixed(2)}`);
    });
    await test.step("4. Tocar ›: vuelve a esta semana", async () => {
      await comprobante.nextWeek.click();
      await expect(page).toHaveURL(`/comprobante/${student.id}?fecha=${SEMANA}&grado=${student.gradeId}`);
      await expect(comprobante.noConsumption).toBeVisible();
    });
  });

  test("[PAG-COM-015] abierto desde Cobranza, después de cambiar de semana «Volver» sigue llevando a Cobranza", async ({
    page,
    signIn,
    student,
  }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante como lo enlaza Cobranza (desde=cobranza)", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA, "cobranza");
    });
    await test.step("2. Tocar ‹", async () => {
      await comprobante.previousWeek.click();
      await expect(page).toHaveURL(/fecha=2026-10-05.*desde=cobranza/);
    });
    await test.step("3. Verificar: «Volver» lleva a Cobranza", async () => {
      await comprobante.backLink.click();
      await expect(page).toHaveURL(/\/cobranza$/);
    });
  });

  test("[PAG-COM-016] en la semana actual no hay flecha para avanzar a una semana futura", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante de la semana actual (la de la app) como editor", async () => {
      const monday = mondayOf(await (await api("cashier")).today(student.id));
      await signIn("editor");
      await comprobante.goto(student.id, monday);
    });
    await test.step("2. Verificar: está ‹ y no está ›", async () => {
      await expect(comprobante.previousWeek).toBeVisible();
      await expect(comprobante.nextWeek).toHaveCount(0);
    });
  });

  test("[PAG-COM-017] las flechas no forman parte de la imagen del comprobante", async ({ page, signIn, student }) => {
    const comprobante = new ComprobantePage(page);

    await test.step("1. Abrir el comprobante de una semana pasada como editor", async () => {
      await signIn("editor");
      await comprobante.goto(student.id, SEMANA);
      await expect(comprobante.previousWeek).toBeVisible();
      await expect(comprobante.nextWeek).toBeVisible();
    });
    await test.step("2. Verificar: ninguna flecha está dentro del recuadro que se convierte en imagen", async () => {
      await expect(comprobante.receipt.getByRole("link")).toHaveCount(0);
    });
  });
});
