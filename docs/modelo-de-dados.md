# Partiu: modelo de dados e regras (v1)

2026-12-09 · Lucas Pacheco Kempfer · cópia do Claude Doc https://claude.ai/artifact/XD44HbiUwMCU3XpPie79to

> O esquema real está em `supabase/migrations/`. Onde este doc e a migração diferirem, a migração vale. Login é pelo Supabase Auth: as tabelas de Sessão e Token de redefinição não existem.

## Resumo

O Partiu guarda uma viagem como uma sequência de dias, e cada dia tem três turnos fixos (Manhã 8h–12h, Tarde 13h–18h, Noite 19h em diante). Toda atividade mora num turno, num dia inteiro ou numa lista sem data ("Se der tempo"). O assistente nunca grava atividade direto: ele cria sugestões, e só o toque em Adicionar transforma sugestão em atividade.

Este documento é a versão 1, escrita a partir do protótipo de telas v4. Tudo que o protótipo não mostra e eu deduzi está marcado com **[Suposição]**. As perguntas que dependem de você estão no fim.

**Escopo do MVP (decidido pelo Lucas):** uma pessoa pode ter várias viagens, com uma ativa por vez. O MVP não tem assistente com IA, só cronograma à mão. As partes do assistente (lotes, sugestões, conversas e o rascunho do destino) seguem descritas aqui para o modelo não fechar a porta, mas ficam para depois.

## Modelo de dados

São nove entidades guardadas e dois valores fixos (turno e categoria). Dia e turno não viram tabelas: o dia sai do intervalo de datas da viagem e o turno é uma lista fixa de três. Todo id é um UUID gerado no aparelho, para o plano sem conta subir para a conta sem trocar ids.

Como as peças se ligam:

- Usuário tem várias Viagens.
- Viagem tem várias Atividades, vários Turnos bloqueados, várias Conversas e vários Lotes de sugestões.
- Conversa tem várias Mensagens; uma mensagem do assistente pode trazer um Lote de sugestões.
- Lote tem várias Sugestões; uma sugestão aceita aponta para a Atividade que criou.
- Destino é um catálogo fixo que a Viagem referencia.

### Valores fixos

| Valor | Opções | Observação |
|---|---|---|
| Turno | manha (8h–12h), tarde (13h–18h), noite (19h em diante) | Horários vêm do guia visual |
| Categoria | ar_livre, cultura, comida_festa, descanso | Cor da bolinha de cada atividade |
| Duração | rapidinho, turno_todo, dia_todo | "Quanto tempo leva?" na tela 07 |
| Ritmo | 1, 2 ou 3 turnos por dia | Tranquilo, Equilibrado, Intenso |
| Quem vai | so_eu, casal, familia, amigos | Tela 10 |

### Usuário

Com o Supabase Auth, escolhido pelo Lucas, e-mail, senha e sessões ficam no esquema auth do Supabase. Esta tabela vira o perfil, com o mesmo id de auth.users, e nosso código nunca toca na senha.

| Campo | Tipo | Nota |
|---|---|---|
| id | uuid |  |
| nome, email | texto | "Boa tarde, Bia" usa o primeiro nome |
| senha_hash | texto | Não fica nesta tabela. O Supabase Auth guarda em auth.users, com bcrypt e salt por usuário. |
| tamanho_texto | 100, 115 ou 130 | Botão Aa; com conta fica aqui e a página abre nele em qualquer computador; sem conta fica no navegador |
| criado_em | data e hora |  |

### Viagem

| Campo | Tipo | Nota |
|---|---|---|
| id | uuid |  |
| dono_id | uuid ou vazio | Vazio enquanto está só no navegador |
| destino_id | uuid ou vazio | O destino do catálogo (`src/catalogo/`), escolhido na tela Destinos. Vazio para destino digitado livre. Sem chave estrangeira: o catálogo fica em arquivos, e um id que saiu dele vira destino livre na tela |
| nome_destino | texto | "Rio de Janeiro" |
| fuso | texto (ex.: America/Sao_Paulo) | **[Suposição]** define o "Agora" e quando um turno acaba |
| data_inicio, data_fim | data | 19/12 a 03/01 = 16 dias |
| quem_vai | valor fixo |  |
| ritmo | 1 a 3 | Teto de turnos ocupados por dia, usado pelo encaixe |
| gostos | lista de chaves | praia, trilha, museus, comer_bem, vida_noturna, compras, parques. A tela mostra o rótulo ("Comer bem", `ROTULO_GOSTO`), que pode mudar sem mexer no que está salvo. Gosto novo entra em `GOSTOS` e numa migração que acrescenta a chave à restrição `viagem_gostos_conhecidos` |
| criado_em, atualizado_em | data e hora |  |
| ativa | sim/não | Só uma viagem ativa por pessoa; ativar outra desativa a atual. Início e Cronograma mostram a ativa. |

### Turno bloqueado

"Algum turno já ocupado?" na tela 10 e "deixa a tarde livre" no assistente.

| Campo | Tipo | Nota |
|---|---|---|
| id, viagem_id | uuid |  |
| data | data |  |
| turno | valor fixo |  |
| motivo | texto opcional | "Preparativos da ceia" |

### Atividade

| Campo | Tipo | Nota |
|---|---|---|
| id, viagem_id | uuid |  |
| titulo | texto | "Almoço no Bar Urca" |
| data | data ou vazio | Vazio = está em "Se der tempo" |
| turno | valor fixo ou vazio | Vazio quando duração é dia_todo ou sem data |
| turno_preferido | valor fixo ou vazio | O chip "Tarde" em "Se der tempo" |
| duracao | valor fixo |  |
| horario | hora ou vazio | Opcional na tela 07 |
| local | texto ou vazio | Bairro, endereço ou nome do lugar |
| nota | texto ou vazio | "ingresso já comprado" |
| categoria | valor fixo ou vazio | Em "Mais opções" |
| prioridade | alta, normal | **[Suposição]** só dois níveis |
| ao_ar_livre | sim/não | Em "Mais opções"; serve para clima depois |
| data_fixa | sim/não | O alfinete da "Ceia de Natal"; o encaixe nunca move |
| serie_id | uuid ou vazio | "Repetir todo dia" cria uma cópia por dia com o mesmo serie_id |
| preco | texto ou vazio | "De graça", "até R$ 30" |
| ordem | número | Posição dentro do turno quando não há horário |
| estado | planejada, feita, ficou_para_tras, descartada | Ver regras abaixo |
| feita_em | data e hora ou vazio |  |
| origem | manual, sugestao, rascunho | Gravada na criação; editar não troca. Vazio no pedido vale manual |
| sugestao_id | uuid ou vazio | O id do programa do catálogo de onde a atividade veio, sem chave estrangeira (o catálogo fica em `src/catalogo/`) |
| criado_em, atualizado_em, apagado_em | data e hora | apagado_em permite o Desfazer e a sincronização |

**Fora do MVP:** Lote de sugestões, Sugestão, Conversa e Mensagem existem só para o assistente. Na etapa 3 eles não viraram tabelas: o rascunho e as sugestões vêm do catálogo em arquivos e ficam só na tela. O que fica gravado é a origem da atividade (rascunho ou sugestão) e o id do programa em sugestao_id.

### Lote de sugestões

Agrupa sugestões que chegaram juntas: "Achei três programas", o rascunho de 41 atividades, a fila "Sugestões para você".

| Campo | Tipo | Nota |
|---|---|---|
| id, viagem_id | uuid |  |
| tipo | conversa, fila_inicio, rascunho_destino |  |
| mensagem_id | uuid ou vazio | Quando veio de uma conversa |
| estado | aberto, salvo, substituido | "Gerar de novo" substitui o rascunho |
| criado_em | data e hora |  |

### Sugestão

| Campo | Tipo | Nota |
|---|---|---|
| id, lote_id | uuid |  |
| tipo | atividade, bloquear_turno | A pergunta "Quer que eu deixe a tarde livre?" é do tipo bloquear_turno |
| titulo, local, preco, categoria, etiquetas | como em Atividade | "De graça", "Ao ar livre" |
| data, turno, horario, duracao | proposta do assistente |  |
| motivo | texto | "Entraria no domingo, 27, à tarde, que está livre." |
| estado | pendente, aceita, dispensada, expirada | Adicionar = aceita; Agora não = dispensada |
| atividade_id | uuid ou vazio | Preenchido quando aceita |
| ordem | número | Posição na fila "1 de 8" |

### Conversa e Mensagem

| Entidade | Campos | Nota |
|---|---|---|
| Conversa | id, viagem_id, usuario_id, iniciada_em, encerrada_em | "Nova conversa" encerra a atual e abre outra |
| Mensagem | id, conversa_id, autor (usuario, assistente), texto, entrada (texto, voz), criado_em | O histórico agrupa por dia ("Ontem", "Hoje") |

### Destino (catálogo)

| Campo | Tipo | Nota |
|---|---|---|
| id | uuid |  |
| nome, frase | texto | "Praia, morro e cidade no mesmo dia." |
| tipo | praia, serra, cidade_historica, cachoeiras, interior, em_casa | Os grupos da tela 09 |
| foto, fuso, cidade, estado | texto |  |

**[Suposição]** O catálogo é editado por vocês, não pelo usuário. O destino digitado livre vira só nome_destino na viagem.

## Regra: "O Partiu encaixa"

O encaixe escolhe o primeiro turno livre que respeita o ritmo da viagem, preferindo o turno que combina com a categoria. Ele não grava nada sozinho: mostra "Vai entrar aqui" no cronograma e só salva quando a pessoa toca em Salvar no cronograma.

### Quanto cada atividade ocupa

- **Rapidinho** ocupa 1 de 3 vagas do turno. Um turno aguenta até 3 rapidinhos. **[Suposição]**
- **O turno todo** ocupa as 3 vagas do turno.
- **O dia todo** ocupa os 3 turnos do dia.
- Turno bloqueado conta como cheio.
- Um dia está "no ritmo" quando o número de turnos com alguma atividade é menor que o ritmo da viagem (Tranquilo 1, Equilibrado 2, Intenso 3).

### Passo a passo

1. Monta os candidatos: todos os turnos do próximo turno que ainda não começou até o fim da viagem. Turnos que já passaram ou o turno de agora ficam de fora.
2. Tira os turnos sem vaga para a duração pedida. Para o dia todo, só entram dias sem nenhuma atividade e sem bloqueio.
3. Se a pessoa deu horário, só entra o turno daquele horário (ver tabela abaixo).
4. Separa em dois grupos: dias ainda no ritmo e dias que já bateram o ritmo. Só usa o segundo grupo se o primeiro estiver vazio.
5. Dentro do grupo, dá pontos e escolhe o maior. Em empate, ganha a data mais cedo.
6. Se nenhum turno serve, a atividade vai para "Se der tempo". A gaveta avisa antes de salvar: "Não achei um turno livre. Vai para Se der tempo."

### Pontos

| Critério | Pontos | Exemplo |
|---|---|---|
| Turno que a pessoa já tinha escolhido | +4 | O turno preferido de um item do Se der tempo, ou onde estava o que ficou para trás (Sugestões para você, no Início) |
| Turno combina com a categoria | +3 | Ao ar livre na manhã, Comida e festa na noite, Cultura na tarde |
| Turno está vazio | +2 | Prefere não amontoar rapidinhos |
| Dia tem menos atividades que a média da viagem | +1 | Espalha ao longo das férias |
| Dia seguinte a um dia todo | −1 | Descanso depois do bate-volta |

**[Suposição]** Os pesos são um ponto de partida, para ajustar quando houver uso real.

### Horário

O horário é opcional e o encaixe não inventa horário. Se a pessoa digitou um, ele decide o turno:

| Horário digitado | Turno |
|---|---|
| Até 11h59 | Manhã (07:30 também cai aqui) |
| 12h00 a 18h59 | Tarde (12:30 do almoço cai aqui, como na tela 05) |
| 19h00 em diante | Noite |

Dentro do turno, atividades com horário ficam em ordem de horário; as sem horário ficam depois, na ordem em que entraram.

**[Suposição]** As faixas 12h–13h e 18h–19h não aparecem no guia visual; puxei para a Tarde.

## Regra: "Ficou para trás" e "Se der tempo"

Uma atividade vira "Ficou para trás" quando o dia dela termina e ninguém marcou como feita. Esperar o fim do dia, e não o fim do turno, evita acusar algo que a pessoa só esqueceu de marcar à tarde.

### Quando muda de estado

| De | Para | Quando |
|---|---|---|
| planejada | feita | A pessoa toca no círculo da atividade |
| feita | planejada | A pessoa desmarca |
| planejada | ficou_para_tras | O dia da atividade acabou (às 4h do dia seguinte, no fuso da viagem) e ela não foi marcada |
| ficou_para_tras | planejada | "Remarcar para amanhã" ou a pessoa arrasta para outro dia |
| ficou_para_tras | planejada, sem data | "Mandar para Se der tempo" **[Suposição]** botão novo |
| ficou_para_tras | descartada | "Deixa pra lá" **[Suposição]** botão novo |
| qualquer | descartada | A pessoa apaga; fica 6 segundos com Desfazer |

**[Suposição]** O corte às 4h é para a Noite (19h em diante) poder ir até de madrugada.

Quem marca é o app, ao abrir o cronograma: tudo o que passou do corte vai numa gravação só (em lotes de 400), e o banco só muda o estado das que ainda estão planejadas, com data e não apagadas (`marcarComoFicouParaTras`; com conta, a função `marcar_ficou_para_tras`, `supabase/migrations/20261214120000_marcar_ficou_para_tras.sql`). Assim, uma cópia velha aberta em outra aba não desfaz um Feito nem uma edição feita depois.

### O que não vira "Ficou para trás"

- Atividade com data fixa (Ceia de Natal): o compromisso passou, não dá para remarcar. Fica como planejada no dia, sem cobrança.
- Cópias de "Repetir todo dia": a de ontem some sem aviso, porque a de hoje já está lá.
- Turno bloqueado: não é atividade.

### Como o cartão aparece

- O cartão mostra uma atividade por vez, a mais recente primeiro, com o dia e o turno de onde veio ("que estava no domingo de manhã").
- "Remarcar para amanhã" usa o encaixe limitado a amanhã, preferindo o mesmo turno. Se amanhã estiver cheio, oferece "Escolher outro dia".
- Quando a viagem acaba, o que ficou para trás fica só no histórico.

### "Se der tempo"

- É a lista de atividades com data vazia. Cada uma pode ter um turno preferido (o chip "Tarde").
- Entra nela quem a pessoa manda para lá, com "Se der tempo" em "Quando?" na gaveta Nova atividade (com o turno preferido, ou Qualquer), e quem o "O Partiu encaixa" não acha onde pôr.
- Nada sai dessa lista sozinho. No MVP, sem assistente, o item aparece em dois lugares, sempre com Adicionar e Agora não: no cronograma, ao lado de um turno livre de hoje ou amanhã que combina com o turno preferido; e em "Sugestões para você", no Início, já no turno livre que o encaixe escolher, em qualquer dia das férias (`src/dominio/sugestoes.ts`; decidido pelo Lucas em 11/12/2026). O que ficou para trás também entra nas sugestões, antes do Se der tempo.
- Sem conta funciona igual, porque nada disso depende do assistente. Na etapa 3, as Sugestões para você ganharam também programas novos, vindos do catálogo de destinos.

## Regra: migração do plano sem conta para a conta

O plano sem conta sobe inteiro para a conta no primeiro login, com os mesmos ids, e só é apagado do navegador depois que o servidor confirma. Como os ids nascem no aparelho, mandar duas vezes não duplica nada.

### O que fica no navegador sem conta

- Uma viagem só, com atividades, turnos bloqueados e "Se der tempo". **[Suposição]** limite de uma viagem.
- A preferência de tamanho de texto.
- Nada de conversa, sugestão ou lote: o assistente pede conta.
- Guardado em IndexedDB, não em cookie. **[Suposição]**

### Passo a passo no login ou no cadastro

Feito em 13/12/2026: `src/repositorio/migracao/`, a ação `levarPlanoParaConta` (`src/servidor/acoes/migracao.ts`) e a função `migrar_plano` (`supabase/migrations/20261213120000_levar_plano_para_a_conta.sql`). Desde 14/12/2026 pergunta antes, vai em partes e só acrescenta (`20261214000000_levar_plano_so_acrescenta.sql`).

1. Com conta, antes da primeira leitura da página, o app olha se há plano neste navegador. Sem plano, é só uma leitura rápida do IndexedDB. Sem armazenamento (janela anônima), não há plano para levar. Se o IndexedDB não abrir por outro motivo (outra aba segurando o banco, uma aba de uma versão antiga do site), o aviso embaixo da navbar diz "Não deu para conferir se este navegador guarda um plano feito sem conta. Feche as outras abas do Partiu e recarregue a página", com "Recarregar a página".
2. Pergunta "Levar o plano deste navegador para a sua conta?", com o e-mail da conta e as viagens. "Agora não", Esc ou um clique fora deixam o plano aqui, e um aviso embaixo da navbar oferece levar depois.
3. Envia todas as viagens locais como estão, com as atividades (menos as apagadas, que só esperavam um Desfazer) e os turnos ocupados, em partes de até 700 KB (o servidor aceita até 1 MB por pedido). O dono vem da sessão. Cada parte entra tudo ou nada, e só acrescenta o que a conta ainda não tem: uma viagem ou atividade que já está na conta fica como está, então mandar de novo não duplica nem grava por cima.
4. Se a conta já tem outra viagem ativa, pergunta "Qual plano quer ver agora?", com as duas viagens. As duas ficam guardadas e não juntamos atividade por atividade. Esc ou um clique fora deixam a da conta. Se a conta não tem viagem ativa, a que subiu vira a ativa. A tela espera a resposta para abrir, já com a viagem escolhida.
5. Com a confirmação de todas as partes, apaga a cópia local. Se uma falhar, mantém tudo local e mostra o aviso "Não deu para levar o plano deste navegador para a sua conta", com "Tentar de novo" (o limite é de 20 pedidos por hora).
6. A partir daí, com conta, o plano é lido da conta; o navegador não guarda cópia.

O banco marca de novo `criado_em` e, nas atividades feitas, `feita_em`: elas passam a ter a hora da subida.

### Avisos

- A faixa "Você está sem conta. O plano fica salvo só neste navegador." aparece embaixo da navbar enquanto houver plano neste navegador, só com as contas ligadas (`src/componentes/AvisoSemConta.tsx`).
- O botão "Criar conta para não perder" leva para o cadastro e, ao voltar, roda a migração acima.
- Sair da conta não traz o plano de volta para o modo sem conta. **[Suposição]**

## Outras regras que as telas pedem

| Tema | Regra | Base |
|---|---|---|
| Turno de agora | Calculado pelo relógio no fuso da viagem: até 11h59 Manhã, 12h a 18h59 Tarde, 19h em diante Noite. Antes das 8h, mostra a Manhã como próxima. | Guia visual: "o turno fica selecionado sozinho" |
| Progresso do dia | "1 de 3 feitas" conta só atividades do dia, sem descartadas nem turnos bloqueados. | Tela 05 |
| Dias que já passaram | Aparecem apagados, mas continuam editáveis para marcar o que foi feito. **[Suposição]** | Tela 05 |
| Dia todo | Reserva os três turnos. Se já houver algo no dia, avisa antes de salvar e deixa salvar mesmo assim. **[Suposição]** | Tela 08 |
| Adicionar sugestão | Cria a atividade na hora, com a data e o turno propostos, e marca a sugestão como aceita. | Tela 04 |
| Desfazer | Fica 6 segundos. Apaga a atividade e devolve a sugestão para pendente na mesma posição da fila. | Tela 11 |
| Agora não | Dispensa a sugestão e não mostra a mesma de novo nesta viagem. **[Suposição]** | Tela 03 |
| Sugestão vencida | Se a data proposta passou ou o turno foi ocupado, a sugestão vira expirada e sai da fila. | Dedução |
| Rascunho do destino | Só para férias novas. Um programa por turno até o ritmo, pulando os turnos bloqueados e os que já começaram, sem repetir programa; prefere os gostos da viagem. Passeio de dia todo, só do catálogo do destino, no segundo dia e depois de três em três, nunca no último. Quando o destino acaba, usa as ideias genéricas. O "x" tira só do rascunho e o "+" traz o próximo programa que serve no turno. Gerar de novo troca a semente do sorteio. Salvar no cronograma grava as férias e depois as atividades, com origem rascunho (`src/dominio/rascunho.ts`). | Tela 10 |
| Pergunta do assistente | "Sim, deixa livre" cria um turno bloqueado. "Não precisa" dispensa. | Tela 03 |
| Mudar datas da viagem | Atividades que ficarem fora das novas datas vão para "Se der tempo", com aviso. **[Suposição]** Cópias de "Repetir todo dia" que ficarem fora saem do plano, para o Se der tempo não encher de itens iguais; as dos dias que continuam ficam (decidido pelo Lucas em 12/12/2026). | Dedução |
| Repetir todo dia | Cria uma cópia em cada dia da viagem a partir do escolhido, no mesmo turno. Dia com o turno ocupado ou acima do ritmo recebe a cópia mesmo assim, com aviso antes de salvar (decidido em 11/12/2026). Apagar pergunta: só esta ou esta e as próximas; as dos dias que já passaram ficam. | Tela 07, Mais opções |

## Segurança

Segurança entra no desenho desde a primeira linha de código: cada requisito abaixo é regra do produto, não tarefa para depois. A referência é o OWASP Top 10, e o app trata dados pessoais, então a LGPD também vale. A seção usa o Supabase (Auth e Postgres), já decidido; onde ele já resolve, o texto diz o que configurar.

### Quem cuida de contas e sessões

| Peça | Quem cuida | Nota |
|---|---|---|
| Senha | Supabase Auth | bcrypt com salt em auth.users. Nenhuma tabela nossa guarda senha |
| Sessão | Supabase Auth | Token de acesso curto e refresh token com rotação. Sair revoga; trocar a senha encerra as outras sessões |
| Redefinição de senha | Supabase Auth | Link de uso único com validade curta |
| Registro de acesso | Servidor do Partiu | Tabela `registro_acesso` (decidido pelo Lucas em 13/12/2026): entrada, falha, cadastro, pedido de nova senha, troca de senha, saída e limite estourado, com IP e navegador. O servidor só insere, sem a chave secreta; a pessoa lê só as próprias linhas, no "Baixar meus dados" |

### Contas e senhas

- Senha mínima de 10 caracteres e proteção contra senhas vazadas ligadas nas configurações do Supabase Auth.
- Contra força bruta e credential stuffing: limites de taxa do Supabase Auth em login, cadastro e redefinição, mais o CAPTCHA Turnstile (decidido pelo Lucas em 13/12/2026) em Entrar, Criar conta, Esqueci minha senha e nos reenvios do link.
- A mensagem de erro é a mesma para e-mail que não existe e senha errada ("E-mail ou senha incorretos"). "Esqueci minha senha" responde igual exista ou não a conta.
- Confirmação de e-mail obrigatória antes de usar a conta.

### Sessão e CSRF

- Sessão guardada em cookie pelo servidor Next.js (pacote @supabase/ssr), com Secure e SameSite=Lax. Nada de token em localStorage, para um XSS não conseguir roubá-lo.
- Toda ação que muda dados confere a origem da requisição (Server Actions do Next.js já fazem isso) e, nas rotas de API próprias, exige token anti-CSRF.
- O servidor valida o token com o Supabase a cada requisição, em vez de confiar no que o navegador diz sobre o usuário.

### Controle de acesso (IDOR e escalada de privilégio)

- Row Level Security ligado em todas as tabelas, com a política dono_id = auth.uid() em Viagem e, por ela, em Atividade, Turno bloqueado e, depois, Conversa e Sugestão. Tabela sem política não entra em produção.
- A chave service_role do Supabase só existe no servidor, nunca no navegador.
- Recurso de outra pessoa responde 404, não 403, para não confirmar que ele existe.
- O servidor ignora campos que o cliente não pode mudar, como dono_id e criado_em. A API aceita só uma lista fechada de campos por rota.
- Teste automatizado que tenta ler e editar a viagem de outro usuário, rodando a cada mudança.

### Injeção e XSS

- Banco acessado só por consultas parametrizadas ou ORM. Nenhuma consulta montada com texto do usuário.
- Toda entrada é validada no servidor com esquema (tamanho máximo, tipo, datas dentro da viagem). Validação no navegador é só conforto.
- Texto do usuário (título, local, nota) é sempre exibido escapado. Nada de innerHTML com dado do usuário.
- Content-Security-Policy sem scripts inline, mais os cabeçalhos X-Content-Type-Options, Referrer-Policy e frame-ancestors.
- O plano sem conta, ao subir na migração, passa pela mesma validação de qualquer outra entrada.

### DoS e abuso

- Limite de requisições por IP e por usuário, mais apertado em login, cadastro e redefinição de senha.
- Limite de tamanho de corpo da requisição e de quantidade (ex.: no máximo 500 atividades por viagem).
- CDN ou proxy com proteção contra DDoS na frente do servidor. **[Suposição]** a escolha depende da hospedagem.

### Segredos e criptografia

- Segredos (senha do banco, chaves) ficam em cofre ou variáveis de ambiente. O .env fica no .gitignore e o repositório tem só um .env.example sem valores.
- Varredura de segredos no repositório e de dependências vulneráveis na integração contínua.
- Em trânsito: HTTPS com TLS 1.2 ou superior em tudo, HSTS ligado e conexão com o banco também por TLS.
- Em repouso: banco e backups criptografados pelo provedor (AES-256). **[Suposição]** sem criptografia campo a campo na v1, porque o app não guarda dado sensível além de nome e e-mail.

### LGPD

- A pessoa pode baixar seus dados e apagar a conta. Apagar a conta remove viagens, atividades e sessões.
- Logs não guardam conteúdo das atividades, só eventos de acesso, e são apagados depois de 90 dias (decidido pelo Lucas em 13/12/2026; uma tarefa diária do `pg_cron` apaga o `registro_acesso` antigo).
- Os dois ficam em Perfil e conta (`/conta`). Baixar meus dados monta um arquivo JSON com a conta (com o que o Google mandou, para quem entra com ele), as viagens, as atividades (as apagadas com Desfazer também), os turnos ocupados e o registro de acesso da pessoa (`src/servidor/dados-da-conta.ts`). Excluir conta pede o e-mail digitado e uma entrada de até 10 minutos atrás, e chama `apagar_minha_conta()` (`supabase/migrations/20261213200000_apagar_a_conta.sql`), que apaga o usuário do Supabase Auth: perfil, viagens, atividades, turnos ocupados e sessões vão junto, e o registro de acesso fica sem o dono.

## Perguntas em aberto

As quatro primeiras mudam o modelo de dados; as outras só mudam regras.

- [ ] Sem conta dá para ter mais de uma viagem, ou só uma?
- [x] Viagem compartilhada: entra, só leitura (decidido em 23/12/2026). O modelo ainda tem um dono só; como funciona o link está em aberto.
- [ ] A prioridade em "Mais opções" é alta/normal ou tem mais níveis?
- [ ] O catálogo de destinos é fechado (vocês cadastram) ou a pessoa pode digitar qualquer cidade?
- [ ] Um rapidinho ocupa um terço do turno, como supus, ou outra medida?
- [ ] O corte de "Ficou para trás" às 4h do dia seguinte faz sentido, ou prefere no fim do turno?
- [ ] O cartão "Ficou para trás" ganha os botões "Mandar para Se der tempo" e "Deixa pra lá"?
- [ ] O encaixe deve sugerir um horário quando a pessoa não dá nenhum, ou deixa só o turno?
- [ ] Atividade de data fixa que já passou: some do cartão (como supus) ou conta como feita?
