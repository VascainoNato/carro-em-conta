import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const proibir = (...regras) => ({
  "no-restricted-imports": ["error", { patterns: regras.map(([group, message]) => ({ group: [group], message })) }],
});
const SERVICES = ["**/services/**", "Só os hooks chamam services."];
const HTTP = ["**/lib/http", "Só os services e hooks tratam de pedidos."];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/components/**"], ignores: ["**/*.test.tsx"],
    rules: proibir(SERVICES, HTTP, ["@tanstack/*", "Um componente lê os dados da API por um hook."]),
  },
  { files: ["src/app/**"], ignores: ["src/app/providers.tsx"], rules: proibir(SERVICES, HTTP) },
  globalIgnores([".next/**", ".next-e2e/**", "test-results/**", "out/**", "build/**", "coverage/**", "next-env.d.ts"]),
]);
