import { expect, test } from "../../../src/fixtures";
import { KioskApi } from "../../../src/api/KioskApi";
import { addDays } from "../../../src/data/dates";
import { users } from "../../../src/data/users";
import { startAppInstance } from "../../../src/local/appInstance";

test.skip(!!process.env.BASE_URL, "levanta una instancia propia de la app: solo en el ambiente local");

const PERU = "America/Lima";

/** Fecha `YYYY-MM-DD` de este momento en Perú. */
function peruToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: PERU }).format(new Date());
}

/**
 * Una zona horaria en la que, ahora mismo, ya es otro día que en Perú (UTC-5):
 * UTC+14 va 19 h adelante (otro día desde las 05:00 de Perú) y UTC-12, 7 h atrás
 * (otro día antes de las 07:00). Así el caso falla a cualquier hora si la app usa
 * la zona del servidor.
 */
function hostileTimeZone(): string {
  const peruHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: PERU, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return peruHour >= 5 ? "Etc/GMT-14" : "Etc/GMT+12";
}

/** Lunes de la semana de una fecha (la semana del kiosco va de lunes a domingo). */
function mondayOf(date: string): string {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

test.describe("Flujos › Zona horaria (API)", () => {
  // Bug conocido: el test describe lo decidido y falla mientras la app no lo cumpla;
  // cuando pase, Playwright lo avisa: quitar test.fail y @bug.
  test.fail("[FLU-ZON-001] «hoy» es el día de Perú aunque el servidor esté en otra zona horaria", { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco toma «hoy» de la zona horaria del servidor, no de America/Lima (decisión del 2026-11-29)" } }, async () => {
    const timeZone = hostileTimeZone();
    const app = await startAppInstance("zona-horaria", 3300, { TZ: timeZone });
    try {
      const editor = await KioskApi.signIn(app.url, users.editor);
      const today = peruToday();

      await test.step(`1. Con el servidor en ${timeZone}, verificar: el editor abre en la fecha de hoy en Perú`, async () => {
        const student = await editor.createStudent({ nombres: "Zona", apellidos: "Horaria E2E", gradeId: 3 });
        expect(await editor.today(student.id)).toBe(today);
      });
      await test.step("2. Verificar: el abono propone el lunes de la semana de hoy en Perú", async () => {
        const student = await editor.createStudent({ nombres: "Zona", apellidos: "Horaria Pagos E2E", gradeId: 3 });
        expect((await editor.paymentForm(student.id)).date).toBe(mondayOf(today));
      });
      await editor.dispose();
    } finally {
      await app.stop();
    }
    expect(app.log(), "errores en el log de la instancia").not.toMatch(/\bERROR\b|panicked/);
  });
});
