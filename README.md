# Partiu

[![CI](https://github.com/LucasPachecoKempfer/partiu-app/actions/workflows/ci.yml/badge.svg)](https://github.com/LucasPachecoKempfer/partiu-app/actions/workflows/ci.yml)

Planejador de férias que divide cada dia em três turnos fixos (**Manhã**, **Tarde** e **Noite**) para a pessoa encaixar os programas sem lotar a viagem.

![Início do Partiu: os três turnos de hoje, o painel do assistente e as sugestões para você](docs/imagens/inicio.png)

> **Em desenvolvimento.** O MVP (etapa 1) roda inteiro no navegador, sem conta: o plano fica salvo no próprio aparelho (IndexedDB). As contas (etapa 2) estão em andamento: com conta, o plano já fica salvo no banco. Assistente com IA e catálogo de destinos vêm nas próximas etapas ([roteiro](#roteiro)).

## Sumário

- [Como funciona](#como-funciona)
- [O que já funciona](#o-que-já-funciona)
- [Telas](#telas)
- [Tecnologias](#tecnologias)
- [Rodar no seu computador](#rodar-no-seu-computador)
- [Comandos](#comandos)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Segurança](#segurança)
- [Roteiro](#roteiro)
- [Como contribuir](#como-contribuir)
- [Documentação](#documentação)

## Como funciona

| Conceito | Regra |
| --- | --- |
| **Turnos** | Manhã das 8h às 12h, Tarde das 13h às 18h, Noite das 19h em diante. O turno de agora fica em destaque, no fuso da viagem. |
| **Ritmo** | Quantos turnos ocupar por dia: Tranquilo (1), Equilibrado (2) ou Intenso (3). |
| **Duração** | Rapidinho (um terço do turno), o turno todo ou o dia todo (ocupa os três turnos). |
| **O Partiu encaixa** | Escolhe o primeiro turno livre que respeita o ritmo, preferindo o turno que combina com a categoria. Só propõe: nada é gravado antes de Salvar. |
| **Se der tempo** | Lista de programas sem dia. Quando sobra um turno livre, eles voltam como sugestão. |
| **Ficou para trás** | O que estava planejado e não foi marcado como feito até as 4h do dia seguinte. Dá para remarcar com um toque. |

## O que já funciona

- **Férias:** destino, datas de ida e volta (até 366 dias), quem vai, ritmo, gostos e turnos já ocupados.
- **Cronograma da semana:** tira de segunda a domingo, os três turnos do dia escolhido, marcar como feita, progresso do dia e os dias que já passaram apagados.
- **Mês aberto:** dois meses lado a lado com as férias em faixa e a semana aberta contornada. Ele anda livre de 2000 a 2100.
- **Nova atividade:** gaveta com três jeitos de marcar: no dia e turno escolhidos, onde o Partiu encaixar ou no Se der tempo, com turno preferido. Avisa quando o turno está ocupado, cheio ou acima do ritmo.
- **Repetir todo dia:** uma cópia em cada dia até a volta, no mesmo turno. Antes de salvar, a gaveta diz em quais dias o turno já está tomado. Ao apagar uma cópia, dá para tirar só ela ou ela e as próximas.
- **Início:** saudação, "Dia 5 de 16 das férias", os turnos de hoje e as **Sugestões para você**, que tiram itens do Ficou para trás e do Se der tempo e já mostram o turno livre onde cada um entra.
- **Apagar:** pede confirmação antes. Depois, um aviso com **Desfazer** traz a atividade de volta.
- **Renomear:** o lápis ao lado da atividade troca o nome, com **Desfazer**. Numa cópia de Repetir todo dia, dá para mudar também as próximas.
- **Conta:** entrar com e-mail e senha ou com o Google. Com conta, o plano fica salvo no banco e abre em qualquer computador; sem conta, continua só no navegador. Ao entrar, o plano feito sem conta vai para a conta; se ela já tinha outro, o Partiu pergunta qual ver.
- **Erros com saída:** se o plano não abre (janela anônima, outra aba segurando o banco, versão antiga da página), a tela diz o motivo e oferece Recarregar. Um endereço que não existe mostra uma página 404 com o caminho de volta.
- **Acessibilidade:** botão **Aa** para aumentar o texto (100, 115 e 130%), navegação por teclado e leitor de tela.
- **Responsivo:** desenhado para 1440 px. Abaixo disso o layout se reorganiza até o celular; em telas grandes ele cresce até 1,25x.

## Telas

| Cronograma da semana | Nova atividade com "O Partiu encaixa" |
| --- | --- |
| ![Cronograma com a tira da semana, os turnos de hoje, o Ficou para trás e a lista Se der tempo](docs/imagens/cronograma.png) | ![Gaveta Nova atividade mostrando onde a atividade vai entrar antes de salvar](docs/imagens/nova-atividade.png) |

O visual segue um protótipo de 12 pranchas em 1440x1024 ([docs/prototipo](docs/prototipo/LEIAME.md)). O guia visual roda em `/guia-visual`.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Interface | [Next.js 16](https://nextjs.org) (App Router), React 19, TypeScript e [Tailwind CSS 4](https://tailwindcss.com) |
| Dados no MVP | IndexedDB no navegador, atrás de um repositório que depois troca para o servidor sem mexer nas telas |
| Validação | [Zod](https://zod.dev), com os mesmos esquemas no navegador e no servidor |
| Contas e banco (etapa 2) | [Supabase](https://supabase.com): Postgres com RLS e Auth |
| Limite de pedidos | Redis ([Upstash](https://upstash.com) em produção) |
| Testes | [Vitest](https://vitest.dev): testes de unidade e de segurança contra o Supabase local |
| Hospedagem | [Vercel](https://vercel.com). Docker só no ambiente local e no CI |

## Rodar no seu computador

**Requisitos:** Node 22 ou mais novo. Docker Desktop só é preciso para os testes de segurança e para as contas.

O MVP não depende de servidor nem de chave. Para abrir o app, bastam dois comandos:

```bash
npm install
npm run dev                     # http://localhost:3000
```

Para abrir no celular, conecte-o à mesma rede Wi-Fi e use o endereço "Network" que o `npm run dev` mostra (algo como `http://192.168.0.10:3000`). O `next.config.ts` libera os IPs `192.168.*.*`; se a sua rede usa outra faixa, acrescente-a em `allowedDevOrigins`.

Para rodar também o Supabase e o Redis locais (testes de segurança e, mais à frente, as contas):

```bash
cp .env.example .env.local
npx supabase start              # sobe Postgres e Auth em containers e mostra as chaves:
                                # "Publishable" vai em SUPABASE_PUBLISHABLE_KEY
                                # e "Secret" vai em SUPABASE_SECRET_KEY, no .env.local
docker compose up -d redis redis-http
npm run test:seguranca
```

Os comandos funcionam no bash e no PowerShell. Para rodar o app também em container, use `docker compose up`, depois do `npx supabase start`. Os e-mails de conta (confirmação e nova senha) não saem do computador: abra o Mailpit em http://127.0.0.1:54324. O CAPTCHA local usa as chaves de teste da Cloudflare, que sempre aprovam, mas o Supabase ainda consulta a Cloudflare: entrar e criar conta precisam de internet.

**Entrar com Google no ambiente local** (opcional; sem isso, o botão leva a um aviso de erro):

1. No [Google Cloud Console](https://console.cloud.google.com), crie um projeto. Em Google Auth Platform, configure o app como Externo e ponha o seu e-mail em Público-alvo > Usuários de teste.
2. Em Clientes, crie um cliente "Aplicativo da Web" com a origem `http://localhost:3000` e o redirecionamento `http://127.0.0.1:54321/auth/v1/callback` (o Supabase local, não o Next).
3. Copie `supabase/.env.example` para `supabase/.env.local`, cole o ID e a chave secreta do cliente e reinicie o Supabase (`npx supabase stop` e `npx supabase start`).

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento em http://localhost:3000 |
| `npm run build` e `npm start` | Monta e roda a versão de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | Tipos do TypeScript, com os tipos das rotas gerados pelo Next.js |
| `npm test` | Testes de unidade |
| `npm run test:seguranca` | Contra o Supabase e o Redis locais: tenta ler e alterar o plano de outra pessoa, injetar SQL e estourar o limite de pedidos (tudo tem que falhar), e roda no banco os mesmos testes do repositório do navegador. |
| `npm run db:iniciar` e `npm run db:parar` | Liga e desliga o Supabase local |
| `npm run db:resetar` | Recria o banco local a partir de `supabase/migrations` |

## Estrutura do projeto

Pastas, arquivos e nomes no código estão em português, menos o que o Next.js exige (`app/`, `proxy.ts`).

```
src/
  app/            rotas: Início (/), /cronograma, /ferias, /destinos e /guia-visual
  componentes/    peças da interface: botões, gaveta, aviso com Desfazer, navbar, confirmação
  dominio/        regras puras e testadas: turnos, datas, encaixe, ritmo, sugestões, mês
  esquemas/       esquemas Zod da viagem, da atividade e do turno ocupado
  ganchos/        hooks do React que abrem e gravam o plano
  repositorio/    a interface que as telas usam: local (IndexedDB) sem conta, remoto (ações de servidor) com conta
  servidor/       só roda no servidor: Supabase, Redis, ações protegidas, o plano no banco e segurança
  estilos/        tokens do guia visual: cores, fontes e escala do texto
  imagens/        fotos provisórias até o catálogo de destinos
  proxy.ts        CSP com nonce por pedido e renovação da sessão
supabase/
  migrations/     tabelas, índices, políticas RLS e as funções que gravam o plano
testes/
  unidade/        regras do domínio, esquemas, repositórios e formulários
  seguranca/      acesso entre usuários (RLS e funções do banco), injeção de SQL, repositório no banco e limite de pedidos
  apoio/          o contrato que os dois repositórios cumprem
docs/             plano, modelo de dados, arquitetura, telas que faltam e protótipo
```

As regras de negócio ficam em `src/dominio`, como funções puras que não importam nada de fora dessa pasta. Por isso dá para testá-las sem navegador e reaproveitá-las no servidor quando chegarem as contas.

## Segurança

O projeto nasceu com segurança desde a etapa 0, antes de existir qualquer dado no servidor:

- **O navegador nunca grava no banco.** Toda gravação passa por uma ação de servidor no molde de [`acaoProtegida`](src/servidor/acoes/protegida.ts): confere a origem, a sessão, o limite de pedidos, o Zod e a posse. Depois disso ainda vem o RLS do banco.
- **O dono do dado vem da sessão**, nunca do corpo do pedido. Os esquemas Zod de entrada são `.strict()` e recusam campos a mais.
- **RLS em todas as tabelas**, com testes que tentam ler e alterar dados de outra pessoa.
- **Injeção de SQL:** só consultas parametrizadas pelo cliente do Supabase. As funções do Postgres que gravam o plano não montam SQL com texto, e um teste confere isso em toda migração.
- **XSS e CSRF:** o React escapa texto e HTML cru é proibido; CSP com nonce por pedido; ações só por POST, com a origem conferida e cookies SameSite=Lax.
- **Força bruta e DoS:** limite de pedidos no Redis, mais o limite por IP e o CAPTCHA (Turnstile) do Supabase Auth; o corpo das ações vai até 1 MB.
- **Sessão:** cookies HttpOnly, Secure e SameSite=Lax, que nenhum script da página lê. Trocar a senha encerra as sessões dos outros aparelhos.
- **Registro de acesso:** entradas, falhas, cadastros, trocas de senha, saídas e limites estourados ficam 90 dias na tabela `registro_acesso`, que o app só consegue inserir.
- **Segredos:** `.env*` fica fora do Git e da imagem Docker. Nenhuma variável `NEXT_PUBLIC_`, e o CI faz varredura com Gitleaks.
- **Dependências:** Dependabot toda semana e `npm audit` no CI.

Os detalhes, com diagramas, estão em [docs/arquitetura.md](docs/arquitetura.md). A revisão pelo OWASP Top 10:2025, com os riscos aceitos, está em [docs/revisao-owasp.md](docs/revisao-owasp.md).

## Roteiro

| Etapa | O que entra | Situação |
| --- | --- | --- |
| 0. Fundação | Estrutura, guia visual, componentes base, segurança e CI | Feita |
| 1. MVP | Cronograma montado à mão, sem conta, salvo no navegador | Feita |
| 2. Contas | Entrar com e-mail e senha ou com o Google, plano no banco e migração do plano local com os mesmos ids | Em andamento |
| 3. Assistente | IA que sugere programas para os turnos livres; nada entra sem um toque | A fazer |
| 4. Destinos | Catálogo de lugares e rascunho automático das férias | A fazer |
| 5. Refinamentos | Voz, app de celular e modo escuro | A fazer |

O plano completo, com o que entra em cada etapa e as decisões em aberto, está em [docs/plano-mvp.md](docs/plano-mvp.md).

## Como contribuir

- A `main` é protegida. Cada mudança vai num branch novo, criado a partir da `main` atualizada, e entra por pull request com os três checks do CI verdes: lint, tipos, testes e build; testes de segurança; e varredura de segredos.
- Os pull requests entram com **Squash and merge**, e o título vira a mensagem do commit na `main`.
- Commits e títulos seguem o [Conventional Commits](https://www.conventionalcommits.org/pt-br/), em português: `feat(cronograma): mostra o mês aberto ao lado da semana`.
- Antes de abrir o pull request, rode `npm run lint`, `npm run typecheck` e `npm test`.
- Tabela nova no banco precisa de RLS, das políticas e de um teste em `testes/seguranca`.
- Função nova no Postgres roda como quem chama (security invoker), com `search_path` vazio e sem `EXECUTE`; o `testes/seguranca/funcoes-do-banco.test.ts` confere.

## Documentação

| Documento | O que tem |
| --- | --- |
| [plano-mvp.md](docs/plano-mvp.md) | Etapas, o que entra no MVP, segurança por etapa e decisões em aberto |
| [modelo-de-dados.md](docs/modelo-de-dados.md) | Entidades e as regras do encaixe, do Ficou para trás, do Se der tempo e da migração |
| [arquitetura.md](docs/arquitetura.md) | Diagramas de camadas, banco, login, criar atividade e migração |
| [revisao-owasp.md](docs/revisao-owasp.md) | Revisão de segurança da etapa 2: consertos, riscos aceitos e pendências |
| [telas-que-faltam.md](docs/telas-que-faltam.md) | Telas que ainda não estão no protótipo |
| [prototipo/](docs/prototipo/LEIAME.md) | Uma imagem por prancha do protótipo e o HTML original |

## Publicar na Vercel

1. Importe o repositório na Vercel, que detecta o Next.js sozinha.
2. Cadastre `SITE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `TURNSTILE_SITE_KEY`, `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. Não cadastre a `SUPABASE_SECRET_KEY`, que serve só para os testes. Sem as duas do Supabase, o site funciona só sem conta: Entrar e Criar conta não aparecem e o Início abre direto. Com elas, a primeira tela é Entrar, com a opção "Usar sem conta".
3. Aplique as migrações no projeto do Supabase de produção: `npx supabase link --project-ref <projeto>` e depois `npx supabase db push`. Uma delas liga o `pg_cron`, que apaga o registro de acesso com mais de 90 dias.
4. CAPTCHA, no painel da Cloudflare (conta grátis), em Turnstile > Add widget: nome "Partiu", o domínio do site (sem `localhost`) e o modo "Managed". A chave de site vai na `TURNSTILE_SITE_KEY` da Vercel; a chave secreta vai só no Supabase (passo 5). As de teste do `.env.example` e do `supabase/config.jsonc` aprovam qualquer um: não use em produção.
5. No painel do Supabase, em Authentication:
   - URL Configuration: Site URL igual ao `SITE_URL`.
   - Sign In / Providers > Email: confirmar o e-mail ligado, troca de senha segura ligada, senha de no mínimo 10 caracteres com letras e números (as mesmas regras do `supabase/config.jsonc`).
   - Attack Protection: ligue o CAPTCHA, escolha o Turnstile e cole a chave secreta da Cloudflare. A partir daí, Entrar, Criar conta e Esqueci minha senha sem o token são recusados.
   - Emails: os modelos "Confirm signup" e "Reset password" com o assunto e o texto de `supabase/templates/` (`confirmar-cadastro.html` e `nova-senha.html`). O link deles abre `/confirmar`, onde um botão confirma; com o modelo padrão do Supabase, o link não funciona.
   - Emails > SMTP: o Resend (passo 6). O envio padrão do Supabase só manda para quem é da equipe do projeto, e poucos por hora.
   - Sign In / Providers > Google: ligue e cole o ID e a chave de um cliente do Google Cloud só para produção, com o redirecionamento `https://<projeto>.supabase.co/auth/v1/callback` e a origem do site. Em URL Configuration > Redirect URLs, acrescente `<SITE_URL>/entrar/google/volta`. No Google Cloud, publique o app (sai do modo de teste) para qualquer pessoa conseguir entrar.
6. E-mail de produção pelo Resend (3.000 por mês no plano grátis). Ele exige um domínio próprio:
   - Em Domains > Add Domain, cadastre o domínio e copie os registros DNS que o Resend mostra (SPF e DKIM) para o painel de quem vende o domínio. Espere o Resend marcar o domínio como verificado.
   - Em API Keys, crie uma chave só com permissão de envio, restrita a esse domínio.
   - No SMTP do Supabase: servidor `smtp.resend.com`, porta `465`, usuário `resend`, senha igual à chave do Resend, remetente `nao-responda@<domínio>` com o nome "Partiu".
   - Em Authentication > Rate Limits, o limite de e-mails por hora pode subir depois do SMTP próprio.
7. No GitHub, proteja a `main` exigindo o CI verde antes do merge.
