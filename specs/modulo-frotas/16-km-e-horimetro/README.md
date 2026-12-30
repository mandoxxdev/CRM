# 16 — km e horímetro confiáveis no portal (A8, A10)

> **Status:** 🟢 **entregue na Etapa 3** (2026-10-23); **Etapa 12** (2026-11-30, `34270890`, `693d7289`): o km das telas do gestor recusa
> texto e negativo (E11); **Etapa 13** (2026-12-01, `f3f622ef`, `4b28a337`, `e72122c3`): salvar o cadastro não volta mais o Status
> (C29); **Etapa 357** (2026-12-14, `83078b2f`, `57eb42bf`): **as telas do gestor perguntam o km/horímetro menor ao criar** (B36/D10 —
> ver a seção da Etapa 357 abaixo); **Etapa 380** (2026-12-21, `ae2986ee`): **no portal, o km/horímetro muito maior que o último também pergunta** (C16,
> B1915 — ver a seção da Etapa 380 abaixo); **Etapa 388** (2026-12-30, `80d6c7c9`, `3dd75c16`): **a mesma pergunta do muito maior nas telas
> do gestor, ao criar** (B1915 respondida — ver a seção da Etapa 388 abaixo). A Etapa 3 está na `main`, commits `64d85bf2` (plano) a `a7427207` (Fase 5) — ver a lista
> abaixo. Fecha os achados **A8** (km menor que o atual passava calado) e **A10** (máquina por horímetro gravava as horas no km) do
> [mapa](../README.md), e de carona o **E5** (`role` "Admin" maiúsculo).
>
> **Plano (contratos, Ajustes da Fase 2, Fase 5, retro):**
> [`docs/superpowers/plans/2026-10-23-frotas-etapa3-km-e-horimetro.md`](../../../docs/superpowers/plans/2026-10-23-frotas-etapa3-km-e-horimetro.md)
> · **Apresentação:** [`docs/frotas/novidades-por-etapa.md`](../../../docs/frotas/novidades-por-etapa.md) (Etapa 3, B35–B40, C13–C15, D9–D11)
> · **Manual de quem usa:** [`docs/frotas/manual-do-sistema.md`](../../../docs/frotas/manual-do-sistema.md) (2.3, 2.5, 2.8, 2.10, 3.1, 3.3–3.5)

## O que é

Com o portal no ar, o motorista digita o km no celular. Um erro (900 em vez de 1.900) entrava sem aviso e estragava o km/L dele e do
vizinho; e numa empilhadeira o portal pedia "KM atual" e jogava as horas no km da máquina. Agora o portal **para e pergunta** quando o
número é menor que o último do veículo (o motorista confirma ou corrige), mostra embaixo do campo **o último número registrado**, e a
máquina por horímetro é registrada **em horas**, no horímetro, fora do km/L.

## Regras de negócio — checklist

| RN | Regra | Estado | Commit |
|---|---|---|---|
| RN-F3.01 | Portal: leitura menor que a atual → 409 `KM_MENOR_QUE_ATUAL`, nada gravado | [x] | `fc1328e0` |
| RN-F3.02 | `confirmar_km_menor: true` (só o booleano) grava; o km do veículo não desce | [x] | `fc1328e0` |
| RN-F3.03 | A confirmação não passa por cima das recusas duras (retorno menor que a saída etc.) | [x] | `fc1328e0` |
| RN-F3.04 | Máquina por horímetro: lê `horimetro`, grava em horas (registro, viagem, abastecimento), sobe o horímetro, km intacto, fora do km/L | [x] | `fc1328e0` |
| RN-F3.05 | Horímetro menor que o atual → 409 `HORIMETRO_MENOR_QUE_ATUAL` (+ confirmar) | [x] | `fc1328e0` |
| RN-F3.06 | Retorno em horas menor que a saída → 400 (dura) | [x] | `fc1328e0` |
| RN-F3.07 | A régua vem do veículo (saída, inspeção, abastecimento) ou da **viagem** (retorno — Fase 2, T-2) | [x] | `fc1328e0` |
| RN-F3.08 | km e horímetro do veículo sobem por um `UPDATE` com `MAX` (corrida) | [x] | `fc1328e0` |
| RN-F3.09 | `/portal/inicio`: `horimetro_atual`; `viagem_aberta.horimetro_saida` e `tipo_medicao` | [x] | `fc1328e0` |
| RN-F3.10 | Tela do motorista: rótulo por medição, "Último registrado neste veículo", aviso de menor, **Confirmar mesmo assim** | [x] | `fdfebf96` |
| RN-F3.11 | Horas como horas: Meus registros, listas do gestor, planilha (colunas novas no fim) | [x] | `fdfebf96`, `c0af44e8` |
| RN-F3.12 | (E5) `role` "admin" em qualquer caixa é ADMIN_FROTA | [x] | `b88778b5` |
| RN-F3.13 | Rotas do gestor sem a régua (lançamento atrasado) | [x] | `fc1328e0` |
| RN-F3.14 | (Fase 2) Alerta e painel de revisão da máquina comparam com o horímetro (folga 50 h) | [x] | `fc1328e0` (planilha `c0af44e8`) |
| RN-F3.15 | (Fase 2, T-1) Gestor: `horimetro_saida/retorno` nas viagens e `horimetro_abastecimento` nos abastecimentos, com campos na tela | [x] | `fc1328e0`, `c0af44e8` |
| Integração | Portal → gestor → planilha, em km e em horas, pela rota e pelo serviço | [x] | `5f7cfa3d` |
| Fase5-F1/F2 | A tela relê o veículo depois de uma recusa (medição trocada pelo gestor; km lançado por outro motorista); Voltar recarrega | [x] | `c89397fa` |
| Fase5-R1/R2 | Gestor: horímetro torto ou negativo → 400 `Horímetro inválido` (antes gravava NULL e o PUT apagava a leitura) | [x] | `a7427207` |
| Fase5-R3 | Portal: " ", "0x10", "1e3" não são leitura (antes 0, 16, 1000) | [x] | `a7427207` |
| Fase5-R4 | Mensagem com até 6 casas (1.800,004 não aparece como 1.800) | [x] | `a7427207` |
| Fase5 testes | 6 sabotagens que passavam verdes (S4, S6, S7, S9, S20, S22) e 3 lacunas da tela ganharam cenário; cada uma conferida derrubando a asserção certa | [x] | `c89397fa`, `a7427207` |

## Etapa 11 — salvar o cadastro não volta o km/horímetro (C15) — checklist

Plano: [`docs/superpowers/plans/2026-11-30-frotas-etapa11-km-do-cadastro-e-foto-vencida.md`](../../../docs/superpowers/plans/2026-11-30-frotas-etapa11-km-do-cadastro-e-foto-vencida.md)
· apresentação: Etapa 11, B101–B104, C15, C29 em [`novidades-por-etapa.md`](../../../docs/frotas/novidades-por-etapa.md).

| RN | Regra | Estado | Commit |
|---|---|---|---|
| RN-F11.01 | `PUT /veiculos/:id` sem `leituras_lidas` = o de antes; chave parcial: só o campo presente ganha a regra | [x] | `020e199c` |
| RN-F11.02 | Campo não mexido (enviado = lido, ou vazio) não é gravado — o km do motorista fica | [x] | `020e199c` |
| RN-F11.03 | Mexido sobre o mesmo número grava, inclusive para baixo (corrige o C16) | [x] | `020e199c` |
| RN-F11.04 | Mexido sobre número que mudou → 409 `LEITURA_MUDOU` com `leituras_atuais`, nada gravado; km antes do horímetro na mensagem | [x] | `020e199c` |
| RN-F11.05 | Mexido igual ao gravado → 200 | [x] | `020e199c` |
| RN-F11.06 | A conferência vai no `UPDATE` (`COALESCE(coluna, 0) IN (lido, enviado)`); lançamento no meio (gancho) → 409, não apaga | [x] | `020e199c` |
| RN-F11.07 | `leituras_lidas` torto → 400 `Leituras lidas inválidas` | [x] | `020e199c` |
| RN-F11.08 | Não é autorização: Consulta e Motorista 403 | [x] | `020e199c` |
| RN-F11.09 | Tela: o `PUT` de Veículos leva o que leu; no 409 o mexido fica, o não mexido mostra o de agora (divergência da Fase 2, F2-3) | [x] | `51032062` |
| Integração | Portal (saída) → cadastro (200 com o km do motorista; o portal lê o mesmo) → mexido → 409 → de novo → 200 | [x] | `020e199c` |
| Controle positivo | Servidor: sem a guarda no `WHERE`, não mexido gravando; tela: sem `leituras_lidas`, sem atualizar o não mexido — cada uma derrubou a asserção que a nomeia | [x] | — |

O mapa e a apresentação diziam (C15) que salvar o cadastro regravava o km do formulário; **deixou de ser verdade** na Etapa 11. Fica de
fora: o **Status** do cadastro tem o mesmo problema (C29, achado da Fase 5 — já era assim; não mexido porque o pedido era km/horímetro).
**Feito na Etapa 13** (abaixo).

## Etapa 13 — salvar o cadastro não volta o Status (C29) — checklist

Plano: [`docs/superpowers/plans/2026-12-01-frotas-etapa13-status-do-cadastro.md`](../../../docs/superpowers/plans/2026-12-01-frotas-etapa13-status-do-cadastro.md)
· apresentação: Etapa 13, B109–B110, C29 em [`novidades-por-etapa.md`](../../../docs/frotas/novidades-por-etapa.md).

| RN | Regra | Estado | Commit |
|---|---|---|---|
| RN-F13.01 | `leituras_lidas.status`: texto aparado = o lido; `null`/`''` = ativo; outro tipo → 400 `Leituras lidas inválidas` | [x] | `f3f622ef` |
| RN-F13.02 | Status não mexido (vazio, só espaços, ou igual ao lido) não é gravado — a manutenção em andamento lançada no meio fica | [x] | `f3f622ef`, `e72122c3` |
| RN-F13.03 | Mexido sobre o mesmo Status grava (fim da manutenção) | [x] | `f3f622ef` |
| RN-F13.04 | Mexido sobre Status que mudou → 409 `LEITURA_MUDOU` *"O status deste veículo mudou para Manutenção enquanto o cadastro estava aberto. Confira e salve de novo."*; `leituras_atuais.status`; ordem km → horímetro → Status | [x] | `f3f622ef` |
| RN-F13.05 | Mexido igual ao gravado → 200 | [x] | `f3f622ef` |
| RN-F13.06 | A conferência vai no `UPDATE` (`COALESCE(NULLIF(TRIM(status), ''), 'ativo') IN (lido, enviado)`); manutenção no meio (gancho) → 409 com a mensagem do campo que mudou | [x] | `f3f622ef`, `e72122c3` |
| RN-F13.07 | Status a gravar fora da lista → 400 `Status inválido` (PUT e POST); igual ao gravado (aparado) passa | [x] | `f3f622ef`, `e72122c3` |
| RN-F13.08 | Sem `leituras_lidas.status`, o de antes | [x] | `f3f622ef` |
| RN-F13.09 | Não é autorização: Consulta e Motorista 403 | [x] | `f3f622ef` |
| RN-F13.10 | Tela: o `PUT` de Veículos leva o Status lido; no 409 o não mexido mostra o de agora, o mexido fica; comparação de texto (`leiturasDeTexto`) | [x] | `4b28a337` |
| Integração | Motorista lança a manutenção pela rota → gestor salva a cor (200, manutencao) → muda o Status → 409 → de novo → 200 | [x] | `f3f622ef` |
| Controle positivo | Servidor 12 + 4 (Fase 5) sabotagens, tela 5 — cada uma derrubou o cenário que a nomeia | [x] | — |

O contrato do 409 `LEITURA_MUDOU` da Etapa 11 **cresceu**: `leituras_atuais` passou a trazer `status` (os dois testes da Etapa 11 que
conferiam o objeto exato foram ajustados em `f3f622ef` e `4b28a337`). Fica de fora: concluir a manutenção não devolve o veículo a
**ativo** (o gestor troca à mão — o de antes).

## Etapa 357 — a pergunta do km menor nas telas do gestor (B36/D10) — checklist

Plano: [`docs/superpowers/plans/2026-12-14-frotas-etapa357-km-menor-no-gestor-e-consumo-da-maquina.md`](../../../docs/superpowers/plans/2026-12-14-frotas-etapa357-km-menor-no-gestor-e-consumo-da-maquina.md).

- [x] RN-357.01 — criar pela tela do gestor (Abastecimentos, Viagens, Manutenções) com leitura menor que a atual → 409 com o `code` e a
  frase do portal; nada gravado. Na viagem vale a última leitura (retorno; senão saída), na manutenção o km da manutenção (B124) — `83078b2f`
- [x] RN-357.02 — `confirmar_km_menor: true` grava (só o booleano) — `83078b2f`
- [x] RN-357.03 — editar (PUT) não pergunta (B123) — `83078b2f`
- [x] RN-357.04 — vale para quem chamar a rota do gestor, o motorista também; o portal continua perguntando uma vez só — `83078b2f`
- [x] RN-357.05 — as recusas duras vêm antes (litros, retorno menor que a saída) — `83078b2f`
- [x] RN-357.06 — tela: aviso no formulário novo com **Confirmar mesmo assim**; mexer no formulário desfaz a pergunta; outro 409 segue no
  toast — `57eb42bf`
- A régua (`conferirMenorQueAtual`) saiu do `portalService` para o `frotasService` — uma cópia só, a mesma frase nos dois lugares.
- Testes antigos invertidos, com o motivo no comentário: RN-F3.13 e B37 em `frotasKmHorimetro.api.test.js`; as fixtures de
  `frotasConsumoViagem`, `frotasExportacao`, `frotasKmDatasECep` e `frotasRelatorios` passam a confirmar o lançamento atrasado.

## Spec que estava errada

- O mapa dizia, no A10, que `updateHorimetroVeiculoSeMaior` "não tem chamador" — era verdade; **deixou de ser** (`fc1328e0`).
- O plano da Etapa 2 propunha que o retorno seguisse a medição do **veículo**. **Estava errado** (Fase 2, T-2): o gestor pode trocar a
  medição com a viagem aberta; o retorno segue a régua com que a **viagem** abriu.
- O plano da Etapa 2 propunha a régua "nas telas do gestor (aviso com o mesmo confirmar)". **Não foi feito, por decisão** (B36/RN-F3.13):
  o gestor lança atrasado e corrige o que o motorista errou; o PUT de uma linha antiga sempre teria km menor que o atual. **Feito na
  Etapa 357 só ao criar** (B122); o PUT continua sem pergunta (B123).
- A letra **D4** ("o portal pede KM atual para qualquer veículo e grava como km") e a **C6** ("km menor passa calado") **deixaram de
  ser verdade**; a E5 também (resolvida).

## Etapa 380 — o km muito maior que o último pergunta no portal (C16)

Plano: `docs/superpowers/plans/2026-12-21-crm-etapa380-continuacoes-2.md`; decisão **B1915** em `docs/almoxarifado-novidades-por-etapa.md`.

| RN | Regra | Status | Commit |
|---|---|---|---|
| RN-380.05 | Leitura mais de 2.000 km (ou 200 h) acima da última do veículo → 409 `KM_MUITO_MAIOR_QUE_ATUAL` / `HORIMETRO_MUITO_MAIOR_QUE_ATUAL`, nada gravado; inspeção, saída, retorno e abastecimento do portal. Frase: *"KM muito maior que o último registrado no veículo: 18.000 km digitados, 1.800 km registrados (16.200 km a mais). Confira o hodômetro antes de salvar."* | [x] | `ae2986ee` |
| RN-380.06 | `confirmar_km_menor: true` (só o booleano; o nome do campo ficou) grava; o veículo sobe para o número confirmado; a tela mostra o **Confirmar mesmo assim** | [x] | `ae2986ee` |
| RN-380.07 | Não pergunta no limite exato nem no primeiro lançamento (atual 0); as recusas duras vêm antes (RN-F3.03). *Dizia também "nem nas telas do gestor" — valeu até a Etapa 388* | [x] | `ae2986ee` |
| — | A pergunta nas telas do gestor | [x] | **feita na Etapa 388** (RN-388.08 a 10, abaixo); dizia "fora: o pedido foi no portal (B1915)" |
| — | Aviso na tela enquanto se digita (como o do menor) | [ ] | fora: duplicaria o limite na tela (B1915) |

Limites: `KM_SALTO_QUE_PERGUNTA` e `HORAS_SALTO_QUE_PERGUNTA` em `server/services/frotas/frotasService.js`. Teste: `frotasKmMuitoMaior.api.test.js` 6/0.

## Etapa 388 — a mesma pergunta nas telas do gestor (B1915 respondida)

Plano: `docs/superpowers/plans/2026-12-30-crm-etapa388-reabrir-hora-extra-e-km-do-gestor.md`. O André respondeu a **B1915** em 30/12/2026: 2.000 km e
200 h servem, e a pergunta vai também para o gestor.

| RN | Regra | Status | Commit |
|---|---|---|---|
| RN-388.08 | **Novo Abastecimento**, **Nova Viagem** e **Nova Manutenção** do gestor (e o motorista pela rota do gestor): a leitura mais de 2.000 km (ou 200 h) acima da última do veículo → o mesmo 409 e a mesma frase do portal, nada gravado; `confirmar_km_menor: true` grava. Cada campo contra a sua última leitura (km contra o km do veículo, horímetro contra o horímetro); na viagem, a última leitura (o retorno; sem ele, a saída); na manutenção, o km da manutenção (a próxima revisão não conta). Ordem: o menor e depois o muito maior do km, depois os do horímetro | [x] | `80d6c7c9` |
| RN-388.09 | No gestor não pergunta: no limite exato, no primeiro lançamento (atual 0), ao editar (`PUT`, como a RN-357.03) | [x] | `80d6c7c9` |
| RN-388.10 | O portal continua perguntando uma vez só (chama o serviço sem as opções do gestor). Tela do gestor: o 409 `KM_MUITO_MAIOR_QUE_ATUAL` / `HORIMETRO_MUITO_MAIOR_QUE_ATUAL` abre o mesmo aviso do menor, com o **Confirmar mesmo assim** e a dica *"Se o número estiver certo, confirme para gravar assim mesmo."* (no menor continua *"Se for um lançamento atrasado, confirme para gravar assim mesmo."*); na edição, toast | [x] | `80d6c7c9`, `3dd75c16` |
| — | Aviso na tela enquanto se digita | [ ] | fora, como na 380: duplicaria o limite na tela |

Testes: `frotasKmMuitoMaior.api.test.js` 11/0 (seis novos; o RN-380.07 do gestor foi trocado), os outros 30 arquivos da Frota que criam abastecimento,
viagem ou manutenção pelo gestor rodados um a um, todos verdes; tela `FrotasEtapa357.test.js` 8/8 (três novos).

## O que ficou de fora, e por quê

- ~~**Régua nas rotas do gestor** (B36, B37): o motorista que chamar `POST /api/frotas/abastecimentos` direto (não está no menu dele)
  não passa pela pergunta — fixado em teste e declarado (D10).~~ **Feito na Etapa 357** ao criar (B122; o teste foi invertido). Editar
  continua sem pergunta (C33).
- **Consumo da máquina (litros por hora)**: a linha em horas fica sem km/L e sem consumo (D9).
- **Relatório de custo por veículo** continua mostrando só o km (D11).
- **O servidor não recusa km digitado em máquina** pelas telas do gestor (B39, C13).
- **Corrigir os dados antigos** de máquina que já tinham horas no km — consulta **A4** para produção (local: zero máquinas).
- **Almoxarifado** tem a mesma comparação exata do `role` (`=== 'admin'`) — fora do módulo Frota (E8).
- ~~**km torto nas telas do gestor** (`"130,5"` vira vazio sem erro, desde a Etapa 1) — medido na Fase 5 e não mexido (E11).~~ **Feito na
  Etapa 12** (2026-11-30, plano `docs/superpowers/plans/2026-11-30-frotas-etapa12-km-datas-e-cep-conferidos.md`):
  - [x] régua do portal no km de todas as rotas do gestor (veículo, abastecimento, viagem, checklist, manutenção — km e próxima revisão):
    torto ou negativo → 400 *"KM inválido"*, nada gravado; o horímetro do cadastro → *"Horímetro inválido"* — RN-F12.01/02, `34270890`
  - [x] PUT: igual ao gravado passa sem conferência; vazio mantém na viagem e na manutenção (antes `''` gravava **0**) — RN-F12.03/04, `34270890`
  - [x] o não mexido do cadastro (igual ao lido, RN-F11.02) não passa pela régua — `693d7289` (Fase 5)
  A E11 citava só abastecimento e viagem; **estava incompleta**: a medida da Etapa 12 achou o cadastro do veículo **apagando** o km
  (`PUT km_atual: "abc"` → NULL) e a manutenção gravando próxima revisão negativa (B105).

## Testes

Rodados no fechamento (2026-10-23, depois de `a7427207`): `npm run test:api` **551/551 arquivos OK**; `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **196 suítes, 2637/2637 testes**; `build` com `CI=true` **"Compiled successfully."**. Frota no servidor: 13 arquivos, **136 passaram, 0 falharam**; Frota na tela: 10 arquivos, **96/96**. Sonda aleatória do km/L da Fase 5: 4 sementes, ~7.200 operações, 0 divergências.
