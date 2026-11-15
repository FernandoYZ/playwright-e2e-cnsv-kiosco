import { existsSync, readFileSync } from "node:fs";

export const APP_LOG = ".run/app.log";

/** Líneas del log de la app con un error interno o un panic (sin colores ANSI). */
export function serverErrors(log: string): string[] {
  return log
    .split("\n")
    .map((line) => line.replace(/\x1b\[[0-9;]*m/g, ""))
    .filter((line) => /\bERROR\b|panicked/.test(line));
}

/**
 * Ambiente local: falla la ejecución si la app registró errores, aunque la UI
 * los haya disimulado. Los WARN esperables (login fallido, CSRF rechazado) no cuentan.
 */
export default async function globalTeardown() {
  if (process.env.BASE_URL || !existsSync(APP_LOG)) return;
  const errors = serverErrors(readFileSync(APP_LOG, "utf8"));
  if (errors.length > 0) {
    throw new Error(
      `La app registró ${errors.length} error(es) durante las pruebas (${APP_LOG}):\n` +
        errors.slice(0, 10).join("\n"),
    );
  }
}
