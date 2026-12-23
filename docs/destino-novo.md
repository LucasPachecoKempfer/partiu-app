# Como escrever um destino novo

O catálogo (`src/catalogo/`) é escrito à mão: cada programa tem turno, duração, preço e dica que nenhuma base pública traz, e cada um é conferido numa fonte. Este passo a passo leva da cidade ao pull request. O formato dos campos está em [plano-etapa-3.md](plano-etapa-3.md#o-catálogo) e no esquema `src/catalogo/esquema.ts`.

## 1. Tirar os candidatos da Wikidata

```powershell
npm run catalogo:candidatos -- Ouro Preto
```

O script procura a cidade entre os municípios do Brasil. Quando há mais de uma com o mesmo nome, ele lista os estados; rode de novo com a sigla no fim (`npm run catalogo:candidatos -- Bonito MS`). Não pede chave nem cadastro, e leva de 2 a 30 segundos.

Ele grava `partiu-candidatos\<cidade>.md` na pasta temporária do Windows (o caminho aparece no fim) com:

- os lugares da cidade, até 150, separados pela categoria sugerida e com os mais conhecidos primeiro (os que mais Wikipédias citam), cada um com links para o site oficial, a Wikipédia e a Wikidata;
- o começo do arquivo do destino, com o id, o slug, o estado e o fuso já preenchidos;
- 20 ids novos para os programas.

**Por que só a Wikidata:** ela é de domínio público (CC0), então usar a lista não traz obrigação nenhuma para o catálogo. O OpenStreetMap ficou de fora (decidido pelo Lucas em 18/12/2026): a licença dele, a ODbL, só dispensa extrações pequenas feitas uma vez, e conta extrações pequenas repetidas, uma por destino, como uma grande. Não copie listas da OSM para o catálogo.

**O que a lista não tem:** a Wikidata é forte em museus, igrejas, parques e praias famosas, e fraca em restaurantes, passeios, mirantes e destinos pequenos (Bonito, em MS, tem só 11 lugares). O guia completa o resto.

## 2. Escolher e conferir os programas

1. Abra um guia de viagem ou o site oficial de turismo da cidade. Ele vai no campo `fonte` (só `https`).
2. Escolha de 15 a 30 programas, cruzando a lista com o guia. Prefira o que o guia recomenda; um lugar só da Wikidata precisa de uma fonte que confirme que está aberto e recebe visita.
3. Para cada programa, confira na fonte e decida:
   - `turnos`: em que turnos faz sentido (roda de samba só à noite, trilha de manhã);
   - `duracao`: `rapidinho`, `turno_todo` ou `dia_todo` (dia todo vem sem turno);
   - `preco`: `de_graca`, `ate_30`, `ate_100` ou `mais_de_100`, por pessoa;
   - `ao_ar_livre`: se sai da sugestão quando a pessoa pergunta "e se chover?";
   - `gostos`: até três dos gostos da viagem;
   - `dica`: uma frase útil, **com texto nosso**: nunca copie a descrição do guia nem da Wikipédia.
4. `conferido_em` é o dia em que você abriu a fonte.

## 3. Montar o arquivo

1. Cole o começo do arquivo da lista em `src/catalogo/destinos/<slug>.ts` e preencha `frase` (até 120 caracteres) e `tipo` (`praia`, `serra`, `cidade_historica`, `cachoeiras` ou `interior`). Use `gramado.ts` como modelo.
2. Se o fuso vier com o aviso "ainda não está em FUSOS_DO_BRASIL", acrescente-o na lista de `src/catalogo/esquema.ts`.
3. Use um id da lista para cada programa. Precisa de mais? `node -e "console.log(crypto.randomUUID())"`.
4. Registre o destino nos dois lugares:
   - na lista `DESTINOS` de `src/catalogo/index.ts`, na posição em que ele deve aparecer na tela Destinos;
   - em `CARREGAR_DESTINO` de `src/catalogo/carregar-destino.ts`, para o navegador baixar só os programas dele.

## 4. Conferir e abrir o pull request

```powershell
npm test
```

O teste do catálogo (`testes/unidade/catalogo.test.ts`) passa o arquivo pelo esquema e confere ids e slugs únicos, programas sem repetir, as duas listas batendo e os turnos de acordo com a duração.

Nenhum teste confere isto: se um título tiver uma palavra que só descreve (cor, tamanho, idade, origem ou jeito, como o "Dourada" de "Lagoa Dourada") e que ainda não está em `PALAVRAS_QUE_DESCREVEM` (`src/dominio/pedido-livre.ts`), acrescente-a na lista, em minúsculas e sem acento, cada forma à parte ("dourada" não cobre "dourado"). Senão, no assistente, "uma cidade dourada" acharia esse programa. Vale também para as ideias genéricas (`src/catalogo/ideias-genericas.ts`). E o contrário: ao acrescentar uma palavra, confira se o programa ainda é achado pelo jeito que as pessoas o chamam ("teatro municipal" acha o Theatro Municipal), de preferência com um teste em `testes/unidade/pedido-livre.test.ts`.

Depois, abra o destino no app (`npm run dev`, tela Destinos), crie férias com ele e veja o rascunho. Um PR por destino, com o título `feat(catalogo): acrescenta <cidade>`. A lista de candidatos não entra no repositório.
