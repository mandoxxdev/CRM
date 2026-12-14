# Almoxarifado — Etapa 354: a requisição escolhe a OS de uma lista (C426)

> Fonte: **C426** de `docs/almoxarifado-novidades-por-etapa.md` (a requisição digitada diferente da OS — *42* × *OS-042* — não pega o material
> comprado para a OS) e a resposta da projeção da semana (`docs/estimativas/2026-12/estimativa_2026-12-14_projecao-da-semana.md`, item 2: *"lista
> de OS cadastradas; texto antigo só leitura"*). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-14_os-de-lista-aviso-cliente-filtro-baixo.md`
> (`ebebe8bd`, item 1, 1h30). Feature 22 (OS/requisição). Letra B: **B1761** a **B1764**. Molde: Compras, Etapas 311 e 312 (o pedido de compra só
> com OS cadastrada).

## Medição (Fase 0, 14/12/2026)

**Quem cria requisição (todos passam por `requisitionCreateService.createRequisicao`):**

| Porta | Onde | OS hoje |
|---|---|---|
| Tela **Nova Requisição** do Almoxarifado e dos módulos sem cesta | `RequisicaoForm.js` → `POST /api/almoxarifado/requisicoes` (warehouseMode) ou `POST /api/requisicoes-material` | seletor **OS cadastrada** *opcional* + texto **Número da OS \*** livre (Etapa 172) |
| Tela **Solicitar Material** (cesta, 8+ módulos) | `RequisicaoMaterialCesta.js` → `POST /api/requisicoes-material` | o mesmo par seletor opcional + texto |
| Celular | **não há porta própria**: a criação no celular é a mesma tela (responsiva). A spec 24 (mobilidade) só tem a assinatura da entrega | — |
| Rota do Almoxarifado | `routes/almoxarifado.js:4294` (`requisitar`, `RequisicaoSchema`) | `os_id` opcional; sem ele, o texto (RN-A, obrigatório no envio) |
| Rota dos módulos | `routes/requisicoesMaterial.js:371` (só login) | idem |
| Cópia | `POST /requisicoes/:id/copiar` (`almoxarifado.js:5121`) → `createRequisicao` com `salvar_rascunho` | leva `os_id` só se a OS ainda existe; senão o texto |
| Envio do rascunho | `POST /requisicoes/:id/enviar` (`almoxarifado.js:4337`) | não cria: `exigirOS(os_referencia)` do rascunho gravado |
| Serviço | `createRequisicao` → `resolverOsDaRequisicao(db, os_id, os_referencia)` | `os_id` → confere e o texto vira o `numero_os` (C2 da 172); sem `os_id`, o texto como veio |

Não há `PUT` de requisição nem edição de rascunho.

**Quem casa a requisição com a reserva da OS:** `reservaDaOs.requisicaoCasaComOs({ osId, osReferencia }, os)` — com `os_id`, só pelo id; sem,
pelo texto (`chaveDaOs`: sem caixa, sem espaço nas pontas, espaços colapsados, prefixo *OS*/*OS-*/*OS#*/*OS:* ignorado; zero à esquerda conta). Usado
na conversão da aprovação (`requisitionService.js:877/1082`, `reservasDaOsParaRequisicao`) e na fila da chegada
(`reservaChegadaService.js:559/758/817/1116`). **Não muda nesta etapa:** quem tem `os_id` casa pelo id; a requisição antiga sem `os_id` continua pelo
texto.

**O Compras (Etapas 311/312):** o `POST` do pedido **recusa** o texto (*"A OS digitada não é mais aceita…"*); a tela tirou a opção de digitar; o
pedido antigo mostra o texto só para leitura. **Medido aqui:** 134 suítes do servidor criam requisição só com texto (`'OS-INT'` 43 vezes,
`'OS-TESTE'` 19, `'MANUT 22'` 4…) — é o contrato que a integração usa, e a regra do P.O. de 16/09 (B1103) dizia que o número digitado vale.

## Decisões (letra B)

- **B1761 — o servidor não passa a exigir OS cadastrada; ele liga o texto à OS quando o texto casa com uma só.** Sem `os_id` e com texto, a
  criação procura a OS cadastrada cujo número casa com o texto pela régua da reserva (`chaveDaOs`): **uma** → grava o `os_id` dela e o número
  dela (como se tivesse sido escolhida); **nenhuma ou mais de uma** → grava o texto como antes. Vale nas duas rotas, no rascunho e na cópia.
  **Descartado:** (1) recusar o texto como o Compras (311) — quebraria toda integração que manda o número (o próprio harness tem 134 suítes
  assim) e a requisição de manutenção sem OS (*MANUT 22*) pela API; (2) só a tela, sem o servidor ligar — a requisição que chega pela API com o
  número certo continuaria dependendo do texto (relatório *Reservas por OS*, saída sem a OS). **Consequência declarada:** *42* × *OS-042* pela
  API continua não casando (zero à esquerda conta) — a C426 fecha **na tela**, não na integração.
- **B1762 — a tela só escolhe da lista.** Nas duas telas (Nova Requisição e cesta) o par *OS cadastrada* + *Número da OS* vira um campo só,
  **OS \***, com as OS da lista e a primeira opção *"Escolha a OS"*. Enviar sem OS → *"Escolha a OS da lista: toda saída de material precisa
  estar vinculada a uma OS"* (form: aviso; cesta: embaixo do campo). Rascunho sem OS continua (só no Almoxarifado). **Descartado:** manter o
  campo de digitar como *"OS não cadastrada"* — é exatamente o que gera a C426.
- **B1763 — a lista não carregou: não envia.** *"Não foi possível carregar as OS cadastradas — recarregue a página para escolher a OS."* e o
  envio cai na mesma recusa. **Descartado:** reabrir o texto livre quando a lista falha (a porta da C426 voltaria por um erro de rede).
- **B1764 — a requisição antiga mostra o texto marcado.** No detalhe (**Requisições** → abrir), a requisição sem OS cadastrada mostra
  *"⟨texto⟩ (digitada)"* em **OS / Referência**; com OS cadastrada, só o número. A lista continua com o texto. O envio do **rascunho antigo**
  (`/enviar`) continua aceitando o texto gravado (não há edição de rascunho: recusar o prenderia) — **não** liga à OS (D (354) 2).

## Regras (RN-354.xx)

- **RN-354.01** (servidor) — sem `os_id`, texto que casa (`chaveDaOs`) com **exatamente uma** OS cadastrada → `os_id` = o dela e `os_referencia`
  = o `numero_os` dela; nas duas rotas, no rascunho e na cópia (a cópia da requisição antiga cuja OS casa sai ligada).
- **RN-354.02** — nenhuma ou mais de uma → `os_id` NULL e o texto aparado como veio (o de hoje). Sem texto: a RN-A de hoje (*"Informe o número
  da OS…"*, 400) no envio; rascunho passa.
- **RN-354.03** — sem a tabela `ordens_servico` (ambiente parcial) → como a RN-354.02. OS fechada casa (a requisição aceita OS fechada, RN-172.02).
- **RN-354.04** (tela) — campo **OS \*** (`req-os-select` / `cesta-os-select`), opções = a lista; sem campo de texto (`req-os-numero` /
  `cesta-os-numero` não existem). Payload: `os_id` (número) e `os_referencia` = o `numero_os` escolhido; sem escolha, `os_id: null`,
  `os_referencia: ''`.
- **RN-354.05** — enviar sem OS: sem POST; *"Escolha a OS da lista: toda saída de material precisa estar vinculada a uma OS"* (form: `toast.error`;
  cesta: `cesta-os-erro` junto do campo, some ao escolher). Rascunho sem OS: um POST com `os_id: null`.
- **RN-354.06** — lista falhou: *"Não foi possível carregar as OS cadastradas — recarregue a página para escolher a OS."*; enviar recusa (RN-354.05).
- **RN-354.07** — detalhe: `os_referencia` com `os_id` nulo → *"⟨texto⟩ (digitada)"*; com `os_id` → o texto só; sem texto → *"—"*.
- **RN-354.08** (integração) — requisição pela API só com o texto que casa → aprovar converte a reserva da OS **mesmo depois de a OS ser
  renumerada** (prova de que ficou o vínculo, não o texto).

## Contrato (congelado)

- `POST /api/almoxarifado/requisicoes`, `POST /api/requisicoes-material`, `POST /api/almoxarifado/requisicoes/:id/copiar` — **payload e respostas
  inalterados**; muda só o gravado (`os_id`, `os_referencia`) pela RN-354.01. Nenhuma mensagem nova no servidor.
- `GET /api/almoxarifado/requisicoes/:id` e `GET /api/requisicoes-material/:id` — já devolvem `os_id` (`SELECT *`), sem mudança.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** (`4171803a`) — servidor: `requisicaoOsDaListaLigaTexto.api.test.js` (vermelho), `osCadastradaPeloTexto` em `requisitionCreateService`. Controle positivo.
- [x] **T2** (`4171803a`) — tela: `Etapa354OsDaLista.test.js` (vermelho), as duas telas e o detalhe; `Etapa172RequisicaoOS.test.js` e os vizinhos que digitavam o
  número passam a escolher da lista. Controle positivo.
- [x] **T3** (vizinhos verdes; fechamento neste commit) — vizinhos (requisição, OS, reserva, material de cliente) e o fechamento.

## Execução

**Commits:** `4171803a` (código e testes, as duas camadas) e o fechamento (documentos). Push feito.

**T1 (servidor).** `osCadastradaPeloTexto(db, texto)` em `requisitionCreateService` — lê `ordens_servico` (sem a tabela → `null`), filtra pela
`chaveDaOs` da reserva da OS, devolve a linha só quando há **exatamente uma**; `resolverOsDaRequisicao` a usa quando `os_id` não veio.
`requisicaoOsDaListaLigaTexto.api.test.js`: vermelho 6/7 antes do código; verde **14/14** (o 14º, a consequência da B1761 — texto que casa +
projeto de outro cliente → o 400 da conferência da 260 —, entrou na revisão). Controle positivo, cada um vermelho no cenário certo e restaurado
por cópia com md5: `>= 1` no lugar de `=== 1` (só o ambíguo cai); manter o texto original (4 caem); `return null` (8 caem, a consequência
inclusive); comparação exata no lugar de `chaveDaOs` (6 caem).

**T2 (tela).** `RequisicaoForm` e `RequisicaoMaterialCesta` sem o campo de texto, só o select **OS \***; `MSG_OS_DA_LISTA`, `MSG_OS_LISTA_FALHOU` e
`textoOsDaRequisicao` em `requisicaoLabels`; o detalhe de `RequisicoesList` com *"(digitada)"*. `Etapa354OsDaLista.test.js` (10). As 9 suítes de
requisição da tela: **176/176**. Sabotagens (a opção de digitar de volta, as duas validações desligadas, a mensagem antiga da lista que falha,
o helper sem *"(digitada)"*, a fiação do detalhe) — todas vermelhas, md5 restaurado.

**T3 (vizinhos).** 196 arquivos do servidor pelo padrão requisição/reserva/OS/cesta/material de cliente/cópia + 104 que citam `os_referencia` ou
`ordens_servico` (as Propostas que o padrão pegou por engano foram puladas: não tocam requisição). Quebraram **3**, todas de sentido, todas
esperadas: os dois `[I3]` de `requisicaoOsIdCasaReservaDaOs` (o texto que casa agora liga — era `os_id` NULL; ganhou um cenário por INSERT para
o fallback pelo texto continuar coberto) e o `[I2, Fase 5]` de `requisicaoComOsCadastrada` (a "tabela ausente" simulada só no `db.get` da cópia;
agora vale também para o `db.all` da busca pelo texto). Nada mais caiu fora a falha antiga de `propostaBilingueTemplate`.

## Revisão (Fase 5, feita por mim)

- **Achado e corrigido:** a consequência declarada na B1761 (a requisição ligada pelo texto passa pela conferência do projeto com a OS) não tinha
  teste — entrou o 14º cenário, com o controle (`return null` o derruba).
- **Conferido e sem achado:** a cópia de requisição antiga e o envio do rascunho antigo (`/enviar` continua com o texto gravado, sem ligar —
  D (354) 2); a precedência do `os_id`; a ambiguidade (duas OS com a mesma chave → sem vínculo); o usuário sem módulo (a rota dos módulos liga
  igual).

## Retro

1. **Estimado × gasto:** no fechamento da 355 (as duas etapas são uma estimativa só, `ebebe8bd`).
2. **O que custou:** os vizinhos — o padrão largo de nomes pegou as suítes de Propostas (lentas, sem relação); a segunda rodada foi por conteúdo
   (`os_referencia`/`ordens_servico`), que é o critério certo.
3. **Mudança de sentido** em teste antigo foi atualizada e dita no commit (3 asserções), com um cenário novo para não perder a cobertura do
   fallback.
4. **Spec errada/mudada:** a seção da 172 (spec 04 e 22) dizia que o select obrigatório contrariaria a RN-A; a decisão mudou em 14/12 — nota
   lá, sem apagar o texto antigo.

## Próxima tarefa detalhada — Etapa 355

Plano: `docs/superpowers/plans/2026-12-14-almoxarifado-etapa355-aviso-do-material-de-cliente-e-filtro-baixo.md` (já escrito, B1765 a B1768).

- **(a) C430** — o aviso da nota de material de cliente que não reservou para a OS. Consome `reservaDaOs.reservarParaOsSobTrava` (hoje
  `console.warn` + `null` quando `ownerRules.problemasDoDonoComOs` acha problema), `reservaChegadaService.distribuirParaOs` (acumula em
  `acc.resultado`), `receiptService.reservarChegadaSemFalhar` (hoje descarta o retorno) e as respostas de `concluirProcessamentoNotaSobTrava`
  (`{ success, status, contas_pagar_id, avisos_validade? }`). Contrato: `avisos_reserva_os: string[]` **só quando há**. Tela:
  `RecebimentosAlmoxarifado.processarNota`, ao lado de `avisos_validade`. **Atenção:** os testes trocam `reservarChegadaParaQuemEspera` pelo
  objeto do módulo (costura da 74) e podem devolver `undefined`; a liberação da inspeção e da NC fica fora (D (355) 1).
- **(b) C398** — o filtro *Baixo* em Materiais. `TabelaMateriais.getStatus` ganha `situacao`; `filtrarPorStatus` e `statusParaOServidor`; as duas
  telas (`MateriaisAlmoxarifado`, `compras/MateriaisCompras`). O `?status=` do servidor não muda (D (355) 2).
