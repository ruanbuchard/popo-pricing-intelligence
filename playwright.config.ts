import { defineConfig } from "@playwright/test";

/**
 * Testes de interface (Fase 05). Rodam contra a aplicação apontada para o
 * Supabase LOCAL com a carga de demonstração (scripts/carregar-demo-local.sh).
 * E2E_URL define o endereço; nunca aponte para homologação ou produção.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_URL ?? "http://127.0.0.1:3100",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "off",
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
});
