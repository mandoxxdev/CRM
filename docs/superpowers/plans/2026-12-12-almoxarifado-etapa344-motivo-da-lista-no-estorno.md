# Almoxarifado — Etapa 344: o motivo da lista no estorno (feature 01, D (341) 1, 1ª fatia)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 343, item 1. Feature 01 (🟡). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-12_motivo-da-lista-no-estorno.md` (`8b4ee931`, 1h15). Letra B: **B1727** a **B1730**
> (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 12/12/2026)

- **Rota:** `POST /api/almoxarifado/movimentacoes/:id/cancelar` (`auth`, `requirePermission('ajustar_estoque')`, `validate(CancelamentoSchema)`
  com `{ motivo: string min 1 }`) → `stockService.cancelarMovimentacao(db, user, id, motivo, opcoesEstorno)`. O texto vai para o claim
  (`cancelamento_motivo`, fora da seção — o claim é a guarda da corrida) e para a `justificativa` da linha ESTORNO, gravada por
  `gravarLivroDoEstorno` **dentro** da seção da trava por material (117/118). O `INSERT` dela **não** tem `motivo_id` (o teste
  `motivosMovimentacaoIntegracao` (8) prova que o ESTORNO não herda o da original).
- **Outros chamadores** de `cancelarMovimentacao` (sucata `scrapService`, remessa `thirdPartyService`, EPI `epiService`): passam texto e não mudam.
- **Cadastro de motivos** (`motivoMovimentacao.js`): `validarTipos`, `listarMotivos(?tipo=)` e a lista obrigatória (`lerTiposObrigatorios`,
  `salvarTiposObrigatorios`) julgam contra `TIPOS_MOVIMENTO_ROTA` (sem ESTORNO). `GET /motivos-movimentacao/tipos` devolve a mesma lista;
  a aba (`ConfiguracoesAlmoxarifado.js`) desenha dela os checkboxes do motivo **e** os da *"Escolha da lista obrigatória"*.
- **`resolverMotivoDoCadastro`** (motor) ignora `tipo === 'ESTORNO'` — o motor nunca recebe ESTORNO por `registrarMovimentacao`; não muda.
- **Relatórios:** *Movimentações por motivo* (340) exclui ESTORNO (RN-340.01); *Ajustes/Perdas por motivo* filtram por tipo. O *Histórico*
  filtra `m.motivo_id = ?` — a linha ESTORNO com motivo do cadastro passa a aparecer no filtro.
- **Tela:** mini-modal de estorno em `MovimentacoesAlmoxarifado.js` (`estornoTarget`, `estornoMotivo`, textarea obrigatória, `confirmarEstorno`).
- **Testes de resposta congelada que mudam:** `motivosMovimentacaoCrud` (4) (ESTORNO recusado no POST), o caso ESTORNO do PUT, (12)
  (`?tipo=ESTORNO` → 400) e (14) (`/tipos` = os 15 da rota). A regra mudou nesta etapa; os testes passam a dizer a regra nova.
- **Tamanho:** rota + cadastro + uma janela — cabe em 1h15. Nada ficou de fora por tamanho.

## Decisões

- **B1727 — ESTORNO entra como tipo de motivo.** Lista única `TIPOS_DE_MOTIVO` = `TIPOS_MOVIMENTO_ROTA` + `ESTORNO` em
  `motivoMovimentacao.js`; vale no POST/PUT, no `?tipo=` e no `GET /tipos` (a aba mostra o checkbox *ESTORNO*). **Descartado:** uma rota de
  tipos só para o estorno (terceira lista para a tela).
- **B1728 — o estorno fica FORA da "Escolha da lista obrigatória" nesta fatia.** O servidor continua recusando ESTORNO no `PUT /obrigatorios`
  (*"Tipo de movimentação inválido para motivo: ESTORNO"*) e a aba tira ESTORNO dos checkboxes de obrigatório. O estorno é gesto de correção;
  travá-lo sem motivo cadastrado prenderia um lançamento errado no livro. **Descartado:** incluir já (mais uma regra na rota e na janela).
  Reversível: tirar o filtro da aba e trocar a lista em `lerTiposObrigatorios`/`salvarTiposObrigatorios` + `exigirMotivoDaLista` na rota.
- **B1729 — o contrato da rota é o da v2 (Etapa 66): `{ motivo_id, justificativa? }` ou `{ motivo }`.** O `motivo_id` é validado na
  **rota**, antes do serviço (fora da trava), e o serviço o recebe pronto em `opcoesEstorno.motivoId`, gravado só no `INSERT` da linha
  ESTORNO (dentro da seção) — o claim e a ordem não mudam. O texto do estorno vira *"Nome"* ou *"Nome — complemento"* (claim e
  `justificativa`). Motivo desativado entre a validação e a gravação grava assim mesmo (a mesma janela do motor, que resolve antes da trava).
  **Descartado:** validar dentro de `cancelarMovimentacao` (a sucata, a remessa e o EPI passariam a conhecer o cadastro sem usar).
- **B1730 — o relatório "Movimentações por motivo" continua sem o ESTORNO** (RN-340.01). O Histórico encontra o estorno pelo filtro de
  motivo. **Descartado:** uma linha *Estorno* por motivo no relatório (mudaria a paridade RN-340.08 com Ajustes/Perdas, que excluem estornados).
  Reversível: tirar `tipo <> 'ESTORNO'` do filtro.

## Regras (RN-344.xx)

- **RN-344.01** — O cadastro de motivos aceita ESTORNO entre os tipos (POST, PUT); `?tipo=ESTORNO` lista os ativos que servem ao estorno;
  `GET /tipos` devolve os 15 da rota + `ESTORNO` (16, ESTORNO por último).
- **RN-344.02** — `PUT /motivos-movimentacao/obrigatorios` continua recusando ESTORNO com a literal *"Tipo de movimentação inválido para
  motivo: ESTORNO"*; a aba não oferece o checkbox ESTORNO na escolha da lista obrigatória.
- **RN-344.03** — Estorno com `motivo_id` de motivo ativo que serve a ESTORNO → 200; a linha ESTORNO grava `motivo_id` e `justificativa` =
  nome (ou *"Nome — complemento"* com `justificativa`); a original grava o mesmo texto em `cancelamento_motivo`.
- **RN-344.04** — Recusas (400, nada estornado — a original continua `cancelado = 0` e o saldo não muda), com as literais da Etapa 66:
  `motivo_id` não inteiro positivo → *"motivo_id deve ser um número inteiro positivo"*; `motivo_id` + `motivo` → *"Informe o motivo do
  cadastro (motivo_id) ou o motivo digitado (motivo), não os dois"*; inexistente → *"Motivo de movimentação não encontrado"*; desativado →
  *"O motivo "⟨nome⟩" está desativado"*; não serve a ESTORNO → *"O motivo "⟨nome⟩" não serve para movimentação do tipo ESTORNO"*;
  `justificativa` não texto → *"justificativa deve ser texto"*. Sem `motivo_id` e sem `motivo` (ou vazio) → 400 *"Dados inválidos — motivo: motivo é obrigatório"* (o formato do `validate`; o `{}` antes dava a literal genérica do Zod).
- **RN-344.05** — Sem `motivo_id`, o estorno é como antes (texto livre; ESTORNO com `motivo_id` nulo).
- **RN-344.06** — O Histórico filtrado pelo motivo traz a linha ESTORNO; *Movimentações por motivo* não a conta (B1730).
- **RN-344.07** — Janela de estorno: com motivos ativos de ESTORNO, select *"Selecionar motivo..."* + os motivos + *"Outro (digitar)"*;
  escolhido um motivo, aparece o *Complemento (opcional)* e o envio vai `{ motivo_id, justificativa? }`; *"Outro"* mostra o texto livre
  (envio `{ motivo }`). Lista vazia ou busca que falha → só o texto livre, como antes. Confirmar desabilitado sem motivo.

## Contrato (congelado)

`POST /api/almoxarifado/movimentacoes/:id/cancelar` — `ajustar_estoque`.

- Corpo: `{ motivo: string }` **ou** `{ motivo_id: number, justificativa?: string }`.
- **200** como hoje. **400** com as literais da RN-344.04. 403/404 como hoje.

`GET /api/almoxarifado/motivos-movimentacao/tipos` → `[...15 da rota, 'ESTORNO']`. `GET /motivos-movimentacao?tipo=ESTORNO` → lista.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** — servidor: teste `motivoDoEstorno.api.test.js` (vermelho), `TIPOS_DE_MOTIVO`, `resolverMotivoDoEstorno`, schema, rota e
  `INSERT`; atualizar os congelados de `motivosMovimentacaoCrud`. Controle positivo. — `8dcfb3ca`.
- [x] **T2** — tela: teste `MovimentacoesEstornoMotivo.test.js` (vermelho), janela de estorno e o filtro da aba. Controle positivo. — `24a5afbe`.
- [x] **T3** — suítes, uma por vez — ver "Verificação".
- [x] **T4** — fechamento: novidades (B1727 a B1730, D (344), F (344), topo, "Onde estamos"; D (341) 1 marcado com o estorno resolvido), spec 01,
  mapa, guia, manual (6.4b e 6.10), este plano.

## Execução (12/12/2026)

- **T1** — 8 cenários; vermelho antes do código: **2/8** passavam (RN-344.02, a obrigatória que já recusava ESTORNO, e RN-344.05, o estorno de
  texto — os dois descrevem o comportamento que fica) e **6/8 vermelhos**. A régua do motivo da Etapa 66 foi extraída de `resolverMotivoDoCadastro`
  para `validarMotivoDoTipo(db, params, tipo)` (o motor continua chamando a mesma, sem mudar a ordem nem as literais) e `resolverMotivoDoEstorno`
  a usa com o tipo ESTORNO. **8/8**. **Divergência:** o plano dizia *"motivo é obrigatório"* para o corpo vazio; a literal que chega é a do
  `validate`, *"Dados inválidos — motivo: motivo é obrigatório"* (antes da etapa, o `{}` dava a literal genérica do Zod e o `''` já dava esta) —
  corrigido na RN-344.04. Os congelados de `motivosMovimentacaoCrud` (4), (9), (12) e (14) mudaram porque a regra mudou (ESTORNO saiu das recusas
  e o `/tipos` passou a 16); os outros tipos fora da rota continuam recusados ali. Vizinhos rodados: `motivosMovimentacaoCrud` 18/18,
  `motivosMovimentacaoIntegracao` 8/8 (o (8), estorno de texto sem `motivo_id`, segue verde), `motivosMovimentacaoUso` 11/11,
  `motivoDaListaObrigatorio` 8/8, `relatorioMovimentacoesPorMotivo` 8/8, `estorno` 12/12. Controle positivo (perl com âncora contada = 1, cópia no
  scratchpad, md5 antes/depois iguais): **5 sabotagens, todas vermelhas no cenário certo** — o `INSERT` gravando `null` (343.03 ×2, 344.06); a rota
  sem passar o id (os mesmos 3); o cadastro recusando ESTORNO (5 cenários); o estorno sem validar o motivo (344.03 ×2, 344.04); o schema sem a
  exigência do texto (344.04, a literal do serviço aparece no lugar).
- **T2** — 7 cenários; vermelho: **5/7** (lista vazia e busca que falha passavam — o comportamento de antes). Na janela: `estornoMotivos`,
  `estornoEscolha`, `estornoCompl`, a busca `?tipo=ESTORNO` ao abrir (contador contra resposta de janela já fechada; texto digitado antes vira
  "Outro" pelo ref), `estornoPronto` no `disabled` e no `confirmarEstorno`. **7/7**, e a suíte antiga da tela (`MovimentacoesAlmoxarifado.test.js`,
  o estorno da Etapa 71 com o `textarea`) **60/60** sem mudar nada — o mock dela responde `[]` à busca, e a janela fica no texto. A aba: o
  `BlocoMotivosObrigatorios` filtra ESTORNO de `/tipos`; cenário novo em `MotivosObrigatoriosConfig` (vermelho antes), **7/7**, e
  `MotivosMovimentacao` 7/7. Controle positivo: **5 sabotagens, todas vermelhas no cenário certo** — sem a busca (5 cenários); envio sempre texto
  (os 2 do `motivo_id`); sem o "Outro" do texto digitado antes (1); o `disabled` antigo (os 2 do `motivo_id`); a aba sem o filtro (1).

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar sem
subagentes; as revisões foram minhas: (1) **a trava** — o `motivo_id` é julgado na rota, antes de `cancelarMovimentacao`; dentro do serviço só entra
como valor no `INSERT` de `gravarLivroDoEstorno`, que todos os ramos já chamam dentro da seção (117/118); claim, ordem e desfazer não mudaram (o
`DELETE` da linha ESTORNO no desfazer apaga o id junto); (2) **os chamadores** — sucata, remessa e EPI chamam o serviço sem `motivoId` e gravam
`null`, como antes; o `Number.isInteger` no `INSERT` impede um valor torto de chegar ao livro por chamada direta; (3) **o último gesto** — cadastrar
ESTORNO → `?tipo=ESTORNO` → janela → `/cancelar` com o id → linha ESTORNO com o id → Histórico filtrado traz; *Movimentações por motivo* exclui
ESTORNO (B1730) e *Ajustes/Perdas por motivo* filtram por tipo — nenhum conta a linha nova; (4) **a aba** — o formulário de motivo mostra a caixa
ESTORNO (vem de `/tipos`) e o bloco da obrigatória não; o resumo da obrigatória nunca lista ESTORNO (o servidor filtra a leitura por
`TIPOS_MOVIMENTO_ROTA`); (5) **corrida aceita** — o motivo desativado entre a validação e o `INSERT` grava (B1729), a mesma janela que o motor tem
desde a Etapa 66.

## Verificação (12-13/12/2026, uma suíte por vez)

- `cd server && npm run test:api`: **753/755** arquivos — os 2 que falham são os de Propostas que já falhavam (`propostaBilingueTemplate`: BI-T01;
  `propostaPdfExigeLogin`: a lista de rotas abertas). Um arquivo a mais que na 343 (`motivoDoEstorno`).
- `cd server && npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `cd client && CI=true npx react-scripts test --watchAll=false --maxWorkers=2`: **307 suítes, 3889/3889** (a suíte inteira terminou; nenhuma
  morta por memória).
- `cd client && CI=true npx react-scripts build`: **Compiled successfully**.
- `test:validation`, `test:safealter`, `test:sqlite`: **não rodados** (o pedido desta etapa lista só as suítes acima; nenhuma migração nem
  coluna nova — `motivo_id` já existia no livro desde a Etapa 66).

## Retro (4 números)

- Rodadas de correção até verde: 1 (a literal do corpo vazio no teste da T1, o formato do `validate` — a regra não mudou).
- Achados de revisão: 0 reais, 0 ruído (revisão própria — ver acima).
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 343: nenhum achado nesta etapa.

## Próxima tarefa detalhada

O estorno saiu da D (341) 1. O que sobra da feature 01 e não depende de resposta:

1. **Feature 01 — D (341) 1, 2ª fatia: o motivo da lista no bloqueio avulso** (o *Bloquear Material* da tela de Inspeções). **Medir antes de
   prometer** (~1h a 1h15, como esta: rota + cadastro + uma janela). Hoje: `POST /api/almoxarifado/materiais/:id/bloquear` (`ajustar_estoque`,
   **sem** `validate`) → `inspectionService.bloquearMaterial(db, user, id, body)`, que exige `justificativa` e chama o motor com `tipo: 'BLOQUEIO'`,
   `motivo: 'Bloqueio avulso'` (texto fixo) e a `justificativa` digitada; a janela é a de `InspecoesAlmoxarifado.js`. **Pontos de atenção:**
   (a) BLOQUEIO não está em `TIPOS_MOVIMENTO_ROTA` (é tipo de retenção) — entra em `TIPOS_DE_MOTIVO` (`motivoMovimentacao.js`) como o ESTORNO entrou,
   e fica **fora** da escolha obrigatória pelo mesmo motivo (B1728); (b) o `motivo` gravado é o texto fixo *"Bloqueio avulso"* e outras regras podem
   casar por ele — em 12/12 o `grep "Bloqueio avulso"` em `services`/`routes` achou só a gravação (`inspectionService.js:516`), mas releia antes de trocá-lo; o caminho seguro é manter o `motivo` fixo e levar o nome do cadastro para
   a `justificativa` (*"Nome — complemento"*) e o `motivo_id` para o livro; (c) o motor (`registrarMovimentacao`) já resolve `motivo_id` no topo com
   `resolverMotivoDoCadastro`, que **reescreve `motivo`** com o nome — para o BLOQUEIO isso apagaria *"Bloqueio avulso"*; decidir (letra B) se o
   bloqueio resolve na rota, como o estorno (`validarMotivoDoTipo(db, body, 'BLOQUEIO')`), e passa ao motor só `motivo_id` já validado sem o motor
   reescrever o `motivo`; (d) o motor roda sob a trava por material (Etapa 97) — a validação do motivo fica **antes** dela, como no estorno.
   **DESBLOQUEIO** fica para outra fatia: colide com o rótulo da liberação por NC (`MOTIVO_LIBERACAO_NC`, a recusa do estorno casa pelo `motivo`).
2. **Feature 01 — as outras fatias da D (341) 1** (desbloqueio, inventário, não conformidade, devolução): cada uma tem tela e regra próprias.
3. **Feature 05 — D (285) 1 / D (283) 1** — motor, ~1h30, **só se aparecer na operação**.
4. O resto da feature 01 (tabela de conversões, grupo acima de família, tipos de documento, transportadoras) é **cadastro** — pela regra de
   12/11/2026 nasce no Compras, não aqui. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta ou a feature 22 — não escolher.

O que já está pronto e a próxima não precisa reabrir: `TIPOS_DE_MOTIVO` e `GET /tipos` (a aba mostra o tipo novo sozinha); `validarMotivoDoTipo`
(as literais da Etapa 66 para qualquer tipo); o filtro de ESTORNO no bloco da obrigatória (`ConfiguracoesAlmoxarifado.js`, a mesma linha recebe
BLOQUEIO); o molde da janela (`MovimentacoesAlmoxarifado.js`, `abrirEstorno`/`estornoPronto`) e dos testes (`motivoDoEstorno.api.test.js`,
`MovimentacoesEstornoMotivo.test.js`).
