// Recalcula el resumen de cobertura de docs/casos-de-prueba.md a partir de sus tablas
// y verifica que cada caso ✅/🐞 del catálogo exista como test (y viceversa).
//   node scripts/catalogo-resumen.mjs          → actualiza el resumen
//   node scripts/catalogo-resumen.mjs --check  → solo verifica (sale con 1 si hay diferencias)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "docs/casos-de-prueba.md";
const ESTADOS = { "✅": "Automatizados", "🐞": "Bugs conocidos", "⏳": "Pendientes", "📝": "Por definir" };
const check = process.argv.includes("--check");

const doc = readFileSync(FILE, "utf8");
const filas = [...doc.matchAll(/^\| ([A-Z]+-[A-Z]+-\d{3}) \|.*\| (✅|⏳|🐞|📝) \|$/gm)].map((m) => ({
  id: m[1],
  modulo: m[1].split("-")[0],
  estado: m[2],
}));

const ids = filas.map((f) => f.id);
const repetidos = ids.filter((id, i) => ids.indexOf(id) !== i);
if (repetidos.length) throw new Error(`IDs repetidos en el catálogo: ${repetidos.join(", ")}`);

// IDs presentes en la suite (incluida la de carga). Los tests @pendiente (test.fixme a la
// espera de una release de la app) corresponden a filas ⏳, no a ✅/🐞.
const listarIds = (...args) => {
  const listado = execFileSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test", "--list", ...args], {
    encoding: "utf8",
  });
  return new Set([...listado.matchAll(/\[([A-Z]+-[A-Z]+-\d{3})\]/g)].map((m) => m[1]));
};
const pendientesEnTests = listarIds("--grep", "@pendiente");
const enTests = new Set([...listarIds()].filter((id) => !pendientesEnTests.has(id)));
const automatizados = new Set(filas.filter((f) => f.estado === "✅" || f.estado === "🐞").map((f) => f.id));
const pendientes = new Set(filas.filter((f) => f.estado === "⏳").map((f) => f.id));
const faltanTest = [...automatizados].filter((id) => !enTests.has(id));
const faltanCatalogo = [...enTests].filter((id) => !automatizados.has(id));
const pendientesMal = [...pendientesEnTests].filter((id) => !pendientes.has(id));

const modulos = [...new Set(filas.map((f) => f.modulo))];
const contar = (lista, estado) => lista.filter((f) => f.estado === estado).length;
const lineas = [
  "| Módulo | Casos | ✅ | 🐞 | ⏳ | 📝 |",
  "|--------|------:|---:|---:|---:|---:|",
  ...modulos.map((m) => {
    const delModulo = filas.filter((f) => f.modulo === m);
    return `| ${m} | ${delModulo.length} | ${Object.keys(ESTADOS).map((e) => contar(delModulo, e)).join(" | ")} |`;
  }),
  `| **Total** | **${filas.length}** | ${Object.keys(ESTADOS).map((e) => `**${contar(filas, e)}**`).join(" | ")} |`,
];
const resumen = `<!-- resumen:inicio -->\n**Cobertura:** ${contar(filas, "✅")} de ${filas.length} casos automatizados (${Math.round((100 * contar(filas, "✅")) / filas.length)} %).\n\n${lineas.join("\n")}\n<!-- resumen:fin -->`;
const nuevo = doc.replace(/<!-- resumen:inicio -->[\s\S]*<!-- resumen:fin -->/, resumen);

console.log(resumen.replace(/<!--.*-->\n?/g, ""));
if (faltanTest.length) console.error(`✅/🐞 sin test en la suite: ${faltanTest.join(", ")}`);
if (faltanCatalogo.length) console.error(`Tests sin fila ✅/🐞 en el catálogo: ${faltanCatalogo.join(", ")}`);
if (pendientesMal.length) console.error(`Tests @pendiente sin fila ⏳ en el catálogo: ${pendientesMal.join(", ")}`);

if (check) {
  if (nuevo !== doc || faltanTest.length || faltanCatalogo.length || pendientesMal.length) process.exit(1);
} else {
  writeFileSync(FILE, nuevo);
  if (faltanTest.length || faltanCatalogo.length || pendientesMal.length) process.exit(1);
}
