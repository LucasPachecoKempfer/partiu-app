# Partiu

[![CI](https://github.com/LucasPachecoKempfer/partiu-app/actions/workflows/ci.yml/badge.svg)](https://github.com/LucasPachecoKempfer/partiu-app/actions/workflows/ci.yml)

Planejador de férias que divide cada dia em três turnos fixos (**Manhã**, **Tarde** e **Noite**) para a pessoa encaixar os programas sem lotar a viagem.

![O Partiu no computador, aberto no Início, e no celular, aberto no cronograma da semana](docs/imagens/capa.jpg)

> **Em desenvolvimento.** O cronograma montado à mão funciona sem conta, salvo no próprio navegador (IndexedDB). Com conta, o plano fica no banco e abre em qualquer computador: a etapa 2 (contas) foi concluída em 15/12/2026. A etapa 3, concluída em 22/12/2026, trouxe o catálogo de destinos, a tela Destinos, o rascunho das férias, as sugestões do catálogo e o assistente por regras, no Início e em tela própria. As duas passaram pela revisão de código de fim de etapa ([roteiro](#roteiro)).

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
- [Publicar na Vercel](#publicar-na-vercel)
- [Autor](#autor)

## Como funciona

| Conceito | Regra |
| --- | --- |
| **Turnos** | Manhã das 8h às 12h, Tarde das 13h às 18h, Noite das 19h em diante. O turno de agora fica em destaque, no fuso da viagem. |
| **Ritmo** | Quantos turnos ocupar por dia: Tranquilo (1), Equilibrado (2) ou Intenso (3). |
| **Duração** | Rapidinho (um terço do turno), o turno todo ou o dia todo (ocupa os três turnos). |
| **O Partiu encaixa** | Escolhe o primeiro turno livre que respeita o ritmo, preferindo o turno que combina com a categoria. Só propõe: nada é gravado antes de Salvar. |
| **Se der tempo** | Lista de programas sem dia. Quando sobra um turno livre, eles voltam como sugestão. |
| **Ficou para trás** | O que estava planejado e não foi marcado como feito até as 4h do dia seguinte. Dá para remarcar com um toque. |
| **Catálogo** | Destinos e programas escritos e conferidos pela equipe, cada programa com fonte e data de conferência. O app não chama serviço de fora nem usa IA para sugerir. Um script tira da Wikidata os candidatos de um destino novo ([passo a passo](docs/destino-novo.md)). |
| **Assistente** | Funciona por regras: a conversa anda por botões e entende pedidos escritos simples ("museu na segunda à tarde"). Com conta, uma IA gratuita só traduz o que as regras não entendem. Os programas vêm do catálogo. Só sugere: nada entra no cronograma antes de um toque. |
| **Rascunho das férias** | Ao criar as férias, o Partiu propõe um programa do catálogo para cada turno, até o ritmo, preferindo os gostos marcados e sem repetir. Só propõe: nada entra no cronograma antes de Salvar. |

## O que já funciona

**Planejar as férias**

- **Destinos:** os destinos do catálogo por tipo (Praia, Serra, Cidade histórica, Cachoeiras, Interior e Em casa), com foto e busca por nome. O destino das férias aparece em destaque. Um lugar fora do catálogo também vale, com ideias que servem em qualquer cidade.
- **Férias:** destino, datas de ida e volta (até 366 dias), quem vai, ritmo, gostos e turnos já ocupados. Um destino do catálogo aparece com foto e frase, e a foto acompanha a viagem no Cronograma.
- **Rascunho do assistente:** ao criar as férias, um programa do catálogo em cada turno, até o ritmo. O x tira, o + acrescenta, "Gerar de novo" sorteia outro, e "Salvar no cronograma" grava tudo de uma vez. Quem prefere começar vazio toca em "Prefiro montar do zero".
- **Cronograma da semana:** tira de segunda a domingo, os três turnos do dia escolhido, marcar como feita, progresso do dia e os dias que já passaram apagados.
- **Mês aberto:** dois meses lado a lado com as férias em faixa e a semana aberta contornada. Ele anda livre de 2000 a 2100.
- **Nova atividade:** gaveta com três jeitos de marcar: no dia e turno escolhidos, onde o Partiu encaixar ou no Se der tempo, com turno preferido. Avisa quando o turno está ocupado, cheio ou acima do ritmo.
- **Repetir todo dia:** uma cópia em cada dia até a volta, no mesmo turno. Antes de salvar, a gaveta diz em quais dias o turno já está tomado. Ao apagar uma cópia, dá para tirar só ela ou ela e as próximas.
- **Início:** saudação, "Dia 5 de 16 das férias", os turnos de hoje e as **Sugestões para você**, que já mostram o turno livre onde cada uma entra. Primeiro vêm os itens do Ficou para trás e do Se der tempo; depois, programas do destino da viagem que combinam com os gostos e ainda não estão no plano. "Agora não" num programa não o mostra de novo nesta viagem; para só olhar as próximas, as setas ‹ › passam as sugestões pelo cartão grande.
- **Assistente:** no Início, pergunta o dia, o turno e o tipo de programa ("Quero algo para…") e responde com até três programas do catálogo, com Adicionar e x. Também diz o que falta planejar, deixa um turno livre e, em "E se chover?", troca um programa ao ar livre por um coberto. Entende pedidos escritos como "algo de graça pro fim de semana" ou "e se chover na sexta?" e, quando não entende, diz isso e oferece os botões. Com conta, o que as palavras-chave não entendem vai para uma IA gratuita, que só traduz a frase para os mesmos filtros dos botões (até 5 pedidos por pessoa por dia). Pergunta sozinho em datas como a véspera da ceia de Natal, num dia acima do ritmo e num dia sem nada. Na semana vazia do Cronograma, "Pedir sugestões" abre o assistente. O botão de tela cheia, ao lado de "Nova conversa", abre a mesma conversa na tela própria do assistente (`/assistente`), e ela continua ao voltar para o Início até a página ser recarregada. Em "Pedir ideias à sua IA", um experimento, o Partiu monta um pedido com o destino, as datas e os turnos livres para colar na IA que a pessoa já usa, e lê a resposta colada de volta, linha por linha: o que não fecha com as férias fica de fora, e nada sai do navegador.
- **Apagar e renomear:** apagar pede confirmação, e as duas coisas mostram um aviso com **Desfazer**. Numa cópia de Repetir todo dia, dá para renomear também as próximas.

**Conta**

- **A primeira tela é Entrar:** com e-mail e senha, com o Google ou "Usar sem conta". A escolha de seguir sem conta fica lembrada no navegador.
- **Criar conta e Esqueci minha senha:** a conta só vale depois do link mandado por e-mail, e o link abre uma página com um botão que confirma.
- **Plano na conta:** com conta, o plano fica no banco e abre em qualquer computador. Sem conta, continua só no navegador.
- **Aviso sem conta:** quem usa sem conta e já tem um plano vê, embaixo da navbar, que ele fica só neste navegador, com o botão "Criar conta para não perder".
- **Levar o plano para a conta:** ao entrar, o Partiu pergunta se leva para a conta o plano feito sem conta neste navegador, mostrando o e-mail da conta. Ele sobe com os mesmos ids e só acrescenta o que a conta ainda não tem. Se a conta já tinha outro, o Partiu pergunta qual ver.
- **Perfil e conta:** pelo menu do avatar, a pessoa baixa um arquivo com todos os seus dados ou apaga a conta com o plano inteiro, depois de digitar o e-mail.
- **Cookies bloqueados:** Entrar, Criar conta e as páginas dos links de e-mail avisam quando o navegador bloqueia os cookies do Partiu, que a conta e o "Usar sem conta" precisam.
- **CAPTCHA que quase nunca aparece:** o Turnstile, da Cloudflare, confere sozinho e só pede para marcar a caixinha quando desconfia.

**Em todas as telas**

- **Resposta a cada toque:** com a internet lenta, um aviso "Salvando…" aparece no canto de baixo, à direita, até a gravação voltar, e os botões dizem o que estão fazendo ("Salvando…", "Adicionando…", "Saindo…", "Abrindo o Google…"). O círculo de feita muda na hora e, se a gravação falhar, volta como estava e aparece um aviso de erro, que fica na tela mesmo que outra gravação dê certo logo depois. Se a sessão acaba no meio de uma gravação, Entrar diz em coral o que não foi salvo.
- **Carregando e erros com saída:** enquanto o plano abre, aparece "Abrindo o seu plano…". Se ele não abre (janela anônima, outra aba segurando o banco, versão antiga da página), a tela diz o motivo e oferece Recarregar. Um endereço que não existe mostra uma página 404 com o caminho de volta, e um erro no próprio site mostra uma página em português, com Tentar de novo e Voltar para o Início. Com o armazenamento do navegador bloqueado, o site abre do mesmo jeito.
- **Acessibilidade:** botão **Aa** para aumentar o texto (100, 115 e 130%), navegação por teclado e leitor de tela.
- **Responsivo:** desenhado para 1440 px. Abaixo disso o layout se reorganiza até o celular; em telas grandes ele cresce até 1,25x.

## Telas

| Destinos do catálogo | Planejar as férias com o rascunho |
| --- | --- |
| ![Tela Destinos, "Para onde você vai?", com a busca e seis tipos de viagem: Praia, com o Rio de Janeiro em destaque, Serra, Cidade histórica, Cachoeiras, Interior (em breve) e Em casa](docs/imagens/destinos.jpg) | ![Férias no Rio de Janeiro: datas, quem vai, ritmo e gostos à esquerda e, à direita, o rascunho do assistente com 7 dias e 21 atividades, um programa do catálogo em cada turno](docs/imagens/ferias.jpg) |

| Cronograma da semana | Nova atividade com "O Partiu encaixa" |
| --- | --- |
| ![Cronograma do Rio na terça, 22: a tira da semana, os turnos de hoje com Pedra do Telégrafo, Pôr do sol no Arpoador e Roda de samba na Pedra do Sal, o Show no Circo Voador de ontem no Ficou para trás e a Feira de São Cristóvão no Se der tempo](docs/imagens/cronograma.jpg) | ![Gaveta Nova atividade com "O Partiu encaixa": a Feijoada no Bar do Mineiro vai entrar na quarta, 23, à tarde, e o cronograma ao fundo mostra o lugar antes de salvar](docs/imagens/nova-atividade.jpg) |

| Início com o assistente | Entrar |
| --- | --- |
| ![Início no segundo dia das férias: os turnos de hoje, o assistente sugerindo o que trocar se chover na quinta e as sugestões para você, com a Escadaria Selarón em destaque](docs/imagens/inicio.jpg) | ![Tela Entrar sobre a foto da praia: e-mail, senha, Continuar com Google e Usar sem conta](docs/imagens/entrar.jpg) |

O visual segue um protótipo de 12 pranchas em 1440x1024 ([docs/prototipo](docs/prototipo/LEIAME.md)). O guia visual roda em `/guia-visual`.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Interface | [Next.js 16](https://nextjs.org) (App Router), React 19, TypeScript e [Tailwind CSS 4](https://tailwindcss.com) |
| Plano | Sem conta, IndexedDB no navegador; com conta, Postgres no Supabase. As telas falam com um repositório só, que escolhe o lugar pela sessão |
| Validação | [Zod](https://zod.dev), com os mesmos esquemas no navegador e no servidor |
| Contas e banco | [Supabase](https://supabase.com): Auth (e-mail e senha, Google) e Postgres com RLS |
| CAPTCHA | [Turnstile](https://www.cloudflare.com/products/turnstile/), da Cloudflare, conferido pelo Supabase Auth |
| E-mail | [Resend](https://resend.com), pelo SMTP do Supabase Auth (produção). No local, o Mailpit |
| Limite de pedidos | Redis ([Upstash](https://upstash.com) em produção) |
| Pedidos livres do assistente | Plano grátis do [Groq](https://groq.com), numa conta sem cartão cadastrado, opcional. A IA só traduz a frase para os filtros dos botões; os programas vêm do catálogo |
| Testes | [Vitest](https://vitest.dev): testes de unidade e de segurança contra o Supabase local |
| Hospedagem | [Vercel](https://vercel.com). Docker só no ambiente local e no CI |

## Rodar no seu computador

**Requisitos:** Node 22 ou mais novo. Docker Desktop só é preciso para as contas e os testes de segurança.

**Só sem conta.** Não depende de servidor nem de chave. Bastam dois comandos:

```bash
npm install
npm run dev                     # http://localhost:3000
```

Sem as variáveis do Supabase, Entrar e Criar conta não existem e o Início abre direto.

**Com as contas.** Sobe o Supabase e o Redis locais em containers:

```bash
cp .env.example .env.local
npx supabase start              # sobe Postgres e Auth e mostra as chaves:
                                # "Publishable" vai em SUPABASE_PUBLISHABLE_KEY
                                # e "Secret" vai em SUPABASE_SECRET_KEY, no .env.local
docker compose up -d redis redis-http
npm run dev
```

Agora a primeira tela é Entrar. Algumas coisas que valem saber:

- **E-mails:** confirmação e nova senha não saem do computador. Abra o Mailpit em http://127.0.0.1:54324 e clique no link de lá.
- **CAPTCHA:** o `.env.example` traz a chave de teste da Cloudflare, que sempre aprova sem aparecer. Para ver a caixinha, troque a `TURNSTILE_SITE_KEY` por `3x00000000000000000000FF` e reinicie o `npm run dev`. O Supabase ainda consulta a Cloudflare, então entrar e criar conta precisam de internet.
- **Banco:** o Supabase Studio fica em http://127.0.0.1:54323, com as tabelas do plano e o `registro_acesso`.
- **Celular:** conecte-o à mesma rede Wi-Fi e use o endereço "Network" que o `npm run dev` mostra (algo como `http://192.168.0.10:3000`). O `next.config.ts` libera os IPs `192.168.*.*`; se a sua rede usa outra faixa, acrescente-a em `allowedDevOrigins`.
- **Container:** para rodar o app também em container, use `docker compose up` depois do `npx supabase start`.

Os comandos funcionam no bash e no PowerShell.

**Entrar com Google no ambiente local** (opcional; sem isso, o botão leva a um aviso de erro):

1. No [Google Cloud Console](https://console.cloud.google.com), crie um projeto. Em Google Auth Platform, configure o app como Externo e ponha o seu e-mail em Público-alvo > Usuários de teste.
2. Em Clientes, crie um cliente "Aplicativo da Web" com a origem `http://localhost:3000` e o redirecionamento `http://127.0.0.1:54321/auth/v1/callback` (o Supabase local, não o Next).
3. Copie `supabase/.env.example` para `supabase/.env.local`, cole o ID e a chave secreta do cliente e reinicie o Supabase (`npx supabase stop` e `npx supabase start`).

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento em http://localhost:3000 |
| `npm run build` e `npm start` | Monta e roda a versão de produção. Confira nela o que depende da CSP: em dev, o estilo inline é liberado |
| `npm run lint` | ESLint |
| `npm run typecheck` | Tipos do TypeScript, com os tipos das rotas gerados pelo Next.js |
| `npm test` | Testes de unidade |
| `npm run test:seguranca` | Contra o Supabase e o Redis locais: tenta ler e alterar o plano de outra pessoa, injetar SQL, estourar o limite de pedidos, entrar sem CAPTCHA e mexer no registro de acesso (tudo tem que falhar); confere que trocar a senha derruba as outras sessões; e roda no banco os mesmos testes do repositório do navegador |
| `npm run db:iniciar` e `npm run db:parar` | Liga e desliga o Supabase local |
| `npm run db:resetar` | Recria o banco local a partir de `supabase/migrations` |
| `npm run catalogo:candidatos -- <cidade>` | Lista os lugares da cidade na Wikidata, fora do repositório, para começar um destino novo do catálogo ([passo a passo](docs/destino-novo.md)) |

## Estrutura do projeto

Pastas, arquivos e nomes no código estão em português, menos o que o Next.js exige (`app/`, `proxy.ts`).

```
src/
  app/            rotas: Início (/), /cronograma, /ferias, /destinos, /assistente, /conta e /guia-visual
    (conta)/      Entrar, Criar conta, Esqueci minha senha, Nova senha, o link dos e-mails e o CAPTCHA
  componentes/    peças da interface: botões, gaveta, aviso com Desfazer, aviso "Salvando…", navbar, confirmação, carregando
  catalogo/       destinos e programas escritos pela equipe, um arquivo por destino, e as ideias genéricas
  dominio/        regras puras e testadas: turnos, datas, encaixe, ritmo, sugestões, mês, rascunho das férias e o assistente
  esquemas/       esquemas Zod da viagem, da atividade, do turno ocupado, da conta e do plano que sobe
  ganchos/        hooks do React que abrem e gravam o plano
  repositorio/    a interface que as telas usam: local (IndexedDB) sem conta, remoto (ações de servidor)
                  com conta, e a migração do plano do navegador para a conta
  servidor/       só roda no servidor: Supabase, Redis, ações protegidas, o plano no banco, limite de
                  pedidos, registro de acesso e cookies da sessão
  estilos/        tokens do guia visual: cores, fontes e escala do texto
  imagens/        fotos do protótipo para cada tipo de destino e cada categoria, e o fundo das telas de conta
  proxy.ts        CSP com nonce por pedido, renovação da sessão e desvio para Entrar
supabase/
  migrations/     tabelas, políticas RLS, as funções que gravam o plano e o registro de acesso
  templates/      os e-mails de confirmar o cadastro e de nova senha
  config.jsonc    o Supabase local: regras de senha, CAPTCHA de teste, Google e e-mails
testes/
  unidade/        regras do domínio, catálogo, esquemas, repositórios, migração e formulários
  seguranca/      acesso entre pessoas (RLS e funções do banco), injeção de SQL, limite de pedidos,
                  registro de acesso, CAPTCHA e sessão
  apoio/          o contrato que os dois repositórios cumprem
scripts/          rodados à mão, fora do app: os candidatos de destino novo, tirados da Wikidata
docs/             plano, modelo de dados, arquitetura, revisão OWASP, telas que faltam, destino novo e protótipo
```

As regras de negócio ficam em `src/dominio`, como funções puras que não importam nada de fora dessa pasta. Por isso dá para testá-las sem navegador, e o banco confere as mesmas regras quando o plano é gravado na conta.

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
- **Segredos:** `.env*` fica fora do Git e da imagem Docker. Nenhuma variável `NEXT_PUBLIC_`, e o CI faz varredura com Gitleaks e confere que a chave da IA não vai para o que o navegador baixa.
- **IA dos pedidos livres:** só com conta, depois de todas as conferências da `acaoProtegida`, com 5 pedidos por pessoa e 90 por dia no site inteiro. Vai só a frase e os valores aceitos, nunca o plano nem quem é a pessoa, e a resposta passa por um esquema Zod `.strict()` antes de virar filtro.
- **Dependências:** Dependabot toda semana e `npm audit` no CI.

Os detalhes, com diagramas, estão em [docs/arquitetura.md](docs/arquitetura.md). A revisão pelo OWASP Top 10:2025, com os riscos aceitos, está em [docs/revisao-owasp.md](docs/revisao-owasp.md).

## Roteiro

| Etapa | O que entra | Situação |
| --- | --- | --- |
| 0. Fundação | Estrutura, guia visual, componentes base, segurança e CI | Feita |
| 1. MVP | Cronograma montado à mão, sem conta, salvo no navegador | Feita |
| 2. Contas | Entrar com e-mail e senha ou com o Google, plano no banco, migração do plano do navegador, CAPTCHA, registro de acesso e revisão OWASP | Feita |
| 3. Destinos e assistente | Catálogo de destinos e programas, rascunho automático das férias e um assistente por regras que sugere programas para os turnos livres; nada entra sem um toque | Feita |
| 4. Assistente com IA | Conversa em texto livre, só se não tiver custo | A fazer |
| 5. Refinamentos | Voz, app de celular e modo escuro | A fazer |

O plano completo, com o que entra em cada etapa e as decisões em aberto, está em [docs/plano-mvp.md](docs/plano-mvp.md).

## Como contribuir

- A `main` é protegida. Cada mudança vai num branch novo, criado a partir da `main` atualizada, e entra por pull request com os três checks do CI verdes: lint, tipos, testes e build; testes de segurança; e varredura de segredos.
- Os pull requests entram com **Squash and merge**, e o título vira a mensagem do commit na `main`.
- Commits e títulos seguem o [Conventional Commits](https://www.conventionalcommits.org/pt-br/), em português: `feat(cronograma): mostra o mês aberto ao lado da semana`.
- Antes de abrir o pull request, rode `npm run lint`, `npm run typecheck` e `npm test`.
- Tabela nova no banco precisa de RLS, das políticas e de um teste em `testes/seguranca`.
- Função nova no Postgres roda como quem chama (security invoker), com `search_path` vazio e sem `EXECUTE`; o `testes/seguranca/funcoes-do-banco.test.ts` confere. A única exceção é apagar a conta, que só alcança a pessoa da sessão.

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

Hoje o site publicado roda só sem conta. Para ligar as contas em produção:

1. Importe o repositório na Vercel, que detecta o Next.js sozinha. As funções rodam em São Paulo (`gru1`, no `vercel.json`); confira em Settings > Functions. Crie o projeto do Supabase e o banco do Upstash também em São Paulo (`sa-east-1`), porque a região não muda depois de criada. Cada ação do app vai da Vercel ao Supabase e ao Redis: com tudo na mesma região, cada ida leva poucos milissegundos; com a Vercel nos Estados Unidos, o padrão, cada ida cruza o continente, e uma ação soma centenas de milissegundos.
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
7. Chave de assinatura das sessões: no painel do Supabase, em Project Settings > JWT Keys, use "Migrate JWT secret", crie uma chave reserva do tipo ECC (P-256) e use "Rotate keys" para ela assinar as sessões. Com a chave antiga (HS256, o padrão dos projetos mais velhos), o servidor do Partiu pergunta ao Supabase Auth se a sessão vale a cada página e a cada ação, uma ida a mais em cada uma. Com a ECC, ele confere a assinatura sozinho, com a chave pública. As sessões abertas continuam valendo durante a troca.
8. Pedidos livres do assistente (opcional). Sem esta chave, o assistente entende só pelas palavras-chave e pelos botões:
   - Crie uma conta no [console do Groq](https://console.groq.com) **sem cadastrar cartão**, e nunca cadastre: sem cartão, o plano grátis não tem como cobrar, e quando a cota acaba ele só recusa.
   - Em Settings > Data Controls, ligue o Zero Data Retention, para o Groq não guardar as frases nem para investigar erros.
   - Em API Keys, crie uma chave e cadastre como `GROQ_API_KEY` na Vercel (e no `.env.local`, para testar no computador).
9. No GitHub, proteja a `main` exigindo o CI verde antes do merge.

## Autor

Feito por [Lucas Pacheco Kempfer](https://github.com/LucasPachecoKempfer). A assinatura aparece no canto direito, embaixo das páginas e na foto das telas de conta, e nos metadados do site (`src/componentes/Assinatura.tsx`).
