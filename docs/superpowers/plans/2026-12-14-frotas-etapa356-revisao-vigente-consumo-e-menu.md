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

- [x] **T1 — C412 (servidor).** `dfafd27d` — `REVISAO_VIGENTE_SQL` em `frotasService` no alerta e no cartao. Teste
  `server/tests/api/frotasRevisaoVigente.api.test.js` **5/5** (RN-356.01/02, pela rota e pelo servico). Vermelho antes do conserto (2 de 5
  caiam: os outros 3 sao controles que ja valiam). Sabotagens (perl, ancora contada = 1, copia no scratchpad, md5 `d453c428…` restaurado):
  sem o filtro no alerta (3 caem), no cartao (cai em *"o cartao tambem deixa de contar"*), sem a regra da planejada (so RN-356.02), sem a
  data na ordem (so o do lancamento atrasado). A 1a tentativa da sabotagem do alerta abortou com ancora = 9 (grep -F com quebra de linha
  conta linha a linha); refeita com contagem por perl.
- [x] **T2 — C5 (tela).** `513fbe8e` — `semNovo: true` na config do Checklist (e o subtitulo novo); `FrotasEntityPage` nao mostra o botao.
  `FrotasEtapa356.test.js` (RN-356.03, com a metade positiva *Novo Abastecimento*) e o `FrotasGestorEtapa1` invertido (motivo no
  comentario). Sabotagem (botao de volta) derruba os dois.
- [x] **T3 — D13 (servidor + tela).** `826ca7d0` — `meusRegistros` com `comLitrosPorHora`; `MeusRegistros` com a linha de consumo
  (`fmtConsumo` do gestor). Testes `frotasEtapa356.api` (compara com a lista do gestor) e `FrotasEtapa356` (tela). Sabotagens: sem
  `comLitrosPorHora` (cai RN-356.04 do servidor), sem a linha na tela (cai RN-356.04 da tela). O teste de tela travou na 1a rodada por
  causa do mock: `refreshUser: jest.fn()` novo a cada render recarregava o portal em laco (`carregar` depende dele) — mock estavel.
- [x] **T4 — C22 (servidor + tela).** `62252d52` — `cabecalhoDoPerfil` no `frotaAuth`; `utils/perfilFrotaDoServidor.js` no interceptor;
  `useRenovarPerfilFrota` no `Layout`. Testes `frotasEtapa356.api`, `services/apiPerfilFrota.test.js` (interceptor real) e
  `FrotasMenuSemRecarregar.test.js` (Layout real). Sabotagens: sem o passo no `frotaAuth` (RN-356.05 e T5), sem o expose (so *"exposto ao
  navegador"*), sem o aviso no sucesso, no erro, sem o hook no `Layout` (os 2), sem a guarda de laco, sem zerar a marca — cada uma derrubou
  o cenario dela.
- [x] **T5 — integracao.** `62252d52` — `frotasEtapa356.api`: pela rota real de Perfis e pelo servico (`definirPerfil`), o pedido seguinte
  pelo **login real** (`comLoginReal`) leva o perfil novo no cabecalho; a tela (`FrotasMenuSemRecarregar`) renova com o evento.
- [x] **T6 — fechamento** (novidades da Frota B118–B121, C32, E37; specs 13 e 19; mapa; guia; manual; C412 marcada resolvida no
  documento do almoxarifado).

## Divergencias do plano

- Nenhuma de regra. A Fase 0 achou que "Novo Checklist" nao e menu nem rota (e botao de criar): a pergunta "a rota continua acessivel
  pelo endereco" virou "a rota da API continua" (B118).
- Sem Fase 2/Fase 5 por agente fresco (pedido do Andre: execucao e revisoes proprias). Revisao propria do diff: nenhum achado reproduzido.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 1 (o mock instavel do teste de tela).
- Achados de revisao: nenhuma revisao por agente fresco; revisao propria sem achado.
- Paralelismo: nenhum.
- Defeito que escapou (da 328): nenhum medido.

## Verificacao

Antes dos commits, cada um sozinho: os **37** arquivos de Frota de `server/tests/api` (`frotas*.api.test.js` + `vencimentosFrotasFinanceiroNoDiaLocal`),
laco com o codigo de saida: **37/37 OK**. Tela: `src/components/frotas`, `src/components/Layout`, `src/services/api`,
`src/context/AuthContext`, `src/components/Etapa164`: **37 suites / 375 testes**, 0 falhas. As suites completas (`test:api`,
`test:almoxarifado`, tela inteira, build) rodam no fim da Etapa 357 (verificacao final das duas etapas) — registrado la. **Rodado em 2026-12-14:** test:api 768/770 (as 2 falhas antigas das Propostas), test:almoxarifado 44/44, tela 321 suites / 3.963 testes (em duas metades, por memoria), build "Compiled successfully." — detalhe no plano da 357.

## Proxima tarefa detalhada — Etapa 357

Os itens 5 e 6 da estimativa de 14/12 (`docs/estimativas/2026-12/estimativa_2026-12-14_frota-revisao-km-consumo-menu.md`):

- **B36/D10 — km menor nas telas do gestor.** A regua ja existe no portal: `portalService.conferirMenorQueAtual(veiculo, medicao, leitura,
  confirmar)` → 409 `KM_MENOR_QUE_ATUAL` / `HORIMETRO_MENOR_QUE_ATUAL` com *"KM menor que o atual do veículo (1.800 km). Confira o hodômetro
  antes de salvar."*; `confirmar_km_menor: true` grava. As rotas do gestor sao as do `crudRoutes` (`createFn(db, req.user, req.body)`): o
  portal chama `frotasService.createAbastecimento` depois da regua dele — por isso a pergunta do gestor NAO pode ser incondicional no
  servico (o portal pagaria duas vezes). Caminho: 4o argumento `opcoes` nos tres `create*` (abastecimento, manutencao, viagem), passado
  so pelas rotas (`opts.createOpcoes`). So no CRIAR (PUT nao pergunta). A viagem confere dentro da `naFilaDeViagens` (le o veiculo da hora).
  **B37** (o motorista que chamar a rota do gestor nao passa pela pergunta) muda: a pergunta vale para quem chamar — o teste que a fixa
  inverte. Tela: `FrotasEntityPage.handleSave` — 409 com esses `code` e sem `editing` mostra o aviso e **Confirmar mesmo assim**
  (reenvia com `confirmar_km_menor: true`). Atencao: a tela antiga do checklist saiu (C5) — o `POST /checklists` fica sem a pergunta.
- **D12 — consumo esperado da maquina (L/h).** Coluna nova `frotas_veiculos.consumo_lh_esperado` (`safeAlter`), campo no cadastro do
  veiculo; alerta no `getAlertas` pelo L/h de `comLitrosPorHora` (o mesmo calculo da lista). Regra numa funcao so (limiar sugerido: menos
  de 50% do esperado). Sem o numero, nenhum alerta. Atencao: o PUT do veiculo usa `data.x != null ? Number : current` (apagar o campo
  manteria o numero) — o campo novo precisa aceitar `null` para apagar.

