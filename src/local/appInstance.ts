import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

export type AppInstance = {
  url: string;
  log: () => string;
  /** Detiene la instancia y espera a que deje de responder. */
  stop: () => Promise<void>;
  /** Ejecuta SQL sobre la base de esta instancia (sqlite3 de WSL). Solo para preparar casos. */
  sql: (statement: string) => void;
};

const responds = async (url: string): Promise<boolean> => {
  try {
    return (await fetch(`${url}/health`)).ok;
  } catch {
    return false;
  }
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Levanta en WSL una instancia extra de la app local (base limpia, en `.run/<nombre>/`)
 * con variables de entorno propias, por ejemplo otra zona horaria. Solo ambiente local.
 * Volver a levantarla con el mismo nombre la reinicia sobre una base limpia.
 */
export async function startAppInstance(name: string, port: number, env: Record<string, string> = {}): Promise<AppInstance> {
  const runDir = `.run/${name}`;
  const vars = Object.entries({ ...env, E2E_RUN_DIR: runDir, E2E_APP_PORT: String(port) }).map(([k, v]) => `${k}=${v}`);
  spawn("wsl", ["-e", "env", ...vars, "bash", "scripts/start-app.sh"], { stdio: "ignore", detached: true }).unref();

  const url = `http://127.0.0.1:${port}`;
  const kill = () => {
    const pidFile = `${runDir}/app.pid`;
    if (existsSync(pidFile)) execFileSync("wsl", ["-e", "kill", readFileSync(pidFile, "utf8").trim()]);
  };
  const stop = async () => {
    kill();
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline && (await responds(url))) await sleep(100);
  };
  const sql = (statement: string) => {
    execFileSync("wsl", ["-e", "sqlite3", `${runDir}/database.db`, statement]);
  };
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await responds(url)) return { url, stop, sql, log: () => readFileSync(`${runDir}/app.log`, "utf8") };
    await sleep(250);
  }
  kill();
  throw new Error(`la instancia ${name} no respondió en ${url}/health`);
}
