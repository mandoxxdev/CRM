# Etapa 388 (Fábrica e Frota) — Reabrir hora extra e a pergunta do km muito maior nas telas do gestor

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-30_reabrir-hora-extra-e-km-do-gestor.md` (2 itens, 2h30; commit `382d3e4c`).
> Origem: as respostas do André de 30/12/2026 na letra B de `docs/almoxarifado-novidades-por-etapa.md` — **B1839** opção (b) (reabrir, com motivo) e
> **B1915** (2.000 km e 200 h servem, e a pergunta vai para o gestor; item (a) da "próxima tarefa" de `2026-12-29-crm-etapa386-resto-das-mensagens.md`).
> Decisões tomadas no lugar dele: **B1931** e **B1932** (letra B). Prefixos dos commits: `Reabrir hora extra:` e `Km do gestor:`.
> Fora de escopo por pedido: suítes inteiras, build e servidor de desenvolvimento (rodados pelo André); `Layout.js`, Propostas, Lista de Preços,
> `client/src/styles`. Sem push.

- [x] T1 (tronco) reabrir: rota, regra, colunas, Logs, concorrência + testes — `239c0849`
- [x] T2 (galho, contra o contrato abaixo) reabrir: botão, janela com motivo, "Reaberta: …" + testes de tela — `ca746adf`
- [x] T3 (tronco) km do gestor: `conferirLeiturasDoGestor` chama `conferirMuitoMaiorQueAtual` + testes — `80d6c7c9`
- [x] T4 (galho) km do gestor: o formulário aceita os dois `code` novos + testes de tela — `3dd75c16`
- [x] T5 integração: aprovar → reabrir → corrigir → o corretor não aprova → outro aprova (rota) e reabrir pelo `index.js` de verdade — dentro de `239c0849`
- [x] T6 documentos (novidades, guia, manuais, specs, mapas, este plano, o plano da 386) — commit do fechamento

Execução sequencial numa árvore só (pedido: pouca memória), sem agentes em paralelo e sem a revisão do plano por agente fresco (Fase 2) — a revisão
foi a leitura do código das Etapas 374, 379 e 384 antes de escrever (abaixo).

## Fase 0 — medido no código (30/12/2026)

- A situação gravada é **`aprovado` / `rejeitado` / `pendente`** (masculino), não "aprovada/rejeitada": o `WHERE` usa `status IN ('aprovado', 'rejeitado')`.
  A situação vazia (registros antigos) conta como pendente (`situacao()` de `horasExtras.js`).
- O histórico da hora extra é o **Logs** (`registrarAlteracao` do módulo `operacional`, ações `corrigir_hora_extra`, `aprovar_hora_extra`,
  `rejeitar_hora_extra`); a linha guarda só quem decidiu (`aprovado_por`, `rejeitado_por`, `motivo_rejeicao`). A reabertura segue o mesmo molde: Logs
  `reabrir_hora_extra` + três colunas da última reabertura.
- A régua de quem administra é `administraColaboradores` (`server/services/operacional/comum.js`): administrador do sistema ou do módulo `operacional`.
- A rejeição pede só motivo não vazio (até 500). O mínimo de 5 caracteres vem dos cancelamentos com motivo (`comprasPedidoCancelar`, `nonConformityService`).
- `updated_at` tem milésimos (`AGORA` de `financeiro/campos.js`): duas gravações seguidas não parecem a mesma versão.
- Ninguém mais lê `horas_extras.status` (nenhum relatório, folha ou Financeiro): reabrir não desfaz nada fora da tabela.
- Frota: `conferirLeiturasDoGestor` é chamado só nos três `create` (abastecimento, manutenção, viagem); o `PUT` não o chama; o portal chama o serviço
  sem `opcoes` (`perguntarLeituraMenor` só vem das rotas do gestor). 31 arquivos de teste lançam abastecimento, viagem ou manutenção pelo gestor — todos
  rodados depois da troca.
- O manual da Frota é `docs/frotas/manual-do-sistema.md` (seções 2.10 e 3.4), não o do Almoxarifado: o parágrafo do km foi reescrito lá.

## Regras de negócio

| RN | Regra | Teste |
|---|---|---|
| RN-388.01 | Reabrir: só o administrador do sistema ou do Operacional; os demais 403, nada gravado | `reabrirHoraExtra` [RN-388.01]; `fabricaPeloServidorReal` [RN-388.01/04] |
| RN-388.02 | Motivo obrigatório, 5 a 500 caracteres, sem os espaços das pontas | [RN-388.02] |
| RN-388.03 | Só a aprovada ou a rejeitada reabre; a pendente (também a de situação vazia) 409; id que não existe 404 | [RN-388.03] |
| RN-388.04 | Volta a pendente sem `aprovado_por`, `rejeitado_por`, `motivo_rejeicao`; grava `reaberto_por`, `reaberto_em`, `motivo_reabertura`; Logs `reabrir_hora_extra` com a situação de antes; a lista leva `reabridor_nome` | [RN-388.04] |
| RN-388.05 | Depois de reaberta: corrigir, aprovar, rejeitar como sempre; quem corrigiu não aprova (reabrir não apaga `corrigido_por`); a própria não; reabrir de novo vale | [RN-388.05] |
| RN-388.06 | `UPDATE … WHERE id = ? AND status IN ('aprovado','rejeitado') AND updated_at IS ?`; tela velha 409; duas reaberturas, uma grava, um Logs | [RN-388.06] |
| RN-388.07 | Tela: **Reabrir** só para quem administra, só na decidida; janela com motivo (sem `window.confirm`); recusa na janela; 409 recarrega; "Reaberta: …" na pendente | `Etapa374Fabrica` [RN-388.07] ×2 e os dois ajustados |
| RN-388.08 | Gestor, ao criar (abastecimento, viagem, manutenção; também o motorista pela rota do gestor): leitura mais de 2.000 km / 200 h acima da última → 409 com o `code` e a frase do portal; `confirmar_km_menor: true` grava; cada campo contra o seu | `frotasKmMuitoMaior` [RN-388.08] ×4 |
| RN-388.09 | Gestor não pergunta: no limite exato, no primeiro lançamento (atual 0), no `PUT` | [RN-388.09] |
| RN-388.10 | O portal pergunta uma vez só; a tela do gestor trata os dois `code` como os do menor, com a dica própria | [RN-388.10]; `FrotasEtapa357` [RN-388.10] ×3 |

## Contratos congelados

**`PUT /api/operacional/horas-extras/:id/reabrir`** — `authenticateToken`, módulo Operacional, `exigirQuemAdministra`. Corpo `{ motivo, updated_at? }`.

| Caso | Status | Resposta |
|---|---|---|
| feito | 200 | `{ message: 'Hora extra reaberta. Ela voltou a pendente.' }` |
| não administra | 403 | `{ error: 'Só o administrador do sistema ou do Operacional pode reabrir hora extra.' }` |
| sem o módulo | 403 | a do portão do módulo (`{ error, modulo: 'operacional' }`) |
| motivo vazio, só espaços ou < 5 | 400 | `{ error: 'Informe o motivo da reabertura (pelo menos 5 caracteres).' }` |
| motivo > 500 | 400 | `{ error: 'O motivo da reabertura pode ter no máximo 500 caracteres.' }` |
| motivo não é texto | 400 | `{ error: 'O motivo da reabertura tem um formato inválido.' }` |
| pendente | 409 | `{ error: 'Esta hora extra está pendente e não precisa ser reaberta. Atualize a lista.' }` |
| `updated_at` velho, ou perdeu a corrida | 409 | `{ error: 'Esta hora extra foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.' }` |
| não existe | 404 | `{ error: 'Registro de horas extras não encontrado. Atualize a lista.' }` |

Ordem das conferências: existe → pendente → motivo → versão → `UPDATE` condicional. Logs: `Hora extra de ⟨colaborador⟩ em ⟨dd/mm/aaaa⟩ (⟨horas⟩)
reaberta (estava aprovada|rejeitada): "⟨motivo⟩".`. `GET /api/operacional/horas-extras` passa a levar `reaberto_por`, `reaberto_em`,
`motivo_reabertura` (no `he.*`) e `reabridor_nome`.

**Frota (gestor, só `POST` de `/api/frotas/abastecimentos`, `/viagens`, `/manutencoes`):** 409 `{ error, code }` com os `code`
`KM_MUITO_MAIOR_QUE_ATUAL` / `HORIMETRO_MUITO_MAIOR_QUE_ATUAL` e as frases do portal (sem mudança):
*"KM muito maior que o último registrado no veículo: 18.000 km digitados, 1.800 km registrados (16.200 km a mais). Confira o hodômetro antes de salvar."*
e *"Horímetro muito maior que o último registrado no veículo: 321 h digitadas, 120 h registradas (201 h a mais). Confira o painel antes de salvar."*.
Confirmação: `confirmar_km_menor: true` (só o booleano). Tela: dica *"Se o número estiver certo, confirme para gravar assim mesmo."* (no menor continua
*"Se for um lançamento atrasado, confirme para gravar assim mesmo."*).

## O que foi feito, task por task

- **T1** `239c0849` — `reabrir` em `server/services/operacional/horasExtras.js`, rota em `server/routes/operacionalPessoas.js` (e o `JOIN` do
  `reabridor_nome` na lista), três `ALTER` no callback do `CREATE` em `server/index.js`. Teste novo `reabrirHoraExtra.api.test.js` (7 cenários, com a
  integração); o `DDL` de `fabricaHoraExtraPresencaAtividade` ganhou as colunas (a lista as lê pelo `JOIN`); um cenário novo em
  `fabricaPeloServidorReal` (as colunas nascem no boot).
- **T2** `ca746adf` — `RejeitarHoraExtraModal.js` virou a janela de motivo das duas ações (`MotivoDaHoraExtraModal` com `acao` `rejeitar`/`reabrir`;
  os dois exports de antes continuam), botão **Reabrir** (`FiRotateCcw`) e "Reaberta: …" em `HorasExtras.js`; a busca também acha pelo motivo da
  reabertura. Divergência: o teste que dizia "a decidida não tem botão" passou a dizer "tem só o Reabrir" para quem administra (anotado no teste).
- **T3** `80d6c7c9` — o laço em `conferirLeiturasDoGestor` (km, depois horímetro; em cada um o menor e depois o muito maior); comentário da rota.
  O cenário **RN-380.07 "as telas do gestor não perguntam o salto"** foi trocado pelos seis novos, com a nota de que valeu até a 388.
- **T4** `3dd75c16` — `CODES_DA_PERGUNTA` em `FrotasEntityPage.js`; o estado do aviso virou `{ texto, maior }` para a dica certa. Divergência do plano
  da 386: ele dizia só "aceitar os dois `code` no mesmo `if`"; a dica do menor (*"lançamento atrasado"*) ficaria errada no número alto, então a dica
  passou a depender do `code` (**B1932**).

## Testes rodados (um arquivo por vez) e controles positivos

- `reabrirHoraExtra` 7/0 (vermelho 0/7 antes da rota: 404 em todos); `fabricaPeloServidorReal` 7/0; `fabricaHoraExtraPresencaAtividade` 25/0;
  `osEHoraExtraPorQuemPode` 2/0; `acessoSemPermissao` 6/0; `colaboradorUsuarioDoSistema` 6/0.
- `frotasKmMuitoMaior` 11/0 (vermelho 7/4 antes da troca: os quatro RN-388.08); os outros 30 arquivos que lançam pelo gestor, todos verdes:
  frotasAnexos 19, frotasAnexosIntegracao 2, frotasConsumoViagem 12, frotasEscopoMotorista 12, frotasEtapa356 3, frotasEtapa357 9, frotasEtapa376 12,
  frotasEtapa8Integracao 4, frotasEtapa9Integracao 4, frotasExportacao 10, frotasFase5Auth 8, frotasFase5Regras 8, frotasFimDaManutencao 19,
  frotasKmDatasECep 17, frotasKmHorimetro 32, frotasKmHorimetroIntegracao 2, frotasPendencia 22, frotasPendenciaIntegracao 2, frotasPerfis 17,
  frotasPortal 19, frotasPortalIntegracao 2, frotasPortalVeiculosAtualizados 2, frotasRelatorios 14, frotasRelatoriosIntegracao 2, frotasRevisaoVigente 5,
  frotasSaidaCondutor 15, frotasStatusDaManutencao 5, frotasStatusDoCadastro 20, frotasViagemDestinoGestor 13, vencimentosFrotasFinanceiroNoDiaLocal 17.
- Tela: `Etapa374Fabrica.test.js` 37/37; `FrotasEtapa357.test.js` 8/8. `FrotasPortalKmHorimetro.test.js` não mudou e não foi rodado (o portal não foi tocado).

**Controle positivo** (cópia no scratchpad, âncora contada = 1, `md5sum` antes, depois da sabotagem e depois de restaurar — `md5sum -c` OK em todos):

| Sabotagem | Caiu |
|---|---|
| rota sem `soQuemReabre` | [RN-388.01] (200 em vez de 403) |
| `MOTIVO_MINIMO = 1` | [RN-388.02] |
| sem a conferência da pendente | [RN-388.03] (veio o 409 da versão, não a frase da pendente) |
| `UPDATE` sem limpar `aprovado_por` | [RN-388.04] |
| `UPDATE` apagando `corrigido_por` | [RN-388.05] |
| `WHERE` só `id = ?` | [RN-388.06] (as duas reaberturas 200) |
| sem `conferirVersao` | [RN-388.06] (tela velha 200) |
| sem o `ALTER` de `motivo_reabertura` no `index.js` | `fabricaPeloServidorReal` [RN-388.01/04] |
| tela: Reabrir sem `administra &&` | os dois [RN-379.04] de quem não administra |
| tela: mínimo só "não vazio" | [RN-388.07] da janela |
| tela: Reabrir só na aprovada | [RN-FB.02, 14] e o [RN-388.07] da rejeitada |
| tela: sem o "Reaberta: …" | o [RN-388.07] da lista |
| tela: `window.confirm` antes da janela | os dois [RN-388.07] |
| gestor sem `conferirMuitoMaiorQueAtual` | os quatro [RN-388.08] |
| gestor só o km no laço / horímetro contra o km | [RN-388.08] cada campo contra o seu |
| tela Frota: sem os `code` do muito maior / dica única | os dois [RN-388.10] do muito maior |

Sem controle próprio (estrutural, declarado): RN-388.09 no `PUT` (o `update` nunca chama `conferirLeiturasDoGestor`) e RN-388.10 no portal (o portal
chama o serviço sem `opcoes`, e já com `confirmar_km_menor: true` quando confirmou) — nenhuma sabotagem de uma linha os quebra sem quebrar outro caminho.

**Não rodado (por pedido):** `npm run test:api` inteiro, `test:almoxarifado`, `test:validation`, `test:safealter`, `test:sqlite`, a suíte inteira da tela
e o build. **Nenhum clique na tela.**

## Clique na tela (30/12/2026, depois do fechamento)

Navegador de verdade em `localhost`, servidor de desenvolvimento **reiniciado** (as colunas `reaberto_por`, `reaberto_em` e `motivo_reabertura` nasceram no
boot: a lista veio com elas). Usuários locais de prints: CLAUDIA NUNES (administra o Operacional), o administrador do sistema (PRINTS RELATORIO, "outro
administrador" e Administrador de Frota) e DIEGO RAMOS (só o módulo). Dados de exemplo criados e deixados: veículos **RVA2E18** (Saveiro, km 1.800) e
**EMP0120** (empilhadeira por horímetro, 120 h), três abastecimentos e uma viagem e uma manutenção do RVA2E18, um abastecimento do EMP0120. Nenhum
defeito achado; nenhuma correção de código.

| Passo | Resultado | O que apareceu na tela |
|---|---|---|
| HE 1 | passou | Produção GMP → **Horas Extras** (CLAUDIA NUNES): a aprovada e a rejeitada só com o botão de seta circular; a pendente com Aprovar, Rejeitar e Editar |
| HE 2 | passou | Janela **Reabrir hora extra**: *"RICARDO ALVES MOREIRA — 29/12/2026 — 2,5h"*, *"Ela volta a pendente e precisa ser aprovada ou rejeitada de novo."*, campo *"Motivo da reabertura \*"* |
| HE 3 | passou | **abc** → *"Informe o motivo da reabertura (pelo menos 5 caracteres)."* na janela; a linha continuou Aprovado |
| HE 4 | passou | **APROVADA POR ENGANO** → toast *"Hora extra reaberta. Ela voltou a pendente."*; linha **Pendente** com *"Reaberta: APROVADA POR ENGANO (CLAUDIA NUNES)"* e os três botões |
| HE 5 | passou | Rejeitada de JOSÉ CARLOS DA SILVA reaberta com *"REJEITADA SEM CONFERIR O PONTO"*: o motivo da rejeição saiu da linha, ficou *"Reaberta: … (CLAUDIA NUNES)"* |
| HE 6 | passou | CLAUDIA editou 2,5h → 2h (*"Hora extra atualizada"*) e clicou Aprovar → *"Quem corrigiu a hora extra não pode aprová-la. Peça a outro administrador."*; o administrador do sistema aprovou → *"Horas extras aprovadas"*, linha Aprovado 2h R$ 64,00 |
| HE 7 | passou | **Logs**: *"Hora extra de RICARDO ALVES MOREIRA em 29/12/2026 (2,5h) reaberta (estava aprovada): "APROVADA POR ENGANO"."*, a da rejeitada (*"(estava rejeitada)"*), a correção, a aprovação nova e a de antes (29/12, CLAUDIA) |
| HE 8 | passou | DIEGO RAMOS: a aprovada e a rejeitada sem botão nenhum (coluna Ações vazia); pela API o `PUT …/reabrir` dele → 403 *"Só o administrador do sistema ou do Operacional pode reabrir hora extra."* |
| HE 9 | passou | Segunda aba aberta antes da reabertura do JOSÉ: reabrir de novo → *"Esta hora extra está pendente e não precisa ser reaberta. Atualize a lista."* na janela; a lista por trás passou a mostrar a linha Pendente com o "Reaberta: …" |
| Km 1–2 | passou | Novo Abastecimento, RVA2E18, km **18000** → *"KM muito maior que o último registrado no veículo: 18.000 km digitados, 1.800 km registrados (16.200 km a mais). Confira o hodômetro antes de salvar."*, *"Se o número estiver certo, confirme para gravar assim mesmo."* e **Confirmar mesmo assim**; nada gravado (a lista seguiu sem a linha) |
| Km 3 | passou | Trocado para **1800**: o aviso sumiu e gravou (*"Registro criado"*); outro com **3800** (2.000 a mais) gravou sem perguntar |
| Km 4 | passou | **18000** de novo → a pergunta (agora *"18.000 km digitados, 3.800 km registrados (14.200 km a mais)"*, porque o 3.800 já tinha gravado); **Confirmar mesmo assim** → *"Registro criado"*; o km do veículo virou 18.000 |
| Km 5 | passou | Nova Viagem, km retorno **45000** → *"KM muito maior … 45.000 km digitados, 18.000 km registrados (27.000 km a mais)…"*; corrigido para 18.320, gravou. Nova Manutenção, km **183200** → *"… 183.200 km digitados, 18.320 km registrados (164.880 km a mais)…"*; com 18.320 e **Próxima revisão (KM)** 28.320 (10.000 a mais) gravou sem perguntar (`proxima_revisao_km` 28320) |
| Km 6 | passou | EMP0120, horímetro **321** → *"Horímetro muito maior que o último registrado no veículo: 321 h digitadas, 120 h registradas (201 h a mais). Confira o painel antes de salvar."*; corrigido para 128 h, gravou |
| Km 7 | passou | **Editar** o abastecimento de 18.000 para 21.000 (2.680 acima do km do veículo): *"Registro atualizado"*, sem pergunta |

Observação (não é defeito): o roteiro diz **Operacional → Horas Extras**; na tela, a lista está no módulo da Fábrica (*Produção GMP*, `/fabrica/horas-extras`),
com o acesso do módulo Operacional. O guia ganhou essa nota.

## Próxima tarefa detalhada

A fila escrita está vazia: os itens (c) e (d) da 386 foram respondidos com "não" (B1834 (a), B1916), e o (a) é esta etapa. Então a próxima sai dos
mapas dos módulos (Fase 0 da `desenvolver-etapa`, medir antes de prometer), nesta ordem:

1. ~~**O clique dos dois roteiros da 388**~~ **Feito em 30/12/2026** (tabela acima; tudo passou, Fábrica 03 em 🟢). (seção da Etapa 388 de `docs/almoxarifado-guia-etapas-e-testes.md`) — é o que falta para a Fábrica 03 ir a
   🟢 (`specs/modulo-fabrica/README.md`). Precisa do servidor de desenvolvimento **reiniciado** (as três colunas novas nascem no boot; o nodemon já ficou
   dias sem recarregar nesta máquina), um usuário que administra o Operacional, um que só tem o módulo e o Administrador de Frota. **Atenção:** a
   hora extra de teste reaberta fica em Logs; não use registros reais. No portal (`/frota/motorista`) nada mudou — não precisa clicar.
2. Se o André estiver no **Almoxarifado**: o mapa `specs/modulo-almoxarifado/README.md` tem as 🟡 de maior uso — 05 (separação), 06 (aprovações),
   21 (relatórios), 22 (integrações) e 25 (EPI); cada linha diz "o que falta para 🟢". Medir antes: ler a spec da feature e o último plano dela.
3. **Comercial 01** está 🟡 só por abrir o PDF em produção (sem Chrome aqui) — não é tarefa de código.

Contratos que a 1 consome: os desta etapa, acima (nenhum muda). Nada desta etapa precisa ser reaberto.

## Retro (4 números)

- Rodadas de correção até verde: 0 (cada teste vermelho antes da troca e verde na primeira rodada depois; no cliente, a implementação veio antes do teste
  e os controles positivos fizeram o papel do vermelho).
- Achados de revisão própria: 2 — a situação gravada é masculina (`aprovado`, não `aprovada`, como o pedido dizia); a dica do "lançamento atrasado" não
  servia para o número alto (B1932).
- Paralelismo: nenhum (uma árvore, sequencial, por pedido).
- Defeito que escapou: preencher na etapa seguinte.
