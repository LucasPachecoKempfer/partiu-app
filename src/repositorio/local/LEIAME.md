# repositorio/local

Implementação de `Repositorio` (ver `../tipos.ts`) com IndexedDB, para o modo sem conta.
Entra na etapa 1 (MVP). O plano fica só neste navegador.

- `banco.ts`: abre o banco `partiu` e cria as tabelas (viagens, atividades, turnos_bloqueados). Mudou a estrutura? Suba a versão e acrescente um passo; nunca apague os anteriores.
- `repositorio-local.ts`: `criarRepositorioLocal()`. Valida tudo com os mesmos esquemas Zod do servidor antes de gravar, e cada gravação é tudo ou nada (uma transação).
- Testes em `testes/unidade/repositorio-local.test.ts`, com o `fake-indexeddb` no lugar do navegador.
