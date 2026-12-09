import { expect, test } from "../../../src/fixtures";
import { KioskApi } from "../../../src/api/KioskApi";
import { users } from "../../../src/data/users";
import { startAppInstance } from "../../../src/local/appInstance";

test.skip(!!process.env.BASE_URL, "reinicia una instancia propia de la app: solo en el ambiente local");

const ESTUDIANTE = { nombres: "Reinicio", apellidos: "Pagos E2E", gradeId: 3 };

test.describe("Pagos › Gestión de pagos › Reinicio (API)", () => {
  test("[PAG-GES-023] un formulario de pago cargado antes de un reinicio no registra el abono", async () => {
    let app = await startAppInstance("reinicio", 3302);
    try {
      const { studentId, token, date } = await test.step("1. Abrir el formulario de pago de un estudiante", async () => {
        const editor = await KioskApi.signIn(app.url, users.editor);
        const student = await editor.createStudent(ESTUDIANTE);
        const form = await editor.paymentForm(student.id);
        await editor.dispose();
        return { studentId: student.id, ...form };
      });

      const editor = await test.step("2. Reiniciar la app y volver a iniciar sesión", async () => {
        await app.stop();
        app = await startAppInstance("reinicio", 3302);
        const again = await KioskApi.signIn(app.url, users.editor);
        // The base starts clean again: the same student gets the same id.
        expect((await again.createStudent(ESTUDIANTE)).id).toBe(studentId);
        return again;
      });

      await test.step("3. Enviar el formulario de antes del reinicio: avisa que venció", async () => {
        const response = await editor.pay(studentId, "4.00", { token, date });
        expect(response.status()).toBe(303);
        expect(response.headers().location).toContain("ok=pago-vencido");
      });
      await test.step("4. Verificar: no se registró ningún pago", async () => {
        expect(await editor.paymentCount(studentId, date)).toBe(0);
      });
      await editor.dispose();
    } finally {
      await app.stop();
    }
    expect(app.log(), "errores en el log de la instancia").not.toMatch(/\bERROR\b|panicked/);
  });
});
