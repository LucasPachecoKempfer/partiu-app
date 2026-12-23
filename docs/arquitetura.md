# Partiu: arquitetura e diagramas

2026-12-10 · Lucas Pacheco Kempfer · baseado no Claude Doc https://claude.ai/artifact/7wXh6RrHGFjzHbJZHwWojp, atualizado com o código real

## Resumo

O Partiu é um app Next.js com dois modos de guardar o plano: no navegador (IndexedDB) sem conta, e no Supabase com conta. As telas falam com uma interface única de repositório (`src/repositorio/tipos.ts`), então trocar de modo não muda nenhuma tela. Toda gravação com conta passa pelo servidor do Next.js, que valida, limita e confere o dono antes de chegar ao banco, e o banco confere o dono de novo com Row Level Security.

O navegador nunca grava direto no banco e nunca fala com o Supabase, com o Redis nem com o Groq: não existe variável `NEXT_PUBLIC_`.

## Arquitetura em camadas

O dono dos dados é conferido duas vezes: no servidor (checagem de posse) e no banco (RLS). Um erro numa camada não abre os dados de outra pessoa.

```mermaid
flowchart TB
  subgraph Navegador
    Telas[Telas React] --> Repo[Repositório único]
    Repo -->|sem conta| IDB[(IndexedDB)]
    Repo -->|com conta| Acoes[Chamada de ação de servidor]
    P1[/React escapa texto, sem HTML cru/]
  end
  subgraph Borda[Borda: Vercel]
    TLS[HTTPS + HSTS + firewall]
    Proxy[src/proxy.ts: CSP com nonce, renova sessão, primeira tela é Entrar]
  end
  subgraph Servidor[Servidor Next.js, server-only]
    AP[acaoProtegida: origem, sessão, limite, Zod, posse]
    Lim[seguranca/limite.ts]
  end
  subgraph Dados
    Redis[(Redis / Upstash: contador)]
    SB[(Supabase: Postgres com RLS + Auth bcrypt)]
  end
  subgraph CI[GitHub Actions]
    Testes[lint, tipos, Vitest, build, npm audit, Gitleaks, testes de RLS]
  end
  Acoes --> TLS --> Proxy --> AP
  AP --> Lim --> Redis
  AP -->|cliente com a sessão da pessoa| SB
  AP -->|só a frase e os valores aceitos| Groq[Groq, plano grátis: pedidos livres do assistente]
  IA[Assistente com IA, etapa 4]:::depois -.-> AP
  classDef depois stroke-dasharray: 5 5
```

No MVP (etapa 1) só existem Navegador, Borda e CI: o plano vive no IndexedDB e o servidor entrega apenas as páginas. Servidor com dados e Supabase entram na etapa 2, e o Groq, para os pedidos livres do assistente, na etapa 3.

## Modelo entidade-relacionamento

O MVP usa viagem, atividade e turno_bloqueado. Perfil e registro_acesso entram na etapa 2, ligados ao usuário do Supabase Auth. O destino (etapa 3) não é tabela: é um arquivo do catálogo em `src/catalogo/`, e `viagem.destino_id` guarda o id dele, sem chave estrangeira. Implementado em `supabase/migrations/20261210000000_esquema_inicial.sql`.

```mermaid
erDiagram
  AUTH_USERS ||--|| PERFIL : "mesmo id"
  AUTH_USERS ||--o{ VIAGEM : "dono_id"
  AUTH_USERS ||--o{ REGISTRO_ACESSO : "usuario_id"
  VIAGEM ||--o{ ATIVIDADE : "viagem_id"
  VIAGEM ||--o{ TURNO_BLOQUEADO : "viagem_id"
  DESTINO_DO_CATALOGO |o--o{ VIAGEM : "destino_id, arquivo em src/catalogo"
  VIAGEM {
    uuid id PK "gerado no aparelho"
    uuid dono_id FK "default auth.uid()"
    uuid destino_id "do catálogo, vazio no destino livre"
    text nome_destino
    text fuso
    date data_inicio
    date data_fim
    quem_vai quem_vai
    smallint ritmo "1 a 3"
    text_array gostos
    boolean ativa "índice único parcial (dono_id) where ativa"
  }
  ATIVIDADE {
    uuid id PK
    uuid viagem_id FK
    text titulo
    date data "vazio = Se der tempo"
    turno turno
    turno turno_preferido
    duracao duracao
    time horario
    categoria categoria
    prioridade prioridade
    boolean data_fixa
    uuid serie_id
    estado_atividade estado
    timestamptz apagado_em "Desfazer"
  }
  TURNO_BLOQUEADO {
    uuid id PK
    uuid viagem_id FK
    date data
    turno turno
    text motivo
  }
  PERFIL {
    uuid id PK
    text nome
    smallint tamanho_texto "100, 115, 130"
  }
  REGISTRO_ACESSO {
    bigint id PK
    uuid usuario_id FK
    text evento
    inet ip
  }
```

Turno, categoria, duração e estado são enums no Postgres e unions em `src/dominio/tipos.ts`, não tabelas.

RLS: viagem usa `dono_id = auth.uid()`; atividade e turno_bloqueado checam o dono pela viagem (`eh_dono_da_viagem` nas gravações; na leitura, a lista das viagens da pessoa, calculada uma vez por consulta: `20261215010000_leitura_pela_lista_de_viagens.sql`); registro_acesso só aceita inserir, sem a chave secreta: quem não entrou grava sem dono, quem entrou grava com o próprio id e lê só as próprias linhas, para o "Baixar meus dados", e ninguém altera nem apaga pelo app (`supabase/migrations/20261213180000_registro_de_acesso.sql` e `20261214180000_registro_de_acesso_da_pessoa.sql`); fora isso, `anon` não acessa nada.

## Fluxo de login (etapa 2)

O login passa pelo nosso servidor antes do Supabase, para conferir origem e limitar pedidos, e devolve só um cookie que o JavaScript não lê.

```mermaid
sequenceDiagram
  actor P as Pessoa
  participant N as Navegador
  participant S as Servidor Next.js
  participant R as Redis
  participant A as Supabase Auth
  P->>N: e-mail e senha
  N->>N: Turnstile confere sozinho e põe o token no formulário
  N->>S: POST ação entrar (HTTPS), com o token
  S->>S: confere Origin = SITE_URL
  S->>R: limite "login" por IP (10 em 5 min)
  alt passou do limite
    S->>S: grava registro_acesso (limite_excedido, só a primeira recusa da janela)
    S-->>N: "Muitas tentativas. Espere um pouco."
  else dentro do limite
    S->>A: signInWithPassword com o token (CAPTCHA, bcrypt, limite por IP)
    A-->>S: sessão ou erro
    S->>S: grava registro_acesso (login_ok ou login_falhou)
    S-->>N: cookie HttpOnly, Secure, SameSite=Lax ou "E-mail ou senha incorretos."
  end
```

Cadastro e "Esqueci minha senha" seguem o mesmo desenho, com o CAPTCHA e o registro (cadastro, recuperacao). O cadastro exige confirmação por e-mail, e a recuperação responde igual exista ou não a conta. Sem bloqueio de conta (decisão do Lucas).

## Fluxo de criar atividade

A tela chama sempre `salvarAtividade()` no repositório, e ele decide o destino.

```mermaid
sequenceDiagram
  participant T as Tela (gaveta Nova atividade)
  participant D as dominio/encaixe
  participant Rp as Repositório
  participant I as IndexedDB
  participant S as acaoProtegida
  participant B as Supabase (RLS)
  T->>D: "O Partiu encaixa" (só propõe)
  D-->>T: turno sugerido
  T->>T: pessoa toca em Salvar
  T->>Rp: salvarAtividade(atividade)
  alt sem conta (etapa 1)
    Rp->>I: valida com Zod e grava
  else com conta (etapa 2)
    Rp->>S: ação de servidor
    S->>S: origem, sessão, limite, Zod .strict(), posse da viagem
    S->>B: função salvar_atividades, como a pessoa (tudo ou nada)
    B-->>S: RLS confere o dono de novo
  end
  Rp-->>T: ok, mostra aviso com Desfazer
```

Com conta, as gravações são funções do Postgres (`supabase/migrations/20261213000000_gravacoes_do_plano.sql`), chamadas por `src/servidor/plano/repositorio-no-banco.ts`. Cada uma grava tudo ou nada, com as mesmas regras do IndexedDB: as cópias de "Repetir todo dia" entram juntas, e encurtar a viagem manda o que ficou fora para "Se der tempo" na mesma gravação. Elas rodam como quem chamou (security invoker, então a RLS vale), com `search_path` vazio e sem montar SQL com texto. Os mesmos testes de contrato (`testes/apoio/contrato-do-repositorio.ts`) rodam contra o IndexedDB e contra o Supabase.

As leituras do plano e o "Baixar meus dados" vêm em páginas de 1.000 linhas (`src/servidor/plano/todas-as-linhas.ts`): o PostgREST corta cada consulta em 1.000 sem avisar, e uma viagem de um ano passa disso (`testes/seguranca/plano-grande.test.ts`).

O plano que as telas abrem (a viagem ativa, as atividades e os turnos ocupados) vem numa ida só ao banco, a função `ler_plano_ativo` (`supabase/migrations/20261215000000_ler_plano_ativo.sql`), que devolve um JSON só e por isso não esbarra no corte de 1.000 linhas. A tela Férias pede sem as atividades. No navegador, o repositório com conta guarda o último plano lido por 60 segundos (`src/repositorio/remoto/plano-guardado.ts`): trocar de aba não vai ao servidor, e qualquer gravação esquece o plano guardado. O que conta como leitura está numa lista só (`src/repositorio/leituras.ts`), que vale também para o aviso "Salvando…". O repositório é um por conta, então outra pessoa entrando na mesma aba não vê o plano guardado da anterior.

Medido no banco local, com uma viagem de um ano (3.000 atividades e 1.098 turnos ocupados): a leitura leva de 110 a 130 ms no banco (com a regra antiga da RLS, 200 ms). `salvar_atividades` com as 366 cópias de "Repetir todo dia" leva cerca de 135 ms; gravar em lote mudaria a conferência de cada linha e ficou para quando fizer diferença.

Ativar uma viagem desativa a anterior na mesma transação; o índice único barra duas ativas.

## Fluxo de migração do plano sem conta para a conta

No primeiro login, o Partiu pergunta antes, mostrando o e-mail da conta. Se a pessoa aceita, o plano do navegador sobe em partes de até 700 KB, com os mesmos ids, e a cópia local só é apagada quando o servidor confirma todas. Quem dispara é o repositório remoto, antes de cada leitura (`src/repositorio/migracao/antes-de-ler.ts`): assim a tela já abre com o plano que subiu.

```mermaid
sequenceDiagram
  participant N as Navegador
  participant S as levarPlanoParaConta (limite "migracao")
  participant B as Supabase (migrar_plano)
  N->>N: há plano neste navegador?
  N->>N: "Levar o plano deste navegador para a sua conta?" (com o e-mail)
  N->>S: envia viagens + atividades + turnos ocupados, uma parte por vez
  S->>S: origem, sessão, limite, Zod .strict(), dono vem da sessão
  S->>B: migrar_plano, como a pessoa (tudo ou nada)
  alt alguma id já é de outra pessoa, ou algo inválido
    B-->>S: erro (chave primária ou regra da viagem)
    S-->>N: recusa a parte; a cópia local fica, e o aviso oferece tentar de novo
  else tudo certo
    B-->>S: só o que a conta ainda não tinha, com as mesmas ids (nada grava por cima)
    S-->>N: confirmado, com a viagem que já estava ativa na conta, se houver
    N->>N: apaga a cópia local
    opt a conta já tinha outra viagem ativa
      N->>N: "Qual plano quer ver agora?"
      N->>S: ativarViagem, se escolheu a do navegador
    end
  end
```

As duas viagens ficam guardadas e a pessoa escolhe qual ver; atividades não são mescladas.

## Onde fica cada proteção

| Exigência | Camada | Onde no código | Etapa |
|---|---|---|---|
| Senha com hash e sal | Supabase Auth (bcrypt) | nada nosso guarda senha; `supabase/config.jsonc` exige 10 caracteres com letras e números | 2 |
| Força bruta e credential stuffing | Servidor + Supabase Auth | `src/servidor/seguranca/limite.ts` (Redis), CAPTCHA Turnstile (`src/app/(conta)/Captcha.tsx`, conferido pelo Supabase) e limite por IP do Supabase; `testes/seguranca/sessao.test.ts` | 2 |
| Sequestro de sessão | Servidor + Supabase Auth | cookies HttpOnly, Secure e SameSite=Lax (`src/servidor/cookies-da-sessao.ts`); trocar a senha encerra as outras sessões (`sessao.test.ts`) | 2 |
| Registro de acesso | Servidor + Postgres | `src/servidor/seguranca/registro-de-acesso.ts`, tabela só de inserir, apagada depois de 90 dias; `registro-de-acesso.test.ts` | 2 |
| SQL Injection | Servidor + Postgres | cliente do Supabase com consultas parametrizadas; funções do Postgres sem `EXECUTE` e com `search_path` vazio; `src/esquemas/` valida antes; `testes/seguranca/injecao-sql.test.ts` e `funcoes-do-banco.test.ts` | 2 |
| XSS | Navegador + Borda | React escapa texto, sem `dangerouslySetInnerHTML`; CSP com nonce em `src/proxy.ts` | 0 |
| CSRF | Servidor | `src/servidor/seguranca/origem.ts`, Origin conferido pelo Next.js, SameSite=Lax, nada muda por GET | 2 |
| IDOR e escalada | Servidor + Postgres | `src/servidor/seguranca/posse.ts`, esquemas `.strict()`, RLS na migração, `testes/seguranca/rls.test.ts`, `plano-entre-pessoas.test.ts` e `levar-plano.test.ts` | 2 |
| DoS | Borda + Servidor | firewall da Vercel; limite no Redis; corpo das ações até 1 MB (`next.config.ts`) | 0 e 2 |
| Segredos fora do Git | Repositório e CI | `.gitignore`, `.dockerignore`, `.env.example`, Gitleaks no CI | 0 |
| IA dos pedidos livres (gasto e vazamento) | Servidor | `src/servidor/acoes/assistente.ts` pela `acaoProtegida`, 5 por pessoa e 90 por dia no site (`limite.ts`, que fecha sem Redis), só a frase e os valores aceitos para o Groq (`src/servidor/assistente/tradutor.ts`), resposta conferida pelo Zod `.strict()` (`src/esquemas/pedido-livre.ts`); a chave conferida fora de `.next/static` no CI; `testes/unidade/pedido-livre-com-ia.test.ts` | 3 |
| TLS em trânsito | Borda + Supabase | HSTS em `next.config.ts`, `upgrade-insecure-requests` na CSP | 0 |
| Criptografia em repouso | Supabase | banco e backups com AES-256 | 2 |

## Estrutura de pastas

```text
src/
  app/            rotas do Next.js: Início, cronograma, ferias, destinos, assistente, conta, (conta)/ e guia-visual
  componentes/    Botao, Etiqueta, CartaoTurno, BolinhaCategoria, Gaveta, AvisoDesfazer, AvisoSalvando, BolinhasDosTurnos, Navbar, SeletorTamanhoTexto, foco
  catalogo/       destinos e programas escritos pela equipe, um arquivo por destino, e as ideias genéricas (etapa 3)
  estilos/        tokens.css
  dominio/        regras puras: turnos, datas, encaixe, ritmo, sugestões, mês, rascunho das férias e o assistente
  esquemas/       Zod: viagem, atividade, turno ocupado, conta, plano do navegador, pedido livre, ideia colada
  ganchos/        hooks do React que abrem e gravam o plano
  imagens/        fotos de cada tipo de destino e de cada categoria, e o fundo das telas de conta
  repositorio/    tipos.ts (interface), local/ (IndexedDB, etapa 1), remoto/ (ações de servidor, etapa 2), migracao/ (leva o plano sem conta para a conta), gravacoes-em-andamento.ts (conta as gravações para o aviso "Salvando…"), ProvedorDoRepositorio (escolhe o modo pela sessão)
  servidor/       server-only: ambiente, supabase, redis, seguranca/ (origem, limite, posse, registro de acesso), acoes/ (protegida, conta, plano, migracao, assistente), plano/ (repositório no banco), assistente/ (tradutor do Groq)
  proxy.ts        CSP com nonce, renovação da sessão e desvio para Entrar (no Next 16 o middleware.ts virou proxy.ts)
scripts/          fora do app: candidatos de destino novo na Wikidata
supabase/         config.jsonc, migrations/, seed.sql
testes/           unidade/, seguranca/, apoio/ (contrato do repositório; e2e/ com Playwright ainda não criado)
docs/             estes documentos e o protótipo
```

## Ambiente local e CI

`npx supabase start` sobe Postgres e Auth em containers; `docker compose up -d redis redis-http` sobe o Redis com uma ponte HTTP que imita o Upstash. O CI faz o mesmo no GitHub Actions, então os testes de segurança rodam contra políticas RLS reais. Produção roda na Vercel com Supabase e Upstash gerenciados, sem Docker.
