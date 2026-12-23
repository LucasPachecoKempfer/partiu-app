# Partiu: plano da etapa 3 (destinos e assistente por regras)

2026-12-15 · parte de `main` em 8b86cde · **feita em 22/12/2026**, com a revisão de fim de etapa ([o que ficou para depois](#o-que-ficou-para-depois))

## Resumo

A etapa 3 deixa o Partiu sugerir programas sem usar IA. O Lucas decidiu, em 15/12/2026 e de forma definitiva, que não paga nada de IA. Então a etapa troca de lugar com a antiga etapa 4: primeiro vêm o catálogo de destinos e de programas, o rascunho das férias e um assistente que funciona por regras. A IA fica para a etapa 4, e só entra se não custar nada para o Lucas.

O assistente segue o visual das pranchas 03 e 04, mas conversa por botões: ele pergunta, a pessoa escolhe. O campo de texto continua lá para pedidos específicos, como "museu na segunda à tarde". O app tenta entender por palavras-chave e, quando não consegue, pede ajuda ao plano grátis do Groq, que só traduz a frase para os mesmos filtros dos botões. Os programas vêm do catálogo, que é escrito pela equipe e revisado. Nada entra no cronograma sem a pessoa tocar em Adicionar ou em Salvar no cronograma.

Sugerir não custa nada: os programas vêm do catálogo, e o Groq é usado sem cartão cadastrado, então não tem como cobrar. Por isso o assistente também funciona sem conta, e a trava "O assistente precisa de uma conta" da prancha 11 sai do plano. Sem conta, só o Groq fica de fora.

## O que entra e o que fica fora

**Entra na etapa 3**

- **Catálogo:** destinos e programas, escrito pela equipe, com a fonte de cada programa. Começa com poucos destinos e cresce aos poucos.
- **Destinos (prancha 09):** tipos com foto (Praia, Serra, Cidade histórica, Cachoeiras, Interior e Em casa), os destinos de cada tipo e a busca por nome.
- **Configurar férias completo (prancha 10, à esquerda):** a viagem ligada ao destino do catálogo, com a foto e a frase do destino.
- **Rascunho do assistente (prancha 10, à direita):** montado por regra a partir do catálogo, respeitando o ritmo, os gostos e os turnos ocupados. Tem o x para tirar, o + para acrescentar em cada turno, "Gerar de novo", "Salvar no cronograma" e "Prefiro montar do zero".
- **Sugestões para você:** os programas do catálogo entram na mesma fila do Ficou para trás e do Se der tempo, até 8 de cada vez.
- **Assistente por regras:** no painel do Início (prancha 03) e na tela própria `/assistente` (prancha 04). Conversa por botões, texto livre simples, perguntas proativas por regra, e Adicionar com Desfazer.
- **"Pedir sugestões" na semana vazia** (prancha 11).
- **Pedidos livres com o Groq:** o que as regras não entendem vai para o plano grátis do Groq, que devolve só o filtro (dia, turno, tipo, preço). Com conta e com limite por pessoa.
- **Experimento "Pedir ideias à sua IA":** o Partiu monta um pedido pronto, a pessoa cola na IA que ela já usa de graça e traz a resposta de volta.

**Fica para a etapa 4 (assistente com IA)**

- Conversa em texto livre de verdade, em que a IA também conversa e explica, e não só traduz o pedido. Só entra se não custar nada para o Lucas: um plano grátis de API sem cartão (conferindo os termos e a LGPD), uma IA no navegador da pessoa ou uma forma de cobrar que pague a conta.

**Fica para a etapa 5**

- Voz: o botão Falar aparece desligado, como hoje.
- Assistente em tela cheia no celular (tela 20).
- "Em casa: programas perto de mim", que precisa da localização da pessoa. Até lá, Em casa mostra só as ideias que servem em qualquer lugar.

## Decisões

### Precisam de você

| # | Decisão | Recomendação |
|---|---|---|
| 1 | Quais destinos entram primeiro | **Decidido em 15/12/2026:** Rio de Janeiro, Florianópolis, Gramado (com Canela), Salvador, Maceió, Porto de Galinhas, Foz do Iguaçu, Fortaleza, João Pessoa, Porto Seguro, Recife (com Olinda) e Natal. Os outros entram aos poucos, em PRs próprios. |
| 2 | Quem escreve o catálogo | Eu rascunho cada destino nas nossas sessões, com a fonte de cada programa (site oficial, secretaria de turismo ou guia de viagem), e você revisa no pull request. Não custa dinheiro, só o seu tempo de revisão. O risco de lugar fechado ou errado fica menor porque cada item tem fonte e data de conferência, e o cartão mostra "Confira antes de ir". |
| 3 | Quem desenvolve e com quantas horas | Está em aberto desde a etapa 0. |

### Posso seguir com a recomendação se você não disser nada

| # | Decisão | Recomendação |
|---|---|---|
| 4 | Assistente sem conta | Funciona para todos. Sem IA, não há custo para limitar. |
| 5 | Onde fica a conversa | Só na tela, sem histórico guardado: as respostas são montadas na hora a partir do plano e do catálogo. O "Ontem / Hoje" da prancha 04 não entra. Isso dispensa tabelas novas, RLS e LGPD da conversa. |
| 6 | Agora não | Fica guardado no navegador, por viagem, e não mostra o mesmo programa de novo nesta viagem. Vale nos dois modos, com e sem conta. |
| 7 | Onde fica o catálogo | Em arquivos do repositório (`src/catalogo/`, um por destino), validados por Zod nos testes, e não numa tabela. Quem edita é a equipe, por pull request. Funciona sem conta e não pede RLS. |
| 8 | Horário no rascunho | A prancha 10 mostra horários (08:00, 10:00). O rascunho só mostra horário quando o programa do catálogo tem um horário típico. Sem isso, fica só o turno, como no encaixe de hoje. |
| 9 | Destino digitado livre (fora do catálogo) | Continua valendo. O rascunho e as sugestões usam as ideias genéricas, que servem em qualquer lugar ("pôr do sol num mirante", "feira de rua"). |
| 10 | Perguntas proativas | Por regra, a partir de datas fixas (Natal, Réveillon, Carnaval) e do plano (ritmo estourado, dia sem nada). |
| 11 | Textos das pranchas | Trocar "Coloquei na quarta à tarde" e "Separei o sábado" por frases que não dão a entender que o assistente gravou sozinho, como "Sugiro a quarta à tarde". |
| 12 | Cor do balão da pessoa | Verde `#DFEEEA`, como no protótipo. O teste da prancha 00 foi fechado em 23/12/2026: fica o verde. |
| 13 | Serviço de IA para os pedidos livres | **Decidido em 15/12/2026: o plano grátis do Groq**, numa conta sem cartão. |
| 14 | Limite de pedidos livres | 5 por pessoa por dia e 90 no site inteiro, contados no Redis (decidido em 17/12/2026, quando o plano grátis caiu; a recomendação era 10 por pessoa). |

## O catálogo

Cada destino é um arquivo em `src/catalogo/destinos/`, por exemplo `rio-de-janeiro.ts`, com os dados do destino e a lista de programas. Um teste de unidade passa todos os arquivos pelo esquema Zod e confere as regras: ids únicos, categorias e turnos válidos, nada sem fonte.

Destino novo entra em dois lugares (desde o PR 6): na lista `DESTINOS` de `src/catalogo/index.ts` e em `src/catalogo/carregar-destino.ts`. O segundo existe para o navegador baixar só os programas do destino da viagem, e não o catálogo inteiro. O teste do catálogo avisa quando as duas listas não batem.

| Campo do destino | Exemplo |
|---|---|
| `id` | UUID fixo, que vai em `viagem.destino_id` |
| `nome`, `frase` | "Rio de Janeiro", "Praia, morro e cidade no mesmo dia." |
| `tipo` | `praia`, `serra`, `cidade_historica`, `cachoeiras`, `interior` |
| `slug`, `estado`, `fuso` | "rio-de-janeiro" (nome do arquivo e do endereço), "RJ", "America/Sao_Paulo" |

| Campo do programa | Exemplo |
|---|---|
| `id` | UUID fixo |
| `titulo`, `local` | "Pôr do sol no Arpoador", "Ipanema" |
| `categoria` | `ar_livre`, `cultura`, `comida_festa`, `descanso` (as mesmas da atividade) |
| `gostos` | `praia`, `trilha`, `museus` (os mesmos da viagem) |
| `duracao` | `rapidinho`, `turno_todo`, `dia_todo` |
| `turnos` | Os turnos em que faz sentido, por exemplo só `tarde` |
| `horario_tipico` | Opcional, como "17:00" |
| `preco` | `de_graca`, `ate_30`, `ate_100`, `mais_de_100` |
| `ao_ar_livre` | `true` (para a pergunta "e se chover?") |
| `dica` | "Chegue uma hora antes para pegar lugar na pedra." |
| `fonte`, `conferido_em` | Link da fonte e a data em que foi conferido |

- **Ideias genéricas:** ficam num arquivo à parte, sem destino. Servem para destino digitado livre, para Em casa e para quando o catálogo do destino acabar.
- **Fotos:** uma por tipo de destino, como na prancha 09, e as fotos por categoria que já existem para os programas. Nada de foto por lugar, que pediria licença de cada imagem.
- **Licença:** escrever os programas a partir de sites oficiais e guias é curadoria nossa, com texto nosso. Copiar listas do OpenStreetMap traria a licença ODbL para o catálogo, então ele fica fora (veja o destino novo, abaixo).
- **Sem API de lugares no app (decidido em 15/12/2026):** as APIs grátis (OpenStreetMap, Wikidata, Wikivoyage) dão nome e endereço, mas não turno, duração, preço nem dica, e as completas (Google Places, TripAdvisor) pedem cartão. O app lê só o catálogo, sem chamar serviço de fora.
- **Destino novo mais rápido (feito no PR 11):** um script rodado à mão (`npm run catalogo:candidatos -- <cidade>`) busca na Wikidata os lugares turísticos da cidade e escreve uma lista de candidatos fora do repositório. Quem escreve o destino usa a lista como ponto de partida, completa turno, duração, preço e dica com texto próprio e confere cada item numa fonte. Passo a passo em [destino-novo.md](destino-novo.md).
- **Só a Wikidata, sem o OpenStreetMap (decidido pelo Lucas em 18/12/2026):** a Wikidata é CC0. A diretriz da OSMF sobre o que é "substancial" só dispensa extrações de menos de 100 itens feitas uma vez, e diz que extrações pequenas repetidas contam como uma grande; uma por destino novo seria isso, e o catálogo correria o risco de cair na ODbL. A Wikidata acha menos ao ar livre (minas, mirantes, cachoeiras pequenas) e quase nada de comida, e o guia completa.
- **Tamanho:** o servidor lê só o arquivo do destino da viagem, e não o catálogo inteiro.

## O rascunho das férias

Uma função pura, `montarRascunho`, em `src/dominio/rascunho.ts`:

1. Para cada dia da viagem, ocupa os turnos até o teto do ritmo, pulando os turnos bloqueados e os que já começaram. Quais turnos encher é sorteado; na tela, eles aparecem na ordem do dia.
2. Em cada turno, escolhe um programa do destino que combina com o turno, sem repetir na mesma viagem. Entre os que servem, sorteia um dos que têm mais gostos em comum com a viagem. O horário típico só aparece quando o programa cai no turno dele.
3. Um passeio de dia todo do destino (nunca uma ideia genérica) pode ocupar o segundo dia e depois um a cada três, num dia sem turno ocupado e nunca no último dia.
4. Quando os programas do destino acabam, usa as ideias genéricas. Quando acabam também, deixa o turno livre. Como nada se repete, o rascunho nunca passa do número de programas do destino mais as ideias.
5. "Gerar de novo" troca a semente do sorteio, e a mesma semente gera sempre o mesmo rascunho, o que permite testar.

O x e o + ficam guardados à parte do rascunho montado: tirar um programa não sorteia os outros de novo, e mudar as datas ou o ritmo remonta o rascunho sem esquecer o que a pessoa tirou (o programa tirado não volta em outro dia nem em outro turno). O + traz o próximo programa que serve no turno e ainda não está no rascunho nem foi tirado, e não aparece num turno ocupado ou que já começou. Quando o rascunho é montado de novo, fica escondido (até o motivo passar) o acrescentado que saiu das datas, que caiu num turno ocupado ou já começado, ou num dia que ganhou um passeio de dia todo; e se o sorteio novo traz um programa que a pessoa acrescentou, vale o lugar que ela escolheu.

**Só para férias novas** (decidido no PR 5): em férias que já existem, a tela continua com o resumo e "Salvar férias". O cronograma delas já começou, e a tela de férias não lê as atividades; as sugestões para elas chegam pelo Início (PRs 6 e 7).

O rascunho fica só na tela até "Salvar no cronograma", que grava as férias e depois as atividades pelo `salvarAtividades` que já existe (tudo ou nada), com `origem: "rascunho"` e o id do programa em `sugestao_id`. A dica do programa vira a nota da atividade, e a faixa de preço vai como texto ("Até R$ 30"). Se as atividades falharem, as férias já estão salvas, e a tela diz isso ("As férias foram salvas, mas não deu para confirmar que o rascunho entrou no cronograma"); o rascunho e o formulário travam até salvar dar certo, e tentar de novo grava só as atividades, as mesmas e com as mesmas ids (uma falha nas férias já salvas destravaria um rascunho que pode ter entrado). Quem não quiser tentar de novo segue pelo "Seguir sem tentar de novo", que fica no lugar do "Prefiro montar do zero" e não promete um cronograma vazio. "Prefiro montar do zero" grava só as férias. Os dois vão para o Cronograma. Com conta, se a sessão acaba no meio, a tela Entrar diz o que não entrou: as férias, ou só o rascunho (numa nova tentativa, que ele pode não ter entrado, porque a anterior pode ter gravado sem a resposta chegar).

## Sugestões para você com o catálogo (feito no PR 6)

Os programas do destino da viagem e as ideias genéricas entram nas Sugestões para você do Início, depois do Ficou para trás e do Se der tempo, que são da própria pessoa e vêm primeiro.

- **Onde cada um entra:** a mesma reserva de lugares de `sugestoesDoPlano` (`src/dominio/sugestoes.ts`). Cada sugestão ocupa o turno que o encaixe escolheu antes da próxima, então duas nunca disputam o mesmo turno nem passam do ritmo. O encaixe ganhou `turnosPossiveis`: um programa só vai para um dos turnos em que faz sentido (uma roda de samba só à noite).
- **Quais programas:** os que ainda não estão no plano (pela `sugestao_id` das atividades) e não foram dispensados, com os que têm mais gostos em comum com a viagem primeiro. No máximo 8 (`MAXIMO_DO_CATALOGO`), para a conta não crescer com o catálogo; quando um sai, o próximo entra.
- **Contador:** fica o total ("8 sugestões"), como já estava, em vez do "1 de 8" da prancha: a tela mostra uma sugestão grande e três menores ao mesmo tempo, e "1 de 8" daria a entender que só uma aparece por vez.
- **Agora não:** num programa do catálogo, fica guardado no navegador por viagem (`partiu-agora-nao-<id da viagem>`, os últimos 500), nos dois modos, com e sem conta (`src/ganchos/useProgramasDispensados.ts`). Numa atividade da própria pessoa, continua valendo até recarregar a página: o item ainda é dela e deve voltar depois.
- **Adicionar:** monta a atividade com `atividadeDoPrograma` (`src/catalogo/atividade-do-programa.ts`, a mesma do rascunho), `origem: "sugestao"`, no turno da sugestão e com o horário típico só quando cai no turno dele. Grava pelo `salvarAtividades`, com o aviso de Desfazer; se falhar, o erro aparece no alto do Início.
- **Carregamento:** o navegador baixa só os programas do destino da viagem (`carregarProgramas` em `src/catalogo/carregar-destino.ts`), cada destino num pedaço separado do JavaScript. O Início não importa o catálogo inteiro.

## O assistente por regras

O painel tem o visual da prancha 03: o fio da conversa, a lista de opções com Adicionar e x, e os chips de resposta. Cada mensagem do assistente é montada por regra, e a conversa anda por botões.

**Começo da conversa:** uma frase pelo momento da viagem ("Hoje à tarde está livre. Quer uma ideia?") e os atalhos:

- **Quero algo para…** pergunta o dia (Hoje, Amanhã, e os próximos dias com turno livre), depois o turno e depois o tipo ("Ao ar livre", "Cultura", "Comer bem", "Descansar", "Tanto faz"). Responde com até 3 programas que cabem ali, com Adicionar e x, e "Mostrar outros".
- **O que falta planejar?** lista os dias com turnos livres e oferece "Sugerir para esse dia".
- **Deixar um turno livre** escolhe o dia e o turno e cria o turno bloqueado, com Desfazer.
- **E se chover?** troca os programas ao ar livre de um dia por outros cobertos.

**Texto livre:** a função pura `entenderPedido`, em `src/dominio/pedido-livre.ts`, procura palavras-chave e devolve o mesmo filtro dos botões:

| Reconhece | Exemplos |
|---|---|
| Dia | "hoje", "amanhã", "segunda", "sábado", "dia 28", "fim de semana" |
| Turno | "de manhã", "à tarde", "à noite" |
| Tipo | "museu", "praia", "trilha", "comer", "barzinho", "descansar" |
| Preço | "de graça", "barato" |
| Nome de programa do catálogo | "Arpoador", "Pão de Açúcar" |

O nome do programa vale inteiro ou por um pedaço. Escrito inteiro, ele ganha sempre, mesmo sem nenhuma palavra que identifique ("Museu do Amanhã" é só tipo e dia), e entre dois nomes inteiros ganha o mais comprido. Senão, ganha o programa com mais palavras do nome na frase e, no empate, o primeiro da lista, que traz o destino antes das ideias genéricas ("copacabana" acha a Praia antes do Forte). Nessa conta não entram as palavras de tipo, de preço, de dia e de turno, nem as genéricas ("algo", "quero", "dar uma volta"): sem isso, "algo ao ar livre" virava "Manhã livre para dormir até mais tarde". Os tipos de lugar ("lagoa", "ilha", "mercado", "piscinas naturais", "cidade", "casa") são palavras fracas. Uma delas acha o programa quando a frase traz outra palavra do mesmo nome, que pode ser de tipo ou de turno ("cidade da música", "noite na lagoa"), ou quando ele é o único lugar do destino com ela no nome ("ilha" em Salvador é a Ilha dos Frades). As ideias genéricas não são lugar: uma delas só vale assim quando nenhum lugar do destino tem a palavra ("piscina" nas férias em casa é a tarde de leitura na piscina, mas em Porto de Galinhas é Muro Alto). "cidade" e "casa" nunca valem pelo lugar único: "um passeio pela cidade" fala do próprio destino. As palavras que só descrevem (cor, tamanho, idade, origem, jeito: "alta", "bonita", "verde", "antiga") também precisam de outra palavra do nome, qualquer uma, até curta ou sem lugar: em Porto Seguro, "coroa vermelha" acha a Coroa Vermelha, mas "cidade alta" não acha nada; no Rio, "uma vista bonita" não é o voo de asa-delta da Pedra Bonita; em Salvador, "rio vermelho" é a Casa do Rio Vermelho.

Uma frase que fala de chuva ("e se chover na sexta?", "caso chova amanhã") é o mesmo pedido do botão **E se chover?** (`falaDeChuva`, conferida antes de responder ao filtro). Com um dia, já mostra as trocas dele; no fim de semana com programa ao ar livre nos dois dias, ou sem dia, pergunta qual; num dia sem programa ao ar livre, diz que o plano continua de pé. Essa frase nunca vai para o Groq. "Se não chover" e "sem chuva" não contam: "praia amanhã se não chover" é um pedido de praia. Sem essa conferência, "e se chover na sexta?" virava um pedido de programa para sexta.

Quando não entende, responde com honestidade e oferece os botões: "Não entendi esse pedido. Eu entendo coisas como 'museu na segunda à tarde'. Ou escolha uma opção:".

**Pedidos livres com o Groq:** quando `entenderPedido` não entende a frase, ela vai para o plano grátis do Groq.

1. **A tarefa da IA é uma só:** devolver o mesmo filtro dos botões (dia, turno, tipo, preço e, se for o caso, o id de um programa do catálogo). Ela nunca cria nem nomeia lugar: os programas continuam vindo do catálogo, pelas regras.
2. **Vai o mínimo:** a frase da pessoa e a lista de valores válidos (os dias da viagem, os turnos, os tipos e os nomes dos programas do destino). Não vão o plano, o nome, o e-mail nem ids. O campo avisa: "Para entender pedidos livres, o texto vai para um serviço de IA."
3. **Resposta validada:** o filtro passa por um esquema Zod `.strict()` e pelas regras do domínio. Resposta inválida vira "Não entendi" com os botões.
4. **Limite por pessoa e do site:** 5 pedidos livres por pessoa por dia e 90 por dia no site inteiro, no Redis (decidido pelo Lucas em 17/12/2026; eram 10 por pessoa, antes de o plano grátis cair para uns 100 pedidos por dia para a organização inteira). O de cada pessoa impede que uma só gaste a cota de todo mundo; o do site avisa que a cota do dia acabou antes de o Groq começar a recusar. Como o limite é por pessoa, o Groq só vale com conta; sem conta, ficam as regras e os botões.
5. **Custo zero garantido:** a conta do Groq fica sem cartão cadastrado. Quando a cota grátis acaba, a API só responde "limite excedido" (429), e o assistente volta a oferecer os botões. Regra para sempre: **nunca cadastrar cartão nessa conta**.
6. **Fácil de trocar:** um único arquivo do servidor fala com a IA (`src/servidor/assistente/tradutor.ts`, com `import "server-only"`). Se o Groq mudar o plano grátis, troca-se pelo Cloudflare Workers AI sem mexer no resto.
7. **Chave:** `GROQ_API_KEY`, opcional, fora do esquema obrigatório de `ambiente()`, como a `chaveDoCaptcha()`. Sem ela, o assistente fica só com as regras. Ela fica na Vercel e no `.env.local`, nunca com `NEXT_PUBLIC_`. Os testes usam um Groq simulado.
8. **Termos conferidos em 17/12/2026,** nas páginas oficiais do Groq. O que for confirmado entra na política de privacidade, quando ela existir (docs/telas-que-faltam.md):
   - O Services Agreement (modificado em 22/06/2026) deixa oferecer o serviço a quem usa um app nosso ("make the Cloud Services and AI Model Services available to End Users through your Customer Applications") e não restringe o plano grátis a avaliação. O "uso pessoal, não comercial" dos Terms of Use vale só para o site institucional do Groq, não para a API.
   - Treino: a seção 4.2 proíbe o Groq de usar as entradas e as saídas para treinar modelos sem autorização.
   - Guarda: por padrão, o Groq não guarda o que entra nem o que sai; só registra por até 30 dias para investigar erro ou abuso, em servidores do Google Cloud nos Estados Unidos. Qualquer cliente pode ligar o Zero Data Retention, que desliga esse registro: ligar na conta do Partiu.
   - Cota: uns 100 pedidos por dia e 10 por minuto por modelo, para a organização inteira (a página de limites mostra os números da conta).

**Como ficou no PR 8:**

- Ordem: as palavras-chave primeiro, que não custam nada. Só o que elas não entendem vai para a ação `entenderPedidoLivre` (`src/servidor/acoes/assistente.ts`), que passa pela `acaoProtegida` (origem, sessão, limite de 5 por pessoa, Zod), lê as férias e o catálogo da conta, confere o teto do site e só então chama o Groq. O navegador manda só a frase.
- O teto do site fecha quando o Redis não responde a tempo (`exigirCotaDaIaDoSite`, em `src/servidor/seguranca/limite.ts`): os outros limites deixam passar, mas sem saber o gasto nada vai para a IA. A pessoa lê que não deu para falar com a IA agora, e não que a cota acabou.
- Vai para a IA: a frase, o dia de hoje, até 31 dias das férias com o dia da semana, os tipos, os preços e os nomes de até 80 programas do catálogo. Os valores aceitos vão num esquema JSON estrito, gerado do mesmo esquema Zod que confere a resposta (`src/esquemas/pedido-livre.ts`). Os programas vão pelo nome e voltam como id do catálogo.
- Modelo: `openai/gpt-oss-20b`, que no plano grátis aceita o esquema estrito. Espera até 8 segundos. Se passar disso, se o Groq tiver um erro do lado dele (5xx) ou recusar o nosso acesso (a chave ou o modelo, com o motivo no log), ou se o nosso servidor falhar, o assistente diz que não conseguiu falar com a IA agora (e não que não entendeu, para a pessoa não reescrever a frase à toa) e oferece os botões. Quando o Groq recusa a frase em si (400, 413 ou 422) ou responde algo ilegível, vira "Não entendi". Se a sessão acabou, a conversa diz isso e vai para Entrar, como o resto do plano com conta.
- O Groq respondendo 429 ou o teto do site estourado viram "Por hoje acabou a cota grátis da IA…"; o limite da pessoa vira "Por hoje você já fez os pedidos escritos…". Os botões continuam sempre.
- O aviso "Para entender pedidos livres, o texto vai para um serviço de IA." aparece embaixo do campo só quando a IA está ligada: com conta e com a `GROQ_API_KEY` no servidor.
- O CI monta o site com uma chave de mentira e confere que ela não aparece em `.next/static`.

**Perguntas proativas por regra:**

- véspera de Natal ou de Réveillon: "Amanhã tem a ceia de Natal. Quer que eu deixe a tarde livre para os preparativos?", com "Sim, deixa livre" (bloqueia o turno) e "Não precisa";
- dia acima do ritmo: "Quinta está com mais programas que o seu ritmo. Quer mover algum para o Se der tempo?";
- dia sem nada: "Sábado está vazio. Quer uma sugestão?".

**Adicionar e Desfazer:** Adicionar monta a atividade a partir do programa, com `novoId()` e o lugar escolhido (ou o do encaixe), e grava pelo `salvarAtividades` de sempre. Depois mostra o aviso de 6 segundos com Desfazer (prancha 11). A atividade grava `origem: "sugestao"` e o id do programa do catálogo.

**Como ficou no PR 7:**

- **Onde está:** as regras são funções puras em `src/dominio`: `pedido-livre.ts` (o texto livre), `assistente.ts` (as opções, os dias livres, a troca de chuva e a abertura), `perguntas-proativas.ts` e `conversa.ts` (cada botão vira a próxima mensagem). A tela fica em `src/app/assistente/`.
- **As opções são alternativas:** os três programas de uma resposta são para o mesmo pedido, e cada um é encaixado no plano de agora. Na hora do Adicionar, o lugar é conferido de novo, porque outra opção pode ter ocupado o turno.
- **Ritmo:** sem dia pedido, as opções ficam dentro do ritmo, como as Sugestões para você. Com dia pedido, a pessoa escolheu: o encaixe ainda prefere ficar dentro do ritmo, e quando nenhuma opção cabe nele, a resposta avisa que o dia passa do ritmo.
- **O x do assistente é o mesmo "Agora não"** das Sugestões para você: guardado no navegador, por viagem. Um programa pedido pelo nome aparece mesmo que a pessoa o tenha dispensado antes, e sem o x: ela acabou de pedir por ele.
- **"Não precisa"** numa pergunta proativa também fica guardado no navegador, por viagem (`partiu-perguntas-dispensadas-<id da viagem>`), para a mesma pergunta não voltar a cada visita. O Carnaval ficou de fora das datas fixas: muda de data todo ano, e a pergunta certa depende de a pessoa querer bloco ou sossego.
- **Gravações:** "Sim, deixa livre" e "Deixar um turno livre" criam o turno bloqueado; "Trocar" (chuva) manda o programa ao ar livre para o Se der tempo e põe o coberto no lugar, as duas mudanças juntas; "Mover" manda um programa de um dia acima do ritmo para o Se der tempo. Todas mostram o aviso com Desfazer. O Desfazer da troca vai em ordem: primeiro sai o coberto e, só se der certo, o ao ar livre volta ao turno (`desfazerAviso`, em `src/app/aviso-com-desfazer.ts`), para uma falha nunca deixar os dois no mesmo turno; se a volta falhar, a tela diz que o ao ar livre ficou no Se der tempo. O Desfazer de um Mover ou de uma sugestão aceita que falha diz que a atividade continua onde está, em vez de mandar tentar de novo um Desfazer que já saiu da tela.
- **Um toque de cada vez:** Adicionar, Trocar, Mover, "Sim, deixa livre", o Desfazer do aviso e, no Início, o marcar feita e o Salvar da gaveta Nova atividade, e nas duas telas o Adicionar e o Desfazer das Ideias da sua IA, só gravam depois que a gravação anterior volta (`src/app/uma-gravacao-por-vez.ts`), com os botões e os chips apagados enquanto isso. Cada toque confere o plano do último desenho, e dois toques seguidos poriam o mesmo programa duas vezes.
- **Foco do teclado:** quando o botão tocado sai da tela (o chip escolhido, o Adicionar que vira "Adicionado", o cartão da sugestão que sai), o foco vai para perto dele (a resposta nova, o texto "Adicionado", o título das sugestões), e não para o topo da página (`src/componentes/foco.ts`). Só o lugar tocado devolve o foco: adicionar uma Sugestão também marca "Adicionado" na linha do assistente com o mesmo programa, e o foco não pula para lá.
- **Nome de programa:** um nome escrito inteiro sai da frase antes de procurar dia e turno, para "Museu do Amanhã" não virar um pedido para amanhã.
- **Falar** continua desligado: a voz é da etapa 5.
- **Pedir sugestões:** o botão da semana vazia (prancha 11) leva a `/?pedir=sugestoes`, que abre o assistente no "O que falta planejar?".
- **Balão da pessoa:** usa o `mar-claro` (#DCEDE9), praticamente o #DFEEEA da decisão 12, para não criar mais uma cor.

**Tela própria `/assistente` (prancha 04):** o mesmo assistente, com a barra própria (Voltar ao início, título e Aa) e a coluna de 840 px. A nota do rodapé fica "O assistente só sugere. Nada entra no cronograma antes de você tocar em Adicionar."

**Como ficou no PR 9:**

- **Como se chega:** pelo botão de tela cheia no painel do Início, ao lado de "Nova conversa" (a prancha 03 não mostra o caminho). A barra da tela leva de volta ao Início.
- **A conversa continua** entre o painel e a tela, só na memória da aba (`src/app/assistente/conversa-da-aba.ts`): recarregar a página, "Nova conversa" e o "Pedir sugestões" da semana vazia recomeçam. Nada vai para o banco nem para o navegador. Um pedido que ficou sem resposta, porque a pessoa trocou de tela enquanto a IA pensava, sai do fim da conversa.
- **Peças em comum:** o fio da conversa e o campo ficam em `ConversaDoAssistente.tsx`, e cada tela os põe na sua moldura. O Adicionar de um programa, o aviso com Desfazer e o erro no alto da tela ficam em `src/app/useGravacoesComDesfazer.ts`, que o Início também usa.
- **Altura:** a barra fica em cima e o campo embaixo, e só a conversa rola: a tela cabe na janela também no notebook (1366 por 768).
- **Celular:** a barra mostra "Início" e o Nova conversa vira só o ícone. O Falar, desligado até a etapa 5, vira só o ícone abaixo de 640 px, também no Início, para o campo caber na mesma linha.
- **Sem a navbar:** a tela segue a prancha, então os avisos de "sem conta" e do plano no navegador, que ficam embaixo da navbar, não aparecem nela.

## O experimento "Pedir ideias à sua IA"

Um botão no assistente abre uma janela com três passos:

1. **Copiar o pedido:** um texto pronto com o destino, as datas, os turnos livres, os gostos e o ritmo, sem nome nem e-mail. No fim, ele pede a resposta num formato fixo e fácil de ler, com uma linha por programa.
2. **Colar na sua IA:** um lembrete de que serve qualquer uma (ChatGPT, Claude, Gemini) e que a conversa fica na conta da pessoa.
3. **Colar a resposta aqui:** o Partiu lê o texto, valida cada linha com Zod e com as regras do domínio (data dentro da viagem, turno válido, categoria conhecida) e mostra os programas com Adicionar, como os do catálogo.

O texto colado é tratado como dado não confiável: tem teto de tamanho, é desenhado como texto e linha inválida é descartada com aviso. Nenhuma chave fica guardada, nada sai do navegador para fora do Partiu e não custa nada para ninguém.

Se ninguém usar, o botão sai sem deixar rastro no resto do app.

**Como ficou no PR 10:**

- **Onde está:** o link "Pedir ideias à sua IA" fica no rodapé do assistente, no painel do Início e na tela própria, e abre uma gaveta. Funciona com e sem conta. Tudo do experimento fica em `src/app/assistente/IdeiasDaSuaIa.tsx`, e as regras em `src/dominio/ideias-da-sua-ia.ts`: para tirar, apagam-se os dois, os trechos que põem o link no `PainelInicio` e na `TelaDoAssistente`, e a menção em `useGravacoesComDesfazer`.
- **O pedido** conta o destino, as datas, quem vai, os gostos, o ritmo e os primeiros 30 turnos livres (dentro do ritmo), e pede até 10 linhas no formato `AAAA-MM-DD | turno | categoria | nome do programa | lugar`.
- **A leitura** aceita o que as IAs costumam escrever: lista, número na frente, tabela em Markdown, negrito, acento e maiúscula, e a data DD/MM/AAAA. Linha sem a barra é conversa da IA e é ignorada. Linha com a barra que não fecha fica de fora, com o motivo: campo faltando, data, turno ou categoria que não existem, dia fora das férias ou que já passou, turno ocupado, já começado ou acima do ritmo, e turno repetido. Cada ideia aceita conta como turno ocupado para as linhas seguintes. O texto passa pelo Zod (`src/esquemas/ideia-colada.ts`), que recusa `<`, `>` e caracteres de controle. A resposta inteira tem teto de 6.000 caracteres, e entram no máximo 12 ideias.
- **Adicionar** confere de novo se o turno está livre e grava a atividade como "manual", de turno todo, com a nota "Ideia da sua IA.". O Desfazer fica na própria linha, dentro da gaveta, porque o aviso de sempre ficaria escondido atrás dela, e diz quando não deu para desfazer. Cada leitura desenha as linhas do zero, mas o que entrou fica guardado pela ideia (dia, turno e título): ler de novo mantém o "Adicionado" e o Desfazer, e uma ideia nova no mesmo turno continua ficando de fora. Os botões da gaveta usam a trava da página, a mesma das Sugestões para você e das opções do assistente (desde 23/12/2026): só gravam depois que qualquer gravação anterior volta, e "Ler as ideias" também espera. O campo aceita o dobro do teto, para a resposta grande demais chegar à leitura e mostrar o aviso em vez de ser cortada calada.

**Como ficou no PR 11:**

- **Onde está:** `scripts/catalogo-candidatos.mts` fala com a Wikidata e grava o arquivo; as consultas e a leitura das respostas ficam em `scripts/candidatos/wikidata.mts`, e o texto da lista em `scripts/candidatos/lista.mts`, os dois sem rede e testados em `testes/unidade/candidatos-de-destino.test.ts`. O Node roda o TypeScript direto, sem pacote novo; por isso o `tsconfig.json` ganhou `allowImportingTsExtensions`.
- **A cidade** é procurada entre os municípios do Brasil. Nome repetido em vários estados (há Bonito em cinco) pede a sigla do estado. O nome só passa se tiver letras, espaço, hífen, apóstrofo e ponto, e vai escapado para a consulta.
- **Os lugares** são os da cidade com um de 25 tipos (museu, igreja, teatro, praia, cachoeira, parque, mirante, mercado...), até 150, com os mais citados nas Wikipédias primeiro. Cada um vem com a categoria sugerida pelo tipo e links para o site oficial, a Wikipédia e a Wikidata. Atração turística e praça ficam "a definir".
- **A lista** vai para a pasta temporária do sistema, com o começo do arquivo do destino (id, slug, estado e fuso) e 20 ids novos. O fuso de um estado que o esquema ainda não aceita (MS, MT, o Norte) vem com o aviso de acrescentá-lo em `FUSOS_DO_BRASIL`.
- **Como ficou na prática:** Ouro Preto deu 78 candidatos, o Rio e São Paulo os 150 do teto (uns 25 segundos), e Bonito, em MS, só 11.

## Mudanças no banco e no código

- **Viagem:** `destino_id` já existe e passa a ser gravado. O fuso e a foto vêm do catálogo.
- **Atividade:** `origem` e `sugestao_id` foram ligadas no PR 5, em `atividadeEntrada`, `interno.gravar_atividade` (que a `migrar_plano` usa), `ler_plano_ativo`, `linhas.ts` e o IndexedDB. Valem só na criação: editar não troca. A `sugestao_id` guarda o id do programa do catálogo, para a tela de detalhe (16) mostrar "Sugerida pelo assistente" no futuro.
- **Nenhuma tabela nova:** o catálogo fica em arquivos, a conversa não é guardada e o Agora não fica no navegador. O limite dos pedidos livres fica no Redis, num tipo novo `pedido_livre` em `REGRAS` de `src/servidor/seguranca/limite.ts`. Como os outros limites, ele deixa passar quando o Redis não responde a tempo; quem fecha é o teto do site.
- **Sugestões:** feito no PR 6. A lista junta dois formatos (`SugestaoParaVoce`), a chave vem de `idDaSugestao`, e os programas entram na reserva de lugares. No PR 7, a reserva e a `cabeNoRitmo` foram para `src/dominio/reserva-de-lugares.ts`, que o assistente também usa.
- **Erro ao adicionar:** tratado no PR 6: o Adicionar de um programa mostra o erro no alto do Início.
- **Rotas:** `/assistente` entra em `PAGINAS_DO_PLANEJADOR` (`src/servidor/escolha-de-entrada.ts`).

## Ordem de trabalho

Um branch e um pull request por item, cada um partindo da `main` atualizada.

| PR | Título | O que entra | Pronto quando |
|---|---|---|---|
| 1 | `docs: troca a ordem das etapas e planeja a etapa 3 sem ia` | Este plano, `plano-mvp.md`, `CLAUDE.md` e o roteiro do README. | Você aprovou o plano. |
| 2 | `feat(catalogo): cria o catálogo com os primeiros destinos` | Esquema Zod do catálogo, 20 ideias genéricas e os 12 primeiros destinos, cada um com 16 a 27 programas. | O teste do catálogo passa, e você revisou os programas. |
| 3 | `feat(destinos): mostra os destinos da prancha 09` | Tela Destinos com os tipos, os destinos e a busca por nome. Tocar num destino abre Configurar férias com ele. | A tela cabe em 960 px de altura com zoom 1 e se reorganiza abaixo de 1024 px. |
| 4 | `feat(ferias): liga a viagem ao destino do catálogo` | Configurar férias completo (prancha 10, à esquerda), `destino_id` gravado, a foto do destino no Cronograma e o destino das férias em destaque na tela Destinos. | Funciona com e sem conta, e a migração do plano do navegador leva o `destino_id`. |
| 5 | `feat(ferias): monta o rascunho das férias por regra` | `montarRascunho`, o lado direito da prancha 10 e "Salvar no cronograma". `origem` ligada na atividade. | Testes de unidade do rascunho: ritmo, turnos ocupados, gostos, sem repetir, mesma semente e mesmo rascunho. |
| 6 | `feat(sugestoes): traz os programas do catálogo para sugestões para você` | Programas na fila, contador (ficou o total, "8 sugestões"), Agora não guardado no navegador. | Testes da reserva de lugares com os programas do catálogo. |
| 7 | `feat(assistente): conversa por botões no painel do início` | O assistente por regras, o texto livre por palavras-chave, as perguntas proativas, Adicionar com Desfazer e o "Pedir sugestões" na semana vazia. | Testes de unidade de `entenderPedido` e das perguntas proativas. Conversar não muda nada no plano antes de um Adicionar. |
| 8 | `feat(assistente): entende pedidos livres com uma ia gratuita` | O tradutor com o Groq, a ação protegida com o limite de 5 por pessoa e 90 no site por dia, o aviso no campo e a volta para os botões quando o Groq falha. | Testes com o Groq simulado: sem sessão, limite estourado e Redis fora do ar não chamam o Groq; resposta com campo a mais, dia fora da viagem ou texto enorme vira "Não entendi"; a chave não aparece em `.next/static` depois do build. |
| 9 | `feat(assistente): abre o assistente em tela própria` | Rota `/assistente` (prancha 04). | Cabe em 960 px de altura e se reorganiza abaixo de 1024 px. |
| 10 | `feat(assistente): pede ideias à ia da própria pessoa` | O experimento do copiar e colar. | Testes de leitura da resposta colada: linha inválida, data fora da viagem, texto enorme, `<script>`. |
| 11 | `feat(catalogo): busca candidatos de destino novo na wikidata` | O script de candidatos, fora do app, e o passo a passo para escrever um destino novo. | Roda sem chave e sem cartão; nada do que ele escreve entra no repositório sem revisão. |
| 12 | `docs: marca a etapa 3 como feita` | Docs e a revisão de fim de etapa a partir de 86ec743. | Revisão feita e consertos em PRs próprios, como na etapa 2. Feito: a revisão foi em 20/12/2026, de `86ec743` a `1ff4a32`, e os consertos entraram nos PRs #77 a #81. |

## Riscos

- **O catálogo é trabalho contínuo:** cada destino leva tempo para escrever e conferir, e lugares mudam. A data de conferência em cada programa mostra o que está velho. Uma revisão por ano por destino é um bom ritmo.
- **O plano grátis do Groq pode mudar:** os limites diários mudaram várias vezes em 2026. Se a cota cair muito ou o plano grátis acabar, o assistente continua com as regras e os botões, e dá para trocar de serviço mexendo num arquivo só.
- **O texto livre entende pouco sem o Groq:** o assistente precisa deixar isso claro e sempre oferecer os botões. Nunca fingir que entendeu.
- **O rascunho pode parecer repetitivo** em viagens longas com poucos programas no destino. As ideias genéricas e o turno livre seguram, e "Gerar de novo" ajuda.
- **Não há teste de componente nem de fluxo:** sem jsdom e sem Playwright, o "nada entra sem toque" só se testa nas funções puras e nas ações. A etapa terminou sem o Playwright: a lógica das telas foi tirada para funções puras, e o foco e os botões apagados foram conferidos à mão. O Playwright no CI foi liberado pelo Lucas em 23/12/2026.
- **Desempenho:** `sugestoesDoPlano` monta a ocupação várias vezes por candidata. Com os programas do catálogo na fila, isso cresce, e pode pedir uma montagem só da ocupação por cálculo.

## O que ficou para depois

A revisão de fim de etapa achou um último ponto, que já existia antes dos consertos: as Ideias da sua IA tinham uma trava só delas, e um Adicionar ali não esperava o das Sugestões para você. Foi consertado em 23/12/2026: a gaveta usa a trava da página.

Ficam para depois:

- **Destinos que faltam da prancha 09:** entram um PR por destino (por exemplo, `feat(catalogo): acrescenta ouro preto`). O tipo Interior ainda não tem nenhum, e a tela Destinos mostra "Em breve" nele.
- **Política de privacidade:** entra antes de gente de verdade usar, com o cuidado da LGPD (decidido em 23/12/2026). Os termos do Groq conferidos em 17/12/2026 (a frase vai para os EUA e fica guardada até 30 dias) entram nela; falta o contato do responsável, com o Lucas.
- **Origem das fotos:** as fotos de cada tipo de destino e de cada categoria vêm do protótipo (`docs/prototipo/fotos/`), sem registro de origem nem de licença. Antes de trocar por fotos novas, vale registrar de onde cada uma vem.
- **Testes de tela:** o Playwright no CI foi liberado em 23/12/2026 e ainda não está instalado (veja Riscos).
