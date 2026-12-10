import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // O pacote server-only quebra fora do Next.js; nos testes ele vira um módulo vazio.
      "server-only": fileURLToPath(new URL("./testes/vazio.ts", import.meta.url)),
    },
  },
  test: {
    include: ["testes/unidade/**/*.test.ts", "testes/seguranca/**/*.test.ts"],
    environment: "node",
    // Lê o .env.local (fora do Git) para os testes de segurança acharem o Supabase e o Redis locais.
    env: loadEnv("development", process.cwd(), ""),
  },
});
