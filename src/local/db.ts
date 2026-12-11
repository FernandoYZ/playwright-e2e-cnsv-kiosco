import { execFileSync } from "node:child_process";

/**
 * Lectura de la base de la instancia local (`.run/database.db`) para comprobar que lo que
 * muestra la pantalla es lo que quedó guardado. Solo lee (`sqlite3 -readonly`): los datos se
 * preparan siempre por la API o la UI, para que el test no se salte la app.
 *
 * Solo existe en el ambiente local: con `BASE_URL` no hay base a mano y los pasos que la
 * usan se saltan con {@link localDbAvailable}.
 */
const DATABASE = ".run/database.db";

export function localDbAvailable(): boolean {
  return !process.env.BASE_URL;
}

/** Literal de texto SQL: duplica las comillas simples. */
function text(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function query<T>(sql: string): T[] {
  const output = execFileSync("wsl", ["-e", "sqlite3", "-readonly", "-json", DATABASE, sql], { encoding: "utf8" });
  return output.trim() ? (JSON.parse(output) as T[]) : [];
}

/** Fila de `estudiantes` tal como la guarda la app (un profesor: `tipo` «profesor» y sin grado). */
export type StudentRecord = {
  id: number;
  nombres: string;
  apellidos: string;
  tipo: "estudiante" | "profesor";
  idGrado: number | null;
  activo: boolean;
};

type StudentRow = Omit<StudentRecord, "activo"> & { activo: 0 | 1 };

const STUDENT_COLUMNS =
  "id_estudiante AS id, nombres, apellidos, tipo, id_grado AS idGrado, esta_activo AS activo";

function toRecord(row: StudentRow): StudentRecord {
  return { ...row, activo: row.activo === 1 };
}

export function studentById(id: number): StudentRecord | null {
  const [row] = query<StudentRow>(`SELECT ${STUDENT_COLUMNS} FROM estudiantes WHERE id_estudiante = ${Math.trunc(id)}`);
  return row ? toRecord(row) : null;
}

/** Todas las filas con esos apellidos (los tests usan apellidos únicos). */
export function studentsByLastName(apellidos: string): StudentRecord[] {
  return query<StudentRow>(`SELECT ${STUDENT_COLUMNS} FROM estudiantes WHERE apellidos = ${text(apellidos)}`).map(
    toRecord,
  );
}
