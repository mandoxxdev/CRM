# Etapa 328 (Frota) — o portal do motorista com a lista de veiculos atualizada (D22)

> Estimativa: item 6 de `docs/estimativas/2026-12/estimativa_2026-12-09_proximos-desenvolvimentos.md` (30min, informada em 09/12).
> Ponto de partida: a "proxima tarefa detalhada" da Etapa 327 (`2026-12-10-frotas-etapa327-status-da-manutencao.md`).

## Medido antes (Fase 0)

- `FrotasPortalMotorista.js`: `carregar` (o `/portal/inicio` + meus registros) roda ao montar e em `voltarERecarregar` (ao sair de um
  formulario); `atualizarInicio` (so o `/inicio`, sem tirar o formulario) roda depois de uma recusa do Salvar. O botao **Saida** so fazia
  `setTela('saida')`: a lista era a da abertura do painel.
- `RegistroForm`: na Saida, `veiculos` = `inicio.veiculos` sem os `em_uso`; o `status === 'manutencao'` vira opcao desabilitada
  *"(em manutenção — indisponível)"*. A escolha (`veiculoId`) nao acompanhava a lista.
- Servidor: `portalService` (F2-14) ja recusa a saida de veiculo em manutencao com 409 *"Veículo em manutenção. Fale com o gestor da
  frota."*; travado antes so no `frotasFimDaManutencao` (Integracao T3). Nada a mudar no servidor.

## Contrato

- Tela: `abrirSaida` = `setTela('saida')` + `atualizarInicio()`; com `tela === 'saida'`, `visibilitychange` → `visible` chama
  `atualizarInicio()`. No `RegistroForm` (Saida), `useEffect([inicio.veiculos])`: escolhido ausente, `em_uso` ou `manutencao` → zera e
  mostra `MSG_VEICULO_INDISPONIVEL` (`data-testid="aviso-veiculo"`, `role="status"`); escolher outro tira o aviso.
- Servidor (consumido, sem mudanca): `GET /api/frotas/portal/inicio` → `veiculos[].status`/`em_uso`; `POST /api/frotas/portal/registros`
  `tipo: 'saida'` com veiculo em manutencao → 409 literal.

## Tasks

- [x] **T1 (tela + testes)** — `7adddbca` — `FrotasPortalMotorista.js`; `client/src/components/frotas/FrotasPortalVeiculosAtualizados.test.js`
  **4/4**; `server/tests/api/frotasPortalVeiculosAtualizados.api.test.js` **2/2** (pela rota real; travam o que a tela consome — passam
  sobre HEAD, por isso o controle positivo abaixo). O `FrotasPortalMotorista.test.js` ("corpo do POST de saida") contava 2 leituras do
  `/inicio`; agora 3 (a abertura da Saida) — ajustado com o motivo no comentario.
  **Sabotagens (perl, ancora contada = 1, copias em pastas separadas do scratchpad para servidor e tela, md5 antes/sabotado/restaurado):**
  S1 tela: `abrirSaida` sem `atualizarInicio()` (`74b21b2e…` → `255c3b6b…` → restaurado) → so `● RN-328.01 … › o carro que entrou em
  manutencao…`, linha 125 (`chamadasInicio()` 2). S2 tela: o zerar da escolha desligado (`if (false)`, `6237bbb5…`) → so `● RN-328.02/03 …
  › escolhido entra em manutencao…`, linha 152 (`value` esperado `''`). S3 tela: o `visibilitychange` nao rele (`45b96eaa…`) → os dois
  de RN-328.02/03, linhas 151 e 167 (`chamadasInicio()` antes + 1); md5 final `74b21b2e…`. S4 servidor: a recusa da saida em manutencao
  desligada em `portalService.js` (`b75e76a1…` → `4426c3b5…` → `b75e76a1…`) → so RN-328.05 (201 no lugar do 409).
- [x] **T2** — suites (abaixo) e fechamento.

## Divergencias do plano

- A proxima tarefa da 327 pedia so "recarregar ao abrir a Saida". Entraram tambem a releitura ao voltar para a aba (o caso real e o
  celular bloqueado com a Saida aberta) e o zerar da escolha com aviso (sem ele, a lista nova nao tirava o carro ja escolhido) — B117.
- Sem Fase 2/Fase 5 por agente fresco (fatia de 30min).

## Retro (4 numeros)

- Rodadas de correcao ate verde: 1 (o JSX do aviso precisou de fragmento; o teste novo perdeu o fim do `digitar` na montagem) e o ajuste
  do contador do teste antigo.
- Achados de revisao: nenhuma revisao por agente fresco.
- Paralelismo: nenhum.
- Defeito que escapou (da 327): nenhum medido.

## Verificacao

Rodada sobre `7adddbca` (arvore identica antes do commit), cada suite sozinha:

- Os 35 arquivos de Frota de `server/tests/api` (`frotas*.api.test.js` e `vencimentosFrotasFinanceiroNoDiaLocal`), laco um a um com o
  codigo de saida: **35/35 OK**.
- Tela: `src/components/frotas` + `Etapa164FrotasFinanceiro` (`--maxWorkers=2`): **27 suites / 329 testes**, 0 falhas (a primeira
  rodada deu 1 falha, o contador do teste antigo, ajustado). `CI=true npx react-scripts build`: **Compiled successfully**.
- `npm run test:api` completo, `test:validation`, `test:safealter`, `test:sqlite`: **nao rodados** (pouca memoria; sem schema tocado).

## Proxima tarefa detalhada

A fila de 09/12 acabou (os 6 itens feitos). O mapa da Frota (`specs/modulo-frotas/README.md`) nao tem feature 🟡/🔴: o que sobra
depende do Andre (os 4 veiculos, a secao 3 do formulario, o consumo da maquina D12, a tela "Novo Checklist" C5, a pergunta do km menor
nas telas do gestor B36). A proxima volta ao **Compras**, fila de 10/12
(`docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md`):

- **Item 18 — a divisao do item no recebimento (2h), depende da resposta D-324** (a parte "departamento" nao tem reserva hoje). O
  contrato e os pontos de atencao estao no fim do plano da Etapa 324
  (`docs/superpowers/plans/2026-12-10-compras-etapa324-item-dividido-entre-destinos.md`): as linhas do recebimento nascem de
  `receiptService.carregarItensPedidoCompra`; a reserva da chegada (`reservaChegadaService`, sob a trava por material desde a 248) passa
  a ser por parte (OS da parte, no maximo a quantidade dela; estoque livre). Sem a resposta, o caminho reversivel e fazer so as partes OS
  e estoque e deixar a de departamento entrar livre, registrado na letra B.
- **Item 19 — pecas e kg no mesmo item (2h), depende de resposta.** Medir na Fase 0 o que o pedido grava hoje de unidade e peso antes
  de prometer.
- Antes de comecar: `controle-horas` (Fase 0.0); a estimativa ja foi informada (nao refazer).
