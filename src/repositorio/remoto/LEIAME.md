# repositorio/remoto

Implementação de `Repositorio` (ver `../tipos.ts`) para o modo com conta (etapa 2). O plano fica no Supabase.

- `repositorio-remoto.ts`: `criarRepositorioRemoto(acoes)`. Cada método chama uma ação de servidor; o navegador nunca fala direto com o Supabase. Uma leitura que falha vira `ErroAoAbrir("servidor")` (a tela de erro explica e oferece recarregar); uma gravação recusada vira um erro com a mensagem curta do servidor. Quando o servidor diz que a sessão acabou, vai para Entrar com o aviso.
- Antes de cada leitura, o repositório remoto espera `prepararPlanoDaConta` (`../migracao/antes-de-ler.ts`), que leva para a conta o plano sem conta deste navegador e, se a conta já tinha outra viagem ativa, pergunta qual ver (`PerguntaQualPlano`). As gravações não esperam.
- `plano-guardado.ts`: `comPlanoGuardado(repositorio)` guarda o último plano lido por 60 segundos, só na memória da página. Trocar de aba abre a tela sem ir ao servidor; qualquer gravação esquece o plano guardado. `repositorioDoModo` (`../index.ts`) cria um por conta.
- `acoes-do-plano.ts`: `ACOES_DO_PLANO`, as ações de `src/servidor/acoes/plano.ts` num objeto só. O app passa este objeto; os testes passam ações de mentira (`testes/unidade/repositorio-remoto.test.ts`).
- No servidor, as ações usam `src/servidor/plano/repositorio-no-banco.ts`, a mesma interface rodando com o cliente da sessão da pessoa, e as funções do Postgres de `supabase/migrations/20261213000000_gravacoes_do_plano.sql`, que gravam tudo ou nada.
- Os mesmos testes valem para o navegador e para o banco: `testes/apoio/contrato-do-repositorio.ts`, rodado em `testes/unidade/repositorio-local.test.ts` e em `testes/seguranca/repositorio-no-banco.test.ts`. Os ataques entre pessoas estão em `testes/seguranca/plano-entre-pessoas.test.ts`, e a injeção de SQL em `testes/seguranca/injecao-sql.test.ts`.
