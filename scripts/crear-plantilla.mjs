// Builds the local template database (local/database.db) the suite copies on every run.
//
// It holds only what the tests do not create themselves: the two test users, the seven
// grades and the products the tests look up by name. No students, consumptions or payments,
// so fixed-date totals start empty. The tables are created with the schema the app had
// before its migrations; then the release binary (local/cnsv-kiosco) starts once on the
// template and applies its own migrations, so the template matches that release.
//
// Usage: pnpm plantilla   (needs local/cnsv-kiosco; overwrites local/database.db)
import { argon2Sync, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { products } from "../src/data/catalog.ts";
import { users } from "../src/data/users.ts";

const ROOT = resolve(import.meta.dirname, "..");
const BINARY = join(ROOT, "local/cnsv-kiosco");
const TEMPLATE = join(ROOT, "local/database.db");
const PORT = 3298;

/** Schema of the app before migration 001, as the production database had it. */
const LEGACY_SCHEMA = `
CREATE TABLE grados (
    id_grado INTEGER PRIMARY KEY AUTOINCREMENT,
    nivel_grado TEXT NOT NULL,
    nombre_grado TEXT NOT NULL,
    anio_grado TEXT NOT NULL
);
CREATE TABLE estudiantes (
    id_estudiante INTEGER PRIMARY KEY AUTOINCREMENT,
    nombres TEXT NOT NULL,
    apellidos TEXT NOT NULL,
    id_grado INTEGER,
    esta_activo INTEGER DEFAULT 1 NOT NULL,
    FOREIGN KEY (id_grado) REFERENCES grados(id_grado)
);
CREATE TABLE productos (
    id_producto INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    precio_unitario NUMERIC(10, 2) NOT NULL,
    esta_activo INTEGER DEFAULT 1 NOT NULL
);
CREATE TABLE consumos (
    id_consumo INTEGER PRIMARY KEY AUTOINCREMENT,
    id_estudiante INTEGER NOT NULL,
    id_producto INTEGER NOT NULL,
    cantidad INTEGER NOT NULL DEFAULT 1,
    precio_unitario_venta NUMERIC(10, 2) NOT NULL,
    total_linea NUMERIC(10, 2) GENERATED ALWAYS AS (cantidad * precio_unitario_venta) STORED,
    fecha_consumo DATE NOT NULL,
    FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id_estudiante),
    FOREIGN KEY (id_producto) REFERENCES productos(id_producto)
);
CREATE TABLE pagos (
    id_pago INTEGER PRIMARY KEY AUTOINCREMENT,
    id_estudiante INTEGER NOT NULL,
    monto NUMERIC(10, 2) NOT NULL,
    fecha_pago DATE NOT NULL,
    FOREIGN KEY (id_estudiante) REFERENCES estudiantes(id_estudiante)
);
CREATE TABLE usuarios (
    id_usuario INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario TEXT NOT NULL UNIQUE,
    contrasenha TEXT NOT NULL,
    puede_editar INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_consumos_estudiante_fecha ON consumos(id_estudiante, fecha_consumo);
CREATE INDEX idx_pagos_estudiante_fecha ON pagos(id_estudiante, fecha_pago);
CREATE INDEX idx_estudiantes_activo ON estudiantes(esta_activo) WHERE esta_activo = 1;
CREATE INDEX idx_estudiantes_apellido_nombre ON estudiantes(apellidos, nombres);
`;

/** Grade ids are fixed: the sectors in src/data/catalog.ts refer to them. */
const GRADES = [
  [1, "Primaria", "Quinto", "5to"],
  [2, "Primaria", "Sexto", "6to"],
  [3, "Secundaria", "Primero", "1ro"],
  [4, "Secundaria", "Segundo", "2do"],
  [5, "Secundaria", "Tercero", "3ro"],
  [6, "Secundaria", "Cuarto", "4to"],
  [7, "Secundaria", "Quinto", "5to"],
];

/**
 * Inactive products: REG-ED-017 checks the editor does not offer them, and «Chaufa especial»
 * checks that looking up «Chaufa» by name is exact.
 */
const INACTIVE_PRODUCTS = [
  ["Agua mineral", 1.5],
  ["Arroz con pollo", 5],
  ["Chaufa especial", 5],
];

/** argon2id PHC string with the parameters the app uses (m=16 KiB, t=3, p=1, 16-byte output). */
function hash(password) {
  const salt = randomBytes(16);
  const tag = argon2Sync("argon2id", { message: password, nonce: salt, parallelism: 1, tagLength: 16, memory: 16, passes: 3 });
  const b64 = (bytes) => bytes.toString("base64").replace(/=+$/, "");
  return `$argon2id$v=19$m=16,t=3,p=1$${b64(salt)}$${b64(tag)}`;
}

function seed() {
  rmSync(TEMPLATE, { force: true });
  const db = new DatabaseSync(TEMPLATE);
  db.exec(LEGACY_SCHEMA);
  const grade = db.prepare("INSERT INTO grados VALUES (?, ?, ?, ?)");
  for (const row of GRADES) grade.run(...row);
  const product = db.prepare("INSERT INTO productos (nombre, precio_unitario, esta_activo) VALUES (?, ?, ?)");
  for (const { name, price } of Object.values(products)) product.run(name, price, 1);
  for (const [name, price] of INACTIVE_PRODUCTS) product.run(name, price, 0);
  const user = db.prepare("INSERT INTO usuarios (usuario, contrasenha, puede_editar) VALUES (?, ?, ?)");
  user.run(users.editor.username, hash(users.editor.password), 1);
  user.run(users.cashier.username, hash(users.cashier.password), 0);
  db.close();
}

/** Starts the release once on the template so it applies its migrations, then stops it. */
async function migrate() {
  const backups = mkdtempSync(join(tmpdir(), "kiosco-plantilla-"));
  const app = spawn(BINARY, [], {
    env: {
      ...process.env,
      KIOSCO_DATABASE_PATH: TEMPLATE,
      KIOSCO_BACKUP_DIR: backups,
      KIOSCO_SERVER_ADDRESS: `127.0.0.1:${PORT}`,
      RUST_LOG: "warn",
    },
    stdio: ["ignore", "inherit", "inherit"],
  });
  try {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (app.exitCode !== null) throw new Error(`the app exited with code ${app.exitCode}`);
      const ok = await fetch(`http://127.0.0.1:${PORT}/health`).then((r) => r.ok, () => false);
      if (ok) return;
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error("the app did not answer /health");
  } finally {
    app.kill();
    await new Promise((r) => (app.exitCode !== null ? r() : app.once("exit", r)));
    rmSync(backups, { recursive: true, force: true });
  }
}

if (!existsSync(BINARY)) {
  console.error("missing local/cnsv-kiosco: download the release binary first (see README)");
  process.exit(1);
}
seed();
await migrate();
// Fold the app's WAL into the file: the suite copies only database.db.
const db = new DatabaseSync(TEMPLATE);
db.exec("PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE;");
const version = db.prepare("PRAGMA user_version").get().user_version;
db.close();
console.log(`local/database.db ready (schema version ${version})`);
