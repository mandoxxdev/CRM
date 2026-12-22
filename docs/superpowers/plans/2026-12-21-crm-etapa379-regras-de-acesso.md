# Etapa 379 (núcleo, Operacional e Compras) — regras de acesso e senhas

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_seguranca-regras-de-acesso.txt` (6 itens, 3h30). Decisões na letra B de
> `docs/almoxarifado-novidades-por-etapa.md` (núcleo, Operacional) e de `docs/compras-novidades-por-etapa.md` (Compras).
> **Fatia visível:** aviso no cadastro de usuário, botões de aprovar que somem ou travam, senha de 8 na tela, mensagens em português simples.
> Fora de escopo por pedido: Propostas, Lista de Preços e o menu lateral (`Layout.js`, de outra pessoa).

## Fase 0 — medido no código (21/12/2026)

- **Usuário sem permissão nenhuma** entra no Comercial em três réguas: o servidor (`MODULOS_LIBERADOS_SEM_GRUPO`, só quem não está em grupo ativo),
  o portão de rota da tela (`MODULOS_LIBERADOS_SEM_PERMISSAO_PORTAO`, Comercial **e Frota**) e a seleção de módulos (`…_SELECAO`, Comercial). O portão
  das propostas usa a régua da tela (`MODULOS_LIBERADOS_SEM_LINHA_NA_TELA`). Decisões antigas que esperavam resposta: **B63** (Compras) e **B949**.
  O menu lateral (`Layout.js`) não decide módulo: lê `permissionsCache`; mudar as listas basta.
- **Banco local:** 12 usuários (5 administradores, 7 comuns); 0 grupos; **0 usuários comuns sem nenhuma linha** — ninguém daqui depende da regra antiga.
  A produção não foi medida (consulta na letra A).
- **Hora extra:** lançar e aprovar com o módulo Operacional; corrigir e rejeitar só quem administra (`administraColaboradores`: administrador do
  sistema ou do Operacional). A tabela não guardava quem lançou; o colaborador não tem ligação com usuário, só o e-mail.
- **Solicitação de compra (dos setores):** decidir com o módulo Compras; nada conferia quem pediu.
- **Senha:** mínimo 6 nas três portas do servidor (criar, trocar a própria, editar usuário) e nas duas telas.
- **Rascunho do pedido de compra:** chave `rascunho-pedido-compra:<id>` por usuário; o `logout` do `AuthContext` não a apagava. Nenhum outro rascunho
  local usa o prefixo `rascunho-` (os outros `localStorage` são preferência: tema, filtros da fila, formato de etiqueta, famílias).

## Regras (RN)

- **RN-379.01** Sem nenhuma linha de permissão (direta ou de grupo ativo), o usuário não entra em módulo nenhum — servidor, portão da tela e seleção.
  Administrador do sistema e super administrador continuam entrando em tudo. Recusa do servidor: *"Acesso negado ao módulo"* (a de sempre).
- **RN-379.02** Uma migração única, no primeiro boot com esta versão, grava o **Comercial** como permissão direta a quem não é administrador e não
  tem nenhuma linha — quem dependia da regra antiga continua vendo o que via. Usuário criado depois não ganha nada. Marcada em
  `schema_migrations_nucleo`.
- **RN-379.03** O cadastro de usuário avisa, sem bloquear, quando um usuário que não é administrador fica sem nenhum módulo: *"Este usuário ainda não
  tem acesso a nenhuma área. Marque pelo menos um módulo abaixo."*
- **RN-379.04** Aprovar hora extra passa a exigir quem administra (o mesmo de corrigir e rejeitar). Recusa (403): *"Só o administrador do sistema ou
  do Operacional pode aprovar hora extra."* A tela só mostra **Aprovar** a quem administra.
- **RN-379.05** Ninguém aprova a própria hora extra: nem quem a **lançou** (coluna nova `registrado_por`), nem o **colaborador** dela (e-mail do
  colaborador igual ao do usuário). Vale para o administrador também. Recusas (403): *"Você lançou esta hora extra e não pode aprová-la. Peça a
  outro gestor."* e *"Esta hora extra é sua e não pode ser aprovada por você. Peça a outro gestor."* A lista devolve `propria` (1/0) e a tela trava o
  botão com essa explicação.
- **RN-379.06** Quem fez a solicitação de compra não a aprova; o administrador do sistema pode. Recusa (403): *"Você fez esta solicitação e não pode
  aprová-la. Peça a outra pessoa do Compras."* Rejeitar a própria continua permitido. A tela trava **Aprovar** na própria.
- **RN-379.07** Senha nova com no mínimo 8 caracteres nas três portas (criar usuário, trocar a própria, editar usuário) e nas telas. O login não
  confere tamanho: senha antiga curta continua entrando.
- **RN-379.08** Sair do sistema (botão Sair) apaga do navegador **todos** os rascunhos de pedido de compra (`rascunho-pedido-compra:*`), de qualquer
  usuário. A sessão que expira sozinha não apaga (o rascunho existe para voltar depois do login).
- **RN-379.09** Recusas (4xx) dos módulos Almoxarifado, Compras, Financeiro, Frota e Operacional sem situação em CAIXA ALTA, nome de coluna ou texto
  do banco; erro 500 dessas rotas não devolve o texto interno do erro.

## Contratos

| Porta | Antes | Agora |
|---|---|---|
| `checkModulePermission(m)` / `checkAnyModulePermission` | sem grupo ativo e sem a linha: passa no Comercial | 403 *"Acesso negado ao módulo"* |
| `PUT /api/operacional/horas-extras/:id/aprovar` | módulo Operacional | + quem administra (403) + não a própria (403) |
| `POST /api/operacional/horas-extras` | — | grava `registrado_por = req.user.id` |
| `GET /api/operacional/horas-extras` | `he.*` + nomes | + `propria` (1/0) para quem pergunta |
| `POST /api/compras/solicitacoes-compra/:id/decisao` `acao=aprovar` | módulo Compras | + não a própria, salvo administrador (403) |
| `POST /api/usuarios`, `PUT /api/usuarios/:id` | 6 | 8: *"Senha deve ter no mínimo 8 caracteres"* |
| `PUT /api/conta/senha` (troca da própria) | 6 | 8: *"A nova senha deve ter pelo menos 8 caracteres"* |
| recusas 4xx com situação (ferramenta, conferência, reserva, requisição, recebimento, cotação) | código do banco | nome da situação (`services/rotuloDeStatus.js`) |
| `respondDbError` (500 que não é banco ocupado) | `err.message` | frase do `respostaSemErroDoMotor`; original no log |

*(Esta tabela dizia `PUT /api/auth/minha-senha` para a troca da própria senha: **estava errada** — a rota é `PUT /api/conta/senha`.)*

## Tasks

Todas `tronco` (sequenciais, uma pessoa só na árvore; o pedido proibiu a suíte inteira e mandou commit local).

- [x] T1 RN-379.01/02/03 — listas vazias, migração única, aviso no cadastro, testes cruzados — `0e1e929b`
- [x] T2 RN-379.04/05 — hora extra — `f1d7a2b3`
- [x] T3 RN-379.06 — solicitação de compra — `3cd3dc74`
- [x] T4 RN-379.07 — senha 8 — `823dce1a`
- [x] T5 RN-379.08 — rascunhos no logout — `fef013d8`
- [x] T6 RN-379.09 — mensagens (situação por extenso; 500 do banco) — `eda73702`
- [x] T7 documentos — commit do fechamento

## Testes (rodados um a um, sem a suíte inteira, por pedido)

- **Novos:** `acessoSemPermissao` 6 (inclui o `index.js` real sobre um banco antigo), `senhaMinimaOito` 3 (`index.js` real; a senha de 6 antiga entra),
  `mensagensSemCodigo` 5 (varredura com controle positivo); telas `ComprasSolicitacoesPropria` 2, `AuthContextLogoutRascunho` 2, e testes novos em
  `UsuarioForm.modulos` (3), `MinhaConta.abas` (1), `TipoSelecao.modulos`, `Etapa374Fabrica`.
- **Alterados e verdes:** os 14 portões de módulo (T1), `fabricaHoraExtraPresencaAtividade` 20, `fabricaPeloServidorReal` 6, `osEHoraExtraPorQuemPode` 2,
  `comprasRecebidoSolicitacaoAviso` 16, `comprasPeloServidorReal` 4, `usuarioSenhaAtivoCorrida` 8, `trocarSenhaEncerraSessoes` 6, `superSoPorSuper` 2,
  `quemVeColaboradorERequisicao` 2, e os 30 que fixavam as recusas com código (T6).
- **Telas:** 121 (T1), 105 do Operacional (T2), 14 do Compras (T3), 17 (T4), 159 do contexto e do pedido (T5), 75 do Almoxarifado (T6). Build com
  `CI=true`: compila sem aviso.
- **Sabotagens** (cada uma vermelha e restaurada por cópia, md5 conferido): listas com o Comercial, sem a marca, migração dando ao administrador,
  sem ligar na subida; sem `soQuemAprova`, `deQuemE` nulo, e-mail cru, corpo escolhendo `registrado_por`, e-mail vazio casando, e-mail vazando na lista;
  regra da solicitação desligada, sem o administrador, barrando o rejeitar, tela sem trava, tela sem o administrador; `SENHA_MIN = 6` (servidor e tela);
  `rotuloDoStatus` devolvendo o código; `respondDbError` com `err.message`. Os testes que montavam a frase esperada com o próprio `rotuloDoStatus`
  passavam com o rótulo sabotado (conferiam o código com ele mesmo) — passaram a ter os rótulos escritos no teste.

## Divergências do plano

- **Revisão:** feita por mim, com cenário concreto (pedido: "revisão própria"), não por agente novo.
- **T6, `handleError` do Almoxarifado estendido:** chegou a ser trocado para a frase fixa no erro sem situação e foi **desfeito** antes do commit —
  serviços lançam frases de negócio sem situação (*"Família não encontrada"*). Fica o filtro de 5xx (B1910).
- **T6, rótulos do recebimento:** o recebimento é masculino e tem rótulos próprios na tela (*"Recebido — Almoxarifado"*); o mapa geral (feminino)
  ganhou o mapa do recebimento como segundo argumento.

## Próxima tarefa detalhada (feita na Etapa 380, `abd6a858` — plano `2026-12-21-crm-etapa380-continuacoes-2.md`)

**As mensagens de validação do Almoxarifado em português de usuário** (o que a B1909 deixou de fora). Hoje `validate(schema)` em
`server/services/almoxarifado/validation.js` responde 400 *"Dados inválidos — itens.0.quantidade: …"*: o caminho do campo vai cru para a tela.

- **Contrato:** a recusa continua 400 com `{ error }`; o texto passa a ser *"Dados inválidos — Quantidade (item 1): …"*. Um mapa campo → rótulo por
  schema (ou um mapa geral de nomes de campo: `material_id` → *Material*, `quantidade` → *Quantidade*, `itens.N` → *item N+1*), com a regra geral
  para o que não estiver no mapa (sem sublinhado), como o `rotuloDeStatus`.
- **Pontos de atenção:** 18 arquivos de teste e tela leem *"Dados inválidos —"* (medido: `grep -rln "Dados inválidos —" server/tests/api client/src`);
  as mensagens do próprio Zod (*"Expected number, received string"*) também são técnicas — traduzir as mais comuns pelo `issue.code`. Testes com o
  texto esperado escrito no teste, nunca montado pelo mesmo mapa (lição da T6).
- **Depois dela:** ligar colaborador a usuário no cadastro do colaborador (hoje "a própria hora extra" é por e-mail igual; B1905).
