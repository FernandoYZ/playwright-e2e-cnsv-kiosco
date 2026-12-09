import { expect, test } from "../../../src/fixtures";
import { RegistroPage } from "../../../src/pages/RegistroPage";
import { ResumenPage } from "../../../src/pages/ResumenPage";
import { products } from "../../../src/data/catalog";
import { uniqueSuffix } from "../../../src/data/unique";

const { gelatina, chaufa } = products;

test.describe("Registro › Lista del sector", () => {
  test("[REG-LIS-001] lista los estudiantes activos del sector, y solo de ese sector", async ({
    page,
    signIn,
    newStudent,
  }) => {
    const registro = new RegistroPage(page);
    const menor = await newStudent(3); // 1ro Secundaria
    const mayor = await newStudent(6); // 4to Secundaria

    await test.step("1. Abrir la lista del sector menor como cajero", async () => {
      await signIn("cashier");
      await page.goto("/registro/menor");
    });
    await test.step("2. Verificar: está el de 1ro y no el de 4to", async () => {
      await expect(registro.student(menor.fullName)).toBeVisible();
      await expect(registro.student(mayor.fullName)).toHaveCount(0);
    });
    await test.step("3. Verificar: en el sector mayor es al revés", async () => {
      await page.goto("/registro/mayor");
      await expect(registro.student(mayor.fullName)).toBeVisible();
      await expect(registro.student(menor.fullName)).toHaveCount(0);
    });
  });

  test("[REG-LIS-003] el buscador filtra por nombre (sin distinguir tildes) y actualiza «encontrados»", async ({
    page,
    signIn,
    api,
  }) => {
    const registro = new RegistroPage(page);
    const sufijo = uniqueSuffix().toUpperCase();
    const apellidos = `Ñáñez Búsqueda ${sufijo}`;

    await test.step("1. Registrar un estudiante con tildes en el apellido (por API)", async () => {
      await (await api("editor")).createStudent({ nombres: "Íñigo", apellidos, gradeId: 3 });
    });
    await test.step("2. Buscar «nanez busqueda» sin tildes: aparece solo ese estudiante", async () => {
      await signIn("cashier");
      await page.goto("/registro/menor");
      await registro.search.fill(`nanez busqueda ${sufijo.toLowerCase()}`);
      await expect(registro.visibleRows).toHaveCount(1);
      await expect(registro.visibleRows).toContainText(`${apellidos}, Íñigo`);
      await expect(registro.count).toHaveText("encontrados: 1");
    });
    await test.step("3. Buscar un nombre que no existe: cero resultados y aviso de lista vacía", async () => {
      await registro.search.fill("zzzz-no-existe");
      await expect(registro.visibleRows).toHaveCount(0);
      await expect(registro.count).toHaveText("encontrados: 0");
      await expect(registro.emptyState).toBeVisible();
    });
  });

  test("[REG-LIS-004] cada estudiante muestra las unidades registradas en el día", async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const registro = new RegistroPage(page);
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Registrar 2 gelatinas y 1 chaufa hoy (por API)", async () => {
      await cashier.recordConsumption(student.id, date, { [gelatina.name]: 2, [chaufa.name]: 1 });
    });
    await test.step("2. Verificar: la fila del estudiante muestra «3 ítem(s)» (unidades)", async () => {
      await signIn("cashier");
      await page.goto(`/registro/menor?fecha=${date}`);
      await expect(registro.student(student.fullName)).toContainText("3 ítem(s)");
    });
  });

  test("[REG-LIS-005] el selector de día cambia la fecha de trabajo", async ({ page, signIn }) => {
    const registro = new RegistroPage(page);

    await test.step("1. Abrir la lista del sector menor el lunes 19/10/2026", async () => {
      await signIn("cashier");
      await page.goto("/registro/menor?fecha=2026-10-19");
      await expect(registro.daySelect).toHaveValue(/fecha=2026-10-19/);
    });
    await test.step("2. Elegir el miércoles en el selector", async () => {
      await registro.daySelect.selectOption({ label: "Miércoles - 21/10" });
    });
    await test.step("3. Verificar: la lista pasa al miércoles 21/10", async () => {
      await expect(page).toHaveURL(/fecha=2026-10-21/);
      await expect(registro.daySelect).toHaveValue(/fecha=2026-10-21/);
    });
  });

  test("[REG-LIS-008] los filtros por grado del sector muestran solo ese grado", async ({
    page,
    signIn,
    newStudent,
  }) => {
    const registro = new RegistroPage(page);
    const primero = await newStudent(3); // 1ro Secundaria
    const segundo = await newStudent(4); // 2do Secundaria

    await test.step("1. Abrir la lista del sector menor y elegir «1ro Secundaria»", async () => {
      await signIn("cashier");
      await page.goto("/registro/menor");
      await registro.gradePill("1ro Secundaria").click();
    });
    await test.step("2. Verificar: se ve el de 1ro y no el de 2do", async () => {
      await expect(registro.student(primero.fullName)).toBeVisible();
      await expect(registro.student(segundo.fullName)).toBeHidden();
    });
    await test.step("3. Elegir «Todos»: se ven los dos", async () => {
      await registro.gradePill("").click();
      await expect(registro.student(primero.fullName)).toBeVisible();
      await expect(registro.student(segundo.fullName)).toBeVisible();
    });
  });

  // Bug conocido: el test describe lo decidido y falla mientras la app no lo cumpla;
  // cuando pase, Playwright lo avisa: quitar test.fail y @bug.
  test.fail("[REG-LIS-007] la lista del sector cuenta «unidades» y el resumen del día «productos»", { tag: "@bug", annotation: { type: "bug", description: "cnsv-kiosco dice «ítem(s)» en la lista del sector y en el resumen (decisión del 2026-11-29: «unidades» y «productos»)" } }, async ({
    page,
    signIn,
    api,
    student,
  }) => {
    const registro = new RegistroPage(page);
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await test.step("1. Registrar 2 gelatinas y 1 chaufa hoy (por API)", async () => {
      await cashier.recordConsumption(student.id, date, { [gelatina.name]: 2, [chaufa.name]: 1 });
    });
    await test.step("2. Verificar: la lista del sector dice «3 unidades»", async () => {
      await signIn("cashier");
      await page.goto(`/registro/menor?fecha=${date}`);
      await expect(registro.student(student.fullName)).toContainText("3 unidades");
      await expect(registro.student(student.fullName)).not.toContainText("ítem(s)");
    });
    await test.step("3. Verificar: el resumen del día dice «2 productos»", async () => {
      const resumen = new ResumenPage(page);
      await resumen.goto("menor", date);
      await expect(resumen.card(student.fullName)).toContainText("2 productos");
      await expect(resumen.card(student.fullName)).not.toContainText("ítem(s)");
    });
  });
});
