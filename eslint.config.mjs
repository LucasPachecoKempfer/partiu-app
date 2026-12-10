import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Regra do Lucas (CLAUDE.md): nomes por extenso, nada de uma letra só, nem em callbacks curtos.
    rules: {
      "id-length": ["error", { min: 2, properties: "never" }],
      // `const { ativa, ...resto } = viagem` é o jeito legível de copiar tudo menos alguns campos.
      "@typescript-eslint/no-unused-vars": ["warn", { ignoreRestSiblings: true }],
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
