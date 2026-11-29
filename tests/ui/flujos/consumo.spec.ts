import { expect, test } from "../../../src/fixtures";
import { products } from "../../../src/data/catalog";
import { users } from "../../../src/data/users";
import { CobranzaPage } from "../../../src/pages/CobranzaPage";
import { ComprobantePage } from "../../../src/pages/ComprobantePage";
import { ConsumoPage } from "../../../src/pages/ConsumoPage";
import { LoginPage } from "../../../src/pages/LoginPage";
import { PagosPage } from "../../../src/pages/PagosPage";
import { RegistroPage } from "../../../src/pages/RegistroPage";
import { ResumenPage } from "../../../src/pages/ResumenPage";
import { TablaSemanalPage } from "../../../src/pages/TablaSemanalPage";

const { gelatina, chaufa } = products;

// Semana fija del pasado: el resultado no depende del día en que corre el test.
const SEMANA = "2026-11-02"; // lunes
const MARTES = "2026-11-03";
const MIERCOLES = "2026-11-04";

const soles = (amount: number) => `S/ ${amount.toFixed(2)}`;

test.describe("Flujos › Consumo de punta a punta", () => {
  test("[FLU-CON-001] un consumo registrado por el cajero y un abono del editor cuadran en todas las vistas", async ({
    page,
    browser,
    signIn,
    student,
  }) => {
    const consumed = 2 * gelatina.price + chaufa.price;
    const paid = 2;
    const owed = consumed - paid;

    await test.step("1. Como cajero, registrar 2 gelatinas y 1 chaufa el martes desde el editor", async () => {
      await signIn("cashier");
      const editor = new ConsumoPage(page);
      await editor.goto(student.id, { fecha: MARTES, sector: student.sector });
      await editor.add(gelatina.name, 2);
      await editor.add(chaufa.name);
      await expect(editor.total).toHaveText(consumed.toFixed(2));
      await editor.save.click();
      await expect(new RegistroPage(page).savedMessage).toBeVisible();
    });
    await test.step("2. Verificar: el resumen del día del cajero muestra ambos productos", async () => {
      const resumen = new ResumenPage(page);
      await resumen.goto(student.sector, MARTES);
      const card = resumen.card(student.fullName);
      await expect(card).toContainText(new RegExp(`${gelatina.name}\\s*×2`));
      await expect(card).toContainText(chaufa.name);
    });

    // El editor trabaja en su propio navegador, como en el kiosco.
    const context = await browser.newContext();
    const editorPage = await context.newPage();
    try {
      const tabla = new TablaSemanalPage(editorPage);
      const cobranza = new CobranzaPage(editorPage);

      await test.step("3. Como editor, verificar la tabla semanal y Cobranza antes del abono", async () => {
        const login = new LoginPage(editorPage);
        await login.goto();
        await login.login(users.editor);
        await expect(editorPage).not.toHaveURL(/\/login/);

        await tabla.goto(SEMANA, student.gradeId);
        const row = await tabla.readRow(student.fullName);
        expect(row.days[1]).toContain(`Total: ${soles(consumed)}`);
        expect(row.subtotal).toBe(soles(consumed));
        expect(row.total).toBe(soles(consumed));

        await cobranza.goto();
        await expect(cobranza.card(student.fullName)).toContainText(soles(consumed));
      });
      await test.step("4. Registrar un abono de S/ 2.00 el miércoles desde la gestión de pagos", async () => {
        const pagos = new PagosPage(editorPage);
        await pagos.goto(student.id, MIERCOLES);
        await expect(pagos.currentBalance).toHaveText(soles(consumed));
        await pagos.pay(paid.toFixed(2));
        await expect(pagos.message("Abono registrado")).toBeVisible();
        await expect(pagos.currentBalance).toHaveText(soles(owed));
      });
      await test.step("5. Verificar: comprobante, tabla semanal y Cobranza muestran el mismo saldo", async () => {
        const comprobante = new ComprobantePage(editorPage);
        await comprobante.goto(student.id, SEMANA);
        await expect(comprobante.subtotal).toHaveText(soles(consumed));
        await expect(comprobante.payments).toHaveText(`- ${soles(paid)}`);
        await expect(comprobante.total).toHaveText(soles(owed));

        await tabla.goto(SEMANA, student.gradeId);
        const row = await tabla.readRow(student.fullName);
        expect([row.subtotal, row.payments, row.total]).toEqual([soles(consumed), soles(paid), soles(owed)]);

        await cobranza.goto();
        await expect(cobranza.card(student.fullName)).toContainText(soles(owed));
      });
    } finally {
      await context.close();
    }
  });
});
