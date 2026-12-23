# Partiu: plano de desenvolvimento do MVP

2026-12-09, atualizado em 2026-12-10 · Lucas Pacheco Kempfer · cópia do Claude Doc https://claude.ai/artifact/K5shzqpFM6miC6VEyWicWq

## Resumo

Lançar primeiro um cronograma de férias montado à mão, que funciona sem conta, e só depois ligar contas, assistente e destinos. Assim o núcleo do Partiu (dias divididos em Manhã, Tarde e Noite) fica testável cedo e sem custo de IA.

O plano parte do protótipo v4: 12 pranchas desktop de 1440×1024 (Entrar, Início, Assistente, Cronograma semanal e mensal, Nova atividade, Destinos, Configurar férias e Estados). Ver `docs/prototipo/`.

## Stack

| Camada | Escolha | Por quê |
|---|---|---|
| Front-end | Next.js (React + TypeScript) | Um projeto só para telas e rotas de servidor |
| Estilo | Tailwind CSS com os tokens do Guia visual | Cores 60-30-10, fontes e Aa (100/115/130%) viram variáveis; modo escuro depois é outro conjunto |
| Modo sem conta | IndexedDB no navegador | O protótipo diz que o plano sem conta fica "só neste navegador" |
| Contas e banco | Supabase (Postgres + Auth + RLS) | Login por e-mail pronto, senha só como hash bcrypt com sal, regras por linha, TLS e AES-256 |
| Limite de pedidos | Redis (Upstash) | Contador compartilhado entre as funções da Vercel |
| Assistente (etapa 3) | Regras sobre o catálogo de programas (arquivos do repositório); com conta, o texto livre que as regras não entendem vai para o plano grátis do Groq, que só traduz a frase para os filtros dos botões | O botão Adicionar precisa de dados, não só texto, e o Lucas não paga IA (decidido em 15/12/2026) |
| Voz (etapa 5) | Reconhecimento de voz do navegador | Sem custo |
| Hospedagem | Vercel | Publicação automática a cada push |
| Testes | Vitest nas regras e na lógica das telas; Playwright nos fluxos quando entrar (ainda não instalado) | As regras de turno são o que mais pode quebrar |

**Decidido por Lucas em 10/12/2026:** stack aprovada (Next.js, Supabase, Vercel), produção na Vercel sem Docker (Docker só no local e no CI); login com Supabase Auth; contador do limite de pedidos em Redis; pastas e arquivos em português; sem bloqueio de conta por e-mail após falhas.

**Decidido por Lucas em 10/12/2026:** começa só na web, no desktop, como o protótipo. A versão de celular fica para depois, provavelmente em React Native.

**Decidido por Lucas em 10/12/2026:** uma viagem tem no máximo 366 dias, contando a ida e a volta, e as datas ficam entre 2000 e 2100. O app (`src/dominio/periodo.ts`) e o banco (migração `20261211000000_teto_da_viagem.sql`) conferem o mesmo limite, para o plano sem conta subir para a conta na etapa 2 sem ser recusado.

**Decidido por Lucas em 10/12/2026:** nada de nomes de uma letra no código, nem em callbacks curtos (`(bloqueio) => bloqueio.id`, não `(b) => b.id`). O ESLint cobra com a regra `id-length`.

## Modelo de dados principal

O MVP precisa de Viagem, Atividade e Turno bloqueado. Detalhes em `docs/modelo-de-dados.md`.

| Entidade | Campos principais | Etapa |
|---|---|---|
| Viagem | destino, datas, quem vai, ritmo (1 a 3 turnos/dia), gostos, ativa | 1 |
| Atividade | título, dia, turno, horário opcional, duração, local, categoria, prioridade, repetir todo dia, estado | 1 |
| Turno bloqueado | dia, turno, motivo | 1 |
| Perfil | nome, tamanho do texto | 2 |
| Destino | nome, tipo (praia, serra, cidade histórica, cachoeiras, interior, em casa), foto, frase | 4 |
| Conversa, mensagem, lote, sugestão | só para o assistente | 3 |

## Segurança

Requisito desde a etapa 0, não uma etapa no fim.

| Risco | Como o Partiu se protege | Etapa |
|---|---|---|
| Senhas expostas | O app nunca guarda nem registra senha. Supabase Auth guarda só o hash bcrypt com sal. Mínimo de 10 caracteres; bloqueio de senhas vazadas (exige plano Pro) | 2 |
| SQL Injection | Só cliente do Supabase / consultas parametrizadas; toda entrada validada com Zod no servidor | 0 e 2 |
| XSS | React escapa texto; proibido HTML cru; respostas do assistente como texto; CSP restrita | 0 e 3 |
| Força bruta e credential stuffing | Limites por IP do Supabase Auth, CAPTCHA em Entrar, Criar conta e Esqueci minha senha, nosso limite no Redis, mensagem de erro igual para e-mail e senha errados | 2 |
| Sequestro de sessão | Cookies HttpOnly, Secure, SameSite=Lax; tokens curtos com renovação; Sair encerra no servidor | 2 |
| CSRF | SameSite, ações de servidor que conferem a origem, nada muda por GET | 2 |
| IDOR e escalada | RLS em todas as tabelas; chave de administrador só no servidor (no nosso caso, só nos testes); testes que tentam abrir dados de outro usuário | 2 |
| DoS e DDoS | Firewall da Vercel; limite de pedidos e tamanho máximo; na rota do assistente também segura o custo | 0, 2 e 3 |
| Prompt injection | Assistente só propõe; nada grava sem Adicionar; ferramentas só veem os dados da pessoa | 3 |
| Segredos vazados | `.env` no `.gitignore` desde o primeiro commit; segredos na Vercel; varredura de segredos no CI | 0 |
| Dados interceptados | HTTPS com HSTS; Supabase com TLS e AES-256 | 0 e 2 |
| Dependências vulneráveis | Dependabot e `npm audit` no CI | 0 |

No MVP (etapa 1) não há servidor com dados nem senha: o plano fica só no navegador. Antes de cada lançamento: revisão contra o OWASP Top 10 e os testes de acesso entre usuários passando.

## Etapas

```mermaid
flowchart LR
  E0[0. Fundação] --> E1[1. MVP: cronograma à mão, sem conta]
  E1 --> E2[2. Contas]
  E2 --> E3[3. Destinos e assistente por regras]
  E3 --> E4[4. Assistente com IA, sem custo]
  E4 --> E5[5. Voz, celular, modo escuro]
  style E1 fill:#1F6F6B,color:#fff
```

### 0. Fundação (feita)

- Repositório, Next.js, Tailwind e publicação na Vercel.
- Tokens do Guia visual (cores, Bricolage Grotesque e Plus Jakarta Sans, 15 a 42 px).
- Componentes base: botões, etiquetas de turno, bolinha de categoria, gaveta lateral, aviso com Desfazer.
- Navbar (Início, Cronograma, Destinos, Aa, avatar) e seletor de tamanho do texto.
- Pronto quando: `/guia-visual` reproduz a prancha 01.
- Segurança: `.env` fora do Git, HSTS, CSP, Dependabot, varredura de segredos.

### 1. MVP: cronograma à mão, sem conta (feita em 12/12/2026)

- Criar férias com destino digitado, datas, quem vai, ritmo, gostos e turnos ocupados (versão simples da prancha 10, sem o catálogo de destinos nem o rascunho). Feito em `/ferias`.
- Cronograma semanal com no máximo 7 dias, dias passados apagados, e o mês aberto (pranchas 05 e 06). A semana está feita em `/cronograma`: tira de segunda a domingo, dia escolhido com Manhã, Tarde e Noite, selo Agora, marcar feita, Ficou para trás com Remarcar e Se der tempo. O mês aberto também: "Ver mês" ao lado do Hoje abre dois meses lado a lado (um no celular), com as férias em faixa, o que já passou, hoje, a ida e a volta e a semana aberta contornada; escolher um dia abre a semana dele e fecha o mês (`src/dominio/mes.ts`). O aviso de turno livre também: hoje e amanhã, um turno vazio que combina com o turno preferido de um item do Se der tempo mostra o item ali, com Agora não e Adicionar (que põe no turno, com Desfazer). "Agora não" vale até recarregar a página; guardar a escolha fica para quando houver o assistente e as Sugestões para você. O cartão do destino usa a praia do protótipo como foto provisória (`src/imagens/praia-provisoria.jpg`) até o catálogo da etapa 3, que ficou com uma foto por tipo de destino, sem foto por lugar.
- Nova atividade na gaveta, com "Quanto tempo leva?" antes de Turno e o caso "O dia todo" (07 e 08). Feita no `/cronograma`: o cronograma vai para o dia escolhido e mostra "Vai entrar aqui" enquanto a pessoa preenche; o horário leva o turno junto; turno ocupado, cheio ou acima do ritmo mostra um aviso, mas deixa salvar; depois de salvar, aviso com Desfazer (11). Mais opções tem categoria, prioridade, repetir todo dia e ao ar livre.
- "Repetir todo dia" (em Mais opções): uma cópia em cada dia, do dia escolhido até a volta, no mesmo turno, todas com o mesmo `serie_id` e gravadas de uma vez (tudo ou nada). Num dia com o turno ocupado ou acima do ritmo, a cópia entra mesmo assim (decidido pelo Lucas em 11/12/2026), e a gaveta avisa antes: "Repete em 6 dias, até quinta, 17. Em 1 deles já tem coisa marcada ou passa do ritmo (domingo, 13)." (`src/dominio/repetir.ts`). Não aparece no Se der tempo. Desfazer tira a série inteira. Apagar uma cópia pergunta "Só esta" ou "Esta e as próximas"; as dos dias que já passaram ficam, para o que foi feito continuar no histórico.
- Apagar atividade: a lixeira fica ao lado do círculo de feita, no cronograma, e nos itens do Se der tempo. Antes de apagar vem a pergunta "Apagar “Museu do Amanhã”?", com Cancelar e Apagar (pedido do Lucas em 11/12/2026; `src/componentes/ConfirmarApagar.tsx`). O foco começa em Cancelar, e Esc ou um clique fora também cancelam. Confirmado, apagar marca `apagado_em` e mostra o aviso "Museu do Amanhã saiu do plano." com Desfazer, que traz a atividade de volta como estava.
- Renomear atividade (pedido do Lucas em 11/12/2026): o lápis fica ao lado da lixeira, no cronograma e nos itens do Se der tempo, e abre a caixa "Renomear atividade" com o nome atual já selecionado (`src/app/cronograma/RenomearAtividade.tsx`). Enter salva; Esc, Cancelar ou um clique fora deixam como estava; nome vazio não salva. Numa cópia de "Repetir todo dia", "Mudar também nos próximos 4 dias" já vem marcado, e as dos dias que já passaram ficam com o nome antigo, como no apagar. Salvo, aparece o aviso "Nome trocado para “Café no hotel”." com Desfazer, que devolve a cada cópia o nome que ela tinha.
- "O Partiu encaixa" por regra simples, sem IA. Ligado na gaveta: mostra onde vai entrar antes de salvar, ou avisa que vai para Se der tempo.
- "Se der tempo" como terceira opção em "Quando?" na gaveta (pedido do Lucas em 11/12/2026): sem dia nem horário, com um turno preferido opcional (Qualquer, Manhã, Tarde ou Noite), e o botão vira "Salvar no Se der tempo". Depois das férias, a gaveta já abre nele. O item aparece nas Sugestões para você do Início e no aviso de turno livre do cronograma.
- Início com os três turnos do dia, turno de agora selecionado sozinho, Feito e as Sugestões para você (03, com o assistente desligado). Feito em `/`: "Boa tarde" e "Dia 5 de 16 das férias." (`src/dominio/inicio.ts`), os três cartões de turno, compactos, com o círculo de feita e o "Feito" quando o turno inteiro foi feito, e embaixo o painel do Assistente, o maior bloco da tela, que no desktop ocupa a altura que sobra (desligado até a etapa 3, que ligou o assistente por regras). Antes das férias mostra o primeiro dia; depois, o último. Na lateral, as Sugestões para você: sem IA, elas vêm do Ficou para trás e do Se der tempo (decidido pelo Lucas em 11/12/2026). Cada item que cabe num turno livre aparece já no lugar que o encaixe escolheu (`src/dominio/sugestoes.ts`), primeiro o que ficou para trás e depois o Se der tempo de prioridade alta; Adicionar põe no turno, com Desfazer, e Agora não esconde até recarregar a página. São uma sugestão grande e três menores (duas de 1024 a 1279 px), e o resto em "Mostrar mais". As fotos são provisórias, uma por categoria (`src/imagens/`), até o catálogo da etapa 3, que as manteve: nada de foto por lugar. O Ficou para trás e o Se der tempo em si continuam no cronograma.
- Estados: semana vazia, aviso de modo sem conta, desfazer depois de adicionar (11). Semana vazia e Desfazer feitos no cronograma. Desde a etapa 3, a semana vazia tem "Pedir sugestões", que abre o assistente.
- Tudo salvo no navegador (IndexedDB, `src/repositorio/local`).
- Pronto quando: alguém planeja 16 dias de férias, fecha o navegador e volta com tudo lá.

#### Pendências da etapa 1 (da revisão da tela de férias, 10/12/2026)

Ficaram para depois de propósito. Nenhuma é falha de segurança. Todas resolvidas em 11/12/2026:

- **Erro ao abrir o plano:** cada motivo tem sua mensagem (armazenamento bloqueado, outra aba segurando o banco, plano de uma versão mais nova, erro desconhecido), com o botão Recarregar (`src/repositorio/erros.ts`, `ErroAoAbrirPlano`).
- **IndexedDB que nunca responde:** depois de 8 segundos sem resposta, a abertura desiste e a tela pede "Feche as outras abas do Partiu e recarregue esta página." (`TEMPO_LIMITE_PARA_ABRIR`).
- **`error.tsx`:** um erro inesperado ao montar a tela mostra "Algo deu errado nesta tela", com Tentar de novo e Voltar para o Início (`src/app/error.tsx`, vale para todas as rotas).

- **`crypto.randomUUID` fora do HTTPS:** ele só existe em contexto seguro (HTTPS ou `localhost`), e salvar as férias pelo IP da rede local quebrava. Os ids agora vêm de `novoId` (`src/dominio/ids.ts`): usa o `randomUUID` quando existe e, se não, monta o UUID v4 com `crypto.getRandomValues`, que funciona em qualquer página. Para testar pelo celular, o `next.config.ts` libera os IPs `192.168.*.*` no `npm run dev` (`allowedDevOrigins`); em produção não muda nada.
- **Ano fora da faixa no esquema:** o Zod aponta o erro para a data que está fora, a ida, a volta ou as duas, e não mais sempre para `data_fim` (`src/esquemas/viagem.ts`).
- **Renomear um gosto:** os gostos ficam salvos pela chave (`comer_bem`), e a tela mostra o rótulo de `ROTULO_GOSTO` (`src/dominio/tipos.ts`). Trocar o nome de um gosto agora é só trocar o rótulo. O banco do navegador passou para a versão 2, que troca pelas chaves os rótulos já salvos; no Supabase, a restrição `viagem_gostos_conhecidos` só aceita as chaves conhecidas (`supabase/migrations/20261211120000_gostos_por_chave.sql`).

### 2. Contas (feita em 15/12/2026)

- Entrar, criar conta, esqueci minha senha (02, 12, 13), por e-mail e senha ou com o Google (decidido pelo Lucas em 11/12/2026). E-mail e senha feitos em /entrar, /criar-conta, /esqueci-a-senha e /nova-senha (`src/app/(conta)`, ações em `src/servidor/acoes/conta.ts`): a conta só vale depois do link mandado por e-mail (decidido em 12/12/2026), e o link abre /confirmar, onde um botão confirma por POST, para leitores de e-mail que abrem links sozinhos não gastarem o link. Limite de 10 pedidos por IP em 5 minutos. Na navbar, "Entrar" sem sessão e a inicial do nome com Sair com sessão. A primeira tela é Entrar (decidido pelo Lucas em 12/12/2026): sem sessão, o planejador (Início, Cronograma, Destinos, Configurar férias) leva a /entrar até a pessoa escolher "Usar sem conta", que fica guardado num cookie por um ano (`src/servidor/escolha-de-entrada.ts` e `src/proxy.ts`). Sair volta para Entrar. Sem as variáveis do Supabase, essas telas não existem e o site segue só sem conta. Salvar a nova senha leva ao Início com o aviso "Senha trocada." da tela 13 (feito em 15/12/2026; quem tinha saído para entrar de novo antes de apagar a conta volta para Perfil e conta). Entrar com Google feito (`src/app/(conta)/entrar/google` e `src/servidor/entrada-com-google.ts`): "Continuar com Google" em Entrar e Criar conta, pelo provedor do Supabase Auth com PKCE. A volta troca o código pela sessão e abre o Início; quem desiste na tela do Google volta para Entrar sem aviso. O nome da navbar vem do Google para quem entrou assim. Em Esqueci minha senha, a lembrança "Se você entra com o Google, não precisa de senha" aparece para todo mundo (15/12/2026): o aviso "Essa conta usa o Google para entrar" da tela 13, só para essas contas, revelaria quem está cadastrado. Atenção à CSP: `form-action 'self'` bloqueia o redirecionamento para o Google depois de um formulário, então o "Continuar com Google" começa por um link para uma rota nossa, que redireciona.
- Levar o plano sem conta para a conta no primeiro login: feito em 13/12/2026. Com conta, antes da primeira leitura, o plano deste navegador sobe inteiro numa chamada, com as mesmas ids e tudo ou nada (`src/repositorio/migracao/`, ação `levarPlanoParaConta`, função `migrar_plano`). A cópia local só é apagada depois da confirmação. Se a conta já tinha outra viagem ativa, a pergunta "Qual plano quer ver agora?" aparece antes de a tela abrir. A faixa "Você está sem conta", com o botão "Criar conta para não perder", aparece embaixo da navbar de quem tem plano no navegador e está sem sessão (`src/componentes/AvisoSemConta.tsx`). Desde 14/12/2026 (revisão da etapa 2), a migração pergunta antes, com o e-mail da conta, vai em partes de até 700 KB e só acrescenta o que a conta ainda não tem; quando o plano fica no navegador, um aviso embaixo da navbar oferece levar (`src/componentes/AvisoDoPlanoNoNavegador.tsx`).
- Baixar os dados e apagar a conta (LGPD): feito em 13/12/2026, na página Perfil e conta (`/conta`, versão enxuta da tela 14), aberta pelo menu do avatar. Excluir conta pede o e-mail digitado e usa a função `apagar_minha_conta()`, a única security definer que o app chama (decidido pelo Lucas). Quem apaga volta para Entrar com o aviso "Sua conta foi apagada". Desde 14/12/2026 (revisão da etapa 2), só apaga até 10 minutos depois de entrar, com "Entrar de novo" para quem entrou antes, e o arquivo leva também o registro de acesso da pessoa.
- O tamanho do texto (botão Aa) segue a conta: feito em 15/12/2026. Com conta, a escolha vai para `perfil.tamanho_texto` (ação `salvarTamanhoDoTexto`), e o layout já desenha a página no tamanho da conta, em qualquer computador (`src/servidor/tamanho-do-texto-da-conta.ts`).
- Plano salvo no banco e aberto em qualquer computador: feito em 13/12/2026. Com sessão, as telas usam o repositório remoto (`src/repositorio/remoto`), que chama as ações de servidor de `src/servidor/acoes/plano.ts`. Elas gravam pelas funções do Postgres de `supabase/migrations/20261213000000_gravacoes_do_plano.sql`, tudo ou nada, com as mesmas regras do navegador. Quem escolhe o modo é o `ProvedorDoRepositorio`, no layout, a partir da sessão. Os mesmos testes de contrato rodam contra o IndexedDB e contra o Supabase, mais os ataques entre pessoas e o teste de injeção de SQL. Quem entra com um plano sem conta neste navegador leva ele para a conta (item anterior).
- Segurança: RLS, CAPTCHA e limites no login, cookies seguros, CSRF, validação no servidor, testes de acesso entre usuários. Feito em 13/12/2026: o CAPTCHA é o Turnstile, da Cloudflare, em Entrar, Criar conta, Esqueci minha senha e nos reenvios do link, conferido pelo Supabase Auth (`src/app/(conta)/Captcha.tsx`). O registro de acesso grava entradas, falhas, cadastros, pedidos de nova senha, trocas de senha, saídas e limites estourados, por 90 dias (`src/servidor/seguranca/registro-de-acesso.ts`). Os cookies da sessão saem com HttpOnly e Secure. O e-mail de produção vai pelo Resend, configurado no painel do Supabase (README).
- Pronto quando: a revisão OWASP passa e nenhum teste lê o plano de outra pessoa. A revisão passou em 13/12/2026 (`docs/revisao-owasp.md`), com três consertos e a lista de riscos aceitos. A revisão de código de fim de etapa foi feita em 14/12/2026 e os achados viraram os PRs #51 a #57, que entraram até 15/12/2026.

### 3. Destinos e assistente por regras (feita em 22/12/2026)

O Lucas não paga nada de IA (decidido em 15/12/2026, de forma definitiva). Por isso, os destinos vieram para antes do assistente com IA, e o assistente da etapa 3 funciona por regras. O plano detalhado está em [plano-etapa-3.md](plano-etapa-3.md).

- Catálogo de destinos e programas escrito pela equipe, com a fonte de cada programa, começando por 12 destinos.
- Destinos (09) com busca por nome, Configurar férias completo e o rascunho das férias montado por regra (10).
- Programas do catálogo no cartão "Sugestões para você".
- Assistente por regras no Início e em tela própria (03 e 04): conversa por botões, texto livre por palavras-chave, perguntas proativas por regra, Adicionar com Desfazer. Funciona com e sem conta.
- Pedidos livres que as regras não entendem vão para o plano grátis do Groq, numa conta sem cartão, que só traduz a frase para os filtros dos botões (decidido em 15/12/2026). Com conta, até 5 por pessoa por dia e 90 por dia no site inteiro (decidido em 17/12/2026).
- Experimento "Pedir ideias à sua IA": a pessoa cola um pedido pronto na IA que já usa e traz a resposta de volta.
- Pronto quando: os PRs 1 a 11 do plano entram e a revisão de fim de etapa é feita. Os PRs entraram até 20/12/2026 (o último, o script de candidatos da Wikidata). A revisão de código de fim de etapa foi feita em 20/12/2026, de `86ec743` a `1ff4a32`, e os achados viraram os PRs #77 a #81, que entraram até 21/12/2026. O que ficou para depois está no fim de [plano-etapa-3.md](plano-etapa-3.md).

### 4. Assistente com IA

- Conversa em texto livre entendida por uma IA, escolhendo programas do catálogo.
- Só entra se não custar nada para o Lucas: plano grátis de API sem cartão (conferindo os termos e a LGPD), IA no navegador da pessoa, ou uma forma de cobrar que pague a conta.

### 5. Refinamentos

- Voz no Falar, celular (responsivo ou instalável), modo escuro.

## Suposições

| Suposição | Afeta |
|---|---|
| Só web, desktop primeiro | Stack, etapa 5 |
| Uma viagem ativa por vez; as anteriores ficam guardadas (decidido) | Etapa 1 |
| Cada pessoa planeja sozinha | Etapas 2 e 4 |
| Só português, reais e destinos no Brasil | Etapa 3 |
| "Feito" é marcado pela pessoa | Etapa 1 |
| "O Partiu encaixa" pode ser regra simples no MVP | Etapa 1 |
| Catálogo de destinos é lista fixa da equipe, em arquivos do repositório | Etapa 3 |
| Login por e-mail e senha ou com o Google (Google decidido em 11/12/2026) | Etapa 2 |
| O formulário não pergunta o fuso: toda viagem nasce no horário de Brasília (`FUSO_PADRAO`) | Etapas 1 e 3 |

## Decisões em aberto

- [x] O MVP inclui o assistente? Não (decidido em 09/12/2026).
- [ ] Quem vai desenvolver, e com quantas horas por semana?
- [x] Desktop ou celular primeiro? Desktop; celular depois, provavelmente em React Native (decidido em 10/12/2026).
- [x] De onde vêm os programas que o assistente sugere? De um catálogo escrito pela equipe, com fonte (decidido em 15/12/2026).
- [x] Quanto custa o assistente e quem paga? O Lucas não paga nada de IA; a IA só entra sem custo para ele (decidido em 15/12/2026, de forma definitiva).
- [x] Compartilhar a viagem? Sim, só leitura (decidido em 23/12/2026).
- [x] Os quatro testes visuais da v4. Decididos em 10/12/2026: fundo areia e ícone preto. Em 23/12/2026: balão da pessoa verde e botão + ao lado do turno.
