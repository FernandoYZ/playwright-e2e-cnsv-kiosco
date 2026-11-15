// Datos de negocio que los tests necesitan conocer.

/** Sectores de registro y los grados (id_grado) que agrupa cada uno. */
export const sectors = {
  menor: { label: "Sector Menor", gradeIds: [1, 2, 3, 4] },
  mayor: { label: "Sector Mayor", gradeIds: [5, 6, 7] },
} as const;

export type Sector = keyof typeof sectors;

export function sectorOf(gradeId: number): Sector {
  return (sectors.menor.gradeIds as readonly number[]).includes(gradeId) ? "menor" : "mayor";
}

/** Productos activos usados en los tests (se buscan por nombre, no por id). */
export const products = {
  gelatina: { name: "Gelatina", price: 1.5 },
  keke: { name: "Keke", price: 1.5 },
  chaufa: { name: "Chaufa", price: 3.5 },
  // El nombre de una palabra más largo del catálogo: sirve para ver si la celda lo parte.
  salchipapa: { name: "Salchipapa", price: 4 },
} as const;
