import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

export type AppInstance = { url: string; log: () => string; stop: () => void };

/**
 * Levanta en WSL una instancia extra de la app local (base limpia, en `.run/<nombre>/`)
 * con variables de entorno propias, por ejemplo otra zona horaria. Solo ambiente local.
 */
export async function startAppInstance(name: string, port: number, env: Record<string, string>): Promise<AppInstance> {
  const runDir = `.run/${name}`;
  const vars = Object.entries({ ...env, E2E_RUN_DIR: runDir, E2E_APP_PORT: String(port) }).map(([k, v]) => `${k}=${v}`);
  spawn("wsl", ["-e", "env", ...vars, "bash", "scripts/start-app.sh"], { stdio: "ignore", detached: true }).unref();

  const url = `http://127.0.0.1:${port}`;
  const stop = () => {
    const pidFile = `${runDir}/app.pid`;
    if (existsSync(pidFile)) execFileSync("wsl", ["-e", "kill", readFileSync(pidFile, "utf8").trim()]);
  };
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${url}/health`)).ok) {
        return { url, stop, log: () => readFileSync(`${runDir}/app.log`, "utf8") };
      }
    } catch {
      // Todavía no escucha.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  stop();
  throw new Error(`la instancia ${name} no respondió en ${url}/health`);
}
