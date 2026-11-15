import { expect, test } from "../../../src/fixtures";
import { EstudiantesPage } from "../../../src/pages/EstudiantesPage";
import { RegistroPage } from "../../../src/pages/RegistroPage";
import { ConsumoPage } from "../../../src/pages/ConsumoPage";

const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();

test.describe("Catálogos › Estudiantes", () => {
  test("[CAT-EST-001] dar de alta un estudiante lo muestra en la lista de su sector", async ({ page, signIn }) => {
    const estudiantes = new EstudiantesPage(page);
    const registro = new RegistroPage(page);
    const apellidos = `E2E Alta ${unique()}`;

    await test.step("1. Registrar un estudiante en 1ro Secundaria como editor", async () => {
      await signIn("editor");
      await estudiantes.goto();
      await estudiantes.create({ apellidos, nombres: "Lucía", gradeName: "1ro Secundaria" });
    });
    await test.step("2. Verificar: mensaje de confirmación y el estudiante en la lista", async () => {
      await expect(estudiantes.message("Estudiante registrado")).toBeVisible();
      await expect(estudiantes.row(`${apellidos}, Lucía`)).toBeVisible();
    });
    await test.step("3. Verificar: aparece en el Registro del sector menor", async () => {
      await page.goto("/registro/menor");
      await expect(registro.student(`${apellidos}, Lucía`)).toBeVisible();
    });
  });

  test("[CAT-EST-002] nombres y apellidos son obligatorios", async ({ page, signIn }) => {
    const estudiantes = new EstudiantesPage(page);

    await test.step("1. Intentar registrar con los campos vacíos: el formulario no se envía", async () => {
      await signIn("editor");
      await estudiantes.goto();
      await estudiantes.register.click();
      await expect(page).toHaveURL(/\/estudiantes$/);
      await expect(estudiantes.newLastName).toHaveJSProperty("validity.valueMissing", true);
    });
    await test.step("2. Intentar registrar con solo espacios: el servidor lo rechaza con un mensaje", async () => {
      await estudiantes.create({ apellidos: "   ", nombres: "   ", gradeName: "1ro Secundaria" });
      await expect(page.getByText("El campo «Nombres» es obligatorio.")).toBeVisible();
    });
  });

  test("[CAT-EST-004] tildes, ñ, apóstrofes y guiones se guardan y se muestran bien", async ({ page, signIn }) => {
    const estudiantes = new EstudiantesPage(page);
    const apellidos = `Ñáñez D'Ángelo-Ruiz ${unique()}`;
    const fullName = `${apellidos}, José María`;

    await test.step("1. Registrar un estudiante con caracteres especiales", async () => {
      await signIn("editor");
      await estudiantes.goto();
      await estudiantes.create({ apellidos, nombres: "José María", gradeName: "1ro Secundaria" });
      await expect(estudiantes.message("Estudiante registrado")).toBeVisible();
    });
    await test.step("2. Verificar: el nombre se muestra igual en la lista, el Registro y el editor", async () => {
      await expect(estudiantes.row(fullName)).toBeVisible();
      await page.goto("/registro/menor");
      await new RegistroPage(page).student(fullName).click();
      await expect(new ConsumoPage(page).heading(fullName)).toBeVisible();
    });
  });

  test("[CAT-EST-005] cambiar de grado lo mueve de sector", async ({ page, signIn, student }) => {
    const estudiantes = new EstudiantesPage(page);
    const registro = new RegistroPage(page);

    await test.step("1. Abrir la edición del estudiante (1ro Secundaria, sector menor)", async () => {
      await signIn("editor");
      await estudiantes.goto(`?editar=${student.id}`);
    });
    await test.step("2. Cambiar a 4to Secundaria y guardar", async () => {
      const form = estudiantes.editForm(student.id);
      await form.getByLabel("Grado").selectOption({ label: "4to Secundaria" });
      await form.getByRole("button", { name: "Guardar Cambios" }).click();
      await expect(estudiantes.message("Estudiante actualizado")).toBeVisible();
    });
    await test.step("3. Verificar: está en el sector mayor y ya no en el menor", async () => {
      await page.goto("/registro/mayor");
      await expect(registro.student(student.fullName)).toBeVisible();
      await page.goto("/registro/menor");
      await expect(registro.student(student.fullName)).toHaveCount(0);
    });
  });

  test("[CAT-EST-006] dar de baja a un estudiante lo saca del Registro", async ({ page, signIn, student }) => {
    const estudiantes = new EstudiantesPage(page);

    await test.step("1. Dar de baja al estudiante confirmando el diálogo", async () => {
      await signIn("editor");
      await estudiantes.goto();
      await estudiantes.deactivate(student.fullName);
      await expect(estudiantes.message("Estado del estudiante actualizado")).toBeVisible();
    });
    await test.step("2. Verificar: en la lista ahora ofrece «Activar»", async () => {
      await expect(estudiantes.row(student.fullName).getByRole("button", { name: "Activar" })).toBeVisible();
    });
    await test.step("3. Verificar: ya no aparece en el Registro de su sector", async () => {
      await page.goto(`/registro/${student.sector}`);
      await expect(new RegistroPage(page).student(student.fullName)).toHaveCount(0);
    });
  });

  test("[CAT-EST-007] reactivar a un estudiante lo devuelve al Registro", async ({ page, signIn, api, student }) => {
    const estudiantes = new EstudiantesPage(page);

    await test.step("1. Dar de baja al estudiante (por API)", async () => {
      expect((await (await api("editor")).setStudentActive(student.id, false)).status()).toBe(303);
    });
    await test.step("2. Pulsar «Activar» en la lista", async () => {
      await signIn("editor");
      await estudiantes.goto();
      await estudiantes.activate(student.fullName);
      await expect(estudiantes.message("Estado del estudiante actualizado")).toBeVisible();
    });
    await test.step("3. Verificar: vuelve a aparecer en el Registro de su sector", async () => {
      await page.goto(`/registro/${student.sector}`);
      await expect(new RegistroPage(page).student(student.fullName)).toBeVisible();
    });
  });
});
