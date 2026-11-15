// Credenciales por ambiente (.env). Por defecto, los usuarios de prueba del ambiente local.
export type User = { username: string; password: string };

export const users = {
  /** Con permiso de edición: todas las pantallas. */
  editor: {
    username: process.env.E2E_EDITOR_USER ?? "prueba",
    password: process.env.E2E_EDITOR_PASSWORD ?? "pa$$w0rD",
  },
  /** Sin permiso de edición: registro, resumen y consumos. */
  cashier: {
    username: process.env.E2E_CASHIER_USER ?? "cajero",
    password: process.env.E2E_CASHIER_PASSWORD ?? "pa$$w0rD",
  },
} satisfies Record<string, User>;

export type Role = keyof typeof users;
