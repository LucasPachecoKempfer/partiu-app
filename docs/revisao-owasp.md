# Partiu: revisão de segurança OWASP Top 10:2025 (etapa 2)

13/12/2026 · feita no PR 5 da etapa 2 (CAPTCHA, registro de acesso e e-mail de produção)

## Resumo

A etapa 2 só fica pronta quando "a revisão OWASP passa e nenhum teste lê o plano de outra pessoa" (`docs/plano-mvp.md`). Esta revisão passou pelas dez categorias do [OWASP Top 10:2025](https://top10.owasp.org/2025/), olhando o código, as migrações, a configuração do Supabase e o site rodando em modo de produção (`next build` e `next start`, no Edge).

Resultado: **passa**. Três problemas foram achados e consertados neste PR. O que sobra são riscos aceitos e pendências, listados no fim, nenhuma com dado de uma pessoa ao alcance de outra.

## O que a revisão achou e já consertou

1. **Cookies da sessão sem HttpOnly e sem Secure.** O pacote `@supabase/ssr` grava assim por padrão, para um cliente no navegador ler a sessão. O Partiu não tem esse cliente, então os cookies agora saem com HttpOnly e, em produção, com Secure (`src/servidor/cookies-da-sessao.ts`). Conferido no Edge: o JavaScript da página não vê o cookie, e em modo de produção ele tem Secure.
2. **Foto das telas de conta fora do lugar em produção.** O `<Image>` do Next sempre escreve um atributo `style` no HTML, e a CSP de produção barra estilo inline. Como as telas de conta só existem com o Supabase configurado, a Vercel ainda não mostrava o defeito. A foto virou um `<img>` com as classes no lugar do estilo (`src/app/(conta)/layout.tsx`). As outras fotos do app são desenhadas no navegador e não têm o problema.
3. **Registro de acesso vazio.** A tabela `registro_acesso` existia desde a etapa 0, mas ninguém gravava nela: o desenho previa a chave secreta no servidor, que nunca vai para o app. Agora o servidor grava com a sessão da pessoa (`src/servidor/seguranca/registro-de-acesso.ts`), e o banco só deixa inserir (`supabase/migrations/20261213180000_registro_de_acesso.sql`).

## O que a revisão de fim de etapa achou e já consertou

Em 14/12/2026, a revisão de código da etapa 2 inteira achou mais quatro problemas de segurança, consertados no PR de segurança que veio dela:

1. **Registro de acesso enchido de fora.** A volta do Google e o Sair gravavam uma linha a cada pedido, sem limite: um script em loop chegaria ao teto do banco. A volta agora conta no limite de pedidos por IP e não grava nada quando falta o verificador do PKCE (ninguém começou a entrar por ali). O Sair só grava com sessão, dentro do limite de gravações da pessoa (`acoes-de-conta.test.ts`, `entrada-com-google.test.ts`).
2. **"Já mandamos um e-mail" revelava quem tem conta.** O Supabase só recusa por e-mail mandado há pouco quando o e-mail tem conta. Em Esqueci minha senha, Reenviar e Criar conta, essa recusa agora responde como um envio (`acoes-de-conta.test.ts`).
3. **Posse com uma consulta por viagem.** Um pedido de 400 atividades, cada uma de uma viagem diferente, fazia 400 consultas. Agora é uma só para a lista inteira (`plano-entre-pessoas.test.ts`).
4. **Testes de segurança pulados em silêncio no CI.** Sem as chaves do Supabase, as suítes se pulavam e o check ficava verde. No CI, `ambiente.test.ts` agora falha.

No PR de conta que veio depois:

5. **Link de e-mail de outra pessoa levava o plano embora.** Entrar por um link de confirmação abre a conta dona do link. Quem clicasse no link de outra pessoa entraria na conta dela, e o plano deste navegador subiria sozinho. Agora o Partiu pergunta antes de levar, mostrando o e-mail da conta, com "Não é a sua conta? Sair". E a migração só acrescenta: uma cópia velha nunca grava por cima do que está na conta (`levar-plano.test.ts`).

No PR de Perfil e conta:

6. **Apagar a conta com uma sessão esquecida.** Bastava a sessão e o e-mail da conta, que aparece na própria página: quem achasse o Partiu aberto num computador emprestado apagava tudo. Agora só dá até 10 minutos depois de entrar, pela hora da entrada no token do Supabase (`amr`), que a pessoa não tem como forjar. Depois disso, "Entrar de novo" sai, leva para Entrar e volta para Perfil e conta (`minha-conta.test.ts`, decidido pelo Lucas em 14/12/2026).
7. **Logs que não diziam o que deu errado.** Os logs guardavam só o tipo do erro: uma origem recusada por um `SITE_URL` errado, o Redis com o token errado e a regra do banco que barrou apareciam todos como "Error". Agora vão a origem recusada, a mensagem do Redis e a regra do banco, e a validação recusada diz o campo e o problema, nunca o valor. Do Supabase Auth vai só o código: a mensagem pode trazer o e-mail digitado (`descrever-erro.test.ts`).

## Por categoria

| Categoria | Situação | Como o Partiu se protege |
|---|---|---|
| A01 Controle de acesso | Passa | RLS em todas as tabelas, com o dono pela sessão (`auth.uid()`), nunca pelo pedido. Esquemas Zod `.strict()` recusam `dono_id` forjado. Viagem de outra pessoa responde "Não encontrado". CSRF: ações só por POST, origem conferida contra `SITE_URL` (`src/servidor/seguranca/origem.ts`), cookies SameSite=Lax. Testes: `rls.test.ts`, `plano-entre-pessoas.test.ts`, `levar-plano.test.ts`, `registro-de-acesso.test.ts`, `apagar-a-conta.test.ts`. |
| A02 Configuração | Passa, com os consertos 1 e 2 | CSP com nonce por pedido e `strict-dynamic`; o único script de fora é o do CAPTCHA (`src/proxy.ts`). HSTS com preload, `nosniff`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, Referrer-Policy, Permissions-Policy e COOP em `next.config.ts`, conferidos na resposta de produção. Sem o cabeçalho `X-Powered-By`. Erros chegam à pessoa como mensagem curta, sem detalhe interno. |
| A03 Cadeia de suprimentos | Passa | `package-lock.json` com `npm ci`, Dependabot toda semana, `npm audit --audit-level=high` e Gitleaks no CI. Imagem Docker de produção com usuário sem privilégio. |
| A04 Criptografia | Passa | Senha só no Supabase Auth, com bcrypt e sal. HTTPS com HSTS; Supabase com TLS em trânsito e AES-256 em repouso. Cookie da sessão com Secure em produção. Ids e nonce com gerador criptográfico. |
| A05 Injeção | Passa | Só consultas parametrizadas pelo cliente do Supabase. Funções do Postgres sem `EXECUTE` e com `search_path` vazio, conferidas em toda migração (`funcoes-do-banco.test.ts`). Teste de injeção de SQL (`injecao-sql.test.ts`). XSS: React escapa texto, nada de `dangerouslySetInnerHTML` nem `innerHTML`. |
| A06 Design inseguro | Passa | Limites de pedidos no Redis por IP (contas) e por pessoa (plano), mais os do Supabase. Mensagens que não revelam quem tem conta, nem quando o Supabase recusa um e-mail mandado há pouco. Confirmação de e-mail antes de usar a conta. O plano do navegador passa pela mesma validação de qualquer pedido ao subir. Gravações tudo ou nada. |
| A07 Autenticação | Passa | CAPTCHA (Turnstile) em Entrar, Criar conta, Esqueci minha senha e nos reenvios do link, conferido pelo Supabase. Sem o token, o Supabase recusa (`sessao.test.ts`). Senha de 10 caracteres com letras e números. Trocar a senha encerra as sessões dos outros aparelhos (`sessao.test.ts`). Entrar com Google com PKCE, contra CSRF de login. Tokens de acesso de 1 hora, com rotação do refresh token. |
| A08 Integridade | Passa | Nada desserializa objeto de fora sem Zod. A `main` é protegida e só recebe código com o CI verde. A Vercel publica a partir dela. |
| A09 Registro e alerta | Passa, com os consertos 3 e 7 | `registro_acesso` guarda entradas, falhas, cadastros, pedidos de nova senha, trocas de senha, saídas, contas apagadas e limites estourados, com IP e navegador, por 90 dias. Limite estourado entra uma vez por janela, para quem insiste não encher a tabela; a volta do Google conta no limite por IP, e Sair só grava com sessão. A pessoa lê só as próprias linhas, no "Baixar meus dados". Os logs do servidor levam o tipo e o código do erro, e a mensagem só dos erros que não trazem dado da pessoa (`src/servidor/seguranca/descrever-erro.ts`): nunca e-mail, senha ou plano. |
| A10 Condições de exceção | Passa | Toda ação de servidor tem um `catch` que devolve mensagem curta e registra o erro sem dado da pessoa (`src/servidor/acoes/protegida.ts`, `conta.ts`). Telas com `error.tsx`, e as de conta com o delas, que fala da internet; erro no layout raiz cai no `global-error.tsx`. Redis com erro: o pedido é recusado com a mensagem genérica. Registro de acesso que falhou não impede ninguém de entrar. CAPTCHA que não carrega deixa o botão desligado, com um aviso. Migração que falha mantém o plano no navegador. |

## Riscos aceitos e pendências

| Item | Por que fica assim | Quando rever |
|---|---|---|
| Bloqueio de senhas vazadas (Have I Been Pwned) | Só existe no plano Pro do Supabase | Ao passar para o Pro |
| Sessão sem prazo máximo | O refresh token do Supabase não vence, e o cookie dura 400 dias. Limitar a sessão por tempo ou inatividade exige o plano Pro | Ao passar para o Pro |
| Token de acesso vale até 1 hora depois de sair ou trocar a senha | É um JWT: o Supabase para de renovar na hora, mas o token já emitido vale até vencer | Se o prazo de 1 hora parecer longo, encurtar `jwt_expiry` |
| Sair encerra só neste aparelho | Decisão de produto: sair do computador do trabalho não derruba o celular | Quando houver "Sair de todos os aparelhos" |
| Sem segundo fator (MFA) | O app guarda nome, e-mail e o plano de férias, sem dado sensível | Se o app passar a guardar dado sensível |
| Linhas falsas no registro de acesso | O servidor grava sem a chave secreta, então quem tiver a chave publicável consegue inserir linhas (sem ler nenhuma). Decidido pelo Lucas em 13/12/2026 | Se o registro virar prova de algo |
| Ninguém é avisado de um ataque | O registro existe, mas a consulta é manual, no painel do Supabase | Antes de ter muitas contas |
| Script do Turnstile sem SRI | A Cloudflare atualiza o arquivo sem aviso e pede para não fixar nem guardar cópia. Ele só carrega nas telas de conta | Não há como fixar |
| GitHub Actions por versão (`@v7`), não por commit | O Dependabot atualiza as versões; fixar por commit protege contra uma action adulterada | Se o repositório passar a ter segredos de produção no CI |
| Outros aparelhos seguem abertos até 1 hora depois de apagar a conta | Como depois de sair: o token de acesso já emitido vale até vencer. Com a chave assimétrica, o servidor confere o token sem perguntar ao Supabase, então não sabe que a conta sumiu. Nada se perde: o banco não tem mais o plano, e cada gravação falha | Se o prazo de 1 hora parecer longo, encurtar `jwt_expiry` |
| Apagar a conta passa por cima das permissões | `apagar_minha_conta()` é security definer: o Supabase não deixa apagar o próprio usuário pela API, e a chave secreta não vai para o app. Não recebe argumento, apaga só `auth.uid()`, só authenticated executa (`apagar-a-conta.test.ts`) e o app só chama depois de uma entrada recente (conserto 6). As outras duas security definer não são chamadas pelo app: `criar_perfil` é o gatilho do cadastro e `eh_dono_da_viagem` é a checagem da RLS. Decidido pelo Lucas em 13/12/2026 | Se o Supabase passar a deixar a pessoa apagar o próprio usuário |
| Redis que não responde em 5 segundos deixa o pedido passar | É o padrão do limitador do Upstash, para o site não parar com a rede lenta. Nesse caso ainda valem o CAPTCHA e os limites do Supabase Auth, e cada pedido que passou assim vai para o log do servidor | Se aparecer abuso nesse cenário |
| IP do limite de pedidos fora da Vercel | Na Vercel o IP vem do `x-real-ip`, que a plataforma preenche. Fora dela, o `x-forwarded-for` pode ser forjado. Só afeta o ambiente local | Se o app sair da Vercel |

Uma observação sem efeito: o Zod testa se `eval` está liberado, para validar mais rápido. A CSP barra, aparece uma violação no console, e ele segue sem.

## Como foi conferido

- `npm run test:seguranca` contra o Supabase e o Redis locais: RLS, funções do banco, injeção de SQL, limite de pedidos (com a primeira recusa da janela), registro de acesso, CAPTCHA e sessão.
- No Edge, em modo de desenvolvimento e de produção: Entrar com senha errada e certa, Sair, Esqueci minha senha e Criar conta, com o CAPTCHA de teste da Cloudflare. O banco recebeu os cinco eventos no registro, com o dono certo. O cookie saiu com HttpOnly e Secure, e nenhuma página teve violação de CSP além da do Zod.
- Com a chave de teste que obriga a marcar a caixinha: ela aparece em português, acima do botão, e o botão fica desligado enquanto ela não é marcada.
