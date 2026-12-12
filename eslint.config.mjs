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
  {
    // crypto.randomUUID só existe em página segura (HTTPS ou localhost): aberto pelo IP da rede
    // de casa, para testar no celular, ele não existe e a tela quebra. O proxy roda no servidor.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/proxy.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          // crypto.randomUUID, window.crypto.randomUUID, globalThis.crypto.randomUUID...
          selector: "MemberExpression[property.name='randomUUID']:matches([object.name='crypto'], [object.property.name='crypto'])",
          message: "Use novoId (src/dominio/ids.ts), que funciona também fora do HTTPS.",
        },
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
