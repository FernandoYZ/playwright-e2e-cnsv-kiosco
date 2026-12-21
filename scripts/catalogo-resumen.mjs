// Recalcula el resumen de cobertura de docs/casos-de-prueba.md a partir de sus tablas
// y verifica que catálogo y suite coincidan en ambos sentidos: cada ✅/🐞 tiene su test y cada ⏳
// su test @pendiente (y viceversa), y ningún ID se repite en el catálogo ni en dos tests distintos.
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

// Listado de la suite (incluida la de carga). Los tests @pendiente (test.fixme a la espera de
// una release de la app) corresponden a filas ⏳, no a ✅/🐞.
const listar = (...args) =>
  execFileSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test", "--list", ...args], { encoding: "utf8" });
const idsDe = (listado) => new Set([...listado.matchAll(/\[([A-Z]+-[A-Z]+-\d{3})\]/g)].map((m) => m[1]));

const completo = listar();
/** Listado de los tests con `etiqueta`; vacío si no hay ninguno (Playwright sale con error). */
const listarConEtiqueta = (etiqueta) => {
  try {
    return listar("--grep", etiqueta);
  } catch (error) {
    if (String(error.stderr).includes("No tests found")) return "";
    throw error;
  }
};
const pendientesEnTests = idsDe(listarConEtiqueta("@pendiente"));
const enTests = new Set([...idsDe(completo)].filter((id) => !pendientesEnTests.has(id)));

// Un mismo test aparece una vez por proyecto (chromium-desktop, chromium-mobile); es duplicado solo si
// el ID está en otro test: otra ubicación u otro título.
const testsPorId = new Map();
for (const [, test, id] of completo.matchAll(/^\s*\[[^\]]+\] › (.*\[([A-Z]+-[A-Z]+-\d{3})\].*)$/gm)) {
  testsPorId.set(id, (testsPorId.get(id) ?? new Set()).add(test));
}

const automatizados = new Set(filas.filter((f) => f.estado === "✅" || f.estado === "🐞").map((f) => f.id));
const pendientes = new Set(filas.filter((f) => f.estado === "⏳").map((f) => f.id));
const problemas = [
  ["✅/🐞 sin test en la suite", [...automatizados].filter((id) => !enTests.has(id))],
  ["Tests sin fila ✅/🐞 en el catálogo", [...enTests].filter((id) => !automatizados.has(id))],
  ["Tests @pendiente sin fila ⏳ en el catálogo", [...pendientesEnTests].filter((id) => !pendientes.has(id))],
  ["⏳ sin test @pendiente en la suite", [...pendientes].filter((id) => !pendientesEnTests.has(id))],
  ["IDs repetidos en tests distintos", [...testsPorId].filter(([, tests]) => tests.size > 1).map(([id]) => id)],
].filter(([, lista]) => lista.length);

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
for (const [mensaje, lista] of problemas) console.error(`${mensaje}: ${lista.join(", ")}`);

if (check) {
  if (nuevo !== doc || problemas.length) process.exit(1);
} else {
  writeFileSync(FILE, nuevo);
  if (problemas.length) process.exit(1);
}
