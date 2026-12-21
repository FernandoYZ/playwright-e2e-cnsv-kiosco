import { expect, test } from "../../../src/fixtures";
import { TablaSemanalPage } from "../../../src/pages/TablaSemanalPage";
import { products } from "../../../src/data/catalog";

const { gelatina, chaufa } = products;

// Semana fija del pasado (lunes 19 a domingo 25 de octubre de 2026).
const SEMANA = "2026-10-19";
const DIA = { lunes: "2026-10-19", martes: "2026-10-20", miercoles: "2026-10-21" };

test.describe("Inicio › Tabla semanal", () => {
  test("[INI-SEM-010] un saldo a favor se muestra «a favor» y la semana siguiente lo arrastra", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const tabla = new TablaSemanalPage(page);

    await test.step("1. Registrar un abono de S/ 2.00 el miércoles 14/10, sin consumos (por API)", async () => {
      await (await api("editor")).recordPayment(student.id, "2.00", { date: "2026-10-14" });
    });
    await test.step("2. Abrir la semana del lunes 12/10 en el grado del estudiante", async () => {
      await signIn("editor");
      await tabla.goto("2026-10-12", student.gradeId);
    });
    await test.step("3. Verificar: el total de la fila es «S/ 2.00 a favor», en verde", async () => {
      expect((await tabla.readRow(student.fullName)).total).toMatch(/^S\/ 2\.00 a favor$/i);
      await expect(tabla.row(student.fullName).getByRole("cell").last()).toHaveClass(/green/);
    });
    await test.step("4. Verificar: la semana siguiente (19/10) lo arrastra como deuda anterior a favor", async () => {
      await tabla.goto(SEMANA, student.gradeId);
      const row = await tabla.readRow(student.fullName);
      expect(row.previousDebt).toMatch(/^S\/ 2\.00 a favor$/i);
      expect(row.total).toMatch(/^S\/ 2\.00 a favor$/i);
    });
  });

  test("[INI-SEM-001] muestra los consumos de cada día en la fila del estudiante", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const tabla = new TablaSemanalPage(page);
    const cashier = await api("cashier");

    await test.step("1. Registrar 2 gelatinas el lunes y 1 chaufa el miércoles (por API)", async () => {
      await cashier.recordConsumption(student.id, DIA.lunes, { [gelatina.name]: 2 });
      await cashier.recordConsumption(student.id, DIA.miercoles, { [chaufa.name]: 1 });
    });
    await test.step("2. Abrir la tabla semanal del grado como editor", async () => {
      await signIn("editor");
      await tabla.goto(SEMANA, student.gradeId);
    });
    await test.step("3. Verificar: cada día muestra sus productos y su total", async () => {
      const { days } = await tabla.readRow(student.fullName);
      expect(days[0]).toContain(gelatina.name);
      expect(days[0]).toContain("Total: S/ 3.00");
      expect(days[1]).toContain("Total: S/ 0.00");
      expect(days[2]).toContain(chaufa.name);
      expect(days[2]).toContain("Total: S/ 3.50");
    });
  });

  test("[INI-SEM-002] la deuda anterior suma las semanas previas menos sus pagos", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const tabla = new TablaSemanalPage(page);
    const cashier = await api("cashier");
    const editor = await api("editor");

    await test.step("1. Hace dos semanas S/ 1.50; la semana pasada S/ 6.00 y un abono de S/ 2.00", async () => {
      await cashier.recordConsumption(student.id, "2026-10-06", { [gelatina.name]: 1 });
      await cashier.recordConsumption(student.id, "2026-10-13", { [gelatina.name]: 4 });
      await editor.recordPayment(student.id, "2.00", { date: "2026-10-14" });
    });
    await test.step("2. Abrir la tabla semanal como editor", async () => {
      await signIn("editor");
      await tabla.goto(SEMANA, student.gradeId);
    });
    await test.step("3. Verificar: deuda anterior 1.50 + 6.00 − 2.00 = S/ 5.50", async () => {
      expect((await tabla.readRow(student.fullName)).previousDebt).toBe("S/ 5.50");
    });
  });

  test("[INI-SEM-003] solo los pagos de la semana se restan del total", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const tabla = new TablaSemanalPage(page);
    const cashier = await api("cashier");
    const editor = await api("editor");

    await test.step("1. S/ 3.00 de consumo, un abono de S/ 1.00 esta semana y otro de S/ 0.50 la siguiente", async () => {
      await cashier.recordConsumption(student.id, DIA.lunes, { [gelatina.name]: 2 });
      await editor.recordPayment(student.id, "1.00", { date: DIA.martes });
      await editor.recordPayment(student.id, "0.50", { date: "2026-10-27" });
    });
    await test.step("2. Abrir la tabla semanal como editor", async () => {
      await signIn("editor");
      await tabla.goto(SEMANA, student.gradeId);
    });
    await test.step("3. Verificar: pagos S/ 1.00 y total S/ 2.00 (el abono de la otra semana no cuenta)", async () => {
      const fila = await tabla.readRow(student.fullName);
      expect(fila.payments).toBe("S/ 1.00");
      expect(fila.total).toBe("S/ 2.00");
    });
  });

  test("[INI-SEM-004] el subtotal es la suma de los días y el total = subtotal + deuda − pagos", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const tabla = new TablaSemanalPage(page);
    const cashier = await api("cashier");
    const editor = await api("editor");

    await test.step("1. Lunes S/ 3.00, miércoles S/ 3.50, deuda anterior S/ 1.50 y un abono de S/ 2.00", async () => {
      await cashier.recordConsumption(student.id, DIA.lunes, { [gelatina.name]: 2 });
      await cashier.recordConsumption(student.id, DIA.miercoles, { [chaufa.name]: 1 });
      await cashier.recordConsumption(student.id, "2026-10-13", { [gelatina.name]: 1 });
      await editor.recordPayment(student.id, "2.00", { date: DIA.martes });
    });
    await test.step("2. Abrir la tabla semanal como editor", async () => {
      await signIn("editor");
      await tabla.goto(SEMANA, student.gradeId);
    });
    await test.step("3. Verificar: subtotal = suma de los días (S/ 6.50) y total 6.50 + 1.50 − 2.00 = S/ 6.00", async () => {
      const fila = await tabla.readRow(student.fullName);
      const sumaDias = fila.days
        .map((d) => Number(d.match(/Total: S\/ (-?[\d.]+)/)?.[1] ?? NaN))
        .reduce((a, b) => a + b, 0);
      expect(fila.subtotal).toBe(`S/ ${sumaDias.toFixed(2)}`);
      expect(fila.subtotal).toBe("S/ 6.50");
      expect(fila.previousDebt).toBe("S/ 1.50");
      expect(fila.payments).toBe("S/ 2.00");
      expect(fila.total).toBe("S/ 6.00");
    });
  });

  test("[INI-SEM-005] semana anterior y siguiente navegan correctamente", async ({ page, signIn, student }) => {
    const tabla = new TablaSemanalPage(page);

    await test.step("1. Abrir la semana del lunes 19/10 como editor", async () => {
      await signIn("editor");
      await tabla.goto(SEMANA, student.gradeId);
      await expect(tabla.dayHeaders.first()).toHaveText("Lun 19/10");
    });
    await test.step("2. Ir a la semana anterior: empieza el lunes 12/10", async () => {
      await tabla.previousWeek.click();
      await expect(page).toHaveURL(/fecha=2026-10-12/);
      await expect(tabla.dayHeaders.first()).toHaveText("Lun 12/10");
    });
    await test.step("3. Ir dos semanas adelante: empieza el lunes 26/10, con el mismo grado", async () => {
      await tabla.nextWeek.click();
      await tabla.nextWeek.click();
      await expect(page).toHaveURL(new RegExp(`fecha=2026-10-26.*grado=${student.gradeId}|grado=${student.gradeId}.*fecha=2026-10-26`));
      await expect(tabla.dayHeaders.first()).toHaveText("Lun 26/10");
    });
  });

  test("[INI-SEM-006] el filtro por grado muestra solo ese grado", async ({ page, signIn, newStudent }) => {
    const tabla = new TablaSemanalPage(page);
    const primero = await newStudent(3); // 1ro Secundaria
    const segundo = await newStudent(4); // 2do Secundaria

    await test.step("1. Abrir la tabla de 1ro Secundaria como editor", async () => {
      await signIn("editor");
      await tabla.goto(SEMANA, 3);
      await expect(tabla.activeGrade).toHaveText("1ro Secundaria");
    });
    await test.step("2. Verificar: está el estudiante de 1ro y no el de 2do", async () => {
      await expect(tabla.row(primero.fullName)).toHaveCount(1);
      await expect(tabla.row(segundo.fullName)).toHaveCount(0);
    });
    await test.step("3. Cambiar a la pestaña 2do Secundaria", async () => {
      await tabla.gradeTab("2do Secundaria").click();
      await expect(tabla.activeGrade).toHaveText("2do Secundaria");
    });
    await test.step("4. Verificar: ahora está el de 2do y no el de 1ro", async () => {
      await expect(tabla.row(segundo.fullName)).toHaveCount(1);
      await expect(tabla.row(primero.fullName)).toHaveCount(0);
    });
  });

  test("[INI-SEM-007] el domingo aparece solo si tiene consumos", async ({ page, signIn, api, student }, testInfo) => {
    const tabla = new TablaSemanalPage(page);
    const cashier = await api("cashier");
    // El domingo depende de todo el grado: cada proyecto usa su propia semana para no cruzarse.
    const [lunes, domingo, etiqueta] =
      testInfo.project.name === "chromium-mobile"
        ? ["2026-09-14", "2026-09-20", "Dom 20/09"]
        : ["2026-09-07", "2026-09-13", "Dom 13/09"];

    await test.step("1. Abrir una semana sin consumos el domingo: se ven de lunes a sábado", async () => {
      await signIn("editor");
      await tabla.goto(lunes, student.gradeId);
      await expect(tabla.dayHeaders).toHaveCount(6);
      await expect(tabla.dayHeaders.last()).toHaveText(/^Sáb /);
    });
    await test.step("2. Registrar un consumo el domingo (por API)", async () => {
      await cashier.recordConsumption(student.id, domingo, { [gelatina.name]: 1 });
    });
    await test.step("3. Verificar: ahora aparece el domingo con su consumo", async () => {
      await page.reload();
      await expect(tabla.dayHeaders).toHaveCount(7);
      await expect(tabla.dayHeaders.last()).toHaveText(etiqueta);
      expect((await tabla.readRow(student.fullName)).days[6]).toContain("Total: S/ 1.50");
    });
  });

  test("[INI-SEM-008] en el celular cada celda muestra su día; en desktop basta el encabezado", async ({
    page,
    signIn,
    student,
    isMobile,
  }) => {
    const tabla = new TablaSemanalPage(page);

    await test.step("1. Abrir la semana del lunes 19/10", async () => {
      await signIn("editor");
      await tabla.goto(SEMANA, student.gradeId);
    });
    await test.step("2. Verificar: cada celda lleva el día de su columna, visible solo en el celular", async () => {
      const labels = tabla.cellDayLabels(student.fullName);
      await expect(labels).toHaveText(await tabla.dayHeaders.allTextContents(), { ignoreCase: true, useInnerText: false });
      for (const label of await labels.all()) {
        if (isMobile) await expect(label).toBeVisible();
        else await expect(label).toBeHidden();
      }
    });
  });

  test("[INI-SEM-009] el nombre de un producto no se parte a mitad de palabra", async ({ page, signIn, api, student }) => {
    const tabla = new TablaSemanalPage(page);

    await test.step("1. Registrar una Salchipapa el lunes 19/10 (por API)", async () => {
      await (await api("cashier")).recordConsumption(student.id, DIA.lunes, { [products.salchipapa.name]: 1 });
    });
    await test.step("2. Abrir la semana", async () => {
      await signIn("editor");
      await tabla.goto(SEMANA, student.gradeId);
    });
    await test.step("3. Verificar: «Salchipapa» ocupa una sola línea en su celda", async () => {
      const name = tabla.row(student.fullName).getByText(products.salchipapa.name, { exact: true });
      const lines = await name.evaluate((el) => {
        const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
        return Math.round(el.getBoundingClientRect().height / lineHeight);
      });
      expect(lines).toBe(1);
    });
  });

  test("[INI-SEM-011] la pestaña «Profesores» muestra solo a los profesores con su consumo de la semana", async ({
    page,
    signIn,
    api,
    student,
    teacher,
  }) => {
    const semanal = new TablaSemanalPage(page);

    await test.step("1. Registrar 2 gelatinas a un profesor y a un estudiante, el martes (por API)", async () => {
      const cashier = await api("cashier");
      await cashier.recordConsumption(teacher.id, DIA.martes, { [gelatina.name]: 2 });
      await cashier.recordConsumption(student.id, DIA.martes, { [gelatina.name]: 2 });
    });
    await test.step("2. Abrir la semana en la pestaña «Profesores» como editor", async () => {
      await signIn("editor");
      await semanal.goto(SEMANA, 3);
      await semanal.gradeTab("Profesores").click();
      await expect(semanal.activeGrade).toHaveText("Profesores");
    });
    await test.step("3. Verificar: el profesor con S/ 3.00 en la semana, y no el estudiante", async () => {
      expect((await semanal.readRow(teacher.fullName)).subtotal).toBe("S/ 3.00");
      await expect(semanal.row(student.fullName)).toHaveCount(0);
    });
  });
});
