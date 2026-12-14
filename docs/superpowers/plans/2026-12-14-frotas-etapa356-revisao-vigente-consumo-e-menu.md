# Etapa 356 (Frota) — a revisao vigente, o Novo Checklist fora, o consumo em Meus registros e o menu sem recarregar

> Estimativa: itens 1 a 4 de `docs/estimativas/2026-12/estimativa_2026-12-14_frota-revisao-km-consumo-menu.md` (2h45, informada em 14/12).
> Fontes: C412 (`docs/almoxarifado-novidades-por-etapa.md`, Fase 2 M13 da Etapa 164), C5, D13 e C22 (`docs/frotas/novidades-por-etapa.md`).
> Ponto de partida: a "proxima tarefa detalhada" da Etapa 328 dizia que o mapa da Frota nao tinha feature 🟡/🔴 e que o resto dependia do
> Andre; a fila de 14/12 pos estes quatro itens (e os dois da 357) na frente.

## Medido antes (Fase 0)

- **C412.** `frotasService.getAlertas` (alerta *Manutenção — placa*) e `getDashboard` (cartao *Manutenção vencida*, `COUNT(DISTINCT
  veiculo_id)`) leem **todas** as linhas de `frotas_manutencoes` com proxima revisao, sem olhar se o veiculo ja tem outra mais nova. O cartao
  conta veiculos (nao duplica), mas o alerta sai uma vez por linha: a revisao de 10.000 km feita, e a nova com proxima em 20.000, o carro com
  12.000 km continua *critico* pela antiga. Os testes que tocam o alerta (`frotasKmHorimetro` S6/S7/S20, RN-F3.14;
  `vencimentosFrotasFinanceiroNoDiaLocal`) usam **um veiculo por revisao**, menos o S7, que poe tres no mesmo veiculo e so confere o cartao.
- **C5.** "Novo Checklist" **nao e item de menu nem rota**: e o botao `newLabel` da tela **Checklist Diário** (`frotasEntityConfigs.checklists`,
  `FrotasEntityPage`, `podeAlterar`), que abre um modal de 7 itens e faz `POST /api/frotas/checklists`. Nao ha endereco proprio para "a tela
  continuar acessivel pelo endereco": tirar o botao tira a tela; a rota da API continua (o servidor e os testes da Etapa 1 usam).
  `FrotasGestorEtapa1.test.js` trava "o Novo Checklist do gestor continua" (B10) — vira o contrario.
- **D13.** O calculo do gestor: km/L e a coluna gravada `consumo_medio` (RN-F1.11); L/h e calculado na leitura por
  `frotasService.comLitrosPorHora` (Etapa 4, RN-F4.05), usado em `listAbastecimentos`, no relatorio e na planilha. A tela formata com
  `fmtConsumo` (`frotasEntityConfigs.js`, 2 casas, "km/L" e "L/h"). `portalService.meusRegistros` devolve `SELECT a.*` (o `consumo_medio`
  ja vem; o L/h nao) e a tela do motorista nao mostra nenhum dos dois.
- **C22.** O menu sai de `menuFrotaDoPerfil(perfilFrota(getEffectiveUser(user)))` no `Layout`; o `user` so muda com `refreshUser`. Hoje so o
  **Painel** (`/frotas/dashboard` leva `perfil`, `1b5d087d`) e o **portal** (`/portal/inicio` leva `perfil`) comparam e renovam; o 403 do
  `requirePermission` da Frota ja leva `perfil` no corpo, mas so o Painel o le. As telas de lista (Veiculos, Abastecimentos...) respondem
  **arrays** — nao ha onde por o perfil no corpo.

## Regras de negocio

- **RN-356.01** — a revisao que vale (vigente) de cada veiculo e a manutencao **mais recente com proxima revisao** (km ou data): as feitas
  (status diferente de `agendada`) antes das planejadas; entre elas, a de `data_manutencao` maior e, no empate, a de `id` maior. So ela entra
  no alerta *Manutenção — placa* e no cartao *Manutenção vencida*.
  Cenario: carro com 12.000 km; revisao A (proxima 10.000 km) e, depois, revisao B (proxima 20.000 km) → nenhum alerta; so com A → critico.
- **RN-356.02** — a planejada (`agendada`) nao cala a feita: uma revisao planejada para a semana que vem, cadastrada com proxima revisao, nao
  tira o alerta da ultima revisao feita. Sem nenhuma feita, a planejada mais recente vale (como antes).
- **RN-356.03** — a tela **Checklist Diário** nao tem mais o botao **Novo Checklist**; a lista, o **Tratar pendência**, a coluna **Fotos** e a
  planilha continuam com os registros antigos (os da tela antiga inclusive). O subtitulo diz de onde vem o registro novo. A rota
  `POST /api/frotas/checklists` fica (reversivel; B118).
- **RN-356.04** — `GET /api/frotas/portal/meus-registros`: cada abastecimento traz `consumo_medio` (km/L, o gravado) e `consumo_litros_hora`
  (L/h, `comLitrosPorHora` — o anterior e procurado entre **todas** as linhas do veiculo, como no gestor). A tela mostra
  `Consumo: 10,00 km/L` (ou `2,50 L/h`, ou os dois, pelo `fmtConsumo`); sem consumo calculado, a linha nao aparece.
- **RN-356.05** — toda resposta de `/api/frotas/*` que passou pela autenticacao e pelo acesso ao modulo leva o cabecalho
  `X-Frota-Perfil` com o perfil de quem pediu (`getPerfilFromUser`, a mesma regua do servidor), exposto ao navegador
  (`Access-Control-Expose-Headers`) — inclusive o 403 do perfil.
- **RN-356.06** — a tela le o cabecalho em qualquer resposta (sucesso ou erro) e, se o perfil do servidor difere do perfil que o menu usa,
  renova o usuario (`refreshUser`) **uma vez por perfil divergente**; o menu muda sem recarregar. Igual de novo → zera a marca.

## Contratos

- `GET /api/frotas/portal/meus-registros` → `{ registros: [...], abastecimentos: [{ ..., consumo_medio, horas_desde_anterior,
  consumo_litros_hora }] }` (acrescimo; nada sai).
- Todas as rotas de `frotaAuth`: cabecalho `X-Frota-Perfil: ADMIN_FROTA|CONSULTA|MOTORISTA` (o 401 e o 403 do acesso ao modulo nao levam).
- Tela: `services/api.js` chama `avisarPerfilFrota(response)` (`utils/perfilFrotaDoServidor.js`) nos dois ramos do interceptor; ele dispara
  `window` `CustomEvent('frota:perfil-do-servidor', { detail: perfil })`. O `Layout` usa `useRenovarPerfilFrota(perfilAtual, refreshUser)`.

## Tasks (todas tronco, em ordem; sem paralelismo — execucao inline)

- [ ] **T1 — C412 (servidor).** `REVISAO_VIGENTE_SQL` em `frotasService` no alerta e no cartao. Teste
  `server/tests/api/frotasRevisaoVigente.api.test.js` (RN-356.01/02, pela rota e pelo servico).
- [ ] **T2 — C5 (tela).** `semNovo: true` na config do Checklist; `FrotasEntityPage` nao mostra o botao. Teste de tela novo + o
  `FrotasGestorEtapa1` invertido (motivo no comentario).
- [ ] **T3 — D13 (servidor + tela).** `meusRegistros` com `comLitrosPorHora`; `MeusRegistros` com a linha de consumo. Testes de rota e tela.
- [ ] **T4 — C22 (servidor + tela).** Cabecalho no `frotaAuth`; interceptor; hook no `Layout`. Testes de rota (cabecalho no 200 e no 403) e
  de tela (evento → `refreshUser` uma vez).
- [ ] **T5 — integracao.** No arquivo da T4: a rota real de Perfis tira o administrador → o pedido seguinte da pessoa leva `CONSULTA` no
  cabecalho (servidor), e a tela com o evento renova (tela).
- [ ] **T6 — fechamento** (novidades da Frota, spec, mapa, guia, manual, plano).
