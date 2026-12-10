import { test as base, expect } from "@playwright/test";
import { KioskApi, type Student } from "../api/KioskApi";
import { LoginPage } from "../pages/LoginPage";
import { users, type Role } from "../data/users";
import { uniqueSuffix } from "../data/unique";
import { TEACHERS, type Group } from "../data/catalog";

type Fixtures = {
  loginPage: LoginPage;
  /** Inicia sesión en el navegador con el rol indicado. */
  signIn: (role: Role) => Promise<void>;
  /** Cliente HTTP con sesión del rol indicado; se cierra al terminar el test. */
  api: (role: Role) => Promise<KioskApi>;
  /** Estudiante nuevo y único por test (creado por API), en un grado del sector menor. */
  student: Student;
  /** Crea más estudiantes únicos (por API) en el grado indicado (por defecto 3, sector menor), o profesores con `"profesores"`. */
  newStudent: (gradeId?: Group) => Promise<Student>;
  /** Profesor nuevo y único por test (creado por API): compra al fiado igual que un estudiante, sin grado. */
  teacher: Student;
};

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  signIn: async ({ page, loginPage }, use) => {
    await use(async (role) => {
      await loginPage.goto();
      await loginPage.login(users[role]);
      await expect(page).not.toHaveURL(/\/login/);
    });
  },

  api: async ({ baseURL }, use) => {
    const opened: KioskApi[] = [];
    await use(async (role) => {
      const client = await KioskApi.signIn(baseURL!, users[role]);
      opened.push(client);
      return client;
    });
    await Promise.all(opened.map((client) => client.dispose()));
  },

  student: async ({ newStudent }, use) => {
    await use(await newStudent(3)); // 1ro de Secundaria, sector menor
  },

  teacher: async ({ newStudent }, use) => {
    await use(await newStudent(TEACHERS));
  },

  newStudent: async ({ api }, use) => {
    await use(async (gradeId = 3) => {
      const editor = await api("editor");
      return editor.createStudent({
        nombres: gradeId === TEACHERS ? "Profesor" : "Estudiante",
        apellidos: `E2E ${uniqueSuffix().toUpperCase()}`,
        gradeId,
      });
    });
  },
});

export { expect };
