# Almoxarifado — Etapa 343: as telas de movimentação seguem a escolha da lista obrigatória (feature 01, 2ª parte)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 342, item 1 (D (342) 1). Feature 01 (🟡). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-12_motivo-obrigatorio-nas-telas.md` (`368a8d96`, 1h). Letra B: **B1724** a **B1726**
> (`docs/almoxarifado-novidades-por-etapa.md`). Tela só — o servidor não muda.

## Medição (Fase 0, 12/12/2026)

- **Contrato pronto (342):** `GET /api/almoxarifado/motivos-movimentacao/obrigatorios` → `{ tipos: string[] }`, qualquer usuário do
  módulo, falha aberta. As portas v1, v2 e `/transferencias` já recusam o tipo marcado sem `motivo_id` (RN-342.02/.03).
- **Nova Movimentação** (`MovimentacoesAlmoxarifado.js`): estado `form.motivo_escolha` ('' / 'OUTRO' / id), `motivosDoTipo`,
  `motivosErro`; o efeito de `[form.tipo, showModal]` busca `?tipo=` e converte o texto digitado antes da lista em 'OUTRO' (Etapa 66). A
  transferência usa o mesmo select (`form.tipo === 'TRANSFERENCIA'`). Botão **Registrar** com `disabled={saving || ajusteSerie…}`.
- **Janela rápida** (`MateriaisAlmoxarifado.js`): estado `movMot` ({escolha, texto, compl}), `movMotivos`, `movMotivosErro`, mesmo desenho
  (RN-341.07 converte o texto em 'OUTRO'). Tipos: ENTRADA, SAIDA, AJUSTE, DEVOLUCAO (todos pela v1).
- **Lista vazia não distingue "carregando" de "carregou vazia"** nas duas telas: hoje as duas zeram a lista no começo do efeito. Para
  mostrar o aviso de "sem motivo ativo" só depois da resposta, cada tela ganha um marcador de carregado.
- **Mocks das suítes molde** (`MovimentacoesMotivoCadastro.test.js`, `MateriaisMovRapidaMotivo.test.js`): o `startsWith` de
  `/almoxarifado/motivos-movimentacao` responderia o `/obrigatorios` com uma lista (`{ data: [] }`) — `res.data.tipos` fica `undefined` e a
  leitura cai em `[]` (falha aberta): as suítes antigas não mudam de comportamento.

## Decisões

- **B1724 — a leitura dos tipos obrigatórios é um gancho só, compartilhado pelas duas telas, uma vez por abertura da janela.**
  `useTiposObrigatorios(aberto)` em `client/src/components/almoxarifado/motivoObrigatorio.js`, com as duas literais do servidor
  (RN-342.02/.03) copiadas ali. Falha (rede, 403, formato inesperado) → `[]`: a tela fica como antes e o servidor continua recusando.
  **Descartado:** buscar a cada troca de tipo (uma chamada a mais por troca, sem ganho — a configuração não muda com a janela aberta) e
  guardar em contexto global (a regra mudada na aba só valeria depois de recarregar a página). Reversível: o gancho é um arquivo.
- **B1725 — tipo obrigatório sem motivo ativo: aviso no lugar do campo de texto e Registrar travado — só quando a lista de motivos
  chegou vazia.** Se a **busca** dos motivos falhou, fica o campo de texto e o aviso de antes (*"Não foi possível carregar…"*): a tela não
  trava por falha de rede, e o servidor recusa. **Descartado:** travar também na falha da busca (travaria a movimentação dos tipos não
  marcados quando a rede falha, contra o princípio da Etapa 66 de que a busca nunca trava).
- **B1726 — no tipo obrigatório o texto digitado antes de a lista chegar é apagado (não vira "Outro"), e a tela confere no Registrar.**
  Escolher "Outro" antes de a lista obrigatória chegar também volta para *"Selecionar motivo..."*. No Registrar, tipo obrigatório com
  lista e sem motivo escolhido → toast com a literal da RN-342.02, sem chamar o servidor (o `required` do select já barra no navegador;
  a conferência cobre o envio que passa por fora dele). **Descartado:** levar o texto para o complemento (o complemento só aparece com um
  motivo escolhido; o texto iria escondido no envio). Reversível.

## Regras (RN-343.xx)

- **RN-343.01** — tipo marcado com motivos ativos: o select **não** tem *"Outro (digitar)"*; só *"Selecionar motivo..."* + os motivos. O
  rótulo ganha o asterisco e o select fica `required`. Tipo não marcado: igual à Etapa 66/341 (com *"Outro"*).
- **RN-343.02** — tipo marcado: texto digitado antes de a lista chegar (ou "Outro" escolhido antes de a configuração chegar) é apagado e o
  select fica em *"Selecionar motivo..."*; o envio nunca leva `motivo` texto nesse tipo.
- **RN-343.03** — tipo marcado sem motivo ativo (a lista chegou vazia): no lugar do campo de texto, o aviso
  *"Movimentação do tipo ⟨TIPO⟩ exige escolher o motivo da lista, mas não há motivo ativo para este tipo — cadastre um em Configurações →
  Motivos de Movimentação"*; **Registrar** desabilitado; o envio forçado não chama o servidor (toast com a mesma literal).
- **RN-343.04** — tipo marcado com lista e nada escolhido: Registrar → toast *"Movimentação do tipo ⟨TIPO⟩ exige escolher o motivo da lista
  de motivos cadastrados"*, sem chamar o servidor.
- **RN-343.05** — falha aberta: a leitura dos obrigatórios que falha deixa a tela como hoje (com *"Outro"*); a busca dos motivos que falha
  num tipo marcado deixa o campo de texto e o aviso de antes, sem travar.
- **RN-343.06** — a transferência da Nova Movimentação segue as mesmas regras (o mesmo select).

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** — gancho `motivoObrigatorio.js`; teste `MovimentacoesMotivoObrigatorio.test.js` (vermelho) e a Nova Movimentação. Controle
  positivo. — `5499fa24`.
- [x] **T2** — teste `MateriaisMovRapidaMotivoObrigatorio.test.js` (vermelho) e a janela rápida. Controle positivo. — `c38573a4`.
- [x] **T3** — suítes, uma por vez — ver "Verificação".
- [x] **T4** — fechamento: novidades (B1724 a B1726, D (343), F (343), topo e "Onde estamos"), spec 01, mapa, guia, manual, este plano.

## Execução (12/12/2026)

- **T1** — 8 cenários; vermelho medido antes do código: **2/8** passavam (os dois da RN-343.05, falha aberta, que descrevem o comportamento de
  antes — esperado) e **6/8 vermelhos**. Gancho `useTiposObrigatorios` + `mensagemMotivoObrigatorio` (as duas literais do servidor); na tela,
  `motivosCarregados`, `motivoObrigatorio`, `obrigatorioSemMotivo`, um efeito que apaga "Outro"/texto quando o tipo é marcado e a lista tem motivo,
  a guarda no `handleSubmit` (depois de material/quantidade) e o `disabled` do Registrar. **8/8**, e a suíte da Etapa 66 (`MovimentacoesMotivoCadastro`)
  **14/14**. Controle positivo (perl com âncora contada = 1, cópia no scratchpad, md5 antes/depois iguais): **7 sabotagens, todas vermelhas no
  cenário certo** — "Outro" sempre (343.01, 343.02 do "Outro"); sem o efeito que apaga (os dois 343.02); sem o marcador de carregado (343.02 do texto,
  343.05 da busca que falha); Registrar sem travar (343.03, 343.06); sem a guarda do "exige" (343.04); sem a guarda do "sem motivo" (343.03, o envio
  forçado); a leitura do gancho lendo `res.data` em vez de `res.data.tipos` (6 cenários).
- **T2** — 6 cenários; vermelho: **5/6** (o da falha aberta passava). O mesmo desenho em `MateriaisAlmoxarifado.js` (`movMotivosCarregados`,
  `movObrigatorio`, `movObrigatorioSemMotivo`). **6/6**. **Divergência:** a suíte da 341 (`MateriaisMovRapidaMotivo`) caiu em 1 cenário (RN-341.07, o
  texto digitado antes da lista) — o mock dela respondia tudo que começa com `/almoxarifado/motivos-movimentacao` e, com a busca segurada, segurava
  também a leitura dos obrigatórios; `soltarMotivos` passava a soltar a promessa errada e a lista nunca chegava. O ponto de atenção do plano da 342
  previa isso. Corrigido o **mock** (responde `/obrigatorios` com `{ tipos: [] }` antes do `startsWith`), nas duas suítes molde; nenhuma asserção
  mudou. Controle positivo: **7 sabotagens, todas vermelhas no cenário certo** (as mesmas seis da T1 e o gancho trocado por `[]`, 5 cenários).
- **Lote das telas que renderizam Materiais/Movimentações ou mockam os motivos** (26 suítes, `--maxWorkers=2`): 1ª rodada **345/347** — 2 falhas em
  `MateriaisAlmoxarifado.test.js` (os dois cenários do *Plano de inspeção*, os mesmos que a 341 endureceu com a espera pela linha, `2e05bf0c`); a saída
  da falha não ficou guardada. 2ª e 3ª rodadas **347/347**. Não reproduziu; a espera já é por condição (a linha da tabela, teto de 3 s) e o
  esqueleto da tabela não tem `tbody tr` (conferido) — nada a corrigir com o que se viu. Fica registrado como intermitente.

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar sem
subagentes; as revisões foram minhas: (1) os chamadores — só as duas telas oferecem o select (`grep "Outro (digitar)"` no client: as duas e os
testes); (2) o traçado do último gesto: abrir → obrigatórios e motivos chegam em qualquer ordem → o efeito apaga o texto/"Outro" nas duas ordens
(dois cenários, um segurando cada resposta) → escolher → envio só com `motivo_id`; (3) a busca dos motivos em andamento num tipo marcado mostra o
campo de texto (sem marcador de carregado não há aviso) — o envio nesse instante vai ao servidor, que recusa: aceito (B1725); (4) o `exige` passou a
incluir o tipo marcado, então o campo de texto que sobra quando a busca falha fica `required` — o servidor recusaria o texto de qualquer jeito, sem
efeito novo.

## Verificação (12/12/2026, uma suíte por vez)

- `cd server && npm run test:api`: **752/754** arquivos — os 2 que falham são os de Propostas que já falhavam (`propostaBilingueTemplate`: BI-T01;
  `propostaPdfExigeLogin`: a lista de rotas abertas). O servidor não mudou nesta etapa.
- `cd server && npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `cd client && CI=true npx react-scripts test --watchAll=false --maxWorkers=2`: **306 suítes, 3881/3881** (a suíte inteira terminou; nenhuma
  morta por memória).
- `cd client && CI=true npx react-scripts build`: **Compiled successfully**.
- `test:validation`, `test:safealter`, `test:sqlite`: **não rodados** (nada de servidor mudou; o pedido desta etapa lista só as suítes acima).

## Retro (4 números)

- Rodadas de correção até verde: 0 no código; 1 no **mock** de uma suíte antiga (a da 341, acima).
- Achados de revisão: 0 reais, 0 ruído (revisão própria — ver acima).
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 342: nenhum achado nesta etapa (o contrato do `GET /obrigatorios` serviu como estava).

## Próxima tarefa detalhada

O item *"tornar obrigatório escolher do cadastro"* da feature 01 **fechou** com esta etapa. O que sobra da feature 01 e não depende de resposta:

1. **Feature 01 — D (341) 1, 1ª fatia: o motivo da lista no estorno** (o processo manual com motivo de texto mais usado; a janela fica na mesma tela
   Movimentações, que já tem a lista de motivos). **Medir antes de prometer** (~1h a 1h30, tela + rota): hoje o estorno é
   `POST /api/almoxarifado/movimentacoes/:id/cancelar` (`ajustar_estoque`, `CancelamentoSchema` = `{ motivo: string min 1 }`) →
   `stockService.cancelarMovimentacao(db, user, id, motivo)`; a janela é o `estornoMotivo` de `MovimentacoesAlmoxarifado.js` (campo de texto
   obrigatório). **Ponto de atenção principal:** o cadastro de motivos só aceita os tipos de `TIPOS_MOVIMENTO_ROTA` (`schemas.js`, que **exclui**
   ESTORNO) — `motivoMovimentacao.js` recusa *"Tipo de movimentação inválido para motivo: ESTORNO"*. Incluir ESTORNO como tipo de motivo mexe na
   lista de tipos da aba (os checkboxes de *"Vale para os tipos"* e os da *"Escolha da lista obrigatória"*, que vêm de `GET /motivos-movimentacao/tipos`)
   e no relatório *Movimentações por motivo* (Etapa 340). O `cancelarMovimentacao` grava o motivo dentro da seção da trava por material (CLAUDE.md:
   o livro do estorno roda sob a trava desde a 117/118) — o `motivo_id` tem de ser validado **antes** de entrar na seção e só gravado dentro dela,
   sem mexer na ordem do claim. Decidir (letra B): o estorno entra na *"Escolha da lista obrigatória"* ou não (B1721 o deixou de fora).
2. **Feature 01 — as outras fatias da D (341) 1** (bloqueio/desbloqueio, inventário, não conformidade, devolução): cada uma tem tela e regra
   próprias; DESBLOQUEIO colide com o rótulo da liberação por NC (spec 01). Depois da 1.
3. **Feature 05 — D (285) 1 / D (283) 1** — motor, ~1h30, **só se aparecer na operação**.
4. O resto da feature 01 (tabela de conversões, grupo acima de família, tipos de documento, transportadoras) é **cadastro** — pela regra de
   12/11/2026 nasce no Compras, não aqui. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta ou a feature 22 — não escolher.
