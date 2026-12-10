import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { parseEnv } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(SCRIPT_DIR, "..");
const BACKEND_DIR = path.join(ROOT_DIR, "apps", "backend-service");
const PUBLIC_PORT = 3000;
const PMS_PORT = 3001;
const BOOKING_PORT = 3333;
const BACKEND_PORT = 3334;
const READINESS_TIMEOUT_MS = readPositiveInteger(
  process.env.HOTEL_DEV_READINESS_TIMEOUT_MS,
  90_000,
  "HOTEL_DEV_READINESS_TIMEOUT_MS",
);
const SHUTDOWN_GRACE_MS = 3_000;
const EXPECTED_SUPABASE_KEY_PLACEHOLDER =
  "obtenha-com-pnpm-exec-supabase-status";

/**
 * O link de pré-chegada abre o site público, que conversa com o booking engine; por isso os
 * quatro serviços sobem juntos.
 */
export const DEV_SERVICES = [
  { name: "site público", port: PUBLIC_PORT, readiness: "/" },
  { name: "PMS", port: PMS_PORT, readiness: "/login" },
  { name: "booking engine", port: BOOKING_PORT, readiness: "/health" },
  { name: "backend", port: BACKEND_PORT, readiness: "/health" },
];

const services = [];
let activeProcess;
let activeProcessExited;
let shutdownPromise;
let shutdownRequested = false;

function readPositiveInteger(value, fallback, name) {
  if (value === undefined) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} deve ser um inteiro positivo.`);
  }

  return parsed;
}

function readEnvFile(directory, filename) {
  const envPath = path.join(directory, filename);
  if (!existsSync(envPath)) {
    return {};
  }

  try {
    return parseEnv(readFileSync(envPath, "utf8"));
  } catch {
    const relative = path.relative(ROOT_DIR, envPath).split(path.sep).join("/");
    throw new Error(
      `Não foi possível interpretar ${relative}. ` +
        "Corrija a sintaxe do arquivo; o conteúdo não foi exibido para proteger secrets.",
    );
  }
}

/** Mesma precedência do backend: .env, depois o ambiente do processo, depois .env.local. */
export function resolveBackendConfiguration(
  directory = BACKEND_DIR,
  environment = process.env,
) {
  return {
    ...readEnvFile(directory, ".env"),
    ...environment,
    ...readEnvFile(directory, ".env.local"),
  };
}

export function backendConfigurationErrors(configured) {
  const errors = [];

  if (!configured.SUPABASE_URL) {
    errors.push("SUPABASE_URL está ausente");
  } else {
    try {
      const url = new URL(configured.SUPABASE_URL);
      if (!new Set(["http:", "https:"]).has(url.protocol)) {
        errors.push("SUPABASE_URL deve usar http ou https");
      }
    } catch {
      errors.push("SUPABASE_URL não é uma URL válida");
    }
  }

  const supabaseKey =
    configured.SUPABASE_SECRET_KEY ?? configured.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseKey || supabaseKey === EXPECTED_SUPABASE_KEY_PLACEHOLDER) {
    errors.push(
      "SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY) está ausente",
    );
  }

  if (!configured.AUTH_SESSION_SECRET) {
    errors.push("AUTH_SESSION_SECRET está ausente");
  } else if (configured.AUTH_SESSION_SECRET.length < 32) {
    errors.push("AUTH_SESSION_SECRET deve ter pelo menos 32 caracteres");
  }

  if (configured.PORT === undefined) {
    errors.push("PORT está ausente e deve ser 3334");
  } else if (configured.PORT !== String(BACKEND_PORT)) {
    errors.push("PORT deve ser exatamente 3334");
  }

  return errors;
}

/**
 * O booking engine não carrega arquivos .env. Ele recebe o Supabase já validado do backend,
 * para que os dois leiam o mesmo banco, e a porta fixa que o site público espera.
 */
export function bookingEngineEnvironment(
  backendConfigured,
  environment = process.env,
) {
  return {
    ...environment,
    PORT: String(BOOKING_PORT),
    SUPABASE_URL: backendConfigured.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY:
      backendConfigured.SUPABASE_SECRET_KEY ??
      backendConfigured.SUPABASE_SERVICE_ROLE_KEY,
  };
}

function validateBackendEnvironment() {
  const configured = resolveBackendConfiguration();
  const errors = backendConfigurationErrors(configured);

  if (errors.length > 0) {
    throw new Error(
      `Configuração inválida do backend:\n- ${errors.join("\n- ")}\n` +
        "Correção: copie apps/backend-service/.env.example para .env.local e " +
        "preencha somente credenciais adequadas ao ambiente. Nenhum valor foi exibido.",
    );
  }

  return configured;
}

function checkAddress(port, host) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();

    server.once("error", (error) => {
      if (
        host === "::1" &&
        new Set(["EAFNOSUPPORT", "EADDRNOTAVAIL"]).has(error.code)
      ) {
        resolve();
        return;
      }

      reject(error);
    });
    server.listen(
      { host, port, exclusive: true, ipv6Only: host === "::1" },
      () => {
        server.close((error) => (error ? reject(error) : resolve()));
      },
    );
  });
}

async function validatePorts() {
  for (const { port, name: service } of DEV_SERVICES) {
    for (const host of ["127.0.0.1", "::1"]) {
      try {
        await checkAddress(port, host);
      } catch (error) {
        if (error.code === "EADDRINUSE") {
          throw new Error(
            `A porta ${port} (${service}) já está ocupada em ${host}. ` +
              "Encerre o processo que a utiliza e execute pnpm dev:pms-backend novamente.",
          );
        }

        throw new Error(
          `Não foi possível validar a porta ${port} (${service}) em ${host}: ${error.message}`,
        );
      }
    }
  }
}

function getPnpmCommand(args) {
  if (process.env.npm_execpath) {
    return {
      command: process.execPath,
      args: [process.env.npm_execpath, ...args],
    };
  }

  return {
    command: process.platform === "win32" ? "pnpm.cmd" : "pnpm",
    args,
  };
}

function spawnPnpm(args, options = {}) {
  const invocation = getPnpmCommand(args);
  return spawn(invocation.command, invocation.args, {
    cwd: ROOT_DIR,
    env: process.env,
    stdio: "inherit",
    windowsHide: true,
    ...options,
  });
}

function waitForExit(child) {
  return new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => resolve({ code, signal }));
  });
}

async function buildShared() {
  console.log("Preparando @hotel/shared...");
  activeProcess = spawnPnpm(["--filter", "@hotel/shared", "run", "build"], {
    detached: process.platform !== "win32",
  });
  activeProcessExited = waitForExit(activeProcess);
  const result = await activeProcessExited;
  activeProcess = undefined;
  activeProcessExited = undefined;

  if (shutdownRequested) {
    return false;
  }

  if (result.code !== 0) {
    throw new Error(
      "A compilação inicial de @hotel/shared falhou. Corrija os erros acima antes de iniciar os serviços.",
    );
  }

  return true;
}

async function probe(url, deadline) {
  let lastError = "sem resposta";

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(2_000),
      });
      if (response.status === 200) {
        return;
      }
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error.message;
    }

    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  throw new Error(`Timeout aguardando ${url} (${lastError}).`);
}

function trackService(child) {
  const service = { child, exited: waitForExit(child) };
  services.push(service);
  return service;
}

function startServices(backendConfigured) {
  console.log("Iniciando site público, PMS, booking engine e backend...");
  const detached = process.platform !== "win32";
  trackService(
    spawnPnpm(
      [
        "--parallel",
        "--filter",
        "@hotel/public",
        "--filter",
        "@hotel/pms",
        "--filter",
        "@hotel/backend-service",
        "run",
        "dev",
      ],
      { detached },
    ),
  );
  trackService(
    spawnPnpm(["--filter", "@hotel/booking-engine-service", "run", "dev"], {
      detached,
      env: bookingEngineEnvironment(backendConfigured),
    }),
  );
}

function firstExit() {
  return Promise.race(services.map((service) => service.exited));
}

function describeExit(result) {
  return result.signal
    ? `sinal ${result.signal}`
    : `código ${result.code ?? "desconhecido"}`;
}

async function waitForServices() {
  const deadline = Date.now() + READINESS_TIMEOUT_MS;
  const readiness = Promise.all(
    DEV_SERVICES.map(({ port, readiness: route }) =>
      probe(`http://127.0.0.1:${port}${route}`, deadline),
    ),
  ).then(() => ({ ready: true }));
  const exited = firstExit().then((result) => ({ ready: false, result }));
  const outcome = await Promise.race([readiness, exited]);

  if (!outcome.ready) {
    throw new Error(
      `O processo de desenvolvimento encerrou antes do readiness (${describeExit(outcome.result)}).`,
    );
  }
}

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function isProcessGroupAlive(pid) {
  try {
    process.kill(-pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function terminateServices() {
  const running =
    services.length > 0
      ? services
      : [{ child: activeProcess, exited: activeProcessExited }];
  await Promise.all(running.map(terminateProcess));
}

async function terminateProcess({ child, exited }) {
  if (!child?.pid) {
    return;
  }

  if (process.platform === "win32") {
    if (!isProcessAlive(child.pid)) {
      return;
    }
    const result = spawnSync(
      "taskkill",
      ["/PID", String(child.pid), "/T", "/F"],
      {
        stdio: "ignore",
        windowsHide: true,
      },
    );
    if (result.status !== 0 && isProcessAlive(child.pid)) {
      throw new Error(
        `taskkill não conseguiu encerrar a árvore do PID ${child.pid}.`,
      );
    }
    await exited?.catch(() => undefined);
    return;
  }

  if (!isProcessGroupAlive(child.pid)) {
    return;
  }

  try {
    process.kill(-child.pid, "SIGTERM");
  } catch (error) {
    if (error.code !== "ESRCH") {
      throw error;
    }
    return;
  }

  await Promise.race([
    exited?.catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, SHUTDOWN_GRACE_MS)),
  ]);

  if (isProcessGroupAlive(child.pid)) {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch (error) {
      if (error.code !== "ESRCH") {
        throw error;
      }
    }
    await exited?.catch(() => undefined);
  }
}

function shutdown() {
  if (!shutdownPromise) {
    shutdownPromise = terminateServices();
  }
  return shutdownPromise;
}

async function handleSignal(signal) {
  shutdownRequested = true;
  console.log(`\n${signal} recebido. Encerrando os serviços...`);
  try {
    await shutdown();
    console.log(`Serviços encerrados; portas ${portList()} liberadas.`);
    process.exit(0);
  } catch (error) {
    console.error(`Falha ao encerrar os serviços: ${error.message}`);
    process.exit(1);
  }
}

function portList() {
  const ports = DEV_SERVICES.map(({ port }) => String(port));
  return `${ports.slice(0, -1).join(", ")} e ${ports.at(-1)}`;
}

async function main() {
  const backendConfigured = validateBackendEnvironment();
  await validatePorts();
  if (!(await buildShared())) {
    await shutdownPromise;
    return;
  }
  startServices(backendConfigured);
  await waitForServices();

  console.log("\nServiços prontos:");
  for (const { name, port, readiness } of DEV_SERVICES) {
    console.log(`- ${name}: http://localhost:${port}${readiness}`);
  }
  console.log("Pressione Ctrl+C uma vez para encerrar todos os serviços.");

  const result = await firstExit();
  if (!shutdownRequested) {
    throw new Error(
      `O processo de desenvolvimento encerrou inesperadamente (${describeExit(result)}).`,
    );
  }
}

async function run() {
  process.once("SIGINT", () => void handleSignal("SIGINT"));
  process.once("SIGTERM", () => void handleSignal("SIGTERM"));

  try {
    await main();
  } catch (error) {
    try {
      await shutdown();
    } catch (shutdownError) {
      console.error(
        `Falha adicional durante a limpeza: ${shutdownError.message}`,
      );
    }
    if (!shutdownRequested) {
      console.error(`\nErro: ${error.message}`);
      process.exitCode = 1;
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  await run();
}
