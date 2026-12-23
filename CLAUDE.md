@AGENTS.md

# Partiu: contexto do projeto

Responda sempre em português. O dono do projeto é o Lucas.

## O que é

Partiu é um planejador de férias na web. Cada dia da viagem é dividido em três turnos fixos e a pessoa monta o cronograma encaixando atividades neles. O protótipo de telas (v4, 12 pranchas desktop 1440x1024) define o visual e os fluxos.

## Regras de trabalho

- **Os commits são do Lucas.** Não faça `git commit` nem `git push` sem ele pedir na hora. Prepare as mudanças e deixe para ele revisar e commitar.
- O Lucas usa Windows com PowerShell 5: não use `&&` nos comandos que sugerir. Um comando por linha, ou `;` com `if ($?) { ... }`.
- Antes de dizer que algo está pronto, rode `npm run lint`, `npm run typecheck` e `npm test`.
- Código limpo e legível vem primeiro: código é escrito para outras pessoas entenderem. Nomes por extenso (nada de `tx`, `res` ou `repo`; nome de uma letra nem em callback curto, e o ESLint cobra com `id-length`), funções curtas com nome que diz o que fazem, bloco longo quebrado em funções de apoio, comentário que explica o porquê. Antes de entregar, releia como quem nunca viu o projeto.

## Git: branches, pull requests e commits

- A `main` é protegida: nada entra direto. Cada trabalho num branch novo a partir da `main` atualizada (nome curto em português, ex.: `cronograma-semanal`), que entra por pull request com os três checks do CI verdes.
- Os pull requests entram com **Squash and merge**: cada um vira um commit só na `main`, com o título do pull request como mensagem.
- Padrão Conventional Commits, com o texto em português: `tipo(área): o que mudou`, em minúsculas, sem ponto final, no imperativo ou no presente ("centraliza as abas", não "centralizei"). A área é opcional.
- O título do pull request segue o mesmo padrão, porque vira o commit na `main`. Os commits dentro do branch também devem seguir, mas ali um deslize não tem problema.

| Tipo | Quando |
|---|---|
| `feat` | algo novo ou visível para quem usa, inclusive mudança visual |
| `fix` | conserto de bug |
| `docs` | só documentação (docs/, README, CLAUDE.md) |
| `ci` | GitHub Actions e Dependabot |
| `chore` | dependências e manutenção (o Dependabot usa `chore(deps)`) |
| `refactor` | muda o código sem mudar o comportamento |
| `test` | só testes |

Atenção: `style` neste padrão é formatação de código, não visual. Mudança de cor ou layout é `feat` (ou `fix`).

Exemplos: `feat(navbar): centraliza as abas como no protótipo`, `fix(proxy): libera estilos inline do Next em dev`, `ci: usa a CLI do Supabase do npm`.

## Decisões já tomadas pelo Lucas (não reabrir sem ele pedir)

- Stack: Next.js 16 (App Router) + TypeScript + Tailwind 4, Supabase (Postgres + Auth), Vercel em produção.
- Login pelo Supabase Auth (senha com bcrypt e sal). Nada nosso guarda senha, sessão ou token de redefinição.
- Entrar com Google além de e-mail e senha (decidido em 11/12/2026), pelo provedor Google do Supabase Auth: quem não quer criar mais um cadastro entra com a conta que já tem, e a senha fica com o Google. Etapa 2.
- "Repetir todo dia" com conflito (decidido em 11/12/2026): a cópia entra mesmo no dia em que o turno está ocupado ou o ritmo estoura, e a gaveta avisa antes de salvar quais dias são.
- A primeira tela é Entrar (decidido em 12/12/2026), como na prancha 02: sem sessão, o planejador leva a /entrar até a pessoa escolher "Usar sem conta", lembrado num cookie. Entrar na conta esquece essa escolha, e uma sessão que acaba sem a pessoa sair leva a Entrar com o aviso "Sua sessão terminou" (`src/servidor/escolha-de-entrada.ts`), em vez de abrir o plano vazio do navegador. Sem as variáveis do Supabase, o Início abre direto.
- Docker só no ambiente local e no CI (Supabase CLI + docker compose). Produção na Vercel, sem container.
- Limite de pedidos com contador em Redis (Upstash em produção; Redis local no docker compose).
- Sem bloqueio de conta por e-mail após falhas: contra força bruta valem o limite por IP e o CAPTCHA do Supabase, mais o nosso limite no Redis.
- CAPTCHA: o Turnstile, da Cloudflare (decidido em 13/12/2026), em Entrar, Criar conta, Esqueci minha senha e nos reenvios do link. A caixinha só aparece quando a Cloudflare pede (`src/app/(conta)/Captcha.tsx`) e quem confere o token é o Supabase Auth. Local e CI usam as chaves de teste da Cloudflare (`TURNSTILE_SITE_KEY` no `.env.example`, a secreta em `supabase/config.jsonc`).
- Registro de acesso numa tabela nossa (decidido em 13/12/2026): `registro_acesso` guarda entradas, falhas, cadastros, pedidos de nova senha, trocas de senha, saídas e limites estourados, com IP e navegador, por 90 dias. O servidor grava sem a chave secreta (`src/servidor/seguranca/registro-de-acesso.ts`); o banco só deixa inserir, e a pessoa lê só as próprias linhas, que vão no "Baixar meus dados" (decidido em 14/12/2026, sem nova security definer). Risco aceito: quem tiver a chave publicável consegue gravar linhas falsas.
- E-mail de produção pelo Resend (decidido em 13/12/2026), no SMTP do Supabase Auth, com um domínio próprio. Passo a passo no README.
- Apagar a conta por uma função do banco (decidido em 13/12/2026): `public.apagar_minha_conta()` é security definer, a única que o app chama e que passa por cima das permissões (as outras, `criar_perfil` e `eh_dono_da_viagem`, são o gatilho do cadastro e a checagem da RLS), porque o Supabase não deixa apagar o próprio usuário pela API e a chave secreta não vai para o app. Ela não recebe argumento e apaga só `auth.uid()`; o plano vai junto em cascata. Fica na página Perfil e conta (`/conta`, versão enxuta da tela 14), junto com Baixar meus dados (um arquivo JSON). Só apaga até 10 minutos depois de entrar (decidido em 14/12/2026): depois, "Entrar de novo" sai, leva para Entrar e volta para `/conta` (`src/servidor/entrada-recente.ts`, `src/servidor/volta-para-a-conta.ts`).
- Levar o plano do navegador para a conta pergunta antes (decidido em 14/12/2026): a caixa "Levar o plano deste navegador para a sua conta?" mostra o e-mail da conta, porque entrar por um link de e-mail abre a conta dona do link, que pode não ser a da pessoa. "Agora não" deixa o plano no navegador, e um aviso embaixo da navbar oferece levar depois (também quando a migração falha). A migração só acrescenta o que a conta ainda não tem: uma cópia velha nunca grava por cima.
- Pastas, arquivos e identificadores em português (exceto o que o Next.js exige, como `app/` e `proxy.ts`).
- MVP sem assistente de IA: cronograma montado à mão primeiro.
- Sem gasto com IA (decidido em 15/12/2026, de forma definitiva): o Lucas não paga nada de IA, nem com teto baixo. A etapa 3 virou destinos e assistente por regras, com os programas de um catálogo escrito pela equipe em arquivos do repositório (`docs/plano-etapa-3.md`). Exceção: o texto livre que as regras não entendem vai para o plano grátis do Groq (decidido em 15/12/2026), numa conta **sem cartão cadastrado** (assim não tem como cobrar), que só traduz a frase para os filtros dos botões e nunca inventa lugar. Vai só a frase e as opções válidas, com conta, até 5 por pessoa por dia e 90 por dia no site inteiro (decidido em 17/12/2026, quando o plano grátis caiu para uns 100 pedidos por dia), `GROQ_API_KEY` só no servidor e opcional. A conversa de verdade com IA fica para a etapa 4, e só se não custar nada para ele.
- Candidatos de destino novo só da Wikidata (decidido em 18/12/2026): `npm run catalogo:candidatos -- <cidade>` (`scripts/`) lista os lugares fora do repositório, e cada programa é conferido numa fonte e escrito com texto nosso (`docs/destino-novo.md`). Nada do OpenStreetMap: a ODbL conta extrações pequenas repetidas, uma por destino, como uma grande.
- Uma pessoa pode ter várias viagens, com uma ativa por vez (índice único parcial `(dono_id) where ativa`).
- Telas 15 a 18 entram (decidido em 23/12/2026): Minhas viagens, Detalhe de atividade, Compartilhar viagem e Boas-vindas (o Onboarding de `docs/telas-que-faltam.md`), no visual do resto do site. Compartilhar é só leitura: quem recebe vê o plano, sem editar.
- Política de privacidade antes de gente de verdade usar (decidido em 23/12/2026), com o cuidado da LGPD: dizer o que guardamos, por quanto tempo, com quem dividimos (Supabase, Vercel, Upstash, Resend, Cloudflare e o Groq, que guarda a frase do assistente nos EUA até 30 dias), como a pessoa baixa e apaga os dados, e quem responde por eles (falta o contato, com o Lucas).
- Destinos novos no catálogo, um pull request por destino (decidido em 23/12/2026), como em `docs/destino-novo.md`.
- Testes de tela com o Playwright podem entrar no CI (liberado em 23/12/2026; ainda não instalado, e hoje a conferência é à mão em cada PR).
- Desktop primeiro (decidido em 10/12/2026): as telas seguem o protótipo de 1440 px. O app de celular vem depois, provavelmente em React Native.
- Site responsivo (decidido em 11/12/2026): o protótipo vale a partir de 1280 px; abaixo disso o layout se reorganiza com os breakpoints do Tailwind (`sm` 640, `md` 768, `lg` 1024, `xl` 1280) sem rolagem horizontal. Margens da página na classe `largura-da-pagina` (20, 32 e 48 px). Até 1023 px o cronograma vira uma coluna só, com o resumo embaixo; abaixo de 640 px a navbar ganha uma segunda linha com as abas e a gaveta ocupa a tela inteira. Medidas novas: escreva a do protótipo e acrescente a versão menor só onde não cabe.
- Telas maiores que 1440 px (decidido em 11/12/2026): a página fica mais larga, até 1680 px (classe `max-w-pagina`), e tudo cresce devagar com `zoom` no body: 1,1x em 1920 px, 1,2x em 2400 px, até 1,25x (`src/app/globals.css`). Crescer na proporção cheia (até 1,5x) ficou grande demais. Escreva as medidas em px como no protótipo; o zoom cuida do resto.
- A página cabe na altura da janela (decidido em 11/12/2026): no desktop (a partir de 1024 px de largura), o zoom é o menor entre o da largura e altura/960 px, até 0,75x. Assim, a semana com um programa em cada turno e a gaveta Nova atividade aparecem inteiras sem rolar, até em notebook com escala de 125% no Windows (uns 730 px de altura). Coisa nova nessas telas não deve passar de 960 px de altura com zoom 1.
- Viagem de no máximo 366 dias contando a ida e a volta, com datas entre 2000 e 2100 (decidido em 10/12/2026). O app (`src/dominio/periodo.ts`) e o banco conferem o mesmo limite.
- Nomes de uma letra proibidos, inclusive em callbacks curtos: `(bloqueio) => bloqueio.id`, não `(b) => b.id` (decidido em 10/12/2026; regra `id-length` do ESLint).

## Etapas

0. Fundação (feita: esta estrutura). 1. MVP: cronograma à mão, sem conta, salvo no navegador (IndexedDB) (feita em 12/12/2026, com a revisão de fim de etapa). 2. Contas (Supabase, migração do plano local para a conta) (feita em 15/12/2026, com a revisão de fim de etapa). 3. Destinos e assistente por regras (catálogo, rascunho automático, sem IA) (feita em 22/12/2026, com a revisão de fim de etapa). 4. Assistente com IA, só sem custo para o Lucas. 5. Voz, celular, modo escuro.

## Conceitos do domínio

- **Turnos:** Manhã 8h às 12h, Tarde 13h às 18h, Noite 19h em diante. Horário digitado: até 11h59 é Manhã, 12h00 a 18h59 é Tarde, 19h00 em diante é Noite (`src/dominio/turnos.ts`). O turno de agora fica selecionado sozinho, no fuso da viagem.
- **Ritmo:** teto de turnos ocupados por dia. Tranquilo 1, Equilibrado 2, Intenso 3.
- **Duração:** rapidinho (1/3 do turno), turno todo, dia todo (ocupa os 3 turnos e não tem turno).
- **Categorias:** ao ar livre, cultura, comida e festa, descanso (bolinha colorida).
- **Se der tempo:** atividade sem data (e sem turno).
- **Ficou para trás:** atividade planejada cujo dia acabou sem ser marcada como feita (às 4h do dia seguinte, no fuso da viagem).
- **"O Partiu encaixa":** escolhe o primeiro turno livre que respeita o ritmo, preferindo o turno que combina com a categoria. Só propõe; nada é gravado antes de Salvar. Função pura em `src/dominio`.
- **Estados da atividade:** planejada, feita, ficou_para_tras, descartada. Apagar marca `apagado_em` (para o Desfazer).
- Ids são UUID gerados no aparelho, para o plano sem conta subir para a conta sem trocar ids. Gere com `novoId` (`src/dominio/ids.ts`): `crypto.randomUUID` não existe fora do HTTPS (o celular pelo IP da rede de casa), e o ESLint barra.

## Segurança por design (exigência do Lucas)

- O navegador nunca grava direto no banco. Toda gravação com conta é uma ação de servidor feita com `acaoProtegida` (`src/servidor/acoes/protegida.ts`): origem, sessão, limite de pedidos, Zod, posse, e depois RLS no banco.
- O dono vem sempre da sessão, nunca do corpo do pedido. Esquemas Zod de entrada são `.strict()`.
- RLS em todas as tabelas: `dono_id = auth.uid()`; atividade e turno_bloqueado checam o dono pela viagem. Tabela nova = RLS + políticas + teste em `testes/seguranca`.
- SQL só pelo cliente do Supabase (consultas parametrizadas). Nunca concatenar texto do usuário em SQL.
- Função nova no Postgres: security invoker (o padrão, para a RLS valer; as exceções, com o motivo, ficam na lista de `funcoes-do-banco.test.ts` e pedem conversa com o Lucas), `set search_path = ''` com nomes completos (`public.viagem`), nada de `EXECUTE` montando SQL com texto, e teste em `testes/seguranca` (`funcoes-do-banco.test.ts` confere as três regras em toda migração). As de apoio ficam no esquema `interno`, que a API não publica. As gravações do plano com conta são funções assim, que gravam tudo ou nada (`supabase/migrations/20261213000000_gravacoes_do_plano.sql`).
- XSS: React escapa texto; proibido `dangerouslySetInnerHTML`; CSP com nonce por pedido em `src/proxy.ts`. A CSP de produção barra estilo inline, e o `<Image>` do Next sempre escreve um `style` no HTML: num componente desenhado no servidor, use `getImageProps` num `<img>` com classes (`src/app/(conta)/layout.tsx`). Em `npm run dev` o estilo inline é liberado, então confira com `npm run build` e `npm start`.
- Cookies da sessão com HttpOnly, SameSite=Lax e, em produção, Secure (`src/servidor/cookies-da-sessao.ts`): o navegador nunca lê o token.
- CSRF: ações só por POST, origem conferida contra `SITE_URL`, cookies SameSite=Lax, nada muda por GET.
- DoS: limite de pedidos no Redis e corpo das ações limitado a 1 MB.
- Segredos: `.env*` fora do Git e da imagem Docker; só `.env.example` entra. Nenhuma variável `NEXT_PUBLIC_`. `SUPABASE_SECRET_KEY` só nos testes, nunca no app nem na Vercel.
- HTTPS com HSTS; Supabase com TLS em trânsito e AES-256 em repouso.

## Visual (guia visual, prancha 01)

Tokens em `src/estilos/tokens.css` e `src/app/globals.css`. Regra 60-30-10: areia `#F2EBE1` no fundo (cartões e navbar `#FCFAF7`, borda `#E2DACE`, chip `#EFE7DB`), mar `#1F6F6B` nos botões e no turno de agora, coral `#F06B4F` no destaque. Títulos em Bricolage Grotesque, texto em Plus Jakarta Sans. Tamanhos 15 a 42 px, multiplicados pelo botão Aa (100/115/130%). Classes de tamanho: `text-menor`, `text-corpo`, `text-corpo-grande` (19 px, programa nos turnos do Início), `text-titulo-cartao`, `text-titulo-secao`, `text-titulo-pagina`. Página de referência: `/guia-visual`.

Fundo: areia, decidido pelo Lucas em 10/12/2026 (o off-white `#F3F3F0` dos docs ficou para trás). Ícone e logo pretos (`#1F2A2E`), decidido pelo Lucas em 10/12/2026: o desenho está em `src/componentes/Logo.tsx` e `src/app/icon.svg`. Na conversa do assistente, o balão da pessoa é verde (`mar-claro`), e o botão + do rascunho fica ao lado do nome do turno, decididos pelo Lucas em 23/12/2026 (pode mudar). As duas escolhas batem com o "Em uso" da prancha 00, menos o fundo, que lá é off-white e aqui é areia.

## Comandos (PowerShell)

```powershell
npm install
npm run dev                 # http://localhost:3000
npm run lint
npm run typecheck
npm test                    # unidade
npx supabase start          # Supabase local em Docker; copie as chaves para .env.local
docker compose up -d redis redis-http
npm run test:seguranca      # RLS, funções do banco, injeção de SQL, limite de pedidos, registro de acesso, CAPTCHA e sessão, contra o Supabase e o Redis locais
npm run db:resetar          # recria o banco local a partir de supabase/migrations
```

## Documentos de referência (na pasta docs/)

Leia antes de implementar uma etapa. Comece por `docs/LEIAME.md`.

- `docs/plano-mvp.md`: etapas 0 a 5 e o que entra em cada uma. As etapas 0 a 3 estão feitas (a 3, destinos e assistente por regras, em `docs/plano-etapa-3.md`); a próxima é a 4, assistente com IA, só se não custar nada para o Lucas.
- `docs/modelo-de-dados.md`: entidades e as regras do encaixe, "Ficou para trás", "Se der tempo" e migração. O esquema real está em `supabase/migrations/` e vale mais que o doc.
- `docs/arquitetura.md`: diagramas Mermaid (camadas, ER, login, criar atividade, migração) e onde fica cada proteção no código.
- `docs/revisao-owasp.md`: revisão de segurança da etapa 2 (OWASP Top 10:2025), com os riscos aceitos e as pendências.
- `docs/telas-que-faltam.md`: telas 12 a 20, que não estão no protótipo.
- `docs/prototipo/`: uma imagem por prancha (00 a 11) em `pranchas/` e o HTML original. Ao construir uma tela, abra a imagem da prancha correspondente e siga o visual.

Os originais são Claude Docs no projeto do Lucas no claude.ai (o Claude do VS Code não abre esses links). Se docs/ e o código discordarem, o código e as decisões acima valem; avise o Lucas da diferença.

## Em aberto (perguntar ao Lucas antes de decidir)

Quem desenvolve e com quantas horas; como funciona o link de compartilhar (com conta ou público, e se dá para desligar); suposições do modelo v1 (uma viagem sem conta, rapidinho = 1/3 do turno, corte do "Ficou para trás" às 4h, encaixe não inventa horário).
