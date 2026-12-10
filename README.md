# Partiu

Planejador de férias: cada dia dividido em Manhã, Tarde e Noite.

Stack: Next.js 16 (App Router) + TypeScript + Tailwind 4, Supabase (Postgres + Auth), Redis (Upstash) para o limite de pedidos, Vercel em produção. Docker só no ambiente local e no CI.

Documentos de referência em [docs/](docs/LEIAME.md): plano do MVP, modelo de dados, arquitetura com diagramas, telas que faltam e o protótipo de telas.

## Rodar no seu computador

Precisa de Node 22 e Docker Desktop.

```bash
npm install
cp .env.example .env.local      # preencha depois do passo seguinte

npx supabase start              # sobe Postgres e Auth em containers e mostra as chaves
                                 # copie "Publishable" para SUPABASE_PUBLISHABLE_KEY
                                 # e "Secret" para SUPABASE_SECRET_KEY no .env.local

docker compose up redis redis-http -d   # Redis local do limite de pedidos
npm run dev                              # http://localhost:3000
```

Ou tudo em container: `docker compose up` (depois do `npx supabase start`).

O guia visual (prancha 01 do protótipo) fica em http://localhost:3000/guia-visual.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run lint` | ESLint |
| `npm run typecheck` | Tipos do TypeScript |
| `npm test` | Testes de unidade (Vitest) |
| `npm run test:seguranca` | Testes de acesso entre usuários e de limite de pedidos, contra o Supabase e o Redis locais |
| `npm run db:resetar` | Recria o banco local a partir de `supabase/migrations` |

## Pastas

```
src/
  app/            rotas do Next.js
  componentes/    botões, etiquetas, cartão de turno, gaveta, aviso com Desfazer, navbar
  estilos/        tokens do guia visual (cores, fontes, Aa 100/115/130%)
  dominio/        regras puras: turnos, valores fixos (depois: encaixe, estados, ritmo)
  esquemas/       esquemas Zod usados no navegador e no servidor
  repositorio/    interface única que as telas usam (local = IndexedDB, remoto = servidor)
  servidor/       só roda no servidor (server-only): Supabase, Redis, segurança, ações
  proxy.ts        CSP com nonce e renovação da sessão (o antigo middleware.ts no Next 16)
supabase/
  migrations/     tabelas, enums, índices e políticas RLS
docs/             plano, modelo de dados, arquitetura, telas e protótipo
testes/
  unidade/        Vitest
  seguranca/      tenta ler e alterar dados de outra pessoa; tem que falhar
```

## Segurança desde a etapa 0

- **Segredos**: `.env*` fora do Git (só `.env.example` entra), fora da imagem Docker (`.dockerignore`) e varredura com Gitleaks no CI. Em produção, variáveis no painel da Vercel.
- **Navegador nunca grava no banco**: nenhuma variável `NEXT_PUBLIC_`; tudo passa por ações de servidor.
- **Ações de servidor** seguem o molde `src/servidor/acoes/protegida.ts`: origem → sessão → limite de pedidos → Zod → posse → banco com RLS.
- **XSS**: React escapa texto, HTML cru é proibido, CSP com nonce por pedido em `src/proxy.ts`.
- **CSRF**: ações só por POST, Next.js confere Origin, `exigirMesmaOrigem()` confere contra `SITE_URL`, cookies SameSite=Lax.
- **IDOR e escalada**: dono vem da sessão, nunca do corpo; esquemas `.strict()` recusam campos a mais; RLS `dono_id = auth.uid()` em todas as tabelas; testes em `testes/seguranca`.
- **Força bruta**: limite de pedidos no Redis + limite por IP e CAPTCHA do Supabase Auth. Sem bloqueio de conta.
- **DoS**: limite de pedidos e de tamanho do corpo (1 MB) nas ações; firewall da Vercel.
- **TLS**: HSTS e `upgrade-insecure-requests`; Supabase com TLS em trânsito e AES-256 em repouso.
- **Senhas**: só no Supabase Auth (bcrypt com sal), mínimo de 10 caracteres com letras e números.
- **Dependências**: Dependabot semanal e `npm audit` no CI.

## Publicar na Vercel

1. Importe o repositório na Vercel (detecta Next.js sozinha).
2. Cadastre `SITE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. Não cadastre `SUPABASE_SECRET_KEY`.
3. No GitHub, proteja a branch `main` exigindo o CI verde antes do merge.
