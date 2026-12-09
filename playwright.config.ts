import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Variables de ambiente opcionales (.env no se commitea; ver .env.example).
if (existsSync(".env")) process.loadEnvFile(".env");

const LOCAL_URL = "http://127.0.0.1:3299";
// Sin BASE_URL se prueba el ambiente local, que Playwright levanta en WSL.
const BASE_URL = process.env.BASE_URL ?? LOCAL_URL;
const isLocal = !process.env.BASE_URL;
// RECORD_VIDEO=1 records every browser test (demo footage); slowMo keeps actions readable.
const recordVideo = process.env.RECORD_VIDEO === "1";

export default defineConfig({
  testDir: "tests",
  // Local runs fail if the app logged an ERROR or a panic.
  globalTeardown: "./src/global-teardown.ts",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    channel: "msedge",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...(recordVideo && {
      video: { mode: "on", size: { width: 1280, height: 720 } },
      launchOptions: { slowMo: 300 },
    }),
  },
  projects: [
    // Reglas del servidor por HTTP: no dependen del navegador ni del dispositivo.
    { name: "api", testDir: "tests/api" },
    // Carga y memoria (pnpm test:perf); fuera de `pnpm test` por su duración.
    { name: "perf", testDir: "tests/perf" },
    // Las pruebas de ancho de celular (movil.spec.ts) solo corren en edge-mobile.
    { name: "edge-desktop", testDir: "tests/ui", testIgnore: "**/calidad/movil.spec.ts", use: devices["Desktop Edge"] },
    // La app se usa sobre todo desde el celular (PWA).
    { name: "edge-mobile", testDir: "tests/ui", use: devices["Pixel 7"] },
  ],
  webServer: isLocal
    ? {
        command: "wsl -e bash scripts/start-app.sh",
        url: `${LOCAL_URL}/health`,
        // Siempre una instancia nueva: reutilizar otra arrastraría datos viejos.
        reuseExistingServer: false,
        timeout: 60_000,
      }
    : undefined,
});
