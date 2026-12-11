import { expect, test } from "../../../src/fixtures";
import { uniqueSuffix } from "../../../src/data/unique";
import { localDbAvailable, studentById, studentsByLastName } from "../../../src/local/db";
import { EstudiantesPage } from "../../../src/pages/EstudiantesPage";
import { RegistroPage } from "../../../src/pages/RegistroPage";

test.describe("Flujos › Profesor de punta a punta", () => {
  test("[FLU-PRO-001] alta, edición y baja de un profesor: lo que muestra la pantalla es lo que guarda la base", async ({
    page,
    signIn,
  }) => {
    test.skip(!localDbAvailable(), "lee la base de la instancia local: solo en el ambiente local");
    const estudiantes = new EstudiantesPage(page);
    const registro = new RegistroPage(page);
    const apellidos = `E2E Docente ${uniqueSuffix().toUpperCase()}`;
    const corregidos = `${apellidos} Ruiz`;
    let id = 0;

    await test.step("1. Registrar un profesor eligiendo «Profesor» como editor", async () => {
      await signIn("editor");
      await estudiantes.goto();
      await estudiantes.create({ apellidos, nombres: "Rosa", gradeName: "Profesor" });
      await expect(estudiantes.message("Estudiante registrado")).toBeVisible();
    });
    await test.step("2. Verificar: en la base es un profesor activo, sin grado", async () => {
      const filas = studentsByLastName(apellidos);
      expect(filas).toHaveLength(1);
      expect(filas[0]).toMatchObject({ nombres: "Rosa", apellidos, tipo: "profesor", idGrado: null, activo: true });
      id = filas[0].id;
    });
    await test.step("3. Corregir los apellidos desde la edición", async () => {
      await estudiantes.goto(`?editar=${id}`);
      const form = estudiantes.editForm(id);
      await form.getByLabel("Apellidos").fill(corregidos);
      await form.getByRole("button", { name: "Guardar Cambios" }).click();
      await expect(estudiantes.message("Estudiante actualizado")).toBeVisible();
      await expect(estudiantes.row(`${corregidos}, Rosa`)).toContainText("Profesor");
    });
    await test.step("4. Verificar: la base tiene los apellidos nuevos y sigue siendo profesor", async () => {
      expect(studentById(id)).toMatchObject({ apellidos: corregidos, tipo: "profesor", idGrado: null, activo: true });
    });
    await test.step("5. Dar de baja al profesor confirmando el diálogo", async () => {
      await estudiantes.deactivate(`${corregidos}, Rosa`);
      await expect(estudiantes.message("Estado del estudiante actualizado")).toBeVisible();
      await page.goto("/registro/profesores");
      await expect(registro.student(`${corregidos}, Rosa`)).toHaveCount(0);
    });
    await test.step("6. Verificar: en la base queda inactivo, sin perder sus datos", async () => {
      expect(studentById(id)).toMatchObject({ apellidos: corregidos, tipo: "profesor", activo: false });
    });
  });
});
