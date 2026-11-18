// Sufijos únicos para los datos que crea cada test: la base de datos se comparte entre
// tests en paralelo y entre corridas contra el mismo ambiente.

let counter = 0;

/**
 * Marca de tiempo, contador y 4 caracteres aleatorios en base 36, p. ej. `mi3k2x9f1ab2c`.
 * El contador evita choques dentro de un mismo worker; lo aleatorio, entre workers.
 */
export const uniqueSuffix = () =>
  `${Date.now().toString(36)}${(++counter).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Nombre reconocible como dato de prueba, p. ej. `E2E Alta mi3k2x9f1ab2c`. */
export const uniqueName = (prefix: string) => `E2E ${prefix} ${uniqueSuffix()}`;
