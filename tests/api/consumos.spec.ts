import { expect, test } from "../../src/fixtures";
import { products, sectorOf } from "../../src/data/catalog";

const { gelatina, keke } = products;

test.describe("API · consumos", () => {
  test("guardar sin token CSRF se rechaza y no escribe", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    const response = await cashier.saveConsumption(student.id, date, { [gelatina.name]: 4 }, { csrf: false });
    expect(response.status()).toBe(403);
    expect(await response.text()).toContain("Token de seguridad expirado");

    const quantities = await cashier.quantities(student.id, date);
    expect(quantities[gelatina.name]).toBe(0);
  });

  test("guardar dos veces la misma celda deja la última cantidad, no la suma", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    expect((await cashier.saveConsumption(student.id, date, { [gelatina.name]: 2 })).status()).toBe(303);
    expect((await cashier.saveConsumption(student.id, date, { [gelatina.name]: 3, [keke.name]: 1 })).status()).toBe(303);

    const quantities = await cashier.quantities(student.id, date);
    expect(quantities[gelatina.name]).toBe(3);
    expect(quantities[keke.name]).toBe(1);

    // La tarjeta del estudiante en el resumen tiene una sola línea por producto,
    // con la cantidad final (otros tests escriben en el mismo día: solo su tarjeta cuenta).
    const card = await cashier.summaryCard(student.sector, date, student.fullName);
    expect(card.match(new RegExp(`${gelatina.name}<span[^>]*>×\\d+</span>`, "g"))).toHaveLength(1);
    expect(card).toMatch(new RegExp(`${gelatina.name}<span[^>]*>×3</span>`));
  });
});

test.describe("API · subir y bajar cantidades", () => {
  test("bajar la cantidad guardada reemplaza el valor", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await cashier.saveConsumption(student.id, date, { [gelatina.name]: 3 });
    expect((await cashier.saveConsumption(student.id, date, { [gelatina.name]: 1 })).status()).toBe(303);

    expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(1);
  });

  test("cantidad cero elimina el consumo del día", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);

    await cashier.saveConsumption(student.id, date, { [gelatina.name]: 2 });
    expect((await cashier.saveConsumption(student.id, date, { [gelatina.name]: 0 })).status()).toBe(303);

    expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(0);
    const resumen = await cashier.html(`/resumen/${student.sector}?fecha=${date}`);
    expect(resumen).not.toContain(student.fullName);
  });

  test("una cantidad negativa se rechaza y no cambia lo guardado", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);
    await cashier.saveConsumption(student.id, date, { [gelatina.name]: 2 });

    const response = await cashier.saveConsumption(student.id, date, { [gelatina.name]: -1 });
    expect(response.status()).toBe(400);
    expect(await response.text()).toContain("La cantidad «-1» no es válida");

    expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(2);
  });

  test("una cantidad mayor a 999 se rechaza y no cambia lo guardado", async ({ api, student }) => {
    const cashier = await api("cashier");
    const date = await cashier.today(student.id);
    await cashier.saveConsumption(student.id, date, { [gelatina.name]: 2 });

    const response = await cashier.saveConsumption(student.id, date, { [gelatina.name]: 1000 });
    expect(response.status()).toBe(400);
    expect(await response.text()).toContain("La cantidad «1000» no es válida");

    expect((await cashier.quantities(student.id, date))[gelatina.name]).toBe(2);
  });
});

test.describe("API · permisos", () => {
  test("el cajero no puede crear estudiantes", async ({ api }) => {
    const cashier = await api("cashier");
    const apellidos = `E2E Sin Permiso ${Date.now().toString(36).toUpperCase()}`;

    const response = await cashier.post("/estudiantes", { nombres: "Bloqueado", apellidos, id_grado: 3 });
    expect(response.status()).toBe(303);
    expect(response.headers().location).toBe("/registro");

    const editor = await api("editor");
    expect(await editor.findStudentId(sectorOf(3), apellidos, "Bloqueado")).toBeNull();
  });

  test("el cajero no puede crear productos", async ({ api }) => {
    const cashier = await api("cashier");
    const nombre = `E2E Producto ${Date.now().toString(36).toUpperCase()}`;

    const response = await cashier.post("/productos", { nombre, precio_unitario: "9.90" });
    expect(response.status()).toBe(303);
    expect(response.headers().location).toBe("/registro");

    const editor = await api("editor");
    expect(await editor.html("/productos")).not.toContain(nombre);
  });
});
