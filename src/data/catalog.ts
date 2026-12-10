// Datos de negocio que los tests necesitan conocer.

/** Valor de `grado` (y opción «Profesor» del select de Estudiantes) que agrupa a los profesores. */
export const TEACHERS = "profesores" as const;

/** Un grado (id_grado) o los profesores: lo que viaja como `?grado=` en las URLs. */
export type Group = number | typeof TEACHERS;

/** Sectores de registro y los grados (id_grado) que agrupa cada uno. Los profesores no tienen grado. */
export const sectors = {
  menor: { label: "Sector Menor", gradeIds: [1, 2, 3, 4] },
  mayor: { label: "Sector Mayor", gradeIds: [5, 6, 7] },
  profesores: { label: "Profesores", gradeIds: [] },
} as const;

export type Sector = keyof typeof sectors;

/** Sector de registro de un grado o de los profesores. */
export function sectorOf(group: Group): Sector {
  if (group === TEACHERS) return "profesores";
  return (sectors.menor.gradeIds as readonly number[]).includes(group) ? "menor" : "mayor";
}

/** Productos activos usados en los tests (se buscan por nombre, no por id). */
export const products = {
  gelatina: { name: "Gelatina", price: 1.5 },
  keke: { name: "Keke", price: 1.5 },
  chaufa: { name: "Chaufa", price: 3.5 },
  // El nombre de una palabra más largo del catálogo: sirve para ver si la celda lo parte.
  salchipapa: { name: "Salchipapa", price: 4 },
} as const;
