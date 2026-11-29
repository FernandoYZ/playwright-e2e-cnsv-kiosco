import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "../../src/fixtures";
import { KioskApi, type Student } from "../../src/api/KioskApi";
import { products } from "../../src/data/catalog";
import { users } from "../../src/data/users";
import { uniqueSuffix } from "../../src/data/unique";

// Pico de uso: 30 personas a la vez. Solo en el ambiente local: nunca contra producción.
const VIRTUAL_USERS = 30;
const ITERATIONS = 20;
const STUDENTS = 100;
const SCHOOL_DAYS = 15; // ~3 semanas de lunes a sábado
const P95_BUDGET_MS = 500;
const MEMORY_BUDGET_MB = 100;

test.skip(!!process.env.BASE_URL, "la prueba de carga solo corre contra el ambiente local");

type Sample = { route: string; ms: number; status: number; expected: number };

/** Memoria del proceso de la app en WSL: VmRSS (actual) y VmHWM (pico), en MB. */
function appMemoryMb(): { rss: number; peak: number } {
  const pid = readFileSync(".run/app.pid", "utf8").trim();
  const status = execFileSync("wsl", ["-e", "cat", `/proc/${pid}/status`], { encoding: "utf8" });
  const kb = (key: string) => Number(status.match(new RegExp(`${key}:\\s+(\\d+) kB`))?.[1] ?? NaN);
  return { rss: kb("VmRSS") / 1024, peak: kb("VmHWM") / 1024 };
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

/** Días hábiles hacia atrás desde `today` (YYYY-MM-DD), sin domingos. */
function schoolDays(today: string, count: number): string[] {
  const days: string[] = [];
  const date = new Date(`${today}T12:00:00Z`);
  while (days.length < count) {
    if (date.getUTCDay() !== 0) days.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() - 1);
  }
  return days;
}

/** Mide una petición; cualquier status distinto del esperado cuenta como error (rápido pero incorrecto sigue siendo un defecto). */
async function timed(samples: Sample[], route: string, expected: number, request: () => Promise<{ status(): number }>) {
  const start = performance.now();
  const response = await request();
  samples.push({ route, ms: performance.now() - start, status: response.status(), expected });
}

test("[PERF-CAR-001] 30 usuarios a la vez: sin errores, p95 bajo presupuesto y memoria acotada", { tag: "@perf" }, async ({
  baseURL,
}, testInfo) => {
  test.setTimeout(300_000);

  // ── Volumen de datos: estudiantes ficticios con consumos de ~3 semanas ──
  const seeder = await KioskApi.signIn(baseURL!, users.editor);
  const suffix = uniqueSuffix().toUpperCase();
  const students: Student[] = [];
  for (let i = 0; i < STUDENTS; i++) {
    students.push(
      await seeder.createStudent({ nombres: "Carga", apellidos: `E2E ${suffix} ${String(i).padStart(3, "0")}`, gradeId: 1 + (i % 4) }),
    );
  }
  const days = schoolDays(await seeder.today(students[0].id), SCHOOL_DAYS);
  for (const [i, student] of students.entries()) {
    for (const day of days) {
      await seeder.recordConsumption(student.id, day, {
        [products.gelatina.name]: 1 + (i % 3),
        [products.chaufa.name]: i % 2,
      });
    }
  }
  const before = appMemoryMb();

  // ── Pico: 30 usuarios virtuales, cada uno con su sesión ──
  const samples: Sample[] = [];
  const clients = await Promise.all(
    Array.from({ length: VIRTUAL_USERS }, (_, i) => KioskApi.signIn(baseURL!, i % 2 ? users.editor : users.cashier)),
  );
  const today = days[0];
  const started = performance.now();
  await Promise.all(
    clients.map(async (client, vu) => {
      for (let it = 0; it < ITERATIONS; it++) {
        if (vu % 2 === 0) {
          // Cada cajero (vu/2: 0..14) toma un estudiante distinto por iteración, sin choques entre cajeros.
          const student = students[(it * (VIRTUAL_USERS / 2) + vu / 2) % STUDENTS];
          await timed(samples, "GET /registro/{sector}", 200, () => client.http.get(`/registro/menor?fecha=${today}`));
          await timed(samples, "GET /consumos/{id}", 200, () => client.http.get(`/consumos/${student.id}?fecha=${today}&sector=menor`));
          await timed(samples, "POST /consumos/{id}", 303, () =>
            client.saveConsumption(student.id, today, { [products.keke.name]: 1 + (it % 4) }),
          );
          await timed(samples, "GET /resumen/{sector}", 200, () => client.http.get(`/resumen/menor?fecha=${today}`));
        } else {
          await timed(samples, "GET / (semana)", 200, () => client.http.get(`/?fecha=${today}`));
          await timed(samples, "GET /cobranza", 200, () => client.http.get("/cobranza"));
          await timed(samples, "GET /cierre", 200, () => client.http.get(`/cierre?fecha=${today}`));
        }
      }
    }),
  );
  const elapsedS = (performance.now() - started) / 1000;
  const after = appMemoryMb();
  await Promise.all([seeder, ...clients].map((client) => client.dispose()));

  // ── Reporte ──
  const routes = [...new Set(samples.map((s) => s.route))];
  const report = routes.map((route) => {
    const ms = samples.filter((s) => s.route === route).map((s) => s.ms);
    return {
      route,
      requests: ms.length,
      p50_ms: Math.round(percentile(ms, 50)),
      p95_ms: Math.round(percentile(ms, 95)),
      max_ms: Math.round(Math.max(...ms)),
    };
  });
  const errors = samples.filter((s) => s.status !== s.expected);
  const summary = {
    virtualUsers: VIRTUAL_USERS,
    requests: samples.length,
    requestsPerSecond: Math.round(samples.length / elapsedS),
    errors: errors.length,
    memoryMb: { rssBefore: +before.rss.toFixed(1), rssAfter: +after.rss.toFixed(1), peak: +after.peak.toFixed(1) },
    routes: report,
  };
  console.table(report);
  console.log(JSON.stringify({ ...summary, routes: undefined }));
  await testInfo.attach("carga.json", { body: JSON.stringify(summary, null, 2), contentType: "application/json" });

  expect(errors, "respuestas con error").toEqual([]);
  for (const r of report) expect(r.p95_ms, `p95 de ${r.route}`).toBeLessThan(P95_BUDGET_MS);
  expect(after.peak, "pico de memoria de la app (MB)").toBeLessThan(MEMORY_BUDGET_MB);
});
