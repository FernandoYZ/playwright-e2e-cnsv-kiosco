import { expect, request, type APIRequestContext, type APIResponse } from "@playwright/test";
import type { User } from "../data/users";
import { sectorOf, type Group, type Sector } from "../data/catalog";

export type Student = {
  id: number;
  nombres: string;
  apellidos: string;
  /** Grado (id_grado) o `"profesores"`. */
  gradeId: Group;
  sector: Sector;
  /** Como lo muestra la app: "Apellidos, Nombres". */
  fullName: string;
};

type FormFields = Record<string, string | number>;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Escape HTML de Maud (&, <, >, "): así aparecen los nombres dentro del HTML. */
const htmlEscape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const htmlUnescape = (text: string) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
/** Patrón de regex que encuentra un texto tal como aparece escapado en el HTML. */
const inHtml = (text: string) => escapeRegExp(htmlEscape(text));

/** Valores de todas las cabeceras Set-Cookie de una respuesta. */
export const setCookies = (response: APIResponse): string[] =>
  response
    .headersArray()
    .filter((h) => h.name.toLowerCase() === "set-cookie")
    .map((h) => h.value);

/**
 * Cliente HTTP de la app: hace los mismos GET y POST que el navegador.
 * La app no tiene API JSON; todo son formularios protegidos con CSRF.
 */
export class KioskApi {
  private constructor(readonly http: APIRequestContext) {}

  /** Abre una sesión con el usuario indicado. */
  static async signIn(baseURL: string, user: User): Promise<KioskApi> {
    const http = await request.newContext({ baseURL });
    try {
      await http.get("/login"); // entrega la cookie CSRF
      const api = new KioskApi(http);
      const response = await api.post("/login", { usuario: user.username, password: user.password });
      expect(response.status(), `login de ${user.username}`).toBe(303);
      expect(response.headers().location, `login de ${user.username}`).not.toContain("/login");
      return api;
    } catch (error) {
      // Si el login falla, nadie recibe el cliente para cerrarlo: se cierra aquí.
      await http.dispose();
      throw error;
    }
  }

  /** Cliente sin sesión (ya cargó /login y tiene la cookie CSRF), con cabeceras opcionales. */
  static async anonymous(baseURL: string, headers: Record<string, string> = {}): Promise<KioskApi> {
    const http = await request.newContext({ baseURL, extraHTTPHeaders: headers });
    await http.get("/login");
    return new KioskApi(http);
  }

  /** Intento de login sin aserciones (para casos de error). */
  async tryLogin(username: string, password: string, { csrf = true } = {}): Promise<APIResponse> {
    return this.post("/login", { usuario: username, password }, { csrf });
  }

  async dispose() {
    await this.http.dispose();
  }

  /** Token CSRF vigente (cookie kiosco_csrf). */
  private async csrfToken(): Promise<string> {
    const { cookies } = await this.http.storageState();
    const token = cookies.find((c) => c.name === "kiosco_csrf")?.value;
    if (!token) throw new Error("no hay cookie kiosco_csrf: ¿se visitó alguna página antes?");
    return token;
  }

  /** POST de formulario sin seguir redirecciones. Con `csrf: false` omite el token. */
  async post(path: string, fields: FormFields, { csrf = true } = {}): Promise<APIResponse> {
    const form = csrf ? { csrf_token: await this.csrfToken(), ...fields } : fields;
    return this.http.post(path, { form, maxRedirects: 0 });
  }

  async html(path: string): Promise<string> {
    const response = await this.http.get(path);
    expect(response.ok(), `GET ${path}`).toBeTruthy();
    return response.text();
  }

  /** Crea un estudiante (o un profesor, con `gradeId: "profesores"`) activo y devuelve su id (leído de la lista de su sector). */
  async createStudent(data: { nombres: string; apellidos: string; gradeId: Group }): Promise<Student> {
    const response = await this.post("/estudiantes", {
      nombres: data.nombres,
      apellidos: data.apellidos,
      id_grado: data.gradeId,
    });
    expect(response.status(), "crear estudiante").toBe(303);

    const sector = sectorOf(data.gradeId);
    const id = await this.findStudentId(sector, data.apellidos, data.nombres);
    expect(id, `${data.apellidos}, ${data.nombres} en /registro/${sector}`).not.toBeNull();
    return { ...data, id: id!, sector, fullName: `${data.apellidos}, ${data.nombres}` };
  }

  /** Id del estudiante en la lista de su sector, o null si no aparece. */
  async findStudentId(sector: Sector, apellidos: string, nombres: string): Promise<number | null> {
    const html = await this.html(`/registro/${sector}`);
    const name = inHtml(`${apellidos} ${nombres}`);
    const match = html.match(new RegExp(`data-name="${name}"[^>]*href="/consumos/(\\d+)`));
    return match ? Number(match[1]) : null;
  }

  /** Fecha del día según el servidor (la que el editor usa por defecto). */
  async today(studentId: number): Promise<string> {
    const html = await this.html(`/consumos/${studentId}`);
    const match = html.match(/name="fecha" value="(\d{4}-\d{2}-\d{2})"/);
    if (!match) throw new Error("el editor no tiene fecha");
    return match[1];
  }

  /** Cantidades del día por nombre de producto, tal como las muestra el editor. */
  async quantities(studentId: number, date: string): Promise<Record<string, number>> {
    const html = await this.html(`/consumos/${studentId}?fecha=${date}`);
    const result: Record<string, number> = {};
    for (const m of html.matchAll(/value="(\d+)"[^>]*aria-label="Cantidad de ([^"]+)"/g)) {
      result[htmlUnescape(m[2])] = Number(m[1]);
    }
    return result;
  }

  /** Cantidades de hoy (según el servidor) por nombre de producto. */
  async todayQuantities(studentId: number): Promise<Record<string, number>> {
    return this.quantities(studentId, await this.today(studentId));
  }

  /** HTML de la tarjeta de un estudiante en el resumen del día ("" si no aparece). */
  async summaryCard(sector: Sector, date: string, fullName: string): Promise<string> {
    const html = await this.html(`/resumen/${sector}?fecha=${date}`);
    return html.split("<article").find((chunk) => chunk.includes(htmlEscape(fullName))) ?? "";
  }

  // ── Catálogos ──

  /** Da de baja (false) o reactiva (true) a un estudiante. */
  async setStudentActive(studentId: number, active: boolean): Promise<APIResponse> {
    return this.setActive("estudiantes", studentId, active);
  }

  /** Crea un producto y devuelve su id (leído de la lista de productos). */
  async createProduct(name: string, price: string): Promise<number> {
    const response = await this.post("/productos", { nombre: name, precio_unitario: price });
    expect(response.status(), `crear producto ${name}`).toBe(303);
    const id = await this.findProductId(name);
    expect(id, `${name} en /productos`).not.toBeNull();
    return id!;
  }

  /** Id del producto en /productos, o null si no aparece. */
  async findProductId(name: string): Promise<number | null> {
    const html = await this.html("/productos");
    const match = html.match(new RegExp(`>${inHtml(name)}</p>[\\s\\S]{0,1200}?/productos\\?editar=(\\d+)`));
    return match ? Number(match[1]) : null;
  }

  /** Cambia el nombre y el precio de un producto (formulario «Guardar Cambios»). */
  async updateProduct(productId: number, name: string, price: string): Promise<APIResponse> {
    return this.post(`/productos/${productId}`, { nombre: name, precio_unitario: price });
  }

  /** Desactiva (false) o reactiva (true) un producto. */
  async setProductActive(productId: number, active: boolean): Promise<APIResponse> {
    return this.setActive("productos", productId, active);
  }

  private async setActive(catalog: "estudiantes" | "productos", id: number, active: boolean) {
    return this.post(`/${catalog}/${id}/estado`, { activo: active ? 1 : 0 });
  }

  /** Cierre del día (`/cierre?fecha=`): totales, sectores, productos y pagos de esa fecha. */
  async dayClose(date: string) {
    const html = await this.html(`/cierre?fecha=${date}`);
    const soles = (pattern: string) => html.match(new RegExp(pattern))?.[1] ?? null;
    return {
      sold: soles(`>Vendido</p><p[^>]*>(S/ -?[\\d,.]+)</p>`),
      collected: soles(`>Cobrado</p><p[^>]*>(S/ -?[\\d,.]+)</p>`),
      lowerSector: soles(`>Sector Menor</span><span[^>]*>(S/ -?[\\d,.]+)</span>`),
      upperSector: soles(`>Sector Mayor</span><span[^>]*>(S/ -?[\\d,.]+)</span>`),
      teachers: soles(`>Profesores</span><span[^>]*>(S/ -?[\\d,.]+)</span>`),
      /** «Ventas por producto»: unidades y total de un producto, o null si no aparece. */
      product: (name: string) => {
        const m = html.match(
          new RegExp(`>${inHtml(name)}<span[^>]*>×(\\d+)</span></span><span[^>]*>(S/ [\\d,.]+)</span>`),
        );
        return m ? { units: Number(m[1]), total: m[2] } : null;
      },
      /** Monto pagado por un estudiante en «Pagos registrados con esta fecha», o null. */
      payment: (studentName: string) =>
        soles(`>${inHtml(studentName)}</span><span[^>]*>(S/ [\\d,.]+)</span>`),
    };
  }

  /** Formulario de pago de un estudiante: token de un solo uso y fecha propuesta. */
  async paymentForm(studentId: number): Promise<{ token: string; date: string }> {
    const html = await this.html(`/pagos/${studentId}`);
    const token = html.match(/name="token" value="([^"]+)"/)?.[1];
    const date = html.match(/name="fecha_pago"[^>]*value="(\d{4}-\d{2}-\d{2})"/)?.[1];
    if (!token || !date) throw new Error("el formulario de pago no tiene token o fecha");
    return { token, date };
  }

  /**
   * Registra un abono. Sin `token` pide un formulario nuevo; sin `date` usa la
   * fecha que propone el formulario (el lunes de la semana).
   */
  async pay(
    studentId: number,
    amount: string,
    options: { token?: string; date?: string; csrf?: boolean } = {},
  ): Promise<APIResponse> {
    const form = options.token && options.date ? null : await this.paymentForm(studentId);
    return this.post(
      `/pagos/${studentId}`,
      { monto: amount, fecha_pago: options.date ?? form!.date, token: options.token ?? form!.token },
      { csrf: options.csrf ?? true },
    );
  }

  /** Preparación de un test: registra un abono y exige que la app lo acepte. */
  async recordPayment(studentId: number, amount: string, options: { token?: string; date?: string } = {}) {
    const response = await this.pay(studentId, amount, options);
    expect(response.status(), `abono de S/ ${amount} al estudiante ${studentId}`).toBe(303);
  }

  /** Ids de los pagos listados en la semana de `date`. */
  async paymentIds(studentId: number, date: string): Promise<number[]> {
    const html = await this.html(`/pagos/${studentId}?fecha=${date}`);
    return [...html.matchAll(new RegExp(`/pagos/${studentId}/(\\d+)/eliminar`, "g"))].map((m) => Number(m[1]));
  }

  /** Elimina un pago; `week` es una fecha de la semana en que está listado. */
  async deletePayment(studentId: number, paymentId: number, week: string): Promise<APIResponse> {
    return this.post(`/pagos/${studentId}/${paymentId}/eliminar`, { semana: week });
  }

  /** Pagos listados para el estudiante en la semana de `date` (uno por botón de eliminar). */
  async paymentCount(studentId: number, date: string): Promise<number> {
    return (await this.paymentIds(studentId, date)).length;
  }

  /** Preparación de un test: guarda las cantidades del día y exige que la app las acepte. */
  async recordConsumption(studentId: number, date: string, byProduct: Record<string, number>) {
    const response = await this.saveConsumption(studentId, date, byProduct);
    expect(response.status(), `consumo del estudiante ${studentId} el ${date}`).toBe(303);
  }

  /** Guarda las cantidades del día (valores absolutos) por nombre de producto. */
  async saveConsumption(
    studentId: number,
    date: string,
    byProduct: Record<string, number>,
    { csrf = true } = {},
  ): Promise<APIResponse> {
    const html = await this.html(`/consumos/${studentId}?fecha=${date}`);
    const fields: FormFields = { fecha: date };
    for (const [product, quantity] of Object.entries(byProduct)) {
      const pattern = new RegExp(`name="cantidad_(\\d+)"[^>]*aria-label="Cantidad de ${inHtml(product)}"`);
      const match = html.match(pattern);
      if (!match) throw new Error(`producto no disponible en el editor: ${product}`);
      fields[`cantidad_${match[1]}`] = quantity;
    }
    return this.post(`/consumos/${studentId}`, fields, { csrf });
  }

  /**
   * Abre el editor como el navegador: guarda su token de un solo uso y la cantidad
   * que mostró cada producto (el campo oculto `original_{id}`).
   */
  async openEditor(studentId: number, date: string): Promise<EditorForm> {
    const html = await this.html(`/consumos/${studentId}?fecha=${date}`);
    const token = html.match(/name="token" value="([^"]+)"/)?.[1];
    if (!token) throw new Error("el editor no tiene token");
    const products: EditorForm["products"] = {};
    for (const m of html.matchAll(/name="cantidad_(\d+)" value="(\d+)"[^>]*aria-label="Cantidad de ([^"]+)"/g)) {
      const original = html.match(new RegExp(`name="original_${m[1]}" value="(\\d+)"`))?.[1];
      if (original === undefined) throw new Error(`el editor no tiene la cantidad original del producto ${m[1]}`);
      products[htmlUnescape(m[3])] = { id: Number(m[1]), shown: Number(original) };
    }
    return { studentId, date, token, products };
  }

  /**
   * Guarda un editor ya abierto como lo hace el navegador: envía todos los productos,
   * con la cantidad que mostró y la nueva (solo cambian los de `changes`).
   */
  async saveEditor(form: EditorForm, changes: Record<string, number>, { token = form.token } = {}): Promise<APIResponse> {
    const fields: FormFields = { fecha: form.date, token };
    for (const [name, { id, shown }] of Object.entries(form.products)) {
      fields[`original_${id}`] = shown;
      fields[`cantidad_${id}`] = changes[name] ?? shown;
    }
    for (const name of Object.keys(changes)) {
      if (!form.products[name]) throw new Error(`producto no disponible en el editor: ${name}`);
    }
    return this.post(`/consumos/${form.studentId}`, fields);
  }
}

/** Editor de consumos abierto (ver `KioskApi.openEditor`). */
export type EditorForm = {
  studentId: number;
  date: string;
  token: string;
  /** Por nombre de producto: su id y la cantidad que mostró el editor al abrirse. */
  products: Record<string, { id: number; shown: number }>;
};
