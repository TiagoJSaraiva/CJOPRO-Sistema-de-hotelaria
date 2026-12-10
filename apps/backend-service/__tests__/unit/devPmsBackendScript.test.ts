import { afterEach, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DEV_SERVICES,
  backendConfigurationErrors,
  bookingEngineEnvironment,
  resolveBackendConfiguration,
} from "../../../../scripts/dev-pms-backend.mjs";

const SECRET = "chave-local-sintetica";
const SESSION_SECRET = "s".repeat(32);
const VALID_BACKEND = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_SECRET_KEY: SECRET,
  AUTH_SESSION_SECRET: SESSION_SECRET,
  PORT: "3334",
};

const directories: string[] = [];

function serviceDirectory(files: Record<string, string>) {
  const directory = mkdtempSync(join(tmpdir(), "dev-pms-backend-"));
  directories.push(directory);
  for (const [name, contents] of Object.entries(files)) {
    writeFileSync(join(directory, name), contents);
  }
  return directory;
}

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("pnpm dev:pms-backend", () => {
  describe("configuração do backend", () => {
    it("aceita a configuração local completa", () => {
      expect(backendConfigurationErrors(VALID_BACKEND)).toEqual([]);
    });

    it("aceita SUPABASE_SERVICE_ROLE_KEY no lugar da chave secreta", () => {
      expect(
        backendConfigurationErrors({
          ...VALID_BACKEND,
          SUPABASE_SECRET_KEY: undefined,
          SUPABASE_SERVICE_ROLE_KEY: SECRET,
        }),
      ).toEqual([]);
    });

    it("lista todas as falhas sem exibir valores", () => {
      const errors = backendConfigurationErrors({
        SUPABASE_URL: "ftp://127.0.0.1:54321",
        SUPABASE_SECRET_KEY: "obtenha-com-pnpm-exec-supabase-status",
        AUTH_SESSION_SECRET: "curta",
        PORT: "3000",
      });
      expect(errors).toEqual([
        "SUPABASE_URL deve usar http ou https",
        "SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY) está ausente",
        "AUTH_SESSION_SECRET deve ter pelo menos 32 caracteres",
        "PORT deve ser exatamente 3334",
      ]);
      expect(errors.join(" ")).not.toContain("curta");
    });

    it("aponta campos ausentes e URL inválida", () => {
      expect(backendConfigurationErrors({})).toEqual([
        "SUPABASE_URL está ausente",
        "SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY) está ausente",
        "AUTH_SESSION_SECRET está ausente",
        "PORT está ausente e deve ser 3334",
      ]);
      expect(
        backendConfigurationErrors({ ...VALID_BACKEND, SUPABASE_URL: "nada" }),
      ).toEqual(["SUPABASE_URL não é uma URL válida"]);
    });

    it("lê .env, depois o processo, e deixa .env.local prevalecer", () => {
      const directory = serviceDirectory({
        ".env": "SUPABASE_URL=https://remoto.example\nPORT=3334\nA=arquivo\n",
        ".env.local": "SUPABASE_URL=http://127.0.0.1:54321\n",
      });
      const configured = resolveBackendConfiguration(directory, {
        A: "processo",
      });
      expect(configured).toMatchObject({
        SUPABASE_URL: "http://127.0.0.1:54321",
        PORT: "3334",
        A: "processo",
      });
    });

    it("trata arquivos ausentes como vazios", () => {
      expect(resolveBackendConfiguration(serviceDirectory({}), {})).toEqual({});
    });

    it("recusa arquivo ilegível sem mostrar seu conteúdo", () => {
      const directory = serviceDirectory({});
      // Um diretório no lugar do arquivo faz a leitura falhar.
      mkdirSync(join(directory, ".env"));
      expect(() => resolveBackendConfiguration(directory, {})).toThrow(
        /o conteúdo não foi exibido/,
      );
    });
  });

  describe("serviços iniciados", () => {
    it("sobe o site público e o booking engine junto com PMS e backend", () => {
      // O link de pré-chegada abre o site público (3000), que chama o booking engine (3333).
      expect(
        DEV_SERVICES.map(({ port, readiness }) => [port, readiness]),
      ).toEqual([
        [3000, "/"],
        [3001, "/login"],
        [3333, "/health"],
        [3334, "/health"],
      ]);
    });
  });

  describe("ambiente do booking engine", () => {
    it("usa o mesmo Supabase do backend e a porta 3333", () => {
      const environment = { PORT: "3334", ALLOWED_ORIGINS: "http://x" };
      expect(
        bookingEngineEnvironment(VALID_BACKEND, environment),
      ).toMatchObject({
        PORT: "3333",
        ALLOWED_ORIGINS: "http://x",
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_SERVICE_ROLE_KEY: SECRET,
      });
      expect(environment.PORT).toBe("3334");
    });

    it("aceita a chave do backend informada como service role", () => {
      expect(
        bookingEngineEnvironment(
          {
            ...VALID_BACKEND,
            SUPABASE_SECRET_KEY: undefined,
            SUPABASE_SERVICE_ROLE_KEY: "service-role-local",
          },
          {},
        ).SUPABASE_SERVICE_ROLE_KEY,
      ).toBe("service-role-local");
    });

    it("substitui um Supabase herdado do terminal pelo do backend", () => {
      expect(
        bookingEngineEnvironment(VALID_BACKEND, {
          SUPABASE_URL: "https://remoto.example",
          SUPABASE_SERVICE_ROLE_KEY: "outra",
        }),
      ).toMatchObject({
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_SERVICE_ROLE_KEY: SECRET,
      });
    });

    it("segue o .env.local do backend quando o .env aponta para o remoto", () => {
      const directory = serviceDirectory({
        ".env":
          "SUPABASE_URL=https://remoto.example\nSUPABASE_SECRET_KEY=remota\nPORT=3334\n",
        ".env.local": `SUPABASE_URL=http://127.0.0.1:54321\nSUPABASE_SECRET_KEY=${SECRET}\n`,
      });
      const backend = resolveBackendConfiguration(directory, {});
      expect(bookingEngineEnvironment(backend, {})).toMatchObject({
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_SERVICE_ROLE_KEY: SECRET,
      });
    });
  });
});
