// Sufijos únicos para los datos que crea cada test: la base de datos se comparte entre
// tests en paralelo y entre corridas contra el mismo ambiente.

/** Marca de tiempo en base 36 más 4 caracteres aleatorios, p. ej. `mi3k2x9f`. */
export const uniqueSuffix = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Nombre reconocible como dato de prueba, p. ej. `E2E Alta mi3k2x9f`. */
export const uniqueName = (prefix: string) => `E2E ${prefix} ${uniqueSuffix()}`;
