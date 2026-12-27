import { defineConfig } from "@playwright/test";
import { API, PASTA, SITE } from "./e2e/apoio/ambiente";

/** Só para repetir testes sem esperar pelo build: usa os servidores que já estiverem nestas portas. */
const reuseExistingServer = process.env.E2E_REUTILIZAR === "sim";

/** Abre o site verdadeiro num browser, com o banco de QA, emails no Mailpit e ficheiros numa pasta temporária. Nunca usa os servidores de desenvolvimento. */
export default defineConfig({
  testDir: "e2e",
  globalTeardown: "./e2e/apoio/fim.ts",
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  // Um botão que não aparece falha em segundos, sem gastar o minuto todo do teste.
  use: { actionTimeout: 15_000, baseURL: SITE, channel: "chrome", locale: "pt-PT", timezoneId: "Europe/Lisbon", trace: "retain-on-failure", screenshot: "only-on-failure", contextOptions: { reducedMotion: "reduce" } },
  projects: [
    { name: "telemóvel", use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "computador", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    // "qa:e2e" recusa qualquer banco que não seja o de QA, e só depois a API arranca.
    { cwd: "../backend", reuseExistingServer, command: "npm run qa:e2e && npx tsx --env-file=.env.qa src/server.ts", url: `${API}/api/health`, env: { PORTA: new URL(API).port, SITE_URL: SITE, PASTA_CHAT: `${PASTA}/chat` } },
    { command: `npx next build && npx next start -p ${new URL(SITE).port}`, url: SITE, reuseExistingServer, timeout: 240_000, env: { API_URL: API, PASTA_BUILD: ".next-e2e", PASTA_FICHEIROS: `${PASTA}/site` } },
  ],
});
