# playwright-e2e-cnsv-kiosco

![Playwright](https://img.shields.io/badge/playwright-1.65-2EAD33?logo=playwright&logoColor=white)
![TypeScript](https://img.shields.io/badge/typescript-strict-3178C6?logo=typescript&logoColor=white)
![Chromium](https://img.shields.io/badge/chromium-desktop%20%2B%20mobile-4285F4?logo=googlechrome&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=white)

Pruebas de extremo a extremo con **Playwright** para **cnsv-kiosco**, la aplicación web de un kiosco escolar: registro de consumos, pagos, comprobantes y cierre de caja.

La suite automatiza **el producto**, no un ambiente: la misma suite corre contra local, QA, certificación o producción cambiando solo la URL y las credenciales.

## Qué se prueba

Tres niveles (UI, API y carga), cada uno en sus proyectos de Playwright:

| Área | Nivel | Casos |
|------|-------|-------|
| Autenticación | UI · API | Redirección sin sesión, login, credenciales inválidas, usuario inexistente, cierre de sesión |
| Permisos por rol | UI · API | El editor accede a todo; el cajero vuelve al registro; por HTTP, el cajero no puede crear estudiantes ni productos |
| Registro › Sectores, lista y editor | UI · API | Sectores y pantalla de inicio del cajero; lista del sector (solo activos y de ese sector, buscador sin tildes, filtros por grado, unidades del día, selector de día, sector inexistente `404`); editor (`+`/`−` y cantidad escrita a mano, decimales, negativos y 1000 bloqueados, productos inactivos ocultos, día pasado, cancelar sin guardar, doble clic, domingo, estudiante inexistente `404`); resumen (totales por producto de todos los estudiantes, día vacío, selector de día) |
| Consumos | API | Sin token CSRF se rechaza (`403`) y no escribe; la cantidad guardada es absoluta (2 y luego 3 deja 3; 3 y luego 1 deja 1); cero elimina el consumo; negativa o mayor a 999 se rechaza (`400`) sin cambiar lo guardado |
| Concurrencia | API | Dos cajeros guardan la misma celda a la vez (10 rondas): queda uno de los dos valores, sin errores; el mismo pago enviado 10 veces a la vez registra uno solo; 30 inicios de sesión simultáneos |
| Pagos › Gestión | UI · API | Registrar y eliminar abonos (el saldo baja y vuelve a subir); montos inválidos (0, negativo, `0.001`, letras, `S/ 5`, más de 100 000) y fecha inválida rechazados sin registrar; coma decimal aceptada; formulario reenviado, doble clic o 10 envíos a la vez → un solo pago; eliminar dos veces o desde dos sesiones a la vez sin errores; un monto inválido no gasta el formulario |
| Pagos › Comprobante | UI | Total a pagar = deuda anterior + consumos − pagos (6.50 + 4.00 − 1.50 = 9.00), con los mismos montos que la tabla semanal; semana sin movimientos en cero; período de la semana; «Volver» a Cobranza; botón «Copiar» |
| Reportes › Cobranza | UI | Solo deudores, de mayor a menor deuda; quien paga todo o tiene saldo a favor no aparece; mensaje para la familia con nombre, grado y monto |
| Reportes › Cierre del día | UI · API | Vendido y cobrado del día, desglose por sector y producto (cada caso en un día propio para totales exactos); un día sin movimientos en cero |
| Inicio › Tabla semanal | UI | Consumos de cada día en la fila; deuda anterior de varias semanas menos sus pagos; solo los pagos de la semana restan; subtotal = suma de los días y total = subtotal + deuda − pagos; navegación entre semanas; filtro por grado; el domingo aparece solo con consumos |
| Catálogos › Estudiantes | UI · API | Alta (aparece en su sector); obligatorios y máximo 100 caracteres; tildes, ñ, apóstrofes y guiones; cambio de grado mueve de sector; baja y reactivación; grado inexistente rechazado; baja simultánea a un registro de consumo sin errores; el editor de un estudiante de baja no deja guardar |
| Catálogos › Productos | UI · API | Alta (aparece en el editor y suma a su precio); precios inválidos y nombres vacíos o de más de 100 caracteres rechazados; baja (sale del editor, el consumo registrado se conserva) y reactivación |
| Seguridad | UI (XSS) · API | XSS: un estudiante y un producto llamados `<img src=x onerror=…>` se muestran escapados en 9 y 5 pantallas (sin JS, sin etiqueta inyectada, sin diálogos); cookie de sesión `HttpOnly` y `SameSite=Lax` (y `Secure` en HTTPS); páginas `no-store` y estáticos versionados inmutables; `?fecha=` hostil sin errores ni reflejo; bloqueo por intentos por IP (`429`); logout solo por `POST` con CSRF; cookie de sesión alterada; sesión cerrada en otra pestaña; botón Atrás tras el logout; permisos del cajero en comprobante, pagos, cierre y eliminación de pagos |
| Pico de 30 usuarios | Carga | 100 estudiantes ficticios con 3 semanas de consumos; 30 usuarios virtuales × 20 recorridos reales. Falla con cualquier error, p95 > 500 ms por pantalla o pico de memoria de la app > 100 MB |

- **UI** (proyectos `chromium-desktop` y `chromium-mobile`) corre en **Chromium de escritorio** y en **Chromium emulando un celular** (Pixel 7), porque la aplicación se usa sobre todo desde el teléfono.
- **API** (proyecto `api`) prueba las reglas del servidor por HTTP, sin navegador. La aplicación no expone JSON: son los mismos formularios que envía el navegador, con su token CSRF.
- **Carga** (proyecto `perf`) mide tiempos de respuesta y memoria; solo corre en el ambiente local y con su propio comando.
- **Logs:** en el ambiente local, la ejecución falla si la aplicación registró un `ERROR` o un `panic` (`.run/app.log`), aunque la interfaz lo haya disimulado.
- **Bugs conocidos** (`@bug`): el test describe el comportamiento correcto y está marcado con `test.fail()`. Cuenta como correcto mientras el bug exista y avisa cuando se corrige.
- **Pendientes de release** (`@pendiente`): el test ya está escrito para algo que la versión publicada de la app todavía no trae; queda con `test.fixme()` hasta esa release. La suite se corre siempre contra la release oficial.

## Requisitos

- **Chromium** de Playwright: `pnpm exec playwright install chromium`.
- [Node.js](https://nodejs.org) 24.7 o superior y [pnpm](https://pnpm.io).
- Para el ambiente local: **Linux** (probado en Debian 13; la aplicación es un binario de Linux) con `sqlite3`, `curl` y `faketime`:

  ```bash
  sudo apt install sqlite3 curl faketime
  ```

## Inicio rápido

```bash
pnpm install
pnpm test           # toda la suite, contra el ambiente local
pnpm test:smoke     # solo pruebas de lectura (@smoke)
pnpm report         # abre el reporte HTML
```

| Script | Uso |
|--------|-----|
| `pnpm test` | Toda la suite funcional (UI y API), sin la de carga |
| `pnpm test:smoke` | Solo `@smoke` |
| `pnpm test:perf` | Carga y memoria con 30 usuarios (solo local, ~40 s) |
| `pnpm test:ui` | Modo interactivo de Playwright |
| `pnpm test:headed` | Con el navegador visible |
| `pnpm report` | Reporte HTML de la última ejecución |
| `pnpm typecheck` | Verificación de tipos |
| `pnpm catalogo` | Recalcula el resumen de cobertura del catálogo |
| `pnpm catalogo:check` | Falla si el catálogo y la suite no coinciden |

### Casos por módulo, página e ID

El plan completo está en [`docs/casos-de-prueba.md`](docs/casos-de-prueba.md): todos los casos por módulo y página, con su tipo (*happy*/*unhappy*), nivel, prioridad y estado (automatizado, pendiente, bug conocido o por definir), y un resumen de cobertura. `pnpm catalogo` recalcula ese resumen; `pnpm catalogo:check` falla si el catálogo y la suite no coinciden en cualquiera de los dos sentidos: un caso automatizado o pendiente sin su test, un test sin fila, un test `@pendiente` cuya fila no esté como pendiente, o un mismo ID repetido en el catálogo o en dos tests distintos.

Cada caso tiene un ID `MÓDULO-PÁGINA-NNN` (por ejemplo, `REG-ED-003`: Registro › Editor de consumos, caso 3), único entre UI y API, y sus pasos numerados con `test.step`: el reporte HTML se lee como un caso de prueba manual.

```bash
pnpm exec playwright test -g "REG-ED-003"   # un caso
pnpm exec playwright test -g "AUTH-"        # todo el módulo Auth
pnpm exec playwright test tests/ui/registro # una carpeta
```

| Prefijo | Módulo › Página |
|---------|-----------------|
| `AUTH-LOG` · `AUTH-OUT` · `AUTH-PER` · `AUTH-SES` | Auth › Login · Cerrar sesión · Permisos · Sesión |
| `REG-SEC` · `REG-LIS` · `REG-ED` · `REG-RES` | Registro › Sectores · Lista del sector · Editor de consumos · Resumen del día |
| `INI-SEM` | Inicio › Tabla semanal |
| `PAG-GES` · `PAG-COM` | Pagos › Gestión de pagos · Comprobante |
| `REP-COB` · `REP-CIE` | Reportes › Cobranza · Cierre del día |
| `CAT-EST` · `CAT-PRO` | Catálogos › Estudiantes · Productos |
| `FLU-CON` · `FLU-ZON` | Flujos › Consumo de punta a punta · Zona horaria |
| `SEG-XSS` · `SEG-COO` · `SEG-CAB` · `SEG-URL` | Seguridad › XSS · Cookies · Cabeceras · URLs hostiles |
| `ACC-AXE` | Calidad › Accesibilidad (con `@axe-core/playwright`) |
| `PWA-INS` · `VIS-MOV` | PWA (instalación, íconos, sin conexión) · Calidad › Celular (sin scroll horizontal ni contenido recortado) |
| `PERF-CAR` | Rendimiento › Carga |

La regresión visual de la nota de venta (`PAG-COM-008`) compara contra capturas de referencia en `tests/ui/pagos/comprobante.spec.ts-snapshots/`, una por proyecto y sistema operativo (`-linux`). Si el diseño cambia a propósito, se regeneran con `pnpm exec playwright test -g "PAG-COM-008" --update-snapshots` y se revisan antes de commitearlas.

Para grabar en video las pruebas de navegador (por ejemplo, para una demo), define `RECORD_VIDEO=1`: activa `video` a 1280 × 720 y un `slowMo` de 300 ms para que cada acción se pueda seguir. Los videos quedan en `test-results/`; sin la variable, la suite corre igual que siempre.

```bash
RECORD_VIDEO=1 pnpm exec playwright test --project chromium-desktop -g "REG-ED-001"
```

## Ambientes

Sin configuración, la suite usa el **ambiente local**: Playwright levanta la aplicación antes de las pruebas y la detiene al terminar.

Para otro ambiente, copia `.env.example` como `.env`:

```ini
BASE_URL=https://qa.example.com
E2E_EDITOR_USER=...
E2E_EDITOR_PASSWORD=...
E2E_CASHIER_USER=...
E2E_CASHIER_PASSWORD=...
```

Con `BASE_URL` definido, Playwright no levanta nada: solo navega contra esa URL.

> [!WARNING]
> **Solo las pruebas `@smoke` son seguras en cualquier ambiente:** navegan y leen. Las demás pueden escribir datos o contar como intentos de login fallidos. Contra producción, usa `pnpm test:smoke`.

### Ambiente local

Necesita dos archivos en `local/` (excluida de git):

| Archivo | Qué es |
|---------|--------|
| `local/cnsv-kiosco` | Binario de Linux de la aplicación: el de la **release oficial** (su `sha256` debe coincidir con el publicado) |
| `local/database.db` | Base plantilla: usuarios de prueba, grados y productos, sin estudiantes ni movimientos |

Para prepararlos (con la [CLI de GitHub](https://cli.github.com)):

```bash
gh release download v1.1.1 -R FernandoYZ/cnsv-kiosco -p 'cnsv-kiosco*' -D local --clobber
(cd local && sha256sum -c cnsv-kiosco.sha256)
pnpm plantilla      # crea local/database.db y la migra con ese binario
```

`pnpm plantilla` crea las tablas con el esquema previo a las migraciones y arranca el binario una vez sobre ellas, así que la plantilla queda con el esquema exacto de esa release. Al cambiar de release, se vuelve a correr.

`scripts/start-app.sh` copia la plantilla a `.run/` y levanta la aplicación en `http://127.0.0.1:3299` sobre esa copia. La plantilla nunca se modifica, así que **cada ejecución empieza con datos limpios**.

## Arquitectura

```text
playwright-e2e-cnsv-kiosco/
├── src/
│   ├── api/            # KioskApi: cliente HTTP con sesión y CSRF
│   ├── pages/          # Page Objects: localizadores y acciones por pantalla
│   ├── fixtures/       # Fixtures: loginPage, signIn(rol), api(rol), student, newStudent
│   ├── data/           # Usuarios por ambiente, sectores, productos y nombres únicos
│   └── global-teardown.ts  # Revisa el log de la app al terminar
├── tests/
│   ├── ui/<módulo>/<página>.spec.ts   # Interfaz (Chromium escritorio y celular)
│   ├── api/<módulo>/<página>.spec.ts  # HTTP (sin navegador), incluida la concurrencia
│   └── perf/           # Carga y memoria
├── docs/
│   └── casos-de-prueba.md    # Catálogo de casos y resumen de cobertura
├── scripts/
│   ├── start-app.sh          # Ambiente local
│   ├── crear-plantilla.mjs   # pnpm plantilla: base plantilla del ambiente local
│   └── catalogo-resumen.mjs  # pnpm catalogo / catalogo:check
├── local/              # Binario y base plantilla (fuera de git)
└── playwright.config.ts
```

| Decisión | Por qué |
|----------|---------|
| Page Object Model | Si cambia una pantalla, se corrige en un solo lugar |
| Localizadores por rol y etiqueta (`getByRole`, `getByLabel`) | Prueban lo que ve el usuario y resisten cambios de estilos |
| Fixture `signIn(role)` | Los tests declaran con qué rol empiezan, sin repetir el login |
| Datos propios por test (fixtures `student` y `newStudent`) | Cada test crea por API un estudiante con nombre único: no depende de datos previos y corre en paralelo sin cruzarse |
| *Arrange* por API, *act* y *assert* por UI | Preparar datos por HTTP tarda milisegundos; la UI se reserva para lo que se quiere probar. `recordConsumption` y `recordPayment` fallan en ese mismo paso si la app no guardó |
| Localizadores exactos | "Chaufa" no debe coincidir con "Chaufa especial": el modo estricto de Playwright lo detecta |
| Proyecto `api` separado | Las reglas del servidor no dependen del dispositivo: corren una sola vez |
| Etiqueta `@smoke` | Separa lo seguro para cualquier ambiente de lo que modifica datos |
| Base nueva por ejecución | Resultados deterministas, sin depender de corridas anteriores |
| Traces y capturas solo al fallar | Diagnóstico completo sin inflar los resultados |
