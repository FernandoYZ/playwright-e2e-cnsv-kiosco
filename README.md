# playwright-e2e-cnsv-kiosco

![Playwright](https://img.shields.io/badge/playwright-1.65-2EAD33?logo=playwright&logoColor=white)
![TypeScript](https://img.shields.io/badge/typescript-strict-3178C6?logo=typescript&logoColor=white)
![Microsoft Edge](https://img.shields.io/badge/edge-desktop%20%2B%20mobile-0078D7?logo=microsoftedge&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=white)

Pruebas de extremo a extremo con **Playwright** para **cnsv-kiosco**, la aplicación web de un kiosco escolar: registro de consumos, pagos, comprobantes y cierre de caja.

La suite automatiza **el producto**, no un ambiente: la misma suite corre contra local, QA, certificación o producción cambiando solo la URL y las credenciales.

## Qué se prueba

Dos niveles, cada uno en su proyecto de Playwright:

| Nivel | Proyecto | Área | Casos |
|-------|----------|------|-------|
| **UI** | `edge-desktop`, `edge-mobile` | Autenticación | Redirección sin sesión, login, credenciales inválidas, usuario inexistente, cierre de sesión |
| | | Permisos por rol | El editor accede a todo; el cajero vuelve al registro |
| | | Registro de consumos | Flujo completo sector → estudiante → `+`/`−` → guardar; no baja de cero; bajar unidades ya guardadas; un producto en cero sale del día; todo en cero quita al estudiante del resumen; resumen del día |
| **API** | `api` | Consumos | Sin token CSRF se rechaza (`403`) y no escribe; la cantidad guardada es absoluta (2 y luego 3 deja 3; 3 y luego 1 deja 1); cero elimina el consumo; negativa o mayor a 999 se rechaza (`400`) sin cambiar lo guardado |
| | | Permisos | El cajero no puede crear estudiantes ni productos |

- **UI** corre en **Edge de escritorio** y en **Edge emulando un celular** (Pixel 7), porque la aplicación se usa sobre todo desde el teléfono.
- **API** prueba las reglas del servidor por HTTP, sin navegador. La aplicación no expone JSON: son los mismos formularios que envía el navegador, con su token CSRF.

## Requisitos

- Windows 10/11 con **Microsoft Edge** (viene instalado; no se descarga ningún navegador).
- [Node.js](https://nodejs.org) 24 y [pnpm](https://pnpm.io).
- Para el ambiente local: **WSL** con Ubuntu (la aplicación es un binario de Linux).

## Inicio rápido

```powershell
pnpm install
pnpm test           # toda la suite, contra el ambiente local
pnpm test:smoke     # solo pruebas de lectura (@smoke)
pnpm report         # abre el reporte HTML
```

| Script | Uso |
|--------|-----|
| `pnpm test` | Toda la suite |
| `pnpm test:smoke` | Solo `@smoke` |
| `pnpm test:ui` | Modo interactivo de Playwright |
| `pnpm test:headed` | Con el navegador visible |
| `pnpm report` | Reporte HTML de la última ejecución |
| `pnpm typecheck` | Verificación de tipos |

## Ambientes

Sin configuración, la suite usa el **ambiente local**: Playwright levanta la aplicación en WSL antes de las pruebas y la detiene al terminar.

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
| `local/cnsv-kiosco` | Binario de Linux de la aplicación |
| `local/database.db` | Base plantilla con usuarios de prueba |

`scripts/start-app.sh` copia la plantilla a `.run/` y levanta la aplicación en `http://127.0.0.1:3299` sobre esa copia. La plantilla nunca se modifica, así que **cada ejecución empieza con datos limpios**.

## Arquitectura

```text
playwright-e2e-cnsv-kiosco/
├── src/
│   ├── api/            # KioskApi: cliente HTTP con sesión y CSRF
│   ├── pages/          # Page Objects: localizadores y acciones por pantalla
│   ├── fixtures/       # Fixtures: loginPage, signIn(rol), api(rol), student
│   └── data/           # Usuarios por ambiente, sectores y productos
├── tests/
│   ├── ui/             # Specs de interfaz (Edge escritorio y celular)
│   └── api/            # Specs HTTP (sin navegador)
├── scripts/
│   └── start-app.sh    # Ambiente local en WSL
├── local/              # Binario y base plantilla (fuera de git)
└── playwright.config.ts
```

| Decisión | Por qué |
|----------|---------|
| Page Object Model | Si cambia una pantalla, se corrige en un solo lugar |
| Localizadores por rol y etiqueta (`getByRole`, `getByLabel`) | Prueban lo que ve el usuario y resisten cambios de estilos |
| Fixture `signIn(role)` | Los tests declaran con qué rol empiezan, sin repetir el login |
| Datos propios por test (fixture `student`) | Cada test crea por API un estudiante con nombre único: no depende de datos previos y corre en paralelo sin cruzarse |
| *Arrange* por API, *act* y *assert* por UI | Preparar datos por HTTP tarda milisegundos; la UI se reserva para lo que se quiere probar |
| Localizadores exactos | "Chaufa" no debe coincidir con "Chaufa especial": el modo estricto de Playwright lo detecta |
| Proyecto `api` separado | Las reglas del servidor no dependen del dispositivo: corren una sola vez |
| Etiqueta `@smoke` | Separa lo seguro para cualquier ambiente de lo que modifica datos |
| Base nueva por ejecución | Resultados deterministas, sin depender de corridas anteriores |
| Traces y capturas solo al fallar | Diagnóstico completo sin inflar los resultados |
