# Partiu: telas que faltam no protótipo (v1)

2026-12-09 · Lucas Pacheco Kempfer · cópia do Claude Doc https://claude.ai/artifact/CeHFjTTRNDJUHxkyWjMR28

O protótipo v4 cobre 12 pranchas desktop (Entrar, Início, Assistente, Cronograma, Nova atividade, Destinos, Configurar férias e Estados). Este documento descreve as 9 telas que faltam, numeradas a partir da 12.

> **Atenção, decisões posteriores valem mais que este doc:** senha mínima de 10 caracteres com letras e números (não 8) e confirmação de e-mail obrigatória (decisões de segurança de 10/12/2026). Login com Google: decidido que entra (11/12/2026). Fundo areia #F2EBE1, não o off-white (10/12/2026). As telas 15 a 18 entram, no visual do site, e Compartilhar viagem (17) é só leitura: sem "Pode editar" nem iniciais de quem adicionou; como funciona o link ainda está em aberto (23/12/2026).

## Como ler

- Todas seguem o guia visual da prancha 01: fundo off-white #F3F3F0, botões em mar #1F6F6B, coral #F06B4F só para destaque (até 10%), títulos em Bricolage Grotesque, texto em Plus Jakarta Sans, menor texto 15 px.
- Navbar igual às pranchas atuais (Início, Cronograma, Destinos, Aa, avatar), exceto nas telas sem login, que usam o cabeçalho da prancha 02.
- Dados de exemplo: Bia, Rio de Janeiro, 19 de dez a 3 de jan, hoje é quarta, 23.
- **Suposição:** decidido sem o protótipo dizer; cada uma vira pergunta no fim.

| Nº | Tela | Precisa de conta? | Abre a partir de |
|---|---|---|---|
| 12 | Criar conta | Não | Entrar, aviso sem conta |
| 13 | Recuperar senha | Não | "Esqueci minha senha" em Entrar |
| 14 | Perfil e conta | Sim | Avatar na navbar |
| 15 | Minhas viagens | Sim (sem conta: só a viagem local) | Menu do avatar, troca de viagem |
| 16 | Detalhe de atividade | Não | Toque numa atividade no Início ou Cronograma |
| 17 | Compartilhar viagem | Sim | Cronograma, Minhas viagens |
| 18 | Onboarding | Não | Primeiro acesso, depois de criar conta |
| 19 | Erros | Não | Qualquer tela |
| 20 | Versão celular | Não | Todas as telas em 390 px |

## 12. Criar conta

Mesmo layout da prancha 02 (cartão central sobre o off-white, logo no topo), para a troca entre Entrar e Criar conta parecer uma só tela.

**Conteúdo**
- Título "Criar sua conta" e subtítulo "Leva menos de um minuto. Seu plano fica salvo em qualquer aparelho."
- Campos: Nome (como o assistente vai chamar você), E-mail, Senha com "Mostrar" e uma linha de regra embaixo.
- Botão principal verde "Criar conta". Abaixo, "ou" e "Continuar com Google".
- Se a pessoa já montou algo sem conta: faixa mar claro #DCEDE9 com "Seu cronograma do Rio vai junto para a conta."
- Rodapé: "Já tem conta? Entrar" e linha pequena com termos de uso e privacidade.

**Fluxo**
1. Entra por: "Criar conta" na prancha 02 e "Criar conta para não perder" no aviso sem conta. O "Criar conta grátis" do assistente bloqueado (prancha 11) saiu: na etapa 3, o assistente funciona sem conta.
2. Ao criar, o plano salvo no navegador é copiado para a conta e o aviso sem conta some.
3. Primeiro acesso vai para o Onboarding (18).

**Suposições:** login com Google além de e-mail e senha; o nome pedido aqui é o que aparece em "Boa tarde, Bia".

## 13. Recuperar senha

Três estados no mesmo cartão da prancha 02, sem navbar.

- **A, pedir:** "Esqueceu a senha?", "Mandamos um link para você criar outra.", campo E-mail (preenchido se veio de Entrar), botão "Enviar link", link "Voltar para entrar".
- **B, enviado:** ícone de envelope em mar, "Confira seu e-mail", "Mandamos o link para bia@exemplo.com. Ele vale por 1 hora.", "Reenviar" (liberado depois de 60 s, com contagem) e "Voltar para entrar".
- **C, nova senha** (aberto pelo link): "Crie uma nova senha", Nova senha e Repetir, botão "Salvar e entrar". Link vencido mostra o erro da tela 19 com "Pedir outro link".

**Fluxo:** "Esqueci minha senha" abre A. Enviar leva a B, com a mesma mensagem mesmo se o e-mail não tiver conta (não revela quem está cadastrado). O link abre C; salvar entra direto e mostra o toast "Senha trocada" no Início.

**Suposições:** só link por e-mail, sem SMS; link vale 1 hora; quem entrou com Google vê "Essa conta usa o Google para entrar". Feito de outro jeito (15/12/2026): dizer isso só para essas contas revelaria quem está cadastrado, então "Se você entra com o Google, não precisa de senha" aparece para todo mundo, antes de pedir o link.

## 14. Perfil e conta

O avatar abre um menu: Minhas viagens, Perfil e conta, Sair. "Perfil e conta" é uma página com navbar e coluna única de cartões brancos #FCFAF7.

- Cabeçalho: avatar grande com a inicial, nome e e-mail, "Editar".
- Preferências de viagem: ritmo padrão e gostos (chips da prancha 10), ponto de partida para toda viagem nova.
- Turnos: horários de Manhã, Tarde e Noite, editáveis (padrão 8-12, 13-18, 19+).
- Aparência: tamanho do texto (mesmo controle do Aa). Modo escuro desativado com "Em breve".
- Notificações: lembrete no começo de cada turno, resumo do dia de manhã.
- Assistente: apagar histórico de conversas.
- Conta: trocar senha, sair e, no fim, em coral para texto #B4432B, "Excluir conta".

**Fluxo:** cada mudança salva sozinha com toast "Salvo". Excluir conta pede para digitar o e-mail e volta para Entrar. Sem conta, o avatar vira o botão "Entrar" e esta página não existe.

**Suposições:** horários dos turnos editáveis por pessoa; notificações no lançamento; preferências do perfil preenchem a prancha 10.

## 15. Minhas viagens

Permite ter várias viagens e escolher qual está ativa no Início e no Cronograma. **Decidido:** várias viagens por pessoa, uma ativa por vez.

- Título "Minhas viagens" (42 px) e botão verde "Nova viagem", que leva a Destinos (09).
- "Agora": cartão grande com foto do destino e véu escuro, nome, datas, "Dia 5 de 16", barra de progresso, "Abrir cronograma".
- "Próximas": cartões médios com foto, datas, "Faltam 34 dias", nº de atividades; etiqueta "Rascunho" se o plano não foi salvo.
- "Já foram": cartões menores em #D9E3DF com "12 de 14 feitas".
- Etiqueta "Compartilhada com Lu" nas viagens de outras pessoas.
- Menu "..." em cada cartão: Renomear, Duplicar, Compartilhar, Excluir.

**Fluxo:** abre pelo menu do avatar; também há um seletor "Rio de Janeiro ▾" no subtítulo do Cronograma. Tocar num cartão torna a viagem ativa e abre o Cronograma. Sem viagem: estado vazio com "Para onde você vai?". Sem conta: só a viagem do navegador; "Nova viagem" pede conta.

**Suposições:** "Em casa, sem viajar" conta como viagem; fica no menu do avatar, não na navbar.

## 16. Detalhe de atividade

Gaveta lateral à direita, a mesma das pranchas 07 e 08.

- Topo: bolinha da categoria, título 21 px, etiquetas de turno e estado ("Tarde", "Agora", "Ficou para trás", "Se der tempo", "De graça").
- Quando: "Quarta, 23, à tarde, 15h" e duração; alfinete se for data fixa.
- Onde: endereço com "Abrir no mapa".
- Notas: texto livre, com link ou anexo do ingresso.
- Se veio do assistente: "Sugerida pelo assistente" com a dica original.
- Ações: "Marcar como feita" / "Desmarcar", "Editar", "Mover", "Pedir alternativa ao assistente" e "Excluir" em coral para texto.

**Fluxo:** "Editar" vira o formulário da prancha 07 preenchido. Excluir pergunta antes ("Apagar “Museu do Amanhã”?", com Cancelar e Apagar; pedido do Lucas em 11/12/2026) e depois mostra o toast com "Desfazer" por 6 segundos. Atividade não feita num turno que passou ganha "Ficou para trás" e "Remarcar".

**Suposições:** gaveta, não página; anexar ingresso; sem conta, o botão do assistente some.

## 17. Compartilhar viagem

Modal central pelo botão "Compartilhar" no Cronograma ou pelo menu de cada viagem.

- "Compartilhar Rio de Janeiro".
- Convidar por e-mail, só para ver (decidido em 23/12/2026: não há "Pode editar").
- Lista de quem tem acesso, com "Remover"; convites pendentes com "Aguardando".
- Link: "Qualquer pessoa com o link pode ver", "Copiar link", "Compartilhar no WhatsApp".
- Aviso: "O assistente e as conversas continuam só seus."

**Fluxo:** convidado cria conta ou entra e cai no Cronograma da viagem. Link sem conta abre modo leitura com "Planejado por Bia no Partiu" e "Criar o meu".

**Suposições:** só leitura (decidido em 23/12/2026); assistente individual; link público começa desligado (em aberto); "Quem vai?" não convida ninguém.

## 18. Onboarding

Três passos em tela cheia depois de criar conta.

1. "Seu dia em três turnos": Manhã, Tarde e Noite com horários. "Você escolhe o que fazer em cada turno. Quando chega a hora, o Partiu mostra o que vem agora."
2. "O assistente sugere, você decide": balão com "Adicionar". "Nada entra no cronograma sem você tocar em Adicionar."
3. "Como você gosta de viajar?": chips de ritmo e gostos, salvos no Perfil.

Indicador de 3 bolinhas, "Pular" no topo, "Continuar"; o último botão é "Escolher destino".

**Fluxo:** Criar conta → Onboarding → Destinos → Configurar férias → Início. Quem já tinha cronograma sem conta pula o passo 3. "Pular" leva a Destinos; não volta a aparecer.

**Suposições:** só para quem cria conta; permissão de notificação pedida depois, não aqui.

## 19. Erros

Regra: dizer o que aconteceu, o que não se perdeu e o que fazer, sem código técnico. Fundo coral claro #FCE5DE e coral para texto #B4432B só no título.

| Erro | Onde | Texto | Ação |
|---|---|---|---|
| Campo inválido | Formulários (02, 07, 12, 13) | "Esse e-mail parece incompleto." | Borda coral no campo |
| Senha errada | Entrar | "E-mail ou senha não conferem." | "Esqueci minha senha" em destaque |
| Sem internet | Faixa no topo | "Você está sem internet. O que mudar fica guardado e sobe quando voltar." | Some ao reconectar |
| Falha ao salvar | Toast | "Não deu para salvar o Almoço no Bar Urca." | "Tentar de novo" |
| Assistente fora do ar | 03, 04 | "O assistente não respondeu agora. Seu cronograma está normal." | "Tentar de novo", "Montar à mão" |
| Rascunho falhou | 10 | "Não consegui montar o rascunho do Rio." | "Gerar de novo", "Prefiro montar do zero" |
| Microfone bloqueado | Assistente ouvindo | "O navegador não deixou usar o microfone." | Como liberar + "Escrever" |
| Conflito de turno | Nova atividade | "Terça à tarde já tem Bate-volta para Petrópolis." | "Colocar mesmo assim", "Escolher outro" |
| Link vencido | Recuperar senha, convite | "Esse link não vale mais." | "Pedir outro link" |
| 404 | Tela cheia | Foto com véu e "Esse lugar não está no mapa." | "Voltar ao início" |
| 500 | Tela cheia | "Algo deu errado do nosso lado. Seu plano está salvo." | "Recarregar" |

**Suposições:** funciona sem internet para ver e marcar, e sincroniza depois; conflito de turno avisa mas deixa salvar.

## 20. Versão celular

Base 390 px, uma coluna, mesmas cores e fontes, títulos menores (42 → 30 px, 26 → 22 px; texto mínimo 15 px).

- Navbar vira barra inferior fixa: Início, Cronograma, Destinos, Perfil. Aa vai para o Perfil.
- Botão redondo verde "+" flutuante no Cronograma.

| Prancha | No celular |
|---|---|
| 02, 12, 13 | Cartão ocupa a largura toda |
| 03 Início | Turnos em lista vertical, o de "Agora" aberto; assistente vira campo "Falar" fixo; sugestões em carrossel |
| 04 Assistente | Tela cheia, campo e microfone fixos embaixo |
| 05, 06 Cronograma | Tira de 7 dias rola na horizontal; um dia por vez; "Ver mês" abre um mês só |
| 07, 08, 16 Gavetas | Folha que sobe de baixo, arrastável |
| 09 Destinos | Categorias em lista, 2 fotos por linha |
| 10 Configurar férias | Passo a passo (Quando, Quem, Ritmo, Gostos) |
| 15 Minhas viagens | Cartões em coluna |
| 17 Compartilhar | Folha de baixo, compartilhar nativo |

**Suposições:** site responsivo primeiro, sem app de loja; Perfil como 4ª aba só no celular.

## Perguntas em aberto

- [x] Várias viagens por pessoa: decidido, várias, com uma ativa por vez (15).
- [x] Compartilhar entra, só com leitura (17). As telas 15 a 18 entram, no visual do site (decidido em 23/12/2026).
- [x] Celular: site responsivo primeiro (decidido em 11/12/2026); o app vem depois, provavelmente em React Native (20).
- [x] Entrar com Google: sim, além de e-mail e senha (decidido em 11/12/2026) (12, 13).
- [ ] Notificações de turno no lançamento? (14, 18)
- [ ] Horários dos turnos fixos ou ajustáveis? (14)
- [ ] Detalhe de atividade em gaveta ou página própria? (16)
- [ ] O app precisa funcionar sem internet? (19)
- [ ] Perfil vira 4ª aba no celular? (20)
