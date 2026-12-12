import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // O motor financeiro e codigo puro (ADR 0002): sem banco, rede, tela nem
  // variaveis de ambiente. So pode importar decimal.js e arquivos do proprio modulo.
  {
    files: ["src/modules/pricing-engine/**/*.ts"],
    ignores: ["src/modules/pricing-engine/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!decimal\\.js$|\\./)",
              message: "O motor financeiro so pode importar decimal.js e arquivos do proprio modulo.",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "O motor financeiro nao acessa a rede." },
        { name: "process", message: "O motor financeiro nao le variaveis de ambiente." },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
