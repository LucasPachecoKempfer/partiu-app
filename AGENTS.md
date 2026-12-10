<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Regras do Partiu

- Nomes de pastas, arquivos e identificadores em português (exceto o que o Next.js exige, como `app/` e `proxy.ts`).
- O navegador nunca grava direto no banco. Toda gravação com conta usa `acaoProtegida` (`src/servidor/acoes/protegida.ts`).
- Nunca crie variável `NEXT_PUBLIC_` com segredo. Nunca use `dangerouslySetInnerHTML`.
- O dono de um dado vem da sessão, nunca do corpo do pedido. Esquemas Zod de entrada são `.strict()`.
- Tabela nova = RLS ligada + políticas + teste em `testes/seguranca`.
- Rode `npm run lint`, `npm run typecheck` e `npm test` antes de commitar.
