# 12 — Devoluções

> **+ Etapa 302 (2026-12-01, `858b12a0`, Fase 5 `88ad6783`; B1706): a devolução com série (*"informe 1,5 número(s) de série para 1,5 unidade(s) devolvida(s)"*) e o e-mail da devolução com vírgula (D (301) 2).** Continua 🟢.

> **+ Etapa 377 (2026-12-21, Almoxarifado 1):** plano `docs/superpowers/plans/2026-12-21-almoxarifado-etapa377-buscas-rascunho-acabamento.md`;
> novidades, seção "Etapa 377".
> - [x] a lista filtra por material, período e motivo da lista, no servidor (B1863). Fecha o filtro da **D (353) 3**; ordenar pelo motivo continua fora — `f49872fc`, `9040dad4`

> **+ Etapa 301 (2026-12-01, `9e3aa3f7`; B1705): *"Devolução acima do entregue: a saída ⟨n⟩ entregou 0,3, já foram devolvidos 0,1 e restam 0,2"* (D (300) 1)** — seção "Etapa 301" no fim. Continua 🟢.

> **✅ RESSALVA RESOLVIDA em 2026-09-29 (Etapa 45, `a425559..7f72e39`) — a devolução AO FORNECEDOR
> existe.** Ela não é a "mesma devolução com outro destino", como esta spec sempre disse, e por isso
> **não** mora na tela de Devoluções: ela é a **execução de uma decisão de não conformidade**. Quem
> decide *Devolver ao fornecedor* registra a intenção; quem despacha o material registra a
> **execução**, e é esse registro que gera a saída `DEVOLUCAO_FORNECEDOR` — da quantidade reprovada,
> do lote que entrou naquele recebimento, com o número da NC em `documento_vinculado` e o motivo
> *"Devolução ao fornecedor"*. O caminho é **Almoxarifado → Não Conformidades**, e o item 187 do
> checklist abaixo está marcado **em parte**, com o que ficou de fora dito ali.
> **A feature 09 fechou em 🟢 junto com isto** — era o último item dela.
> ~~**⚠️ RESSALVA DO 🟢, acrescentada em 2026-09-28 (Fase 0 da Etapa 45) — leia antes de confiar na
> cor.** O verde vale para a **devolução AO ESTOQUE**; a **devolução AO FORNECEDOR continua
> desmarcada** no checklist, e a feature 09 depende dela. **Não mude a cor sem entregar a devolução
> ao fornecedor** — e, quando entregar, tire esta ressalva.~~
> *(Riscada, não apagada: o diagnóstico dela estava certo — inclusive o detalhe de que o erro
> atravessava as duas specs e nenhuma o via sozinha — e é o registro de que o 🟢 desta feature
> escondeu por sete semanas (2026-08-12 a 2026-09-29) um item de que outra feature dependia. O verde agora vale para os dois
> destinos; o que ficou de fora está no item 187 e nas limitações desta spec, não na cor.)*
>
> **Etapa 209 (2026-11-13, `e10f8c04`, Fase 5 `fa50fae9`):** a devolução para **Quarentena** grava o lote também no `BLOQUEIO` (o mesmo
> da `ENTRADA_DEVOLUCAO`); a liberação (Inspeções → Desbloquear) pergunta o lote. Ver a seção "Etapa 209", no fim, e a spec 10. O status
> não muda.
>
> **Etapa 117 (2026-10-16, `00bfee8b`):** a devolução desfeita pelo livro (a entrada estornada) deixa de contar no "restante" —
> nas cinco contas; com série, as séries voltam a *Entregue* na entrega; a entrada da devolução para SUCATA não se estorna com a
> sucata de pé (C237). A seção da 116 dizia o que era "viva" de forma incompleta — corrigido na seção da 117, no fim.
>
> **Status:** 🟢 — **os DOIS destinos existem**: ao estoque desde a Etapa 7, ao fornecedor desde a **Etapa 45** (2026-09-29, `a425559..7f72e39`, pela tela de **Não Conformidades** — ver a nota resolvida no topo e o item 187). **Etapa 7 entregue (2026-08-12, `29524fc..0722bfd` + `eabd848`/`7fc1b7f`)**: a
> devolução cita a saída original (com validação de quantidade), herda o lote, reativa a série,
> tem tela dedicada em `/almoxarifado/devolucoes` — e o **bug de saldo do destino SUCATA foi
> corrigido**. O cabeçalho anterior dizia *"falta vínculo à saída original e devolução com lote"*:
> **isso está entregue**. · **Spec original:** seção 16
> **Etapa 34 (2026-09-16, `746a106..054f727`) — a tabela de devoluções ganhou ANEXOS** (`67f2389`):
> a tela recebeu a **primeira coluna de ações que já teve**, com um clipe por linha abrindo o modal
> **Anexos** (entidade `devolucao`). Como a devolução é **imutável** no servidor (não há PUT nem
> DELETE), anexar comprovante numa devolução antiga é legítimo — e é justamente quando o
> comprovante costuma chegar. Zero linhas de servidor. A frase "plugar aqui é uma linha", que esta
> spec repetia desde a Etapa 32, **estava errada** — ver a correção no item de checklist de fotos.
> **Última atualização:** 2026-12-01 (**Etapa 298** — a lista das entregas com o nome do tipo (*Saída para produção*, não *SAIDA_PRODUCAO*) e a
> fração com vírgula na lista, na dica *"Devolvível nesta entrega"*, no lote, na recusa local e na tabela (D (297) 2); `30923135`, `7d771707`. Continua 🟢.
> Seção no fim.)
> *Antes:* 2026-10-09 (**Etapa 97** — a perna `SUCATA` da devolução fica na régua de hoje (`parDaDevolucao` no 4º argumento do motor, `65dc74b2`): a régua nova das portas avulsas (o livre de caixa) não a recusa depois de a `ENTRADA_DEVOLUCAO` gravar, o que deixaria a devolução pela metade no legado; e os destinos de duas pernas (`QUARENTENA` e `SUCATA`) rodam sob **uma** trava do material (`3810f79a`, Fase 5) — uma separação não cai mais entre a entrada e a segunda perna (**C192**). O plano dizia que a perna podia ficar na régua de hoje porque "o par soma zero" — **estava errado** sem a trava. Range `eb7cd9d8..3fc39310`. Continua 🟢. Ver a seção "Etapa 97" no fim.)
> Antes: 2026-09-16 (Etapa 34 — anexos na tela; antes: 2026-08-12 — Etapa 7
> (Tasks 1, 3, 4, 5, 7) + o conserto de compensação fora do plano)
> Antes: 2026-08-11 — auditoria de cauda: corrigida a descrição da movimentação (anterior à Etapa 6) e registradas as decisões da Etapa 6 que afetam esta feature (isenção de lote, RETRABALHO neutro, SUCATA com justificativa)

## Objetivo

Devoluções (da produção, de projeto, de ferramenta, ao fornecedor, de cliente) sempre vinculadas à
saída original, com avaliação de condição e destino (estoque/inspeção/reparo/sucata).

## ⚠️ A spec estava ERRADA sobre o destino SUCATA — e a afirmação errada escondia um bug de saldo

Até 2026-08-12 esta spec dizia, em "O que já existe":

> *"destino SUCATA emite `SUCATA`"*

**Estava errado**, e não era erro de redação: era a descrição fiel de um comportamento **quebrado**,
escrita como se estivesse certa. O material devolvido para sucata **já tinha saído do estoque na
entrega**; emitir só o `SUCATA` — que é um **tipo de saída** para o motor — descontava de novo um
saldo que nunca voltou. **Devolver para sucata baixava o estoque duas vezes.**

Medido com sonda executada, com controle positivo (2026-08-12):

```
estoque inicial          => 100
saída 10                 => 90
devolução 3 → SUCATA     => 87      ← errado, deveria ser 90
devolução 2 → ESTOQUE    => 89      ← controle positivo: a sonda sabe medir
```

Nenhum teste pegava, e **a leitura do código não mostrava** — só a execução. Esta spec e o guia
tinham a mesma frase, e quem a lesse confirmaria o comportamento errado como intencional. Por isso a
afirmação não foi apagada em silêncio: fica aqui registrada como **errada**, para o próximo não
confiar nela de novo.

**Correção adotada (`29524fc`, commit próprio, antes das features da etapa):** o destino `SUCATA`
emite **`ENTRADA_DEVOLUCAO` seguida de `SUCATA`** — entra e sai. O saldo fecha em 90 e o livro conta
as duas coisas: voltou, e foi sucateada. Descartada a alternativa de **não movimentar nada** no
destino `SUCATA`: o saldo também ficaria certo, mas a sucata sumiria do livro, e a feature 15
(retalhos e sucatas) vai precisar dela lá.

**Efeito em dados já gravados:** a correção **não reprocessa o passado**. Onde já houve devolução
para sucata antes do deploy, o saldo daquele material está **a menos** pela quantidade devolvida. A
consulta que identifica isso está no guia de usuário (`docs/almoxarifado-guia-etapas-e-testes.md`,
seção da Etapa 7). No **banco de desenvolvimento a checagem foi feita: 0 devoluções, nenhum efeito**
— produção precisa da mesma checagem antes do deploy.

## O que já existe

- `devolucoes_material_almoxarifado` (`schema.js`): material, quantidade, motivo, condição, destino,
  origem_os_id, origem_projeto_id — e, **desde a Etapa 7 (`38d2391`, via `safeAlter`)**,
  `movimentacao_saida_id` e `lote_id`.
- `GET/POST /devolucoes` (`extended.js`) via `returnService.js`. O serviço audita a criação
  (`registrarAuditoria`).
- **`GET /devolucoes/saidas-elegiveis?material_id=X`** (`4d5f79f`) — as entregas daquele material
  que uma devolução pode citar: tipos `SAIDA`/`SAIDA_PRODUCAO`/`SAIDA_MONTAGEM`/`SAIDA_ASSISTENCIA`,
  não canceladas, ~~as 30 mais recentes~~ **em páginas de 30 com "carregar mais" (cursor `antes_de`, Etapa 204)** —
  *(esta linha dizia "as 30 mais recentes" e **ficou velha** na 204: sem jeito de ir além das 30, a entrega antiga de material que
  sai todo dia sumia da lista e a pessoa caía na devolução avulsa, sem vínculo nem lote — C465; ver a seção da Etapa 204 no fim)* —, cada uma com data, lote, requisição/OS/projeto, quem retirou,
  `quantidade_devolvida`, `saldo_devolvivel` e as `series` entregues naquela saída. `SUCATA`, `PERDA`
  e `AJUSTE_NEGATIVO` ficam fora **de propósito**: não se devolve o que foi descartado ou corrigido.
  Linha já devolvida por inteiro **volta** na lista com saldo 0 — "já devolvido por inteiro" é
  informação útil, não ruído; a tela a mostra desabilitada.
- **Tela `/almoxarifado/devolucoes`** (`0722bfd`), code-split em `routes/lazyModules.js` como o resto
  do módulo: material → entregas daquele material (ou "devolução avulsa") → quantidade limitada ao
  devolvível → condição sugerindo o destino → motivo/observações → lote herdado em leitura ou
  seletor → checkboxes de série.
- Movimentação conforme o destino, via motor (`returnService.registrarDevolucao`):
  `ESTOQUE`/`QUARENTENA` emitem `ENTRADA_DEVOLUCAO` (quarentena emite também `BLOQUEIO`);
  **`SUCATA` emite `ENTRADA_DEVOLUCAO` e depois `SUCATA`** (ver acima); `RETRABALHO` emite
  `RETRABALHO`, tipo neutro ao saldo. **Todos** os destinos gravam `referencia: DEV-<id>` em cada
  movimentação que emitem (`29524fc`) — antes só `ESTOQUE`/`QUARENTENA` gravavam, e a devolução que
  virava sucata ficava sem nenhum fio ligando o lançamento do livro ao registro da devolução.
  **Correção (2026-08-11):** a spec dizia "tipo `DEVOLUCAO` na movimentação v1/v2" — isso descrevia
  o estado anterior à Etapa 6 e estava desatualizado; `DEVOLUCAO` sobrevive apenas como tipo aceito
  na rota v1 e como filtro do livro.

### A decisão da Etapa 6 que a Etapa 7 REVOGOU

- ~~**Devolução é isenta de `controle_lote`**~~ — **revogado em 2026-08-12 (`38d2391`)**. A isenção
  existia porque **não havia de onde tirar um lote**. Agora há nos dois caminhos: herda da saída
  original quando a devolução cita a entrega, e a tela tem seletor de lote quando é avulsa. A
  devolução passou a declarar `exigeLote: true` **honestamente** — no 4º argumento, nunca no body —
  e **saiu da lista de fluxos internos isentos da spec 10**, que passou de quatro para três. Os dois
  testes de `loteControleObrigatorio.api.test.js` que provavam a isenção mudaram de lado no arquivo.
- **`RETRABALHO` é tipo neutro ao saldo**: registra no livro mas não baixa nem aumenta nada (ramo de
  tipo neutro no `stockService`) — continua verdadeiro.
- **`SUCATA` exige justificativa no motor** (`REGRAS_VINCULO` em `movementRules`); o `returnService`
  envia `justificativa` no destino SUCATA — continua verdadeiro.

### Compensação da devolução recusada (conserto de 2026-08-12, fora do plano da Etapa 7 — `eabd848`, guia em `7fc1b7f`)

`registrarDevolucao` grava a linha de `devolucoes_material_almoxarifado` **antes** de emitir as
movimentações — precisa do `id` para montar `referencia: DEV-<id>`. Como **não há transação neste
módulo** (SQLite; a migração para Postgres é que resolve de vez), qualquer recusa do motor depois
desse `INSERT` deixava a linha gravada: uma devolução registrada que nunca aconteceu.

**Medido por sonda executada (2026-08-12):** material com `controle_lote`, entrada de 20 no lote L1,
saída de 10; devolução **avulsa** de 3 sem informar lote → `400 "O material ORF exige lote nesta
movimentacao"` e `linhas em devolucoes_material_almoxarifado antes: 0 | depois: 1`.

Duas consequências, e a segunda é invisível:

1. `listarDevolucoes` (a tela da Etapa 7) mostrava uma devolução que não existe.
2. Quando a recusada **citava uma saída**, a linha fantasma entrava no `SUM(quantidade)` que
   `validarSaidaOriginal` e o `saldo_devolvivel` de `listarSaidasElegiveis` usam — cada recusa
   **encolhia permanentemente** o quanto ainda podia ser devolvido daquela entrega, sem avisar
   ninguém (medido: saldo devolvível 10 → 7 depois de uma devolução **recusada** de 3).

**Comportamento a partir daqui** — a emissão das movimentações roda dentro de `try/catch`, e o
`catch` pergunta se alguma movimentação chegou ao livro (`COUNT` por `referencia = DEV-<id>`, que é
única por devolução):

| Situação | O que acontece com a linha | Por quê |
|---|---|---|
| **Nenhuma** movimentação gravada | `DELETE` da linha + auditoria `COMPENSACAO`; o erro **original** é re-lançado sem máscara | nada aconteceu no estoque: a linha é ficção e contamina o `saldo_devolvivel` |
| **Alguma** movimentação já gravada (caso do destino `SUCATA`, que emite `ENTRADA_DEVOLUCAO` e só depois `SUCATA`) | a linha **fica**, com auditoria `ESTADO_PARCIAL`; o erro original é re-lançado | apagar seria pior que o bug: a linha passaria a ser o único rastro de um movimento real, e a `ENTRADA_DEVOLUCAO` ficaria com `referencia` apontando para nada |

As pré-validações que a Etapa 7 já tinha (status do lote no destino `SUCATA`; cardinalidade de série)
**continuam** e continuam sendo a primeira linha de defesa — são elas que impedem o par entrada+saída
de ficar meio feito, coisa que compensação nenhuma desfaz. Compensação foi escolhida **em vez de**
mais pré-validação caso a caso porque o buraco é geral: a lista de erros do motor cresce sem o
`returnService` saber.

**Pendência que este conserto deixa aberta:** ninguém é **notificado** do `ESTADO_PARCIAL`. A
auditoria registra, mas não existe alerta nem fila de resolução — descobrir depende de alguém abrir
a auditoria. A resolução é manual: estornar a `ENTRADA_DEVOLUCAO` órfã pela tela de **Movimentações**.
É o cenário mais raro possível (exige o motor recusar a **segunda** perna do destino SUCATA depois
de aceitar a primeira, com as pré-validações passando), mas não é impossível, e fica registrado em
vez de implícito. *(Etapa 97: a régua nova das portas avulsas — o livre de caixa — **não** vale para a segunda perna
(`parDaDevolucao`, `65dc74b2`), justamente para não criar um caminho novo para este `ESTADO_PARCIAL`; e as duas pernas
rodam sob uma trava do material, `3810f79a`. Ver a seção "Etapa 97" no fim.)*

## Checklist

### Backend
- [x] Vincular devolução à **movimentação de saída original** (`movimentacao_saida_id`) — validar quantidade devolvida ≤ entregue — **`38d2391`** (colunas + validação) e **`4d5f79f`** (rota que alimenta a tela). O vínculo é **opcional, mas validado quando informado** (decisão 2 do design): obrigatório foi descartado porque tornaria impossível devolver o que saiu por um caminho sem registro (sobra antiga, material entregue antes do sistema); "continua avulso" foi descartado porque é justamente o buraco que esta spec mais citava. A recusa por quantidade **diz quanto resta** — mensagem sem número obriga o operador a adivinhar
- [x] Devolução **com lote** — **`38d2391`**. Herda o `lote_id` da saída original quando o material tem `controle_lote`; lote informado à mão ganha do herdado; devolução avulsa exige o lote pelo seletor da tela. Resolve o saldo que ficava **preso**: entrava com `lote_id NULL` e a saída seguinte, que exige lote, não achava nenhum
- [x] Devolução com **número de série** — **`9e27bcb`**. Destinos `ESTOQUE`/`QUARENTENA`: o motor reativa a série `ENTREGUE → EM_ESTOQUE` (`seriesService.entradaSeries`). Antes, devolver material serializado voltava o saldo **sem voltar a peça**, quebrando o invariante `COUNT(séries presentes) == quantidade_atual` da Etapa 6b a cada devolução
- [x] Condição → destino: boa → estoque · suspeita → quarentena · danificada → sucata — **`0722bfd`**, entregue **como sugestão na tela**. O backend aceita qualquer combinação **de propósito**: uma regra rígida no motor criaria um caso sem saída (material bom que precisa ir para inspeção por outro motivo). Trocar o destino à mão não é desfeito pela sugestão — quem decide é quem está com a peça na mão. "Suspeita → inspeção (feature 09)" foi implementada como **quarentena** (`ENTRADA_DEVOLUCAO` + `BLOQUEIO`): o físico volta, o disponível não sobe. Ligar isso à fila formal de inspeção da feature 09 continua aberto
- [ ] Tipos de devolução (spec 16): produção, projeto, instalação externa, ferramenta (feature 16), não utilizado, ~~ao fornecedor~~, do fornecedor, de cliente (feature 13), assistência técnica. **Continua aberto** — é uma **coluna a mais** nesta tabela, não tabela nova; conteúdo das features 13/16
      > ⚠️ **"Ao fornecedor" saiu desta lista na Etapa 45, e NÃO como coluna desta tabela.** Ele
      > virou um **tipo de movimento próprio** (`DEVOLUCAO_FORNECEDOR`) disparado pela execução de
      > uma não conformidade, e não passa por `devolucoes_material_almoxarifado`. Fica riscado aqui
      > porque a premissa *"é só uma coluna a mais"* **estava errada para este caso** — e quem
      > confiasse nela acrescentaria a coluna e não teria construído nada do que faltava.
- [x] Fotos da devolução (anexos) — **`67f2389`** (Etapa 34, 2026-09-16). *Era "fora do escopo da Etapa 7, declarado" — deixou de ser.* A tabela de `DevolucoesAlmoxarifado.js` ganhou uma **9ª coluna, de ações** — a primeira coluna de ações que esta tela já teve —, com um botão de clipe por linha (`title` "Anexos e documentos desta devolução") que abre o modal **Anexos** na entidade `devolucao`. O botão **não** é gateado por perfil (RN-03/B68): quem vê a tela vê o clipe; enviar e remover são decididos dentro do bloco, pelo backend. **Anexar em devolução antiga é legítimo e deliberado:** a devolução é imutável no servidor (sem `PUT`, sem `DELETE`), e o comprovante em papel quase sempre chega depois do lançamento
      **Etapa 32 (`e708125..fd71958`): o MECANISMO existe, está testado, e falta SÓ o plug desta
      tela.** A entidade é `devolucao`, já no mapa fechado do serviço.
      A `anexos_documento_almoxarifado` era **órfã** — zero leitor, zero escritor, sem índice —,
      e virou `services/almoxarifado/anexoService.js` (mapa fechado de seis entidades,
      existência do registro-pai verificada, soft delete, auditoria) mais as rotas
      `POST/GET/DELETE /almoxarifado/anexos` e `GET /almoxarifado/anexos/:id/arquivo`, esta com
      **download autenticado** — o arquivo NÃO é servido estaticamente. No client existe o
      componente genérico `client/src/components/almoxarifado/AnexosDocumento.js`.
      **Plugar aqui é uma linha** — `<AnexosDocumento entidade="CHAVE" entidadeId={id} />` — mais
      dois cenários de teste. **Ponto de atenção medido na Etapa 32:** confira QUANDO o `id`
      existe nesta tela. Na inspeção o plug teve de ir para a aba Histórico, porque a linha só
      nasce **depois** da decisão — anexar antes penduraria o arquivo num id inexistente.

      **⚠️ Correção da Etapa 34 (2026-09-16, `746a106..054f727`).** O parágrafo acima dizia que
      **"plugar aqui é uma linha"**; isso **ESTAVA ERRADO**. O certo, medido no design `6ccaf40` e
      confirmado na execução: esta tela **não tinha casa** para o bloco — a devolução não tem
      painel de detalhe nem linha expansível, e a tabela nem coluna de ações tinha —, então foi
      preciso construir antes a casca de modal (`AnexosModal` + `titulo` opcional em
      `AnexosDocumento`, `746a106`), abrir a coluna de ações e pendurar o clipe nela. O mesmo
      valeu para Materiais e para o item da remessa a terceiros; e mesmo nas duas telas que tinham
      painel (requisição e recebimento) o plug não foi uma linha — o bloco precisou sair do
      ternário de `loadingDetalhe` (`c5d9e99`) e, na requisição, de gate por `warehouseMode`
      (`a88d715`, B71). O texto da Etapa 32 fica acima **de propósito** — o mecanismo que ele
      descreve continua exato; errada era só a estimativa do custo do plug.
- [ ] Atualizar custo do projeto (estorno de consumo — feature 22) — **fora do escopo da Etapa 7, declarado**
- [x] Devolução ao fornecedor — **PAGO EM PARTE na Etapa 45** (2026-09-29, `a425559..7f72e39`):
      T1 `a425559` (tipo `DEVOLUCAO_FORNECEDOR` no motor, dedicado, fora da rota genérica),
      T2 `f8ab433` (estado de execução da NC + migração com backfill), T3 `dc629e1`
      (`POST /nao-conformidades/:id/executar` e a fila `?execucao=PENDENTE`), T5 `7c9bd1f`,
      T6 `a5b800c`, T4 `0305acc` (tela), fix-round `7f72e39`.
      ~~fluxo próprio com documento e e-mail — **fora do escopo da Etapa 7, declarado**. Não é
      "a mesma devolução com outro destino": tem documento fiscal e contraparte externa~~
      > **A frase riscada estava CERTA no diagnóstico, e foi ela que decidiu o desenho:** não é a
      > mesma devolução com outro destino, então **não** entrou na tela de Devoluções nem na tabela
      > `devolucoes_material_almoxarifado`. Entrou como **execução de uma decisão de não
      > conformidade**, na feature 09 — quem decide *Devolver* registra a intenção, quem despacha
      > registra a execução, e é a execução que move o estoque.
      >
      > **O que saiu:** a saída de estoque com baixa simultânea do físico e do bloqueado, do lote
      > que entrou naquele recebimento; autor, data e observações da execução; o número da NC em
      > `documento_vinculado` e o motivo *"Devolução ao fornecedor"*; a fila do que falta despachar;
      > o gate de perfil próprio (`executar_encaminhamento`); e o cartão de material reprovado
      > deixando de cobrar o que saiu.
      >
      > **O que NÃO saiu, e é por isso que este item é "em parte":** **(a)** o **documento fiscal**
      > — nota de devolução, CFOP e impostos ficam fora; o número da nota vai no campo de
      > observações; **(b)** o **e-mail ao fornecedor** — nenhum aviso externo sai do sistema (o
      > e-mail interno da reprovação, esse existe desde a Etapa 17); **(c)** material com **número
      > de série**, que continua no caminho de dois passos por **Movimentações**, pela mesma razão
      > declarada no descarte de devolução desta spec; **(d)** o pedido de compra **não** é reaberto
      > e `quantidade_recebida` **não** é reduzida (corte declarado, fixado por teste).
      >
      > **E um furo de operação nasceu com isto:** o documento recusado por série ou por lote não
      > identificável fica **preso** em *Pendente de execução*, porque nada em tela nenhuma cancela,
      > redecide ou reabre um documento já decidido — furo **C64** das novidades, e é a próxima
      > etapa. Quem marcar este item como 100% sem ler isso vai prometer o que não existe.
- [ ] E-mail automático (feature 19) — **fora do escopo da Etapa 7, declarado**

### Frontend
- [x] Tela de devoluções — **`0722bfd`** (`/almoxarifado/devolucoes`, `DevolucoesAlmoxarifado.js`, rota em `routes/lazyModules.js` + `App.js`, item de menu em `Layout.js`). **Começa pelo material**, não pela requisição: pela requisição não se alcança saída manual sem requisição, e `SAIDA_PRODUCAO`/`SAIDA_MONTAGEM`/`SAIDA_ASSISTENCIA` existem exatamente para isso
- [x] Tirar `DEVOLUCAO` do formulário genérico de Movimentações — **`f8a3e34`**. Registrar "Devolução" ali criava uma movimentação **solta** (sem motivo, sem condição, sem destino) e **não criava registro nenhum** em `devolucoes_material_almoxarifado`. Continua na lista completa de tipos (filtro e exibição do livro), senão os lançamentos antigos sumiriam; um hint aponta a tela nova

## Fora de escopo, declarado com o motivo

- **Série no descarte de devolução (decisão 10 do design).** Devolução com série cobre **`ESTOQUE` e
  `QUARENTENA`**. Para sucatear uma peça serializada devolvida, o caminho é de **dois passos**:
  devolver ao **Estoque** e depois registrar a baixa em **Movimentações**, que já tem seletor de
  série. Suportar direto exigiria encadear entrada+saída de série **com compensação no meio**, e
  este módulo não tem transação — uma falha entre as duas pernas deixaria a série num estado que
  ninguém desfaz. Mandar `series` para `SUCATA`/`RETRABALHO` devolve **400 explicando o caminho**,
  em vez de ignorar o campo em silêncio e deixar o operador achando que registrou a peça. A tela não
  oferece os checkboxes nesses destinos e mostra o aviso antes do envio.
  **Não confundir:** a limitação é "não dá para *informar a série* nesses destinos", não "material
  serializado não pode ir para sucata" — **sem** `series`, `SUCATA` continua passando (a entrada
  entra sem série, a saída sai logo depois, saldo líquido zero e o invariante fecha).
- **Trânsito/aprovação/e-mail** — pertencem à feature 11, cortados lá.

## Regras essenciais + testes de API exigidos

| Regra | Teste | Estado |
|-------|-------|--------|
| Devolver mais que o entregue falha, **dizendo quanto resta** | `devolucao acima da quantidade entregue falha` — `devolucaoVinculo.api.test.js` | ✅ `38d2391` |
| Devoluções parciais somam no limite do entregue | `devolucao parcial soma com a anterior no limite do entregue` — mesmo arquivo | ✅ `38d2391` |
| Saída citada tem de existir, não estar cancelada, ser do mesmo material e de tipo devolvível — cada recusa com a **razão específica** | `devolucao sem saida original valida falha` (4 casos) — mesmo arquivo | ✅ `38d2391` |
| Devolução ao estoque restaura saldo e registra no livro com `referencia` | `devolucao boa aumenta saldo com movimentacao vinculada` — mesmo arquivo | ✅ `38d2391` |
| Condição "suspeita" volta ao físico mas **não** ao disponível | `devolucao para quarentena nao aumenta disponivel` — mesmo arquivo | ✅ `38d2391` |
| **Devolução para sucata não baixa o estoque duas vezes** (o bug) | `devolucao para SUCATA nao baixa estoque duas vezes` + `[controle positivo] devolucao para ESTOQUE soma ao saldo` — `devolucaoDestinos.api.test.js` | ✅ `29524fc` |
| Sucata aparece no livro como entrada seguida de saída | `devolucao para SUCATA registra ENTRADA_DEVOLUCAO e SUCATA no livro` — mesmo arquivo | ✅ `29524fc` |
| Todos os destinos gravam `referencia: DEV-<id>` | `todos os destinos gravam referencia DEV-<id> nas movimentacoes que emitem` — mesmo arquivo | ✅ `29524fc` |
| `RETRABALHO` continua neutro ao saldo | `devolucao para RETRABALHO continua neutra ao saldo` — mesmo arquivo | ✅ `29524fc` |
| Devolução herda o lote da saída original | `devolucao herda o lote da saida original` — `devolucaoVinculo.api.test.js` | ✅ `38d2391` |
| Devolução avulsa de material com `controle_lote` exige lote informado | `devolucao avulsa de material com controle de lote exige lote informado` + `devolucao avulsa COM lote informado passa` — mesmo arquivo | ✅ `38d2391` |
| Sucata com lote bloqueado falha **antes** de creditar o estoque (sem estado parcial) | `devolucao para sucata com lote bloqueado falha ANTES de creditar o estoque` — mesmo arquivo | ✅ `38d2391` |
| `saidas-elegiveis` lista as entregas com o devolvível, mantém a zerada e ordena da mais recente | `saidas-elegiveis lista as entregas do material com o saldo devolvivel` + `…mantem a saida ja devolvida por inteiro, com saldo 0` — mesmo arquivo | ✅ `4d5f79f` |
| `saidas-elegiveis` **não** oferece descarte, ajuste, entrada nem saída cancelada | `saidas-elegiveis nao oferece descarte, ajuste, entrada nem saida cancelada` — mesmo arquivo | ✅ `4d5f79f` |
| **As duas pontas usam o mesmo número**: o `saldo_devolvivel` da rota é exatamente o limite que a validação aplica | `[duas pontas] o saldo_devolvivel da rota e exatamente o limite que a validacao aplica` — mesmo arquivo | ✅ `4d5f79f` |
| A leitura identifica a entrega (lote, requisição, OS, projeto, quem retirou) e traz as séries | `saidas-elegiveis identifica a entrega…` + `saidas-elegiveis traz as series entregues naquela saida` — mesmo arquivo | ✅ `4d5f79f` |
| Devolução de material serializado **reativa a série** entregue | `devolucao de material com serie reativa a serie da saida` + `devolucao para quarentena tambem aceita serie` — mesmo arquivo | ✅ `9e27bcb` |
| Devolver ao estoque sem informar a série de material serializado é recusado | `devolucao ao estoque de material com serie sem informar a serie e recusada` — mesmo arquivo | ✅ `9e27bcb` |
| Série em destino de descarte é recusada **ensinando o caminho de dois passos** | `devolucao para sucata de material com serie recusa e explica o caminho` (e o equivalente de RETRABALHO) — mesmo arquivo | ✅ `9e27bcb` |
| Devolução recusada não deixa linha gravada | `[compensacao] devolucao avulsa sem lote recusada nao deixa linha gravada` — mesmo arquivo | ✅ `eabd848` |
| Devolução recusada não encolhe o devolvível da entrega citada | `[compensacao] devolucao vinculada recusada nao encolhe o saldo_devolvivel da entrega` — mesmo arquivo | ✅ `eabd848` |
| Devolução com movimentação já gravada **mantém** a linha (rastro do estoque) | `[compensacao] devolucao com movimentacao JA gravada mantem a linha (rastro do estoque)` — mesmo arquivo | ✅ `eabd848` |
| **Etapa 97** — devolução para sucata no legado (caixa sem reserva > físico) completa com as duas pernas no livro | `[97 I-4] (Fase 2) devolucao para SUCATA no legado (caixa 4 > fisico 2): 201, as duas pernas no livro` — `portasAvulsasCaixa.api.test.js` | ✅ `65dc74b2` |
| **Etapa 97** — a separação não cai entre as duas pernas (SUCATA e QUARENTENA) | `[97 F5-2] devolucao com duas pernas (SUCATA e QUARENTENA) x separacao entre as pernas: a separacao espera a devolucao inteira — 0/5 com caixa + bloqueado > fisico, por destino` — mesmo arquivo | ✅ `3810f79a` |
| **Etapa 97** — a quarentena da devolução (`BLOQUEIO` interno) continua bloqueando, mesmo com caixa | `[97 RN-08] a devolucao para QUARENTENA (BLOQUEIO interno, sem a opcao) continua 201 e bloqueia o devolvido, mesmo com caixa` — mesmo arquivo | ✅ `65dc74b2` |

**Testes de tela** (`DevolucoesAlmoxarifado.test.js`, `0722bfd` — 11 casos): lista com material,
destino e saída de origem; a sugestão condição→destino e o fato de que **ela não trava** a escolha
manual; saída já devolvida por inteiro desabilitada; `max` da quantidade igual ao devolvível;
quantidade acima do devolvível não chega a ser enviada; devolução avulsa não manda
`movimentacao_saida_id`; lote herdado em leitura vs. seletor; checkboxes de série; e o destino Sucata
em material serializado sem checkboxes, explicando o caminho.

## Dependências

- 03 (movimentação) · 09 (inspeção — a ligação da quarentena de devolução com a fila formal continua
  aberta) · 15 (sucata) · 16 (ferramentas) · 22 (custo de projeto) · 13 (devolução de cliente).

## Etapa 97 — a perna SUCATA na régua de hoje e as duas pernas sob uma trava do material (2026-10-09)

Plano: `docs/superpowers/plans/2026-10-09-almoxarifado-etapa97-portas-avulsas-respeitam-a-caixa.md` (`eb7cd9d8`, Fase 2
`4a9cf5c1`). Range `eb7cd9d8..3fc39310`. A régua da caixa (as portas avulsas não levam o material separado na caixa sem
reserva de uma requisição) está na feature 03; aqui, só o que toca a devolução.

**O que estava errado:**
- **Fase 2 (I-4, reproduzido):** com a régua nova aplicada a toda `SUCATA`, no legado (caixa sem reserva maior que o
  físico) a `ENTRADA_DEVOLUCAO` gravava e a perna `SUCATA` recusava — devolução pela metade (`ESTADO_PARCIAL`).
- **Fase 5 (achado 2, igual antes da 97 — 20/20 na base):** cada perna pegava a trava do material sozinha; uma
  separação que caísse entre a entrada e a segunda perna separava o que a entrada acabou de creditar, e a segunda perna o
  levava — `SUCATA`: físico 0 com caixa 4; `QUARENTENA`: bloqueado 4 + caixa 4 sobre físico 4 — e a entrega ficava presa
  em *"Máximo: 0"* (**C192**).

**Entregue:**
- [x] **A perna `SUCATA` na régua de hoje** — `65dc74b2`: `returnService` passa `{ ...opcoes, parDaDevolucao: true }`
  no 4º argumento (nunca do body); o motor a trata como a entrega (régua do `disponivelSql`).
- [x] **As duas pernas sob uma trava do material** — `3810f79a` (B500): os destinos `QUARENTENA` (`ENTRADA_DEVOLUCAO`
  + `BLOQUEIO`) e `SUCATA` (`ENTRADA_DEVOLUCAO` + `SUCATA`) rodam dentro de `trava.naTravaDoMaterial(material_id, …)`; o
  motor ali dentro roda direto (a seção segura o material); a compensação (`catch`) roda fora da trava. `ESTOQUE` e
  `RETRABALHO` (uma perna só): a trava do próprio motor basta.

**Plano que estava errado, dito à vista:** a I-4 da Fase 2 justificava a régua de hoje na perna `SUCATA` com *"o par soma
zero"* — **só vale sem concorrência**: sem nada entre as pernas. Sem a trava, uma separação no meio fazia o par levar a
caixa (achado 2 da Fase 5). O certo é: régua de hoje **e** as duas pernas sob uma trava (`3810f79a`).

**Fica de fora (declarado):** o `BLOQUEIO` interno da quarentena continua sem a guarda do bloqueio avulso (num estado já
inconsistente a devolução quebraria depois da entrada gravada — B496 (i)); o `ESTADO_PARCIAL` continua sem notificação
(pendência da Etapa 7, acima).

**Testes:** `portasAvulsasCaixa.api.test.js` — *"[97 I-4] (Fase 2) devolucao para SUCATA no legado (caixa 4 > fisico 2):
201, as duas pernas no livro"*, *"[97 F5-2] devolucao com duas pernas (SUCATA e QUARENTENA) x separacao entre as
pernas: a separacao espera a devolucao inteira — 0/5 com caixa + bloqueado > fisico, por destino"*, *"[97 RN-08] a
devolucao para QUARENTENA (BLOQUEIO interno, sem a opcao) continua 201 e bloqueia o devolvido, mesmo com caixa"*.
Controle (s11) da T1: a perna `SUCATA` sem a opção → a devolução dá 400 com a entrada gravada. `test:api` 338/338
(4163 ✓). Continua 🟢.

## Etapa 116 — o estorno da saída devolvida e a devolução concorrente (2026-10-16)

**Esta spec dizia 🟢 e escondia uma conta em dobro — fica dito, não apagado.** A devolução recusava a saída já estornada,
mas o estorno não olhava as devoluções: entrada 5 → saída 2 → devolução 2 (5) → estorno da saída → **7**, em qualquer
material. E duas devoluções simultâneas da mesma saída passavam as duas (30/30 rodadas; o "restante" era lido e gravado
separado). Achado medindo, na revisão do plano da Etapa 116.

- [x] **O estorno de Saída com devolução viva é recusado (B756)** — `333f13cd`; a conferência vai no claim do estorno
  (`NOT EXISTS` devolução viva) — `00783173`. "Viva" = sem a sua `ENTRADA_DEVOLUCAO` estornada (`referencia = 'DEV-<id>'`).
- [x] **A devolução com vínculo grava com a condição** (saída não estornada e quantidade ≤ restante, num `INSERT … SELECT …
  WHERE EXISTS`) — `00783173`. Fecha as duas corridas (estorno × devolução, devolução × devolução).
- [ ] **Fora:** o "restante" da devolução continua contando a devolução cuja entrada foi estornada (**C236**, candidata da
  117); a devolução de Saída com séries depois de desligar a série devolve só a quantidade (**B755**).

Continua 🟢 (com a C236 declarada). Testes: `estornoSemSerie.api.test.js` (RN-10), `estornoSemSerieFase5.api.test.js` (R1-a,
R2-c, R2-d, S-D2/D6/D8).

## Etapa 117 — a devolução desfeita pelo livro deixa de contar, nas cinco contas (2026-10-16)

**A seção da Etapa 116 acima dizia: "Viva = sem a sua `ENTRADA_DEVOLUCAO` estornada (`referencia = 'DEV-<id>'`)". Estava
incompleto em dois pontos — fica dito, não apagado:** (1) qualquer `ENTRADA_DEVOLUCAO` com aquela referência contava, e a
Entrada v2 aceita o tipo com referência livre — uma digitada e estornada matava a devolução (o estorno da saída passava: físico
12 com 10); (2) `cancelado = 1` é gravado pelo claim **antes** do efeito e volta a 0 se o estorno falha — nessa janela a
devolução parecia morta (físico 7 para 5). E o item "Fora" da 116 (C236) está resolvido abaixo.

- [x] **A régua "viva" é uma só, em `services/almoxarifado/devolucaoViva.js`** — `00bfee8b`. Viva = a **primeira**
  `ENTRADA_DEVOLUCAO` com a referência `DEV-<id>`, do material da devolução, **não** teve o estorno **concluído**
  (`cancelado = 1` **e** `movimento_estorno_id` gravado). Legada (sem referência) e RETRABALHO (sem entrada) contam sempre.
- [x] **As cinco contas usam a régua (C236)** — `00bfee8b`: `validarSaidaOriginal`, o `INSERT … WHERE EXISTS` de
  `registrarDevolucao`, `listarSaidasElegiveis` (`saldo_devolvivel`), as duas somas de `requisitionService.excluirSemTrava` e o
  estorno da saída (guarda e claim, 116).
- [x] **Com série, o estorno da entrada da devolução que citou a saída devolve as séries a *Entregue* naquela saída** (não
  *Estornada*) — `00bfee8b` (B763). O desfazer devolve o vínculo anterior.
- [x] **A entrada da devolução para SUCATA não se estorna com a perna SUCATA de pé (C237, B760)** — `00bfee8b`; guarda e condição no
  claim, perna = a primeira SUCATA da referência, "de pé" até o estorno dela concluir.
- [x] **(Fase 5) Com a entrega citada, cada série tem de ter saído nela** (Entregue com o vínculo, ou sem vínculo — legado) —
  `0b2d72f5` (B766). Sem isto a B763 ligaria à entrega uma série digitada errada ou de outra saída.
- [x] **(Fase 5) A `ENTRADA_DEVOLUCAO` com a referência `DEV-<n>` só nasce da devolução** (o motor recusa sem a opção
  `daDevolucao`) — `0b2d72f5` (B764). A identidade "a primeira" sozinha era contornável com a entrada digitada antes da devolução.
- [x] **(Fase 5) A entrega de requisição excluída não é devolvível e sai da lista** (validação, `INSERT` condicional e
  `listarSaidasElegiveis`) — `0b2d72f5` (C244, B767; anterior à 117: 5 → 7).
- [x] ~~**Fora:** QUARENTENA — estornar só a entrada deixa o `BLOQUEIO` da devolução de pé (**C239**, **B761**)~~ — **resolvido na Etapa 262**
  (`7d5367ce`, **B1617**: o estorno da entrada recusa enquanto o bloqueio segura peça). Continua fora: a lista de
  devoluções não marca a desfeita (**D (117)**); RETRABALHO não tem entrada para estornar (**D (117)**); **B755** (P.O.).

Continua 🟢. Testes: `devolucaoViva.api.test.js` (27), `devolucaoVivaIntegracao.api.test.js` (3), `devolucaoVivaFase5.api.test.js` (10).

## Etapa 118 (2026-10-16) — a devolução no meio de um estorno de saída

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa118-estorno-que-falha-desfaz-tudo.md` (a etapa é do motor — spec 03).

- [x] **A saída com o estorno em curso (claim gravado, `movimento_estorno_id` ainda nulo) recusa com a literal verdadeira (C240,
  B772)** — `771a4aa1`, texto revisto em `50aeb457`: *"A saída ⟨id⟩ tem um estorno em andamento que ainda não concluiu — nada foi
  gravado. Tente de novo em instantes; se a recusa continuar, o estorno foi interrompido: avise o administrador do almoxarifado."*
  (400). A saída estornada de verdade continua com *"A saída ⟨id⟩ foi cancelada (estornada) — o estorno já devolveu o material"*.
  A jornada (iii) de `devolucaoVivaIntegracao.api.test.js` prendia a literal falsa (declarada na 117) e passou a prender a nova.
- [x] **A devolução avulsa das mesmas séries no meio de um estorno da entrada de uma devolução espera a trava e é recusada**
  (C243; a seção única do estorno, `ad75feda`) — a linha da devolução recusada sai (o desfazer de sempre do `returnService`).
- [ ] **Fora:** o estorno interrompido deixa a recusa de pé até o suporte desmarcar a linha (**C246**, **A66**).

Continua 🟢. Testes: `estornoQueFalhaDesfaz.api.test.js` (RN-07, RN-09), `estornoQueFalhaIntegracao.api.test.js` (i, iv).

## Etapa 119 (2026-10-16) — desfeita a devolução, a série volta à entrada de onde veio

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa119-o-que-ja-valeu-nao-se-perde.md` (a etapa é do motor — spec 03).

**A seção da Etapa 117 acima dizia que, com série, o estorno da entrada da devolução que citou a saída "devolve as séries a
*Entregue* naquela saída" e que "o desfazer devolve o vínculo anterior". Estava incompleto — fica dito, não apagado:** o vínculo
com a **entrada** não voltava; a série ficava presa à entrada da devolução (já estornada), e, estornada a saída, a entrada original
recusava para sempre (C242, declarada na 117).

- [x] **O estorno da entrada da devolução devolve a série também à entrada de onde veio (C242, B776)** — `c098535c`, pela tabela
  `series_entrada_anterior_almoxarifado` (série + entrada que reativou). Vale com duas devoluções encadeadas da mesma peça.
- [x] **(Fase 5) A série que nasceu sem entrada volta a sem entrada** (não fica na entrada da devolução estornada) — `f37cef55`.
- [ ] **Fora:** a série devolvida antes do deploy fica como era (**A67**).

Continua 🟢. Testes: `oQueJaValeuNaoSePerde.api.test.js` (RN-05, RN-05b, RN-06, RN-07, RN-09, RN-11), `oQueJaValeuIntegracao.api.test.js` (ii).

## Etapa 120 (2026-10-16) — o que a etapa NÃO mudou aqui

- [x] ~~**A devolução que cita a saída cujas séries já voltaram por uma Entrada, com a série desligada, ainda credita em dobro**~~ — **resolvido na Etapa 121** (seção abaixo; `b5f43da1`). A razão dada aqui para deixar de fora ("mexe na régua viva comum às cinco contas") não se confirmou: a 121 resolveu **sem** mexer na régua viva, com uma conta própria da devolução.
  (achado na revisão da 120, r1; anterior à etapa) → **C253**. Medido: Entrada 2 (V1, V2) → Saída S → Entrada avulsa V1, V2 →
  desliga → `POST /devolucoes` ESTOQUE de 2 citando S, sem série → 201, físico 4; a lista de saídas elegíveis oferece S com
  `saldo_devolvivel: 2`. Com a série ligada é recusada (a série não saiu nessa saída). Ficou fora porque descontar "o que voltou
  por Entrada" mexe na régua viva comum às cinco contas (`devolucaoViva.js`) e tem um falso negativo medido na Fase 2 (a série
  reativada a partir de *Estornada* não guarda a saída) — candidata da próxima etapa.
- A devolução com a auditoria do motor falhando responde 201 sem marcar `ESTADO_PARCIAL` (C250, `2e05c2ee`; RN-05, RN-05b).

## Etapa 121 (2026-10-16) — o que já voltou por outra entrada não se devolve de novo (C253)

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa121-o-que-ja-voltou-e-a-auditoria-depois-do-ato.md`.

O "restante" de uma saída (as três pontas: `validarSaidaOriginal`, o `INSERT … WHERE EXISTS` e o `saldo_devolvivel` de
`listarSaidasElegiveis`) passa a ser **quantidade − devolvido vivo − séries da saída que voltaram por uma entrada que não é a de
uma devolução que a cita** (`devolucaoViva.seriesQueVoltaramSql`, lendo `series_entrada_anterior_almoxarifado.saida_anterior_id`
da Etapa 120). A régua "viva" (`DEVOLUCAO_VIVA_SQL`) não mudou — as outras quatro contas (estorno da saída, exclusão) já recusam
o mesmo caso por outra via (B779, B780).

- [x] **As três pontas descontam a volta por fora, com a série ligada ou desligada (RN-01..RN-04, RN-07)** — `b5f43da1`. Literal
  nova só com volta por fora: *"Devolução acima do entregue: a saída ⟨S⟩ entregou ⟨q⟩, já foram devolvidos ⟨d⟩, ⟨v⟩ já voltaram
  (já voltou) ao estoque por uma entrada que não cita esta saída e restam ⟨r⟩"*. A lista ganha `quantidade_reentrada`.
- [x] **A tela diz "⟨v⟩ já voltaram ao estoque por outra entrada"** em vez de "já devolvido por inteiro" — `02704ce4`, `91027cbb`,
  `691f034c` (RN-08t).
- [x] **A volta estornada depois continua contando** (o falso negativo da Fase 2 da 120, RN-06; preço declarado, RN-06b) — `b5f43da1`.
- [x] **A devolução sem série e a volta de uma peça somam, de propósito** (RN-04b, B785) — `db5559d4`. A peça que está fora volta
  pela devolução avulsa.
- [x] **(Fase 5, r2) A devolução para Estoque roda as pernas sob a trava do material e relê ali o controle de série e o que já
  voltou** (RN-09..RN-09d, B786) — `c52e5484`. Anterior à etapa: 8/300 com físico 4.
- [x] **(Fase 5) A Auditoria `CRIACAO`, `COMPENSACAO` e `ESTADO_PARCIAL` da devolução não derrubam a resposta** (C252) — `897b1fb6`.
- [ ] **Fora:** voltas anteriores à Etapa 120 (sem `saida_anterior_id`) não são vistas — **A68**, **A69**.

Continua 🟢. Testes: `devolucaoDoQueVoltou.api.test.js` (15), `oQueJaVoltouIntegracao.api.test.js` (i, ii),
`auditoriaDoAtoSucata.api.test.js` (RN-13h, RN-13j, RN-13k), `DevolucoesAlmoxarifado.test.js` (C253).

## Etapa 161 — a data mostrada (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa161-respostas-velhas-e-o-dia-local.md`. Consertos técnicos, sem regra de acesso nova e sem mexer em saldo; o status da feature não muda.

- [x] **Fase 5 (r1, resíduo de antes, C397)** — a data da lista, das opções de saída de origem e dos anexos (o `created_at` da devolução e o da movimentação, `CURRENT_TIMESTAMP`) pelo leitor de instante — era lida como hora local (à noite, o dia de amanhã) — `84353119`.

## Etapa 204 — a Devolução acha as entregas antigas (2026-11-06)

Plano: `docs/superpowers/plans/2026-11-06-almoxarifado-etapa204-devolucao-acha-entregas-antigas.md`. **C465** (a parte da lista) resolvido.

**Correção à vista:** a descrição da rota (`:90` em diante) dizia *"as 30 mais recentes"* — **ficou velha** nesta etapa. A frase do
comentário de `listarSaidasElegiveis` (*"As 30 mais recentes: quem devolve devolve o que saiu ha pouco"*) também, e foi reescrita dizendo
isso. O certo agora: **páginas de 30**, na mesma ordem (`COALESCE(created_at,'') DESC, id DESC`), e `antes_de=<id da última entrega
mostrada>` traz as 30 anteriores. A linha devolvida por inteiro **continua** na lista com saldo 0 (o caminho "filtrar só as com saldo" foi
descartado: não resolve a entrega nunca devolvida, que tem saldo cheio para sempre, e contradiria esta spec).

- [x] **`antes_de` opcional na rota e no serviço, cursor composto (data + id) com `COALESCE`** (RN-204.01 a .03; B1363, B1366) —
  `fb9d257e`. Sem o parâmetro, a resposta é a de antes (os 9 arquivos da API que chamam a rota passaram sem edição).
- [x] **Recusas do cursor, na ordem** `material_id é obrigatório` → `Material não encontrado` → *"antes_de inválido — informe o id da última
  entrega da lista"* → *"Entrega ⟨id⟩ não encontrada neste material"*; cursor estornado continua âncora (RN-204.04; B1365) — `fb9d257e`.
- [x] **A entrega antiga achada na página 2 devolve com o vínculo e herda o lote**, pela rota e pelo serviço (RN-204.05) — `46943500`.
- [x] **Tela: "Carregar entregas mais antigas"**, *"Carregando…"*, *"Não há entregas mais antigas deste material."*, toast *"Erro ao
  carregar entregas mais antigas"*; guarda por geração na troca de material; reabrir depois de devolver começa da página 1 (RN-204.06 a
  .08; B1364) — `280c4d5e`.
- [x] ~~**Fora: busca por número da requisição, OS ou data** — **C477** (B1367).~~ **Feita na Etapa 253** (`f393437b`, `289cea8c`) —
  ver a seção "Etapa 253", no fim.
- [ ] **Fora: a tela não foi clicada no navegador** — só Jest (letra F (204) das novidades).

Continua 🟢. Testes: `devolucaoEntregasAntigas.api.test.js` (7), `DevolucoesAlmoxarifado.test.js` (8 novos, 24 no total).

## Etapa 209 — a quarentena grava o lote (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-07-almoxarifado-etapa209-bloqueio-sabe-o-lote.md`. O checklist completo com hashes está na spec 10
(seção "Etapa 209"). O que toca esta feature:

- [x] **O destino `QUARENTENA` grava o lote no `BLOQUEIO`** — a descrição de `:104` (*"quarentena emite também `BLOQUEIO`"*) continua certa,
  e agora o `BLOQUEIO` leva o mesmo `lote_id` da `ENTRADA_DEVOLUCAO` (o herdado da saída citada ou o informado no corpo, que vence o
  herdado); material sem `controle_lote` que saiu de um lote também (RN-209.02b). As duas pernas continuam sob uma trava do material
  (Etapa 97) — `e10f8c04`.
- [x] **Liberar a peça da quarentena diz o lote** (Inspeções → Desbloquear, campo Lote) e o descarte dela fica no lote — `cc4da040`,
  `b073fb93`, `4bdf0a09`.
- [x] ~~**Fora:** estornar só a `ENTRADA_DEVOLUCAO` da Quarentena continua deixando o `BLOQUEIO` de pé (C239, anterior) — e agora o lote do
  bloqueio pode ficar maior que o saldo do lote (C504).~~ — **resolvido na Etapa 262** (`7d5367ce`; a parte (a) da C504 não acontece mais). Destinos `ESTOQUE`, `SUCATA`, `RETRABALHO`: nada muda.

Continua 🟢. Testes: `bloqueioSabeOLote.api.test.js` (RN-209.01 a .03, .07, .09).

## Etapa 243 — a devolução de peça com série volta ao lote da saída (2026-11-18)

Plano: `docs/superpowers/plans/2026-11-18-almoxarifado-etapa243-devolucao-quarentena-lote-das-series.md` (RN-243.01 a .08).

- [x] **Quarentena e Estoque, lote em branco e sem lote herdado, material com série e sem controle de lote: o lote é o da saída que levou as
  séries** — a linha da devolução, a `ENTRADA_DEVOLUCAO`/`BLOQUEIO` e a série gravam o lote; séries de lotes diferentes → 400; relido dentro
  da trava do material (`reconferirNaTrava`) — `ca5da1d6`, `d3a59a77` (Fase 5).
- [x] **Estorno das pernas volta ao lote** (BLOQUEIO, depois a entrada; a série avulsa fica ESTORNADA no lote) — provado no mesmo teste,
  sem mudança de código no estorno — `ca5da1d6`, `d3a59a77` (Fase 5).
- [ ] **Sucata/Retrabalho com série:** continuam recusados (B1551 — a série não se move na Sucata; aceitar exigiria encadear volta e baixa
  da série sem transação). **Material com controle de lote:** continua "exige lote" (D (243) 2).

**Correção desta spec:** a seção "Etapa 209" acima diz *"Destinos `ESTOQUE`, `SUCATA`, `RETRABALHO`: nada muda"* — continua certa para
a 209; desde a 243 o `ESTOQUE` avulso de peça com série também grava o lote (o da saída). E a "herança de lote" desta spec descrevia só a
saída **citada**: a devolução **avulsa** sem lote de material sem controle de lote **gravava "sem lote" e apagava o lote da série** (medido na
Fase 0 da 243) — não estava escrito em lugar nenhum.

Continua 🟢. Teste: `devolucaoLoteDasSeries.api.test.js` (19).

## Etapa 253 — a busca da entrega (2026-11-20)

Plano: `docs/superpowers/plans/2026-11-20-almoxarifado-etapa253-busca-de-entrega-e-ajuste-com-lote.md` (item 13 da estimativa de 18/11; C477).

- [x] **`GET /devolucoes/saidas-elegiveis` aceita `busca`** (opcional, aditivo): data *DD/MM/AAAA* ou *AAAA-MM-DD* = o dia no fuso do
  negócio (`DATE(created_at, diaLocal.modificadorDoFuso())`, a régua dos relatórios); outro texto = o número da requisição contém (LIKE com
  escape, `%` e `_` literais) **ou** a OS como a tela a mostra (*OS 12*, *12*); a mesma ordem, a página de 30 e o cursor `antes_de` dentro do
  filtro; sem busca, byte a byte a de antes (RN-253.01 a .04) — `f393437b`.
- [x] **Recusas** *"Busca muito longa — use até 60 caracteres"* e *"Data inválida na busca: ⟨texto⟩ — use DD/MM/AAAA"*, julgadas antes do
  cursor (RN-253.05) — `f393437b`. A `busca` repetida na query vira o texto "a,b" (como o `antes_de`; RN-253.05 b, declarado).
- [x] **Tela: campo Buscar entrega + Buscar (e Enter) + Limpar**; buscar limpa a entrega escolhida; o "Carregar entregas mais antigas" segue a
  busca; *"Nenhuma entrega deste material para ⟨texto⟩."*; trocar de material limpa; recusa vira toast e a lista fica (RN-253.06) —
  `f393437b`.
- [x] **O rótulo da entrega mostra a OS também quando há requisição** (*"REQ-x · OS 12"*; Fase 2, achado 8) — `289cea8c`.
- [ ] **Fora: buscar pelo número da OS do cadastro de OS** (`numero_os`) — a tela mostra o número interno da OS (*OS 12*), e a busca casa o
  que a tela mostra (**B1586**).
- [ ] **Fora: a tela não foi clicada no navegador** — só Jest (letra F (253) das novidades).

Continua 🟢. Testes: `devolucaoBuscaEntrega.api.test.js` (9), `DevolucoesAlmoxarifado.test.js` (+7, 31 no total).

## Etapa 262 — o estorno da entrada da devolução: quarentena e requisição excluída (2026-11-24)

Plano: `docs/superpowers/plans/2026-11-24-almoxarifado-etapa262-estorno-da-devolucao-quarentena-e-requisicao-excluida.md` (itens 6 e 7 da
estimativa de 23/11; C239, C552).

- [x] **RN-262.01 (C552, B1618):** o estorno da `ENTRADA_DEVOLUCAO` de uma devolução que cita a saída de uma requisição **excluída**
  (`ativo = 0`) é recusado, em todos os destinos, antes das guardas de série e da Sucata — `7d5367ce`.
- [x] **RN-262.02 (C239, B1617, revê a B761):** a da Quarentena recusa enquanto a perna `BLOQUEIO` (a primeira com a referência, id maior que
  a entrada) alcança alguma quantidade — inteira, liberada em parte (*"Desbloqueie ⟨N⟩"*), ou com o estorno dela em andamento; liberada toda,
  passa — `7d5367ce`. Sem lote, a régua não conta a reprovação da inspeção (Fase 2, achado 2).
- [x] **RN-262.04:** as duas de novo dentro da seção da trava do material (a exclusão e o estorno do Desbloquear no meio) — `7d5367ce`.
- [x] **Fase 5** — `182e3790`: a conta do bloqueio vai da perna em diante (uma liberação de NC anterior zerava a régua) e o claim provisório de outro estorno conta do jeito que mais bloqueia; ver o plano.
- [ ] **Fora:** o bloqueio feito à mão sem lote se confunde com o da devolução (B1617, D (262) 1); os estornos já feitos não mudam (D (262) 4).

**Esta spec dizia (seções da 117 e da 209) que estornar só a entrada da Quarentena "deixa o `BLOQUEIO` de pé" como comportamento aceito
(B761) — deixou de valer na 262.** A B761 está revista pela B1617.

Continua 🟢. Testes: `estornoEntradaDevolucaoQuarentenaExcluida.api.test.js` (18: 16 no `7d5367ce` + 2 da Fase 5); `devolucaoViva` [R6] e `bloqueioSabeOLote`
[RN-217.05] passaram a provar a recusa.

## Etapa 271 — a devolução depois de uma exclusão interrompida (2026-11-27)

Plano: `docs/superpowers/plans/2026-11-27-almoxarifado-etapa271-devolucao-depois-de-exclusao-interrompida.md` (item 22 da estimativa de
23/11; C553, declarado na 259).

- [x] **RN-271.01:** a validação desconta o que uma exclusão da requisição interrompida já devolveu da saída citada; a recusa ganha o trecho
  *", N já voltou/voltaram ao estoque pela exclusão interrompida da requisição"* só quando há o que contar (B1647) — `ae64f9a5`.
- [x] **RN-271.02:** devolver o que falta passa e a nova exclusão não credita mais nada (B1609 intacta) — `ae64f9a5`.
- [x] **RN-271.03:** `GET /devolucoes/saidas-elegiveis` ganha `quantidade_exclusao` e desconta do `saldo_devolvivel`; a tela diz a frase no
  rótulo da entrega — `ae64f9a5`, `6c1c9021`.
- [x] **RN-271.04:** várias entregas: o que a exclusão devolveu é repartido na ordem da exclusão (saídas por id, cada uma pelo líquido) —
  `ae64f9a5`. Dois materiais: cada um o seu (Fase 2, achado 5).
- [x] **RN-271.05:** com série não conta em dobro — a ENTRADA da exclusão que trouxe série e a saída com série ficam fora (as séries já contam
  em `seriesQueVoltaramSql`; Fase 2, achado 2) — `ae64f9a5`.
- [x] **RN-271.06:** a mesma conta no `INSERT … WHERE EXISTS` e na reconferência dentro da trava, esta sem a própria linha no líquido — `ae64f9a5`.
- [x] **Fase 5:** a conta responde 0 logo sem ENTRADA da exclusão (o caso de sempre) e o índice `idx_mov_almox_requisicao_material` — a lista de 30 com 20 mil movimentos de 250 ms para 3 ms — `4a9e4feb`.
- [ ] **Fora:** com várias entregas, a entrada de uma devolução estornada pelo livro depois da exclusão interrompida desloca a repartição
  (**D (271)** 1, **B1646** — o conserto exato é gravar a saída na ENTRADA da exclusão, descartado nesta etapa).

**A régua "do que já voltou de uma saída" tinha duas peças (a devolução viva e as séries que voltaram por outra entrada); a cabeça de
`devolucaoViva.js` dizia "uma régua só para as cinco contas" sem contar a ENTRADA da exclusão interrompida — ganhou a terceira peça.** A
exclusão e o estorno da saída pelo livro **não** a usam (a exclusão já pula o que entrou; o estorno da saída de requisição é recusado).

Continua 🟢. Testes: `devolucaoDepoisDeExclusaoInterrompida.api.test.js` (10; 7 de 8 vermelhos no código de antes), `DevolucoesAlmoxarifado.test.js`
(+1, 32 no total); `devolucaoEntregasAntigas` (a lista de campos ganhou `quantidade_exclusao`).

## Etapa 298 — o nome do tipo e a vírgula na tela Devoluções (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa298-virgula-no-extrato-e-nas-devolucoes.md` (B1702). Só tela; nenhuma regra muda.

- [x] **RN-298.03** — a opção da entrega: o tipo pelo `tipoDoMovimento` (*Saída*, *Saída para produção*; desconhecido como gravado) e os números pelo
  `numeroPtBr` (*"2,5 un"*, *"devolvível 1,5"*, *"devolvido 0,5"*, *"0,5 já voltou…"*, a da exclusão igual); a tabela, coluna **Qtd** — `30923135`.
- [x] **Fase 5** — a dica *"Devolvível nesta entrega: 1,5 KG"*, o lote *"L-1 — saldo 2,5"* e a recusa local *"Esta entrega ainda aceita 1,5 de
  devolução"*, que ficaram com o ponto no mesmo modal — `7d771707`. O `max` do campo de quantidade continua *"1.5"* (atributo do campo numérico).
- As comparações (`saldo_devolvivel > 0`, *voltou*/*voltaram*, o limite) continuam no número cru; a busca das entregas é do servidor e não lê o texto.

Continua 🟢. Testes: `ExtratoEDevolucoesVirgula.test.js` (3 de Devoluções); `DevolucoesAlmoxarifado.test.js` sem mudança (inteiros).

## Etapa 301 — a vírgula na devolução acima do entregue (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa301-virgula-na-entrega-inspecao-devolucao-e-recebimento.md` (B1705). Só texto; o número da saída não passa pela função.

- [x] **RN-301.06** — *"Devolução acima do entregue: a saída ⟨n⟩ entregou 0,3, já foram devolvidos 0,1 e restam 0,2"*, com os trechos do que voltou por fora e pela exclusão — `9e3aa3f7`. Os trechos *"⟨n⟩ já voltaram …"* sem teste com fração (conferidos pela leitura).

Testes: `quantidadeArredondadaServicos.api.test.js`.

## Etapa 302 — a vírgula na devolução com série (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa302-virgula-no-resto-das-mensagens.md` (B1706). Só texto.

- [x] **RN-302.02** — *"Material com controle de série: informe 1,5 número(s) de série para 1,5 unidade(s) devolvida(s) — recebidos 1"* — `88ad6783` (achado da revisão final: a varredura a tinha posto entre as contagens inteiras, **e estava errado** — a devolução não recusa a fração antes). O e-mail da devolução (*"Quantidade: 0,5"*) — `858b12a0`.

Teste: `virgulaNoRestoDasMensagens.api.test.js` (pela rota). O e-mail sem teste com fração.
