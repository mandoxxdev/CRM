# 09 — Inspeção e Qualidade

> **+ Etapa 302 (2026-12-01, `858b12a0`; B1706): as recusas da não conformidade que sobravam (*"O lote L1 tem 0,5 UN em estoque, menos que o reprovado (1,5)"*, *"há 0,5 UN bloqueado(s), a reprovação foi de 1,5"*) e a mensagem do efeito (*"1,5 liberado(s) do bloqueio"*) com vírgula (D (301) 2).** Continua 🟢.

> **+ Etapa 377 (2026-12-21, Almoxarifado 1):** plano `docs/superpowers/plans/2026-12-21-almoxarifado-etapa377-buscas-rascunho-acabamento.md`;
> novidades, seção "Etapa 377".
> - [x] o histórico de inspeções filtra pelo fornecedor da nota e pelo período, no servidor (B1864) — `f49872fc`

> **+ Etapa 301 (2026-12-01, `9e3aa3f7`; B1705): *"Informe o lote: só 0,5 UN bloqueado(s) sem lote — o resto está em lote (L1: 1,5)"*, as frases da não conformidade que o repetem e *"Aprovado + reprovado (0,3) …"* com vírgula (D (300) 1)** — seção "Etapa 301" no fim. Continua 🟢.

> **+ Etapa 299 (2026-12-01, `064a7977`): a fração com vírgula na fila, no modal de decisão, nos lotes bloqueados do desbloqueio, na recusa local do fechamento e no histórico (D (298) 1; B1703)** — seção "Etapa 299" no fim. O status não muda.

> **Status:** 🟢 — **desde a Etapa 45 (2026-09-29)**, com os quatro itens de "O que falta para 🟢" pagos (1 e 2 nas Etapas 43/44, 3 na 32, 4 na 45). O verde vale para o CHECKLIST; duas pendências antigas e um furo novo de operação continuam nomeados abaixo e **não** entram na conta, como nunca entraram. Histórico: quarentena e decisão de inspeção reais desde a Etapa 5; **o perfil QUALIDADE
> existe desde a Etapa 24** (`a81e51a`) e alcança as quatro rotas de `inspecionar`, com a ressalva
> de que bloqueio/desbloqueio **avulso** usa `ajustar_estoque` e ficou fora de propósito (**B56**);
> **o plano de inspeção com medidas existe desde a Etapa 27** (`063f3ce..cdb64a6`) — plano por
> material, régua da tolerância, medidas gravadas com instrumento e `divergencia_dimensional`
> **derivada** — e **desde a Etapa 29 tem TELA** (`d0a9f7c..75f183f`): o formulário de decisão
> ganhou os campos de medida com a faixa e o instrumento, a caixa *Divergência dimensional* virou
> somente leitura quando há medidas, e nasceu a aba **Histórico** com as inspeções decididas e suas
> medidas congeladas.
> **A frase "mas SEM TELA: o formulário de decisão continua com a caixa manual, e as medidas
> nascem sem leitor", que este cabeçalho trouxe entre 2026-08-29 e 2026-08-30, DEIXOU DE VALER** —
> ficava certa quando escrita e está corrigida aqui em vez de apagada em silêncio.
> **E desde a Etapa 32 (`e708125..fd71958`) a inspeção tem ANEXOS** — certificado, relatório
> dimensional e fotos ficam presos à inspeção, na linha expandida da aba Histórico, com **download
> autenticado** (o arquivo não é público, ao contrário de tudo que o módulo guardava até aqui) e
> **cada download registrado na trilha**. A tabela `anexos_documento_almoxarifado` existia órfã
> desde a Etapa 0 e era esperada por seis features ao mesmo tempo; esta etapa lhe deu dono.
> **Desde a Etapa 34 (2026-09-16, `746a106..054f727`) a inspeção deixou de ser a única tela com o
> bloco:** o mesmo `AnexosDocumento` está nas outras **cinco** telas consumidoras — materiais,
> requisição, recebimento, devolução e item de remessa a terceiros —, fechando as seis chaves do
> mapa do servidor (há teste de integração cruzando as seis chaves do client com `ENTIDADES_ANEXO`,
> `656467c`/`054f727`). O corte da Etapa 32 — **"só a inspeção tem botão"** — **deixou de valer**:
> estava certo quando escrito, e está corrigido aqui em vez de apagado em silêncio. Nada do
> comportamento desta feature mudou na 34 (zero linhas de servidor, zero na tela de inspeção).
> **Etapa 43 (2026-09-28, `4e11793..`) — a NÃO CONFORMIDADE FORMAL NUMERADA existe**, e com ela
> duas correções desta feature. (a) O item 1 de "O que falta para 🟢" está **pago**: a reprovação
> da inspeção abre sozinha um documento `NC-…` na tabela `nao_conformidades_almoxarifado`, única
> para recebimento e inspeção, com decisão, autor, justificativa, trilha, anexos, alerta de
> documento parado e tela própria. (b) **`divergencia_quantidade` DEIXOU DE SER UM CHECKBOX.**
> Esta spec listava a coluna em "O que já existe" sem dizer que ela era **auto-declarada** — e
> ela era: `decidirInspecao` gravava `data.divergencia_quantidade ? 1 : 0` do payload, enquanto
> `conforme` e `divergencia_dimensional` ao lado eram **derivados**. Era a mesma classe de
> defeito do `reserva_id` da feature 07 (coluna que a spec descreve como fato e é só uma
> marcação). **A partir da 43 ela é DERIVADA** do item pela régua de `divergencia.js`, o payload
> é ignorado, o valor derivado volta na resposta e a caixa da tela ficou somente leitura — como
> a Etapa 29 fez com a dimensional. **Isto fica dito, e não apagado**, porque quem leu esta spec
> antes de 2026-09-28 pode ter escrito código confiando naquele booleano.
> **Etapa 44 (2026-09-28, `ff02188..db94225`) — A QUALIDADE EXECUTA A PRÓPRIA DECISÃO.** Decidir
> `ACEITAR` ou `ACEITAR_SOB_DESVIO` numa NC de inspeção **libera** a quantidade reprovada, por
> `DESBLOQUEIO` no motor, com o número da NC no livro. **Sem ação de perfil nova** — e isso
> **contraria o que este cabeçalho prescrevia**: a frase *"o caminho limpo é uma ação própria
> `bloquear_qualidade`"* continua valendo para os **botões avulsos** (**B56**), e **deixou de
> valer** como conserto do furo C57; ver a correção no item do checklist e em **B173**.
> Duas guardas que a revisão do plano exigiu: só NC **automática** libera (**RN-09**) e a migração
> faz **backfill** de `liberacao_nc_em` nas inspeções existentes (**RN-03**) — sem as duas,
> `abrirNaoConformidadeManual` viraria um desbloqueio sem `ajustar_estoque` contra qualquer
> inspeção da história.
> **Etapa 45 (2026-09-29, `a425559..7f72e39`) — O ENCAMINHAMENTO GANHA STATUS, e esta feature fecha
> em 🟢.** Decidir *Devolver ao fornecedor* virou **intenção registrada**; quem despacha o material
> registra a **execução**, num segundo gesto com autor, data, observações e gate de perfil próprio
> (`executar_encaminhamento` — ADMINISTRADOR, QUALIDADE e COMPRAS; o ALMOXARIFE **não**). É **esse**
> registro que move o estoque: saída `DEVOLUCAO_FORNECEDOR` da quantidade reprovada, do lote certo,
> com o número da NC em `documento_vinculado` e o motivo *"Devolução ao fornecedor"*. A trava de
> idempotência mora na **INSPEÇÃO** (`devolucao_fornecedor_em`), como esta spec já prescrevia — não
> no documento. E o cartão *Material reprovado* passou a medir **material que saiu**
> (`i.devolucao_fornecedor_em IS NULL`), não providência registrada.
> **A concessão ao COMPRAS é condicionada a UMA regra**, e ela precisa ser revista junto se algum
> dia a regra cair: o Compras tem `registrar_nao_conformidade` e **não** tem
> `decidir_nao_conformidade` (B169 da Etapa 43); só documento **aberto pela reprovação da inspeção**
> devolve material, então abrir à mão + executar não é meia porta para apagar estoque. Ver **B176**.
> **A revisão adversarial (3 lentes, 20 achados, 1 CRITICAL) achou um defeito que era desta feature
> e da anterior:** duas comparações de `REAL` sem `EPSILON_DIVERGENCIA` — a de cá fazia a devolução
> responder *"o material já havia saído do bloqueio"* com o material acabando de ser despachado, e a
> **irmã da Etapa 44** fazia a aceitação fechar o documento **sem liberar nada** (o C57 renascendo
> por arredondamento dentro da etapa escrita para fechá-lo). Corrigidas as duas em `7f72e39`, mais a
> tolerância pareada no claim do motor.
> **Etapa 46 (2026-09-30, `a625fb7..5a975a0`) — O DOCUMENTO DECIDIDO DEIXA DE SER UM BECO.** A 45
> criou uma situação sem saída, e ela foi achada por **dois revisores independentes** na Fase 5
> dela (furo **C64**): a execução recusa `controle_serie` e lote não identificável com **400 fatal**
> — corretamente —, e o documento ficava `DECIDIDA` + `execucao_estado = 'PENDENTE'` para sempre,
> porque `decidir` dá 409 em NC decidida e o único cancelamento que existia era automático, só para
> NC de quantidade `aberto_automaticamente`, com `WHERE status = 'ABERTA'`.
> **Entregue:** ação nova `cancelar_nao_conformidade` (ADMINISTRADOR + QUALIDADE; **COMPRAS fora**,
> porque ele executa e é quem a fila cobra — B182), rota
> `POST /nao-conformidades/:id/cancelar` com motivo de **no mínimo 5 caracteres** (régua de
> `PUT /conferencias/:id/cancelar`), duas colunas por `safeAlter` (`cancelado_por_id`,
> `cancelado_por_nome`, completando o quarteto que `conferencias_almoxarifado` já tinha), botão e
> modal na tela, e a **15ª entrada** do registro de alertas
> (`NAO_CONFORMIDADE_EXECUCAO_PENDENTE`, janela por `decidido_em`).
> **A DECISÃO É PRESERVADA** — `decisao`, `justificativa`, `decidido_por_*`, `decidido_em` e até
> `execucao_estado` ficam intactos. O que o cancelamento encerra é a **cobrança**; quem exclui a
> cancelada da fila é o `status`.
> **`cancelado_por_id` é ESTRUTURAL, não adorno de auditoria:** ele discrimina os dois significados
> de `CANCELADA` (o automático, em que o fato sumiu, e o humano, em que o fato continua de pé), e
> **três** consumidores dependem dele — `getUltimaEncerrada`, o carimbo de `fato_superado_em` e a
> exclusão do cartão D6. A condição virou **uma constante** (`SQL_ENCERRADA`) porque as pontas têm
> de andar juntas.
> **⚠️ A RN-01 do desenho — cancelar NC `ABERTA` — FOI CORTADA no fix-round**, e a correção fica à
> vista: ela silenciava divergência **VIVA** (documento morto sem decisão, item fora do cartão D6,
> gancho não reabrindo, e **não existe tela de abertura manual**). Duas lentes mediram isso por
> sonda, independentemente. Hoje cancelar exige `DECIDIDA` + `PENDENTE`, e `ABERTA` recusa com a
> literal que **ensina** o caminho. **B181.**
> **E o CRITICAL da Fase 5 não era desta etapa:** o carimbo de `fato_superado_em` vivia num ramo só
> alcançável quando **não** havia NC `ABERTA`, então o "silêncio completo" que a Etapa 43 fechou
> continuava aberto — reproduzido também **sem** cancelamento nenhum, com a NC encerrada por
> decisão. Corrigido aqui, com o cenário que o cobre; o que existia passava verde porque usava um
> documento só.
> **A feature continua 🟢** — esta etapa não paga item de checklist, ela **fecha um beco** que a
> anterior criou. O que sobra declarado: cancelar **não solta material** (furo **C67**), e a corrida
> `cancelar × executar` não tem teste (**G74**).
> **Faltam para 🟢: ZERO.** Os quatro itens da lista morreram — 1 e 2 na 43/44, 3 na 32, **4 nesta
> etapa**.
> **O que NÃO fecha com o 🟢, e não é checklist:** as duas pendências antigas (reprovar por lote;
> material reprovado sem vínculo ao recebimento de origem) e **um furo novo de operação** — o
> documento recusado por série ou por lote não identificável fica **preso** em *Pendente de execução*
> e nada em tela nenhuma o destrava (furo **C64** das novidades, e é a próxima etapa).
> ~~**Faltam para 🟢: agora UM** (eram dois) — **encaminhamento com status**.~~ *(valeu por um dia.)*
> ~~**Faltam para 🟢: agora DOIS** (eram três) — **liberação sob desvio autorizado**, que mudou de
> natureza (a decisão existe e é imutável; o que falta é a QUALIDADE **conseguir executá-la**,
> ver o item 2 abaixo) e **encaminhamento com status**.~~ *(valeu por um dia; a 44 pagou o
> primeiro.)* As duas pendências antigas desta spec
> (reprovar por lote, e material reprovado sem vínculo ao recebimento de origem) continuam fora
> da conta, como sempre estiveram: são pendências, não checklist. *Este cabeçalho listava também
> "cadastro do plano pela tela" (pago na Etapa 30) e "anexos" (pago na 32) — os dois saíram.* ·
> **Spec original:** seção 9
> **Etapa 69 (2026-10-01, `99bbce4`, `db8fa69`, `419b5a7`, `ff4d8e9`, `b3c75e5`, `7c0676c` + fix-round
> `c517248`/`827d655`) — A DECISÃO `SUCATEAR` PASSA A EXECUTAR.** A NC automática de inspeção decidida *Sucatear*
> ganhou *Solicitar sucateamento*: o sucateamento nasce ligado ao documento, com material, quantidade reprovada e lote da
> inspeção, passa pelas duas assinaturas da feature 15 e a segunda baixa a `SUCATA` **do bloqueado**, carimba a inspeção
> (`sucateamento_em`, irmão de `liberacao_nc_em` e `devolucao_fornecedor_em`) e registra a execução da NC. O
> `/executar` de `SUCATEAR` **deixou de registrar "sem mover" calado**: recusa ensinando quando o sucateamento é
> possível, e só registra sem baixa com `motivo_sem_baixa` explícito (lote fora de ATIVO, lote sem o reprovado, material
> de cliente) ou quando é impossível por saldo. As **três** portas sobre o mesmo bloqueado (liberar — 44, devolver — 45,
> sucatear — 69) olham os três carimbos — **reabertura declarada** das Etapas 44 e 45 (**B300**). **A feature continua
> 🟢**; o corte **B174** da Etapa 44 fica pago para o `SUCATEAR` (ver a correção no item do checklist). Continua fora:
> material de cliente pela tela (só API), sucatear parte da reprovada, série — e o sucateamento **comum** da feature 15,
> que na reprovação parcial baixa material bom (**C96** das novidades, decisão **B307**).
> **Etapa 75 (2026-10-02, `1b2a6959`, `f149977b`, `c4d9212c`, `c8c089cb`, `82b7fd75` + Fase 5 `655d75b8`/`936179b2`/
> `18405a2e`) — O QUE A INSPEÇÃO LIBERA FICA COM QUEM ESPERAVA.** A decisão da inspeção (`decidirInspecao`), depois da
> NC automática e antes do `return`, reserva a **parte aprovada** para as requisições que esperavam o material, na ordem
> da fila de separação; a decisão da NC (`decidirNaoConformidade`) faz o mesmo quando o efeito é `LIBERADA` (`ACEITAR`/
> `ACEITAR_SOB_DESVIO`). Teto = o que a decisão liberou, limitado ao disponível; a reserva leva o `recebimento_id` da nota;
> o dono é quem decidiu (a QUALIDADE reserva pelo sistema); best-effort — a decisão nunca cai e as **respostas não
> mudaram**; o solicitante é avisado (feature 19). Isso fecha o "Fica de fora" da Etapa 74 sobre a inspeção (o **C126**
> das novidades). Fica fora: o **desbloqueio avulso** e o estorno de bloqueio avulso não reservam (**B383**); a aprovação
> no mesmo instante da decisão inverte a fila (**C131**). Detalhe na spec 07. **A feature continua 🟢.**
> **Etapa 91 (2026-10-08, `e472f26c` + trava `8a72c801`, integração `22e79982`, Fase 5 `14cf6df7`) — A DECISÃO DA INSPEÇÃO E A NC QUE ACEITA SEGURAM A TRAVA DO MATERIAL ATÉ A DISTRIBUIÇÃO.** `decidirInspecao` pega `travaPorMaterial.comLockDoMaterial(item.material_id)` do claim do item até a distribuição (o `DECISAO_INSPECAO` do motor, o `INSERT` da inspeção, as medidas, o alerta de reprovado, a abertura da NC e `aposLiberacaoSemFalhar(..., { sobTrava, pendencia })`); `decidirNaoConformidade`, quando o efeito previsto é `LIBERAVEL`, pega a trava do material da inspeção do claim da NC até a distribuição (só ali o material é conhecido). Validações e medidas resolvidas antes, fora; o recálculo da 76 e o aviso da 75 rodam **depois** de soltar (`concluirPendencia` no `finally` de fora — B423). Como as três aprovações pegam a mesma trava (feature 04), um `/aprovar` no meio espera, e quem esperava fica com o liberado (**C131 resolvida**, B419). O teto da liberação passou a ser lido **sob** a trava. Respostas inalteradas. O alerta de estoque mínimo, que rodava dentro da seção esperando o SMTP, passou a rodar depois de soltar (F3, B429). ⚠️ **Esta spec dizia, no parágrafo da Etapa 75 acima, que a C131 ficava fora sem dizer por quê; a letra D (75) das novidades a dava como "fica para a migração de banco" — estava errado:** a inversão é entre comandos (o movimento do motor, depois a distribuição) e o Postgres exigiria a mesma reestruturação (B421); o certo é a trava em volta do movimento **e** das aprovações, feita aqui. **Fica de fora:** a saída avulsa, a reserva manual e a separação **dentro** da seção não pegam a trava (D (91)); mais de um processo (**C132**). **A feature continua 🟢.**
> **Última atualização:** 2026-10-09 (**Etapa 98 — o C190 visto da qualidade**: bloquear o reservado já separado continua aceito (a guarda do bloqueio **não mudou** — a qualidade continua podendo reter material reservado), mas a entrega deixa de mentir: a fila e o detalhe mostram 0 a entregar e a recusa diz o bloqueio e a saída (E190 — *"… (1 PC bloqueados): nada dele sai pela entrega até liberar da reserva desta requisição o que está retido, ou desbloquear"*). `55bc2165`, `cc130a86`; ver a seção "Etapa 98" no fim. Continua 🟢.) Antes: 2026-10-09 (**Etapa 97 — o bloqueio avulso ganha guarda**: `POST /materiais/:id/bloquear` passa a recusar o que passa do físico não retido menos a caixa sem reserva das requisições — bloqueável = físico − bloqueado − em inspeção − em terceiros − caixa, **sem contar o reservado** (a qualidade continua podendo reter material reservado); recusa 400 *"Saldo disponível insuficiente para bloquear: ⟨n⟩ ⟨un⟩"* (M4, nova) + o sufixo da caixa. Antes bloqueava 10 com físico 4. O `BLOQUEIO` interno da devolução para quarentena não muda. Declarado: **C190**. `65dc74b2`, `9dbf11c0`; range `eb7cd9d8..3fc39310`; ver a seção "Etapa 97" no fim; **a feature continua 🟢**). Antes: 2026-10-08 (**Etapa 91 — a inspeção e a NC que aceita seguram a trava do material até a distribuição; a feature continua 🟢**). Antes: 2026-10-02 (**Etapa 75 — a inspeção e a NC que liberam reservam para quem esperava; a
> feature continua 🟢**). Antes: 2026-10-01 (**Etapa 69 — a decisão Sucatear executa pelo sucateamento; a feature continua
> 🟢**). Antes: 2026-09-30 (**Etapa 46 — o documento decidido deixa de ser um beco; a feature CONTINUA 🟢, e a etapa não paga item de checklist: ela fecha o furo C64 que a 45 criou**. Antes: 2026-09-29 (**Etapa 45 — o encaminhamento ganha status; a feature vira 🟢**). Antes: 2026-09-28 (Etapas 43 e 44 — a NC numerada e a liberação pela decisão; as duas escreveram no cabeçalho e na seção "O que falta para 🟢" e a **43 esqueceu de marcar o checklist**, corrigido aqui). Antes: 2026-09-02 (**Etapa 32 — anexos**; antes: 2026-08-31 (**Etapa 30, `af7adea..7982f18`: o cadastro do plano ganha
> tela** — o item 5 de "O que falta para 🟢", criado no fechamento da 29, está **pago**. Com ele
> **não falta mais tela nenhuma** no ciclo dimensional: cadastrar plano, medir na inspeção e reler
> as medidas são todos cliques. A feature **continua 🟡**, e os quatro itens restantes são **fluxo
> de negócio**, não UI. Nenhuma linha de backend mudou nesta etapa.)
> Antes: 2026-08-30 (**Etapa 29, `d0a9f7c..75f183f`: os DOIS itens desmarcados do
> checklist de frontend saem** — form de inspeção com plano/medidas e a tela de leitura das
> medidas. A feature **continua 🟡** porque os cinco itens de "O que falta para 🟢" viraram
> **quatro**, não zero. Os furos **C34** e **C35** das novidades estão **fechados**; a **B60** foi
> cumprida em 2 de 3 partes, com a terceira **descartada** e justificada.)
> Antes: 2026-08-29 (**Etapa 27, `063f3ce..cdb64a6`: os DOIS PRIMEIROS itens do
> checklist de backend saem** — planos de inspeção e registro de medidas + instrumento. A feature
> **continua 🟡**, e o que falta para 🟢 está nomeado abaixo em "O que falta para 🟢". A correção
> da Fase 0 sobre a feature 16 — que esta spec dizia não existir — **fica onde está, à vista**.)
> Antes: 2026-08-29 (**Etapa 24, `a81e51a`: o perfil QUALIDADE — pendência que
> esta spec nomeava desde a Etapa 5 — foi criado**, com `visualizar` e `inspecionar` e mais nada;
> as quatro rotas de `inspecionar` medidas com um usuário QUALIDADE real no harness. A ressalva de
> bloqueio avulso, que esta spec já nomeava em 2026-08-11, **continua valendo e agora tem
> consequência visível na tela** — está escrita no item do checklist). Antes: 2026-08-11
> (**auditoria spec×código: nenhuma divergência encontrada**;
> adicionada à tabela de testes a regressão de devolução para quarentena, que existia e não estava
> listada. Antes: 2026-08-09, Etapa 6 — registra a pendência nova "reprovar por lote não
> está ligado à inspeção" e corrige a linha da tabela que dizia que a feature 10 não existia)

## Objetivo

Inspeção de recebimento com plano, quarentena e bloqueio efetivos no saldo, não conformidade, desvio autorizado e devolução ao fornecedor.

## O que já existe

- `inspecoes_recebimento_almoxarifado` (`schema.js`): conforme, divergência de quantidade/dimensional, certificado ausente, dano físico, material incorreto, ação, responsável — e, desde a Etapa 5, `quantidade_aprovada`, `quantidade_reprovada` e `encaminhamento` (`DEVOLVER` | `ANALISE_ENGENHARIA` | `SUBSTITUICAO` | null).
  > ⚠️ **QUAIS DESSAS COLUNAS SÃO FATO E QUAIS SÃO OPINIÃO — esta linha nunca dizia, e a omissão
  > enganava.** Hoje (2026-09-28): `conforme` é **derivada** (`reprovada === 0`),
  > `divergencia_dimensional` é **derivada** das medidas desde a Etapa 27, e
  > `divergencia_quantidade` passou a ser **derivada** do item na Etapa 43 — antes dela, era
  > gravada **do payload**, um checkbox que o inspetor marcava enquanto o sistema tinha os
  > números para calcular. `certificado_ausente`, `dano_fisico` e `material_incorreto`
  > **continuam auto-declarados**, e isso é legítimo: nada no sistema os calcula.
- `recebimentos_material_itens_almoxarifado.quantidade_em_inspecao` (coluna nova, Etapa 5): quanto **este item específico** está retido — é a fonte de verdade que a fila e a decisão usam, não mais o pool compartilhado do material. Nasceu com `DEFAULT 0` e ganhou backfill para bancos onde já havia retenção antes da coluna existir (ver limitação registrada abaixo).
- `inspectionService.js` (**novo**, `server/services/almoxarifado/inspectionService.js`): `decidirInspecao`, `bloquearMaterial`, `desbloquearMaterial`, `listarInspecoesPendentes`. Substitui por inteiro `receiptService.inspecionarItem`, que foi **removida** — fazia `UPDATE` SQL direto somando a mesma quantidade em `quantidade_bloqueada` **e** `quantidade_em_inspecao` ao mesmo tempo (bloquear 10 tirava 20 do disponível), sem passar pelo motor e sem deixar rastro no livro.
- Motor (`stockService.js`) ganhou quatro tipos de movimento novos em `TIPOS_MOVIMENTO`: `QUARENTENA` (`em_inspecao += q`, entrada retida), `LIBERACAO_INSPECAO` (`em_inspecao −= q`) e `REPROVACAO_INSPECAO` (`em_inspecao −= q`, `bloqueada += q`) como blocos simétricos a `BLOQUEIO`/`DESBLOQUEIO`; e `DECISAO_INSPECAO`, que é o que `decidirInspecao` **realmente** usa — um único `UPDATE` condicional que baixa o retido inteiro de `em_inspecao` e soma só a parte reprovada em `bloqueada`, para não abrir uma janela entre "libera" e "reprova" onde uma decisão concorrente poderia consumir o mesmo retido pela metade. Todos os quatro têm guarda atômica no próprio `WHERE` (nunca saturam em silêncio) e nenhum toca `quantidade_atual`.
- `DESBLOQUEIO` deixou de saturar com `MAX(0, bloqueada − q)` (que devolvia ao disponível menos do que o pedido sem avisar) e passou a recusar com 400 quando a quantidade pedida é maior que o bloqueado. `BLOQUEIO`, `DESBLOQUEIO`, `REPROVACAO_INSPECAO` e `DECISAO_INSPECAO` exigem `justificativa` (`movementRules.js`).
- Rotas (`extended.js`):
  - `POST /api/almoxarifado/recebimentos/itens/:itemId/inspecionar` — permissão `inspecionar` (perfis `ADMINISTRADOR`, `ALMOXARIFE`); aponta para `inspectionService.decidirInspecao`.
  - `GET /api/almoxarifado/inspecoes/pendentes` — só `auth` (qualquer usuário autenticado do módulo, sem checagem de perfil por ação — é leitura).
  - `POST /api/almoxarifado/materiais/:id/bloquear` e `POST /api/almoxarifado/materiais/:id/desbloquear` — permissão `ajustar_estoque` (perfis `ADMINISTRADOR`, `GESTOR`; **não** inclui `ALMOXARIFE` — quem decide inspeção não necessariamente pode bloquear/desbloquear material avulso pela tela nova, é uma permissão diferente da de inspecionar).
- Tela `InspecoesAlmoxarifado.js` (`client/src/components/almoxarifado/`): fila de pendentes com material/quantidade retida/recebimento/dias em espera, modal de decisão (aprovar total ou parcial, reprovar com observação obrigatória e encaminhamento), e bloqueio/desbloqueio avulso com justificativa obrigatória. Rota `/almoxarifado/inspecoes`, item "Inspeções" no menu (`Layout.js`).
- **Etapa 27 — `planos_inspecao_almoxarifado`** (`schema.js`): `material_id` (FK), `caracteristica`, `unidade`, `valor_nominal`, `desvio_inferior`/`desvio_superior` (**REAL COM SINAL**, default 0), `ativo`, `created_at`, mais `CREATE UNIQUE INDEX ... ON (material_id, caracteristica) WHERE ativo = 1` (**parcial**, porque o delete é soft). Nasce com o índice, então não houve `try/catch` na criação — ao contrário da Etapa 26, aqui não existe base legada com plano duplicado.
- **Etapa 27 — `medidas_inspecao_almoxarifado`** (`schema.js`): `inspecao_id` (FK), `plano_id` **NOT NULL** (o plano nunca é apagado — o delete é soft), `caracteristica`, `unidade`, `valor_nominal`, `desvio_inferior`, `desvio_superior` (**os cinco CONGELADOS no ato**, RN-05), `valor_medido` NOT NULL, `conforme` NOT NULL, `ferramenta_id` **nullable**, `ferramenta_nome` (também congelado), `created_at`.
- **Etapa 27 — `services/almoxarifado/toleranciaInspecao.js`** (**novo**): função **pura**, sem banco. `avaliarMedida({ nominal, desvioInf, desvioSup, medido }) -> { conforme, desvio, motivo }` com `inf = nominal + desvioInf`, `sup = nominal + desvioSup`, comparação **inclusiva com epsilon `1e-6`**, `desvio = medido - nominal` (**com sinal**), e os motivos `NAO_NUMERICO` (que o chamador transforma em 400, nunca em reprovação) e `FAIXA_INVALIDA`. Exporta também `paraNumeroFinito`, reusada pelo CRUD e pelo serviço de inspeção. 18 asserções em `toleranciaInspecao.api.test.js`.
- **Etapa 27 — `decidirInspecao` aceita `medidas`** (`inspectionService.js`): `resolverMedidas` resolve o plano, avalia por `avaliarMedida`, checa `calibracaoVigente` e devolve as linhas prontas — **tudo isso ANTES da Fase 1 do claim de saldo**, de propósito (o comentário da guarda de fechamento promete que "o saldo não pode mudar quando isto recusa"). A gravação é um **único `INSERT` multi-linha**. O retorno ganhou `divergencia_dimensional` e `medidas_registradas` (aditivos), para que quem chamou saiba que a marcação manual foi ignorada.
- **Etapa 27 — ação de perfil `gerenciar_plano_inspecao`** (`permissions.js:113`): `[ADMINISTRADOR, QUALIDADE, ENGENHARIA]`. Aparece de graça em `GET /almoxarifado/minhas-permissoes` (que itera `Object.keys(ACAO_PERFIS)`).
- Tabela órfã `controle_qualidade` (`server/index.js`, `CREATE TABLE` perto da linha 19589): **verificado em 2026-08-08, continua órfã para escrita** — nenhum `INSERT`/`UPDATE` em todo o repositório grava nela. É lida (`SELECT`) só em cálculos de dashboard de produção/OEE (`server/index.js`, três consultas perto das linhas 22470/22557/22696), que referenciam `lote_id`/`os_id` — um domínio de qualidade de **produção**, não do almoxarifado — e por isso sempre retornam vazio (nada nunca insere ali). A Etapa 5 não tocou nessa tabela nem a reaproveitou: `inspecoes_recebimento_almoxarifado` é uma tabela diferente e é a que este README documenta. Ignorar continua sendo a recomendação — não há caminho de escrita para reaproveitar.

## Checklist

### Backend
- [x] Planos de inspeção (por material: o que medir, critérios) — **Etapa 27, Task 2 (`a15ac3b`)**: tabela `planos_inspecao_almoxarifado` (`schema.js`) e CRUD completo em `extended.js` (`GET|POST /planos-inspecao`, `PUT|DELETE /planos-inspecao/:id`), com **índice único parcial** `(material_id, caracteristica) WHERE ativo = 1` — a colisão é detectada **pelo banco**, como no molde de categorias, porque `SELECT`-antes-do-`INSERT` teria janela de corrida —, soft delete, `material_id` validado por existência (a FK **não** segura: o harness roda com `PRAGMA foreign_keys = 0` e produção com `1`) e rastro na auditoria com a entidade nova `plano_inspecao` (rótulo *"Plano de inspeção"* em `auditLabels.js`). Gate: a **ação própria** `gerenciar_plano_inspecao: [ADMINISTRADOR, QUALIDADE, ENGENHARIA]` — **não** `configurar`, que é `[ADMINISTRADOR]` sozinho e deixaria a QUALIDADE sem poder cadastrar o que ela mesma vai medir. 22 cenários em `planoInspecao.api.test.js`.
  > **A PARTE "FAMÍLIA" DO ITEM NÃO FOI ENTREGUE, e o `[x]` é do resto.** A spec original diz "por material/**família**"; o plano é **por material** apenas. Foi corte deliberado, pelo caminho reversível: herdar da família é fácil de acrescentar depois, e nascer só na família seria difícil de desfazer. Está na letra **B59** das novidades, com três opções e recomendação. **Se você lê este `[x]` esperando herança de família, ela não existe.**
- [x] Registro de medidas + instrumento de medição utilizado — **Etapa 27, Tasks 1 e 3 (`bae9350`, `964cf57`)**: tabela `medidas_inspecao_almoxarifado`, régua pura `toleranciaInspecao.avaliarMedida` (arquivo próprio, sem banco) e a gravação dentro de `inspectionService.decidirInspecao`, que passou a aceitar `medidas: [{ plano_id, valor_medido, ferramenta_id }]` — **opcional**: sem elas tudo segue exatamente como antes desta etapa. 21 cenários em `medidasInspecao.api.test.js` + 8 de integração ponta a ponta por HTTP em `inspecaoIntegracao.api.test.js` (`cdb64a6`). O instrumento entra por `calibracaoVigente` (`toolService.js:57`) — **é aqui que a integração com a feature 16 vira valor**, e é a integração que o `16-ferramentas-calibracao/README.md` já pedia dos dois lados.
  > **Cinco decisões deste item, todas declaradas:** **(1)** os desvios são **COM SINAL** (`desvio_inferior <= desvio_superior`), não magnitudes — só assim a **tolerância unilateral deslocada** (ISO 286, eixo `+0,005 / +0,021`) é representável, e trocar depois seria migração de dado congelado; **(2)** a régua é **inclusiva nos extremos com epsilon `1e-6`** (o mesmo de `inspectionService.js:78` e `InspecoesAlmoxarifado.js:126`) — sem ele, **12,3% das peças no limite exato reprovariam** por ponto flutuante (6.132 falsos em 50.000 pares varridos), e com a RN-03 cada um ligaria `divergencia_dimensional` sozinho; **(3)** `valor_medido` não numérico é **400**, nunca reprovação — **e a razão medida contradiz o design**: na forma de guardas de rejeição, `Number('12,4')` **APROVA** a característica, com `valor_medido` nulo e a divergência apagada, em vez de reprovar como o design afirmava; **(4)** o plano é **congelado no ato** (RN-05): a medida copia caracteristica/unidade/nominal/desvios/nome do instrumento, e editar o plano depois não reescreve inspeção antiga; **(5)** **`ferramenta_id` é OPCIONAL** — ver a correção da RN-04 abaixo.
  > **CORREÇÃO (Task 3): a regra "medida exige instrumento" ESTAVA IMPRECISA.** O que o código garante é *"instrumento **declarado** e vencido não mede"*, não *"toda medida tem instrumento"*: a coluna `medidas_inspecao_almoxarifado.ferramenta_id` é **nullable**, e exigir o campo em código contradiria o schema. Decidido seguir o schema porque é o caminho reversível (obrigar depois é uma linha; afrouxar depois exigiria migração de dado congelado). Letra **B61**. **Quem ler "exige instrumento" e escrever a tela contando com o campo sempre preenchido vai se enganar** — daí a correção estar aqui, e não só no plano da etapa.
  > **A suíte NÃO protege a forma da gravação, e isso é achado, não omissão.** As medidas entram num **único `INSERT` multi-linha** de propósito (defesa contra o ato parcial que a Etapa 23 consertou no `PUT /configuracoes`). Trocá-lo por um laço **não derruba nenhum teste** — medido: com a validação completa rodando **antes** do claim de saldo, nenhuma linha do payload consegue mais falhar no `INSERT` (todo `valor_medido` já é número finito, todo `conforme` já é 0/1, e não há `UNIQUE` na tabela), então o ato parcial ficou **inalcançável pela porta da frente**. A diferença foi provada com um `UNIQUE (inspecao_id, plano_id)` artificial: o laço deixa **1 medida órfã**, o multi-linha deixa **0**. **A forma segura ficou** — é barata e vale para o dia em que alguém acrescentar uma constraint ou uma coluna `NOT NULL` —, mas **quem mexer ali precisa saber que nenhum teste vai avisar**.
  > **CORREÇÃO (Fase 0 da Etapa 27, medida em 2026-08-29) — mantida à vista mesmo agora que os
  > dois itens estão `[x]`, porque foi ela que destravou a etapa: enquanto estavam `[ ]`, estas
  > duas linhas diziam que a feature 16 (calibração de instrumentos) "também não existe ainda", e
  > isso ESTAVA ERRADO desde 2026-08-22.** A feature 16 está **🟢** no mapa (`specs/modulo-almoxarifado/README.md:603`),
  > entregue pela Etapa 9b (`d644827..b8e6f60`): `ferramentas_almoxarifado.exige_calibracao`
  > (`schema.js:1572`, rotulada na tela como *"Exige calibração (instrumento de medição)"*),
  > `calibracoes_ferramenta_almoxarifado` (`schema.js:1537`), `toolService.calibracaoVigente` e
  > `painelCalibracoes`, `GET /ferramentas` (`extended.js:1083`) e
  > `GET /ferramentas/:id/calibracoes` (`:1166`), mais a tela `FerramentasAlmoxarifado.js`.
  > **O único bloqueio declarado desta feature caiu há uma semana e a spec continuou lendo como
  > bloqueada** — é a terceira vez seguida nesta base que uma spec afirma a ausência de algo que
  > existe (a 23 dizia que a tela de perfis não existia; a 01 teve a varredura de categorias
  > errada; agora esta). **A afirmação errada fica à vista, não apagada**, porque apagar em
  > silêncio faz o próximo confiar nela de novo.
  >
  > **O outro lado da ponte já estava certo:** `16-ferramentas-calibracao/README.md` lista
  > *"Integração com inspeção (instrumento calibrado referenciado na medição) — feature 09"* em
  > "O que ficou de fora" **e** em Dependências. As duas specs querem a mesma integração; só esta
  > aqui achava que a outra ponta não existia.
  >
  > **Armadilha de segunda porta, medida e descartada:** além de `controle_qualidade` (que esta
  > spec já manda ignorar, e continua certo), o núcleo do CRM tem `padroes_qualidade`
  > (`server/index.js`, com `codigo/nome/especificacoes/limites`) — que **tem a forma** de um plano
  > de inspeção. Medido pelo nome do contrato: **uma única ocorrência no repositório inteiro, o
  > próprio `CREATE`**; zero escritor, zero leitor, zero linhas. Não há reuso possível, e isto está
  > escrito aqui para ninguém "descobrir" a tabela no meio da etapa e achar que ela é aproveitável.
- [x] Resultado: aprovar / aprovar parcialmente / reprovar lote — com efeito no saldo (aprovado → disponível; reprovado → bloqueado) — **Etapa 5 (2026-08-08)**: `inspectionService.decidirInspecao` (`dc841f2`, corrigida para claim atômico em duas fases em `91184ca`, backfill e teste discriminante da fila em `436eed2`). Aprovação parcial testada: `quantidade_aprovada + quantidade_reprovada` tem de fechar exatamente com o retido, senão recusa antes de qualquer efeito no saldo.
- [x] Quarentena como estado real: entrada inspecionável nasce `em_inspecao`, aprovação move para disponível via movimentação — **Etapa 5**: motor (`c37b67e`) + entrada retida em vez de barrada (`4db5e11`) + decisão via `DECISAO_INSPECAO` (`91184ca`). **A spec estava descrevendo um objetivo que a implementação anterior não cumpria** — verificado em 2026-08-07 (design da etapa) que `darEntradaEstoque` na verdade **recusava** aprovar recebimento de item crítico sem inspeção prévia (o material nunca chegava a existir no sistema, mesmo já estando fisicamente no galpão); não era "quarentena que não funciona", era ausência total de quarentena na entrada. Está corrigido: item que exige inspeção agora entra sempre, retido.
- [x] Bloqueio de material fora de recebimento (achado em estoque) com motivo — **Etapa 5**: `inspectionService.bloquearMaterial`/`desbloquearMaterial` (`dc841f2`), rotas `POST /materiais/:id/bloquear|desbloquear` (`bbf7ed7`), botões na tela (`dcee909`). Motivo é `justificativa` obrigatória desde `c6a76a4`.
- [x] Não conformidade formal (número, descrição, ação, responsável) vinculada à inspeção —
      ~~**fora do escopo da Etapa 5** (decisão do design). O que existe é o **encaminhamento**
      (linha abaixo) registrado junto da reprovação — não é uma NC numerada com fluxo próprio.~~
      **PAGO na Etapa 43** (2026-09-28 — T1 `4e11793`, T2 `6a4c984`, T3 `21ef822`, T4 `9b6f205`,
      T5 `1bab308`+`9e4fb3d`): `nao_conformidades_almoxarifado`, número `NC-` de gerador único,
      fato congelado, decisão com autor e justificativa, trilha, anexos e tela própria.
      > ⚠️ **ESTE ITEM FICOU DESMARCADO POR UMA ETAPA INTEIRA.** A Etapa 43 registrou o pagamento
      > no cabeçalho e na seção *"O que falta para 🟢"* e **esqueceu de marcar o checklist** — quem
      > lesse daqui para baixo concluiria que a não conformidade formal não existia, que é
      > exatamente o modo de falha que o CLAUDE.md deste projeto nomeia como o mais caro. Marcado
      > no fechamento da **Etapa 45** (2026-09-29), com a falha dita em vez de corrigida em
      > silêncio.
- [x] Liberação sob desvio autorizado (quem autorizou, justificativa, histórico imutável) —
      ~~fora do escopo da Etapa 5 (decisão do design)~~ **PAGO EM DUAS ETAPAS**: a **43**
      (`4e11793..`) entregou a **decisão** imutável com autor e justificativa, e a **44**
      (`ff02188`, `db94225`) entregou a **liberação** — decidir `ACEITAR` ou `ACEITAR_SOB_DESVIO`
      numa NC de inspeção devolve ao disponível a quantidade que aquela inspeção reprovou, por
      `DESBLOQUEIO` no motor, com `documento_vinculado` = o número da NC e o motivo
      *"Liberação por não conformidade"*.
      > **⚠️ O CONSERTO NÃO FOI O QUE ESTA SPEC PRESCREVIA, e a prescrição fica corrigida à vista.**
      > Esta spec dizia, desde a Etapa 24 e em dois lugares (o cabeçalho e o item do perfil
      > QUALIDADE), que *"o caminho limpo é uma ação PRÓPRIA (`bloquear_qualidade`)"*. **A Etapa 44
      > abandonou essa prescrição de propósito**, e o motivo é uma distinção que a frase original
      > não fazia: `bloquear_qualidade` resolve o problema dos **botões avulsos** de
      > bloquear/desbloquear (**B56**), que é OUTRO. Para *este* item — "quem decide não consegue
      > executar" — ela é **larga demais**: daria à QUALIDADE o poder de desbloquear qualquer
      > quantidade de qualquer material, a qualquer hora, sem documento. O caminho escolhido é o
      > mais estreito que resolve: **nenhuma ação de perfil nova**, e o efeito preso ao documento.
      > Segue o precedente já escrito em `permissions.js:192-193` para os ganchos da Etapa 43 —
      > *"efeito do ato já autorizado"*. **B173** das novidades.
      > **Duas guardas que a revisão do plano exigiu, e sem as quais a etapa teria aberto uma porta
      > lateral:** (1) só NC com `aberto_automaticamente = 1` libera — senão
      > `abrirNaoConformidadeManual` deixaria apontar para **qualquer inspeção da história** e
      > liberar contra o pool bloqueado do material, sem `ajustar_estoque`; (2) a migração faz
      > **backfill** de `inspecoes_recebimento_almoxarifado.liberacao_nc_em` em todas as inspeções
      > existentes, pela mesma razão. A trava de idempotência mora na **inspeção**, não na NC,
      > porque o índice único da NC é parcial **e por tipo** — a mesma inspeção pode carregar mais
      > de um documento.
      > **O que NÃO entrou, e é corte declarado:** as outras quatro decisões (`DEVOLVER`,
      > `SUBSTITUICAO`, `ANALISE_ENGENHARIA`, `SUCATEAR`) continuam marcando intenção sem tocar no
      > saldo (**B174**) — *(**esta frase DEIXOU DE VALER para duas das quatro**, e fica corrigida aqui em
      > vez de apagada: o `DEVOLVER` move saldo desde a Etapa 45 (registro da execução) e o `SUCATEAR`
      > desde a Etapa 69 (pelas duas assinaturas do sucateamento, `419b5a7`); `SUBSTITUICAO` e
      > `ANALISE_ENGENHARIA` continuam só intenção)*; e a liberação **não** reabilita o lote — em material com `controle_lote`,
      > lote `REPROVADO` continua barrando a saída (furo **C62**, fixado por teste em
      > `naoConformidadeLiberacaoIntegracao.api.test.js`).
- [x] Solicitar análise da Engenharia / devolução ao fornecedor / substituição (registrar o encaminhamento pretendido) — **Etapa 5** (`dc841f2`): o campo `encaminhamento` (`DEVOLVER` | `ANALISE_ENGENHARIA` | `SUBSTITUICAO`) é validado e gravado em `inspecoes_recebimento_almoxarifado` na reprovação.
- [x] Encaminhamentos **com status** (acompanhar se a devolução/análise/substituição já foi
      executada) — ~~**não implementado**. O `encaminhamento` de hoje é só a intenção registrada no
      momento da reprovação; não há campo de status nem nada que marque quando ela é cumprida. É
      **a pendência que esta etapa cria**, ver seção própria abaixo — a execução em si é a feature
      12 (Devoluções), que ainda não existe.~~
      **PAGO na Etapa 45** (2026-09-29 — T1 `a425559` (tipo de movimento `DEVOLUCAO_FORNECEDOR` no
      motor), T2 `f8ab433` (as seis colunas de execução + migração com backfill), T3 `dc629e1`
      (`POST /nao-conformidades/:id/executar` e o filtro `?execucao=`), T5 `7c9bd1f` (o cartão de
      reprovados deixa de cobrar o que saiu), T6 `a5b800c` (integração), T4 `0305acc` (a tela), e o
      fix-round da revisão adversarial `7f72e39`). O documento decidido passa a ter
      `execucao_estado` (`PENDENTE` | `EXECUTADA` | `NAO_SE_APLICA`), data, autor e observações da
      execução, e **a execução de `DEVOLVER` move o estoque de verdade**: saída
      `DEVOLUCAO_FORNECEDOR` da quantidade reprovada, do lote certo, com o número da NC em
      `documento_vinculado` e o motivo *"Devolução ao fornecedor"*. A idempotência mora na
      **inspeção** (`devolucao_fornecedor_em`), não no documento.
      > ⚠️ **A frase riscada dizia que "a feature 12 (Devoluções) ainda não existe" — ESTAVA
      > ERRADA desde 2026-08-12**, e a correção já estava escrita na seção *"O que falta para 🟢"*
      > pela Fase 0 da Etapa 45. A feature 12 está 🟢 desde a Etapa 7; o que **faltava** era a
      > **devolução ao fornecedor**, que estava desmarcada dentro da própria feature 12. As duas
      > specs se cancelavam, e é por isso que nenhuma via o erro sozinha.
      > **A "seção própria abaixo"** (*Pendência criada por esta etapa*) continua no documento e
      > descreve a pendência que este item acabou de pagar — ver a nota de fechamento lá.
- [x] Anexos: certificado, relatório dimensional, fotos (`anexos_documento_almoxarifado`) — **PAGO na Etapa 32** (`0bb9ab4` serviço e schema · `8a496e9` as quatro rotas · `59902a9` componente · `8847c7e` plug na aba Histórico · `dad6a84` integração · `2bad01b` e `fd71958` fix-rounds da revisão adversarial).
      **⚠️ E esta linha da spec induzia ao erro, o que custou 31 etapas:** ela citava
      `anexos_documento_almoxarifado` como se a tabela fosse a funcionalidade. A tabela **existia
      como DDL desde a Etapa 0 e era órfã total** — medido na Fase 0 da Etapa 32: a varredura do
      repositório inteiro achava **uma** ocorrência do nome em `server/`, o próprio `CREATE TABLE`,
      e mais dez em documentação. Zero `INSERT`, zero `SELECT`, zero rota, zero componente, sem
      índice e sem coluna de soft delete. **Seis specs (01, 04, 08, 09, 12, 14) a nomeavam como
      pendência, e cada uma supunha que outra a pagaria** — é literalmente por isso que o item
      nunca andou. "A tabela existe" não é o mesmo que "existe o módulo de anexos", e a redação
      antiga não deixava isso claro para ninguém.
      **O que a Etapa 32 entregou:** `services/almoxarifado/anexoService.js` com mapa **fechado**
      de seis entidades (`material`, `requisicao`, `recebimento`, `inspecao`, `devolucao`,
      `item_remessa`), existência do registro-pai verificada, soft delete e auditoria; as rotas
      `POST/GET/DELETE /almoxarifado/anexos` e **`GET /almoxarifado/anexos/:id/arquivo` com
      download autenticado**; duas ações de perfil novas (`anexar_documento`, `remover_anexo`); e o
      componente `AnexosDocumento.js`, plugado na **linha expandida da aba Histórico**.
      **O que NÃO entrou, e é corte declarado:** as outras cinco telas consumidoras — o componente
      é genérico e o backend já as aceita, mas só a inspeção tem botão.
      **E o arquivo do anexo NÃO é servido estaticamente** (RN-03): mora em diretório **irmão** de
      `uploads/almoxarifado`, porque `express.static(root)` serve subpastas — guardar em
      `uploads/almoxarifado/anexos/` os deixaria públicos, que é o furo **C42** herdado.
- [x] Perfil QUALIDADE nas ações de inspeção — **PAGO na Etapa 24 (`a81e51a`)**, com **uma ressalva
      declarada que vale ler antes de acreditar no `[x]`**.
      ~~Fora do escopo da Etapa 5 (decisão do design), confirmado inalterado em `permissions.js`:
      `inspecionar` continua `[ADMINISTRADOR, ALMOXARIFE]`.~~ **Isto valeu da Etapa 5 até a 24.**
      Hoje `inspecionar` é `[ADMINISTRADOR, ALMOXARIFE, QUALIDADE]`, e o perfil recebeu **só**
      `visualizar` e `inspecionar` — nada mais. As **quatro** rotas gateadas por `inspecionar`
      (decidir o item recebido, liberar vencimento de lote, mudar status de lote e mudar status
      de série) foram exercitadas com um usuário QUALIDADE real no harness, que roda o
      `requirePermission` de produção: as quatro passam o gate.
      **A RESSALVA — e é a mesma que esta linha já nomeava desde 2026-08-11.** O *detalhe novo*
      que estava escrito aqui continua verdadeiro e agora tem consequência: **bloqueio/desbloqueio
      avulso usa `ajustar_estoque` (`[ADMINISTRADOR, GESTOR]`), não `inspecionar`.** Portanto o
      perfil QUALIDADE **não** usa os botões *Bloquear Material* e *Desbloquear Material* da tela
      de Inspeções (`InspecoesAlmoxarifado.js:197` e `:202`), e `POST /materiais/:id/bloquear`
      responde **403** para ele. **Foi decisão declarada**, não esquecimento: mexer em saldo
      disponível não é ofício de qualidade, e abrir `ajustar_estoque` abriria junto o ajuste de
      inventário. Letra **B56** das novidades. **Por isso o item 131 da spec 23 — que pede
      "inspecionar, aprovar/reprovar, bloquear/liberar sob desvio" — continua desmarcado lá**,
      enquanto este aqui fica marcado: o que esta spec pedia era o perfil **nas ações de
      inspeção**, e isso está entregue. **Se um dia bloquear por desvio tiver de caber no perfil,
      o caminho limpo é uma ação PRÓPRIA** (`bloquear_qualidade`), não abrir `ajustar_estoque` —
      mesmo critério que o módulo já usou em `remessar_terceiro`, `ajustar_material_cliente` e
      `gerenciar_ferramentas`.
      > **⚠️ ESTA PRESCRIÇÃO FOI PARCIALMENTE ABANDONADA NA ETAPA 44, e isto fica dito.** Ela
      > continua correta **para o que esta linha trata** (dar à QUALIDADE os botões avulsos de
      > bloquear/desbloquear — **B56**, ainda aberta). **Mas ela vinha sendo citada também como o
      > conserto do furo C57** ("a QUALIDADE decide e não executa"), e **para aquilo estava
      > errada**: o problema não era falta do botão avulso, era a decisão não produzir efeito, e a
      > ação nova seria larga demais para resolvê-lo — daria o poder de soltar qualquer quantidade
      > de qualquer material, sem documento. A Etapa 44 resolveu o C57 **sem ação de perfil nova**,
      > pelo documento. Quem ler esta linha procurando "o conserto do C57" vai à etapa errada.

### Frontend
- [x] Fila de inspeções pendentes — **Etapa 5** (`dcee909`, `InspecoesAlmoxarifado.js`): lista o que está retido, de qual recebimento, há quantos dias.
- [x] Form de inspeção com plano/medidas/~~fotos~~ — **Etapa 29** (`75f1e24`, `InspecoesAlmoxarifado.js`): o formulário de decisão ganhou o bloco **Medidas do plano** — um campo por característica **ativa** do plano do material, com `caracteristica (unidade) — nominal N · faixa [inf ; sup]`, `input` de texto (nunca `number`: o valor vai ao servidor como **string crua**, porque converter faria `12,4` virar `12` em silêncio) e seletor de instrumento com o vencido **rotulado e desabilitado**. **Sem plano cadastrado, o formulário é idêntico ao de antes** e não faz chamada nenhuma a mais.
  > **A frase antiga — "depende dos itens em aberto acima (planos/medidas ligam com feature 16)" — DEIXOU DE VALER** já em 2026-08-29 (Etapa 27), e **a frase que a substituiu — "o que falta agora é só a tela" — deixou de valer em 2026-08-30**: a tela existe. **As FOTOS ficaram de fora e por isso o item não está inteiro** — dependem de `anexos_documento_almoxarifado`, que é item de outra spec; estão nomeadas em "O que falta para 🟢" abaixo. O furo **C34** das novidades está **fechado**.
  > **A B60 foi cumprida em 2 de 3 partes** (`75f1e24`): a caixa *Divergência dimensional* fica **desabilitada e desmarcada** com ≥1 medida preenchida, a flag manual **nem entra no envio**, e ao lado dela fica o texto *"Derivada das medidas ao salvar — fora da tolerância liga sozinha"*. **A terceira parte — "mostra o resultado derivado, atualizado enquanto se digita" — foi DESCARTADA de propósito**, e isto está aqui para ninguém a reabrir como esquecimento: pré-visualizar na tela exigiria uma **segunda cópia** da régua de tolerância, e a Etapa 27 mediu que a versão ingênua reprova **12,3%** das peças que caem no limite exato. Duas cópias divergem, e no dia em que divergirem a tela mente — que é o defeito que a B60 existe para evitar. O resultado vem do servidor, no aviso de sucesso (*"Inspeção registrada! Divergência dimensional: sim (2 medidas)"*), e a tela mostra a **faixa** ao lado do campo. Se um dia a pré-visualização for exigida, o caminho é um endpoint de avaliação sem gravação, usando a **mesma** função do servidor — nunca cálculo no client.
- [x] **Tela para LER as medidas de uma inspeção já decidida** — item criado pela Etapa 27 e pago pela **Etapa 29** (`96525d5` backend, `38e74f4` componente, `cf49729` abas): `GET /almoxarifado/inspecoes/historico` (decididas, ordem `data_inspecao DESC, id DESC`, filtro por material, com `medidas_total`/`medidas_nao_conformes`) e `GET /almoxarifado/inspecoes/:id/medidas` (as medidas com a tolerância **congelada no ato** — editar o plano depois **não** muda a resposta, provado por teste), consumidos pela aba **Histórico** da tela de Inspeções. A **terceira** ocorrência do padrão *calculado, gravado e sem quem leia* está fechada — furo **C35**.
  > **Etapa 134 — a frase a seguir ESTAVA ERRADA:** decidir inspeção **sempre** deixou linha na Auditoria — a do motor (`movimentacao / DECISAO_INSPECAO`, o retido inteiro, sem aprovado × reprovado, com o verbo cru na tela). Desde a 134 (`72ca7070`, B865) a decisão grava também `inspecao / INSPECAO_DECIDIDA` com os números e quem decidiu, e o verbo do motor tem rótulo (B866). A C36 está resolvida. O texto original:
  > **O que continua sem leitor não é a medida:** decidir inspeção ainda **não deixa linha na Auditoria** (furo **C36**, anterior a estas duas etapas e ainda aberto), e inspeção decidida **não pode ser reaberta nem corrigida** — a leitura é só leitura, e isso é limitação declarada, não pendência.
- [x] **Cadastro do plano de inspeção pela tela** — item **novo**, criado no fechamento da Etapa 29 e pago pela **Etapa 30** (`dedb208` o modal, `6b84107` a ação na lista, `41b576c` o cenário da colisão): `PlanoInspecaoModal.js` aberto pelo botão **Plano de inspeção** de cada linha de Materiais, com criar/editar/desativar/**reativar** característica, a faixa `[nominal+inf ; nominal+sup]` calculada ao lado enquanto se digita (via `faixaTolerancia.js`, **uma cópia só**), e a colisão de reativação barrada com mensagem própria. **Nenhuma linha de backend mudou** — o CRUD existia e estava testado desde a Etapa 27.
  > **Por que este item existe:** enquanto o plano só nascia por API, o bloco *Medidas do plano* que a Etapa 29 entregou **não aparecia para ninguém**. As duas etapas anteriores só se tornaram alcançáveis com esta.
  > **Uma dívida antiga que só ficou VISÍVEL aqui:** `gerenciar_plano_inspecao` nasceu na Etapa 27 sem rótulo em `client/src/utils/permissaoErro.js` e era inalcançável até esta etapa criar o único botão que a dispara — quem não podia lia *"Sem permissão para gerenciar plano inspecao"*, a chave crua. Mais três ações (`conferir_separacao`, `remessar_terceiro`, `ajustar_material_cliente`) tinham o mesmo buraco, e é a **quarta** ocorrência dele nesta base. Corrigido em `7982f18`, junto com a guarda que devia tê-lo pego: ela comparava texto (`not.toContain('_')`), e o **fallback também troca `_` por espaço**. Agora a lista vem de `ACAO_PERFIS` do servidor e a régua é a **presença** no mapa.
- [x] Gestão de bloqueios e quarentena (o mapa já mostra áreas — falta operação) — **Etapa 5** (`dcee909`): bloqueio/desbloqueio avulso de material agora tem botão e formulário na tela de Inspeções.

## O que falta para 🟢 (atualizado em 2026-08-31, no fechamento da Etapa 30)

> **A feature continua 🟡, e agora por um motivo qualitativamente diferente:** até a Etapa 29 o que
> faltava incluía **tela**; depois da Etapa 30, **não falta mais tela nenhuma** no ciclo
> dimensional — cadastrar plano, medir e reler as medidas são todos cliques. Os quatro itens
> abaixo são **fluxo de negócio próprio** (não conformidade formal, desvio autorizado, anexos,
> encaminhamento com status), cada um com máquina de estados ou dependência de outra spec.

**A feature NÃO muda de cor.** Ela continua **🟡**. A Etapa 27 pagou os dois primeiros itens do
checklist de backend e a Etapa 29 pagou os **dois de frontend** — o item 5 da lista anterior (*"a
TELA de medidas e a tela de leitura"*) **saiu**. Dos cinco, sobram **quatro**, e três deles são
fluxo inteiro.

> **ATUALIZADO EM 2026-09-29 (Etapa 45): a lista está ZERADA e a feature é 🟢.** O item 4
> (**encaminhamento com status**) está pago — ver a nota dentro dele. Os itens 1 e 2 foram pagos
> pelas Etapas 43 e 44, e o 3 pela 32.
> **A afirmação da nota de baixo — *"a feature 09 não fecha sozinha, o que falta tem dono em outra
> spec"* — ESTAVA CERTA, e é exatamente o que aconteceu:** a devolução ao fornecedor era item da
> feature 12, e foi entregue nesta etapa; as duas specs fecham juntas. **O que ela errou foi o
> resto da frase** (*"a feature 12 ainda não existe"*), pela terceira vez nesta spec.
>
> **ATUALIZADO EM 2026-09-28 (Etapa 44):** dos quatro, os itens 1 (**não conformidade formal
> numerada**) e 2 (**liberação sob desvio**) estão **pagos**, e o 3 (**anexos**) desde a 32.
> **Sobra UM: encaminhamento com status**, e ele depende da feature 12 (Devoluções), que ainda não
> existe. Ou seja: **a feature 09 não fecha sozinha** — o que falta tem dono em outra spec.
> ~~**ATUALIZADO EM 2026-09-28 (Etapa 43):** … o item 2 (**liberação sob desvio**) está **pago pela
> metade** … **Sobram DOIS**, e o que impede o 🟢 hoje não é falta de documento: é a **permissão**
> que separa quem decide de quem executa.~~ *(valeu por um dia. E a última frase estava **errada
> como diagnóstico**: o que impedia não era a permissão — a Etapa 44 resolveu **sem mexer em
> permissão nenhuma**, ligando a decisão ao motor. Fica dito, porque essa frase induziria a próxima
> sessão a abrir `ajustar_estoque` para a QUALIDADE, que é a saída larga.)*
> Sem esta lista escrita, a próxima leitura teria de refazer a conta — e nesta base
isso já produziu "o que falta para 🟢" errado quatro vezes seguidas na feature 23.

1. ~~**Não conformidade formal** (número, descrição, ação, responsável) vinculada à inspeção — é uma
   máquina de estados própria; o que existe hoje é o `encaminhamento` registrado na reprovação.~~
   **PAGO na Etapa 43** (2026-09-28, `4e11793..` — T1 `4e11793`, T2 `6a4c984`, T3 `21ef822`, T4
   `9b6f205`, T5 `1bab308`+`9e4fb3d`). Riscado em vez de apagado. A tabela é
   `nao_conformidades_almoxarifado`, **única para os dois lados** (`origem` = `RECEBIMENTO` |
   `INSPECAO`), com número `NC-` do gerador único, fato congelado, decisão com autor e
   justificativa, trilha (`NC_ABERTA`/`NC_DECIDIDA`/`NC_CANCELADA`), anexos e tela própria. A
   reprovação da inspeção **abre o documento sozinha**, com o `tipo` pela prioridade
   `MATERIAL_INCORRETO → DANO_FISICO → DIMENSIONAL → CERTIFICADO_AUSENTE → QUANTIDADE`.
2. ~~**Liberação sob desvio autorizado** (quem autorizou, justificativa, histórico imutável) —
   **PAGO PELA METADE na Etapa 43**. A decisão `ACEITAR_SOB_DESVIO` existe no documento, com autor,
   justificativa e histórico imutável — mas **ela não libera o material**. (…) O conserto limpo é o
   que esta spec já nomeia desde a Etapa 24: uma ação própria (`bloquear_qualidade`), separada do
   ajuste de estoque geral. Furo **C57** das novidades.~~
   **PAGO POR INTEIRO NA ETAPA 44** (2026-09-28, `ff02188` T1 · `db94225` T2/T3/T4). Riscado em vez
   de apagado. A decisão de aceitação **executa**: devolve ao disponível a quantidade reprovada
   daquela inspeção, uma vez só, com o número da NC no livro. **A prescrição de
   `bloquear_qualidade` foi ABANDONADA** — ver a correção no item do checklist acima e **B173**:
   ela resolvia o problema dos botões avulsos (**B56**, que continua aberta), e para este item era
   mais larga que o necessário. O furo **C57** está **resolvido**.
3. ~~**Anexos** (certificado, relatório dimensional, fotos) — depende de
   `anexos_documento_almoxarifado`, que é item próprio de outra spec.~~ **PAGO na Etapa 32**
   (`e708125..fd71958`). Riscado em vez de apagado, para quem tiver lido a lista anterior
   confirmar o que saiu. **E a justificativa desta linha estava errada de duas formas:** a tabela
   não era "item próprio de outra spec" — era **órfã, sem dono em spec nenhuma**, esperada por
   seis features ao mesmo tempo; e ela dizia que os anexos impediam o item
   "form de inspeção com plano/medidas/fotos" de estar inteiro, o que era verdade, mas o item foi
   pago **na aba Histórico**, não no formulário de decisão — porque a linha de inspeção só passa a
   existir **depois** da decisão (`inspectionService.js:268`), e antes dela não há a que prender o
   anexo.
4. **Encaminhamento com status** (saber se a devolução/análise/substituição foi executada) — ~~a
   execução em si é a feature 12~~.
   > ⚠️ **CORREÇÃO (Fase 0 da Etapa 45, medida em 2026-09-28): esta linha, e todas as outras desta
   > spec que dizem que "a feature 12 ainda não existe", ESTÃO ERRADAS desde 2026-08-12.** A
   > feature 12 (Devoluções) está **🟢 no mapa** e foi entregue pela Etapa 7
   > (`29524fc..0722bfd`): devolução ao estoque com vínculo à saída original, lote, série e tela
   > própria. É a **quarta vez** nesta base que uma spec afirma a ausência de algo que existe.
   >
   > **Mas o erro não é só de data, e a parte interessante é esta:** o que ESTE item precisa
   > continua não existindo, e está **desmarcado dentro da própria feature 12** —
   > `12-devolucoes/README.md:176`: *"[ ] Devolução ao fornecedor: fluxo próprio com documento e
   > e-mail — fora do escopo da Etapa 7, declarado"*. Ou seja: **a feature 12 está 🟢 com um item
   > de checklist aberto do qual esta feature depende.** A cor diz "pronto" e a coisa que a 09
   > espera não está lá. Nenhuma das duas specs via isso sozinha, porque o erro atravessa as duas.
   >
   > **Fica à vista, e não apagado**, porque quem lesse "a feature 12 não existe" iria construí-la
   > do zero, e quem lesse o 🟢 dela concluiria que este item já podia ser feito. Os dois se
   > enganariam em direções opostas.
   >
   > ### ✅ PAGO NA ETAPA 45 (2026-09-29, `a425559..7f72e39`) — e com ele a lista chega a ZERO
   >
   > O encaminhamento tem status: `execucao_estado` (`PENDENTE` | `EXECUTADA` | `NAO_SE_APLICA`),
   > data, autor e observações, rota própria (`POST /nao-conformidades/:id/executar`), gate próprio
   > (`executar_encaminhamento`), fila própria (`?execucao=PENDENTE`) e coluna própria na tela.
   > **E a execução de `DEVOLVER` move o estoque** — é a parte que esta linha esperava da feature 12.
   > O item **187** do checklist da `12-devolucoes/README.md` foi marcado **em parte** por esta
   > etapa (o fluxo saiu; documento fiscal e e-mail ao fornecedor **não**), com a explicação lá.
   >
   > **Os quatro itens desta lista estão pagos, e a feature vira 🟢.** O que sobra e **não** é
   > checklist: as duas pendências antigas (reprovar por lote; material reprovado sem vínculo ao
   > recebimento de origem) e **um furo novo** — o documento recusado por série ou por lote não
   > identificável fica **preso** em *Pendente de execução*, porque nada em tela nenhuma cancela,
   > redecide ou reabre um documento já decidido (furo **C64** das novidades). **É a próxima
   > etapa**, e está detalhada em
   > `docs/superpowers/plans/2026-09-28-almoxarifado-etapa45-devolucao-ao-fornecedor.md`.

~~**E um item NOVO, criado pela Etapa 29:** 5. **Cadastro do plano de inspeção PELA TELA.**~~
**PAGO na Etapa 30** (`af7adea..7982f18`) — ver o item marcado no checklist de frontend. Riscado
em vez de apagado, para quem tiver lido a lista anterior confirmar o que saiu. **Com ele, os
quatro itens que restam são fluxo de negócio, não tela.**

~~5. **A TELA de medidas** — e junto dela a **tela de leitura** das medidas já gravadas.~~
**PAGO na Etapa 29** (`d0a9f7c..75f183f`). Riscado em vez de apagado, para quem tiver lido a lista
anterior confirmar o que saiu.

**O que NÃO conta para a cor, porque é decisão de negócio declarada e não funcionalidade
faltante:** o plano por **família** (**B59**), a obrigatoriedade do instrumento (**B61**) e a
ressalva do bloqueio avulso fora do perfil QUALIDADE (**B56**).

**E dois itens antigos desta spec continuam abertos e não entraram na conta acima porque são
pendências, não checklist:** reprovar por **lote** não está ligado à inspeção (seção abaixo) e
material reprovado fica bloqueado sem vínculo ao recebimento de origem (seção abaixo).

## Pendência criada por esta etapa

**Material reprovado fica bloqueado até alguém desbloquear e dar baixa manual — sem vínculo
estruturado ao recebimento de origem.** `REPROVACAO_INSPECAO`/`DECISAO_INSPECAO` movem o material
para `quantidade_bloqueada` e ele fica lá; não existe hoje nenhuma saída automática ou fluxo que
consuma esse bloqueio rumo a uma devolução ao fornecedor. Alguém precisa, manualmente,
desbloquear (`POST /materiais/:id/desbloquear`) e então lançar uma saída separada — os dois passos
não estão amarrados um ao outro nem ao `recebimento_id` que originou a reprovação. O campo
`encaminhamento` (`DEVOLVER` | `ANALISE_ENGENHARIA` | `SUBSTITUICAO`), registrado em
`inspecoes_recebimento_almoxarifado` na decisão, é o que vai permitir à **feature 12
(Devoluções)** montar a fila do que precisa voltar ao fornecedor — mas a feature 12 ainda não
existe com esse consumo. Até lá, saber o que está bloqueado por reprovação de inspeção exige
cruzar `materiais_almoxarifado.quantidade_bloqueada` com o histórico de `inspecoes_recebimento_almoxarifado`.

> ### ✅ FECHADA NA ETAPA 45 (2026-09-29) — e o texto acima fica, porque descreve o problema
>
> **O que era:** o material reprovado ficava em `quantidade_bloqueada` e **nada** o consumia rumo a
> uma devolução; era preciso desbloquear à mão e lançar uma saída separada, sem amarração entre os
> dois atos nem com o recebimento de origem.
>
> **O que passou a existir:** a não conformidade da inspeção, decidida `DEVOLVER`, tem um **registro
> de execução** (`POST /nao-conformidades/:id/executar`) que faz **um** movimento
> `DEVOLUCAO_FORNECEDOR` baixando **ao mesmo tempo** o físico e o bloqueado, do **lote** que entrou
> naquele recebimento, com o número da NC em `documento_vinculado`. Os dois atos que esta seção pedia
> para amarrar são agora **um**, e o vínculo ao recebimento existe pela cadeia
> `nc.referencia_id → inspecao → recebimento_item → recebimento`.
>
> ⚠️ **Duas frases desta seção ESTAVAM ERRADAS e não são só desatualização.** (1) *"a feature 12
> ainda não existe com esse consumo"* — a feature 12 existia desde a Etapa 7 (2026-08-12); o que não
> existia era a **devolução ao fornecedor** dentro dela, que era um item desmarcado do checklist
> dela. (2) O texto supõe que a fila do que voltar ao fornecedor sairia do campo `encaminhamento` da
> inspeção — **não é de lá que ela sai**: a fila é
> `GET /nao-conformidades?execucao=PENDENTE`, montada a partir do **documento**, e não do campo da
> inspeção. Quem seguisse a prescrição construiria a fila no lugar errado.
>
> **O que NÃO fechou, e é o furo C64 das novidades:** o documento recusado por **série** ou por
> **lote não identificável** fica preso em *Pendente de execução*, e nada em tela nenhuma o destrava.

## Pendência criada pela Etapa 6 (2026-08-09) — reprovar por LOTE não está ligado à inspeção

**A Etapa 6 entregou metade do caminho, e a metade que falta é justamente esta feature.** O lote
agora tem status `REPROVADO` (`lotService.mudarStatusLote`, `b7035dd`), a rota que o muda existe
(`PUT /api/almoxarifado/lotes/:id/status`, perm. `inspecionar`, justificativa obrigatória,
auditada — `8dfeb0c`) e o motor **recusa a saída de lote reprovado** (`65d78fd`).

Mas `inspectionService.decidirInspecao` **não sabe que lotes existem**: reprovar continua movendo
quantidade do material inteiro de `quantidade_em_inspecao` para `quantidade_bloqueada`, sem tocar
em `lotes_almoxarifado`. Consequência prática: reprovar 10 de um lote de 100 bloqueia 10 unidades
**do material**, não daquele lote — o lote específico continua `ATIVO` e sai normalmente, e é a
guarda genérica de material bloqueado que segura a conta. Um operador que reprovou o lote `X` e vê
o lote `X` ainda saindo pela tela de movimentação está vendo o comportamento correto do código e
errado do negócio.

**Não é regressão nem esquecimento:** o plano da Etapa 6 declarou isso explicitamente na
auto-revisão ("uma decisão do design não virou task de código de propósito"), porque ligar os dois
é mudança **nesta** feature (09) e não na 10 — mexe em `decidirInspecao`, no gate de permissão e no
registro de inspeção, e precisa decidir o que acontece quando a decisão é **parcial** (aprovar 90 e
reprovar 10 de um mesmo lote não tem representação hoje: status é do lote inteiro, e a Etapa 6
decidiu de propósito que retenção por lote é **status, não quantidade**).

O caminho natural: quando o item de recebimento tiver `lote_id`
(`recebimentos_material_itens_almoxarifado.lote_id`, escrito desde `64686b1` e **ainda sem
leitor**), a reprovação total daquele item chama `mudarStatusLote(..., 'REPROVADO', motivo)` junto
do efeito de saldo. A reprovação parcial fica em aberto até alguém decidir se vira split de lote.

## Limitações verificadas (não são bugs, são trade-offs documentados)

- **Backfill da coluna `quantidade_em_inspecao` do item é ambíguo quando dois itens do MESMO
  recebimento compartilham o MESMO material** (incomum, mas possível): a migração
  (`migrateBackfillItemQuantidadeEmInspecao`, `schema.js`) só aplica quando o par
  (`recebimento_id`, `material_id`) é inequívoco — exatamente um item. Quando é ambíguo, o(s)
  item(ns) ficam com a coluna em `0` e somem da fila de pendentes, **sem log de aviso**. É seguro
  (nunca produz um número errado, porque não adivinha) mas é silencioso para o operador — só afeta
  bancos que já tinham retenção **antes** da coluna existir (janela entre `4db5e11`/`dc841f2` e
  `91184ca`/`436eed2`).
- **O livro perdeu o split aprovado/reprovado.** A decisão de inspeção grava uma única linha
  `DECISAO_INSPECAO` em `movimentacoes_almoxarifado` com o retido inteiro em `quantidade`; a
  divisão entre aprovado e reprovado só existe em `inspecoes_recebimento_almoxarifado`
  (`quantidade_aprovada`/`quantidade_reprovada`), não como colunas na própria movimentação.
  Trade-off aceito para fechar o claim atômico do material num único `UPDATE` — ver `91184ca`.
- **Movimento de inspeção não é estornável pelo livro** (decidido no review final da etapa). Antes,
  `cancelarMovimentacao` não tinha ramo de reversão para `QUARENTENA`, `LIBERACAO_INSPECAO`,
  `REPROVACAO_INSPECAO` nem `DECISAO_INSPECAO`: estornar gravava a linha `ESTORNO` e marcava a
  original cancelada **sem desfazer** `quantidade_em_inspecao`/`quantidade_bloqueada` — o livro
  afirmava uma reversão que não acontecera. A correção **recusa com 400** em vez de implementar a
  reversão, porque o retido pertence ao ITEM do recebimento
  (`recebimentos_material_itens_almoxarifado.quantidade_em_inspecao`), que `stockService` não
  conhece: devolver só o pool do material recriaria o descasamento item × material que a Task 4
  fechou. `podeEstornar` (`MovimentacoesAlmoxarifado.js`) espelha a lista, para a tela não oferecer
  um botão que só devolveria 400.
- **Rever uma inspeção já concluída não tem caminho no produto** (achado do re-review final,
  2026-08-08). A tela de Inspeções carrega apenas `GET /inspecoes/pendentes`, então o item decidido
  some dela — e o livro recusa o estorno (item acima). O **saldo** continua recuperável por
  `BLOQUEIO`/`DESBLOQUEIO` avulso, ambos com gate `ajustar_estoque` e rastro no livro; o que fica
  imutável é o **registro** da inspeção em `inspecoes_recebimento_almoxarifado`. É feature
  faltante, não inconsistência de saldo: uma correção de erro de inspeção hoje aparece como ajuste
  avulso, sem vínculo com a decisão que a originou.
  **ADENDO (Etapa 27, 2026-08-29):** esta limitação ganhou peso. A partir de agora a inspeção pode
  guardar **medidas dimensionais completas** (valor medido, tolerância do ato, veredito,
  instrumento) — e, como não há caminho para reabrir uma inspeção concluída, **não há caminho para
  ler as medidas** também. Elas nascem sem leitor. Foi **declarado antes de construir**, não
  descoberto depois: está no design da etapa, na letra **C35** das novidades e como item próprio no
  checklist de frontend acima.
- **Retenção não pode nascer da rota genérica de movimentação.** `POST /movimentacoes/v2` tem gate
  `movimentar` (o mais amplo do módulo) e aceitava qualquer tipo do motor, o que tornava decorativo
  o gate das rotas específicas — um `ALMOXARIFE` que toma 403 em `POST /materiais/:id/bloquear`
  (`ajustar_estoque`) conseguia o mesmo efeito com `{tipo:'BLOQUEIO'}` na v2, e `{tipo:'LIBERACAO_INSPECAO'}`
  soltava quarentena sem `inspecionar`, sem registro de inspeção e sem baixar o retido do item (que
  ficava indecidível). A rota agora valida contra `TIPOS_MOVIMENTO_ROTA` (`schemas.js`) =
  `TIPOS_MOVIMENTO` − `ESTORNO` − `TIPOS_RETENCAO` (`schema.js`). É whitelist **da rota**: os
  serviços internos continuam criando os tipos de retenção pelo motor, que é onde mora o gate certo.
- **`LIBERACAO_INSPECAO` e `REPROVACAO_INSPECAO` ficaram sem chamador de produção.** A decisão é um
  único `DECISAO_INSPECAO` atômico, e a rota v2 não os aceita mais. Os ramos e seus testes
  (`quarentenaMotor.api.test.js`) foram mantidos de propósito: são o contrato do motor (guarda no
  `WHERE` em vez de `MAX(0,...)`, retenção nunca toca o físico) que o `DECISAO_INSPECAO` herda.

## Regras essenciais + testes de API exigidos

| Regra | Teste |
|-------|-------|
| Entrada de item que exige inspeção soma ao físico e ao `em_inspecao`; disponível não sobe | `item critico entra no fisico mas fora do disponivel` — `server/tests/api/recebimentoQuarentena.api.test.js` |
| Material em quarentena (`em_inspecao`) não pode sair | `material em quarentena nao pode sair` — `server/tests/api/quarentenaMotor.api.test.js` |
| Saída de material bloqueado (`quantidade_bloqueada`) falha | guarda pré-existente em `stockService.js` (`"Material bloqueado não pode ser utilizado"`), não é uma regra nova desta etapa — sem teste de API dedicado no módulo |
| Aprovar inspeção move o retido para o disponível exatamente uma vez | `aprovar tudo move o retido para o disponivel` + `aprovar duas vezes nao duplica saldo` — `server/tests/api/inspecaoDecisao.api.test.js` |
| Reprovar move de `em_inspecao` para `bloqueada` num único movimento, sem reabrir o disponível no meio | `reprovar move o retido para bloqueado, sem tirar do galpao` — mesmo arquivo, via `DECISAO_INSPECAO` (`stockService.js`) |
| Aprovação parcial: aprovado vai ao disponível, reprovado ao bloqueado, soma = retido | `aprovacao parcial divide entre disponivel e bloqueado` + `aprovado + reprovado tem de fechar com o retido` — mesmo arquivo |
| Reprovar registra o encaminhamento pretendido; encaminhamento inválido é recusado | `reprovar registra o encaminhamento pretendido` + `encaminhamento invalido e recusado` — mesmo arquivo |
| Bloquear/desbloquear avulso exige justificativa e gera movimentação no livro | `BLOQUEIO sem justificativa e recusado`, `bloqueio avulso tira do disponivel e deixa rastro` — `bloqueioGuardas.api.test.js` e `inspecaoDecisao.api.test.js` |
| Desbloquear devolve ao disponível e não passa do que estava bloqueado | `DESBLOQUEIO acima do bloqueado falha em vez de saturar` — `bloqueioGuardas.api.test.js` |
| **Etapa 97** — o bloqueio avulso não passa do físico não retido menos a caixa sem reserva (sem contar o reservado); o `BLOQUEIO` interno da devolução para quarentena passa; o estorno do `DESBLOQUEIO` não leva a caixa | `[97 RN-08] pela rota (POST /materiais/:id/bloquear)…`, `[97 RN-08] (forma da Fase 2, I-5) bloqueio avulso pelo servico…`, `[97 RN-08] a devolucao para QUARENTENA (BLOQUEIO interno, sem a opcao) continua 201…`, `[97 RN-01] (Fase 2, B-2) estorno do DESBLOQUEIO avulso…` — `portasAvulsasCaixa.api.test.js` (`65dc74b2`, `9dbf11c0`) |
| Devolução para quarentena continua bloqueando (a retenção vale também para a entrada vinda de devolução) | `devolucao para quarentena continua bloqueando (regressao returnService)` — `bloqueioGuardas.api.test.js` |
| Decisão concorrente para o mesmo item não duplica saldo nem libera material reprovado | `decisao parcial concorrente nao duplica saldo nem libera material reprovado` — `inspecaoDecisao.api.test.js` (`91184ca`) |
| Rotas exigem a permissão correta (`inspecionar` / `ajustar_estoque`) e 403 não altera saldo | `POST inspecionar sem permissao retorna 403...`, `POST bloquear sem permissao retorna 403...`, `POST desbloquear sem permissao retorna 403...` — `server/tests/api/inspecaoRotas.api.test.js` |
| A rota genérica de movimentação não pode criar retenção (o gate das rotas específicas não é decorativo) | `v2 recusa os tipos de retencao (so nascem dos servicos com o gate certo)` + `v2 continua aceitando os tipos operacionais do formulario` — `server/tests/api/movimentacoes.api.test.js` |
| Movimento de inspeção não é estornável pelo livro, e a recusa não deixa o movimento preso como cancelado | `estorno de QUARENTENA e recusado...`, `estorno de DECISAO_INSPECAO e recusado...` — `server/tests/api/estorno.api.test.js`; na tela, `MovimentacoesAlmoxarifado.test.js` |
| Estorno de `BLOQUEIO` já desfeito recusa em vez de saturar (não cria bloqueado sem lastro) | `estorno de BLOQUEIO ja desfeito recusa em vez de saturar (bloqueio fantasma)` — `server/tests/api/estorno.api.test.js` |
| `AJUSTE` por localização (e seu estorno) não zera a retenção do material | `AJUSTE por localizacao nao evapora a quarentena do material` + `estorno de AJUSTE por localizacao nao evapora a reserva do material` — `server/tests/api/ajusteLocalizacao.api.test.js` |
| Quantidade não numérica é recusada com 400 (NaN não pode contornar a guarda de fechamento) | `POST inspecionar com quantidade nao numerica retorna 400...` + `POST bloquear/desbloquear com quantidade nao numerica retorna 400` — `server/tests/api/inspecaoRotas.api.test.js` |
| Lote reprovado não sai para consumo | ✅ **no motor**: `saida de lote reprovado falha` + `saida de lote bloqueado falha, e liberar o lote destrava` — `server/tests/api/loteGuardasSaida.api.test.js` (Etapa 6, `65d78fd`). **Correção de 2026-08-09:** esta linha dizia *"não implementado — depende do controle de lote/série (feature 10), que ainda não existe"*. A feature 10 (lotes) **existe** desde a Etapa 6 e o motor recusa a saída. O que continua faltando é a **inspeção marcar o lote** — ver a pendência abaixo |
| Medida fora da tolerância liga `divergencia_dimensional` **sozinha**, sem o payload marcar; todas dentro **zeram** a flag mesmo com o payload mandando 1 | `(1) RN-03 medida FORA da tolerancia liga divergencia_dimensional SEM o payload marcar` + `(2) RN-03 todas DENTRO zeram a flag mesmo com o payload mandando 1` — `server/tests/api/medidasInspecao.api.test.js` (Etapa 27, `964cf57`) |
| Peça no limite **exato** da tolerância é conforme (epsilon `1e-6`; sem ele 12,3% reprovariam) | `limite inferior exato e conforme` / `limite superior exato e conforme` — `toleranciaInspecao.api.test.js` (`bae9350`), e `(4) RN-02 a medida no limite EXATO da tolerancia e conforme` — `medidasInspecao.api.test.js` |
| Instrumento que exige calibração e não tem vigente **não mede** (400 com a literal do vizinho); vigente aceita; inexistente/inativo é **404**, não 500 | `(5)`, `(6)`, `(7)`, `(8)` — `medidasInspecao.api.test.js` |
| **Etapa 177 (Fase 5, B1146):** instrumento **BAIXADA** não mede, mesmo com calibração vigente — 400 *"Ferramenta baixada não pode ser usada em medição (⟨nome⟩)"*, antes do claim de saldo. Na tela, a baixada aparece *"(baixada — não mede)"* e desabilitada. *(Esta linha dizia ainda que "os outros status (PERDIDA, AVARIADA, EM_MANUTENCAO, BLOQUEADA) continuam medindo" — era o furo **declarado** da B1146, não uma regra; **deixou de valer na Etapa 286**, linha abaixo.)* | `(10b)` — `medidasInspecao.api.test.js` |
| **Etapa 286 (B1676, responde a B1146 pelo caminho reversível):** **PERDIDA, AVARIADA, EM_MANUTENCAO e BLOQUEADA** também não medem — 400 *"Ferramenta ⟨perdida/avariada/em manutenção/bloqueada⟩ não pode ser usada em medição (⟨nome⟩)"*, antes da calibração e do claim; **EMPRESTADA** e DISPONIVEL medem (B1677). Na tela, o motivo no seletor; o instrumento *em uso com restrição* avisa ao ser escolhido (B1678); a recusa pelo instrumento recarrega a lista (B1679). `c4a3facd`, `3f259dae` | `(10c)` a `(10g)` — `medidasInspecao.api.test.js`; `(5b)` a `(5g)` — `InspecoesAlmoxarifado.test.js` (`11ee369a`, Fase 5) |
| Editar o plano depois **não** reescreve inspeção antiga (valores congelados no ato) | `(11) RN-05 ...` — `medidasInspecao.api.test.js`; e `(4)`/`(5)` de `inspecaoIntegracao.api.test.js` (`cdb64a6`), pela rota |
| `valor_medido` não numérico (`'12,4'`) é **400** e **nada** é gravado — nunca reprovação com `NULL` | `(16)` — `medidasInspecao.api.test.js`; e `valor nao numerico ...` — `toleranciaInspecao.api.test.js` |
| `medidas: []` **preserva** a marcação manual do payload (array vazio não ativa a derivação) | `(17)` — `medidasInspecao.api.test.js` |
| Toda recusa nova acontece **antes** do claim de saldo (o item mantém `quantidade_em_inspecao`) | asserção presente em **todos** os cenários de recusa de `medidasInspecao.api.test.js` — é o que a sabotagem (d) da Task 3 derrubou em 6 cenários |
| CRUD do plano: criar/listar/editar/desativar, duplicada recusada pelo índice, faixa invertida recusada, gate por perfil | 22 cenários em `server/tests/api/planoInspecao.api.test.js` (Etapa 27, `a15ac3b`) |
| O plano deixa rastro na **tela-contrato** da auditoria (`entidade=plano_inspecao`, rótulo "Plano de inspeção", de/para do nominal) | `(7)` — `server/tests/api/inspecaoIntegracao.api.test.js` (`cdb64a6`) |
| A decisão de inspeção **não** deixa rastro na auditoria (ausência declarada, com a metade positiva ao lado) | `(8)` — `server/tests/api/inspecaoIntegracao.api.test.js` |
| Desvio autorizado exige responsável + justificativa e fica registrado | não implementado — fora do escopo da Etapa 5 |
| NC `SUCATEAR`: a viabilidade é uma função pura com a precedência de recusas; o `/executar` recusa o possível e só registra sem baixa com motivo; as três portas (44/45/69) olham os três carimbos; o cartão *Material reprovado* exclui o sucateado | `sucateamentoReprovadoRegra.api.test.js` (13) — Etapa 69, `db8fa69`; `encaminhamentoExecucao` (9)/(9b)/(16) e `encaminhamentoRotas` (7) mudados de propósito (o `SUCATEAR` saiu do laço "registram sem mover") |
| A cadeia receber → reprovar → NC → solicitar → duas assinaturas → bloqueado zera, com o lote do certificado nascendo Bloqueado | `sucateamentoReprovadoIntegracao.api.test.js` (12, pelas rotas) — `7c0676c`, `c517248`, `827d655` |
| A decisão da inspeção reserva a parte aprovada para quem esperava (ordem da fila, teto = aprovado, resposta inalterada, Qualidade pelo gate real) | `inspecaoReservaLiberacao.api.test.js` (15) — Etapa 75, `f149977b` |
| A NC que aceita reserva o liberado; as outras quatro decisões e o `SEM_BLOQUEIO` não | `ncReservaLiberacao.api.test.js` (10) — `c4d9212c` |
| A jornada: nota retida → nada reservado → inspeção 5/1 → reservas e e-mails → aprovada depois não leva → NC aceita completa quem faltava | `inspecaoReservaLiberacaoIntegracao.api.test.js` (13, perfis reais) — `82b7fd75` |

## Dependências

- 08 (recebimento dá entrada retida; este README decide o que a 08 apenas reteve) · 03 (efeitos no saldo via movimentação) · **10 (lotes existem desde a Etapa 6 e o motor recusa lote reprovado; ligar `decidirInspecao` ao lote é pendência DESTA feature — ver seção acima. Séries continuam ausentes, Etapa 6b)** · 12 (Devoluções — vai consumir o `encaminhamento` registrado aqui) · **16 (calibração de instrumentos — a ligação FOI FEITA na Etapa 27: `decidirInspecao` chama `toolService.calibracaoVigente` por require direto, sem ciclo, e instrumento vencido recusa a medida. A linha anterior desta spec dizia que "plano de inspeção com medidas depende disso" como se fosse bloqueio pendente; a dependência está SATISFEITA)**.

## Etapa 97 — o bloqueio avulso ganha guarda, sem tirar da qualidade o bloqueio do reservado (2026-10-09)

Plano: `docs/superpowers/plans/2026-10-09-almoxarifado-etapa97-portas-avulsas-respeitam-a-caixa.md` (`eb7cd9d8`, Fase 2
`4a9cf5c1`). Range `eb7cd9d8..3fc39310`. A régua da caixa está na feature 03; aqui, só o que toca a inspeção.

**O que estava errado (Fase 0, medido no HEAD `b15640f3`):** o `BLOQUEIO` do motor não tinha guarda nenhuma — bloquear
**10** com físico 4, sem caixa, → 200 e bloqueado 10 (P6, lacuna anterior à etapa). E, com 4 separados na caixa sem
reserva de uma requisição (físico 4), bloquear 4 → 200 e a entrega ficava presa em *"Máximo: 0"*.

**Entregue:**
- [x] **A guarda do bloqueio avulso** — `65dc74b2` (o motor: `BLOQUEIO` com `{ bloqueioAvulso: true }`, claim no
  `UPDATE`), `9dbf11c0` (`inspectionService.bloquearMaterial` passa a opção — sem ela a guarda existia no motor e a tela
  não a acionava). Bloqueável = físico − bloqueado − em inspeção − em terceiros − caixa sem reserva; recusa 400
  *"Saldo disponível insuficiente para bloquear: ⟨n⟩ ⟨un⟩"* (M4, nova) + o sufixo da caixa quando há caixa. A guarda
  **não conta o reservado**: o plano dizia "inclusive sobre material reservado (libere a reserva antes)" — **estava
  errado** (Fase 2, I-5): o GESTOR bloqueia (`ajustar_estoque`) mas não libera reserva de requisição
  (`liberar_reserva_requisicao` é só ADMINISTRADOR/ALMOXARIFE) e perderia o bloqueio do reservado. Com reserva manual 4
  sobre físico 4: bloquear 4 → 200, 5 → 400.
- [x] **O `BLOQUEIO` interno não muda** — a devolução para quarentena (sem a opção) continua 201 e bloqueia o devolvido,
  mesmo com caixa; desde a Fase 5 (`3810f79a`) as duas pernas dela correm sob uma trava do material (feature 12).
- [x] **O estorno do `DESBLOQUEIO` não leva a caixa** — `65dc74b2` (Fase 2, B-2): antes somava ao bloqueado sem guarda;
  agora claim pelo livre de caixa, recusa *"Não é possível estornar o desbloqueio: saldo disponível insuficiente para
  bloquear de novo: ⟨n⟩ ⟨un⟩"* (M9) + sufixo. É mais estrito que o bloqueio avulso (conta o reservado): o estorno corrige
  o livro, não é retenção de qualidade — declarado.

**Fica de fora (declarado):**
- ~~**C190 (aberto):**~~ *(resolvido do lado da entrega na Etapa 98 — `55bc2165`, `cc130a86`; e **estava incompleto**: com
  bloqueio parcial a prévia anunciava o resto e o motor recusava tudo — C196. Ver a seção "Etapa 98".)* Texto original:
  bloquear material reservado **e já separado** (a reserva da requisição coberta pela caixa) é
  aceito — a guarda não conta o reservado — e prende a entrega em *"Máximo: 0"* sem nomear o bloqueio.
- O gate dos botões avulsos continua `ajustar_estoque` (B56, como antes). Nenhuma rota nova, nenhum campo novo.

**Testes:** `portasAvulsasCaixa.api.test.js` — *"[97 RN-08] (forma da Fase 2, I-5) bloqueio avulso pelo servico:
bloquear 10 com fisico 4 -> 400; com reserva manual 4: 5 -> 400, 4 -> 201; montagem: 1 -> 400 com S; o BLOQUEIO interno
(sem a opcao) passa"*, *"[97 RN-08] pela rota (POST /materiais/:id/bloquear): 10 com fisico 4 -> 400 M4; 4 -> 200; com
reserva manual 4: 5 -> 400, 4 -> 200; montagem: 1 -> 400 M4+S e A entrega 4"*, *"[97 RN-08] a devolucao para QUARENTENA
(BLOQUEIO interno, sem a opcao) continua 201 e bloqueia o devolvido, mesmo com caixa"*, *"[97 RN-01] (Fase 2, B-2)
estorno do DESBLOQUEIO avulso (entra 4, bloqueia 4, desbloqueia 4, separa 4): 400 M9; A entrega 4"*;
`portasAvulsasCaixaIntegracao.api.test.js` — *"[97 T3 C1]"* (bloquear pela rota) e *"[97 F5-A]"* (o estorno do
`DESBLOQUEIO` é uma das quatro portas da corrida). `test:api` 338/338 (4163 ✓).

## Etapa 98 — o C190 visto da qualidade (2026-10-09)

Plano: `docs/superpowers/plans/2026-10-09-almoxarifado-etapa98-devolver-da-caixa-a-prateleira.md`. Range
`6e61cb27..b7fc06a0`. A regra está na feature 07 (B509, B513, B514).

- [x] **A guarda do bloqueio avulso não muda** — continua sem contar o reservado (I-5 da 97); o bloqueio do reservado já
  separado continua 200. Descartado fazer a guarda contar a caixa coberta (B509 (ii)): o GESTOR bloqueia mas não libera
  reserva de requisição.
- [x] **A entrega diz o que o bloqueio retém** — `55bc2165`, `cc130a86`: com o disponível do material negativo, a fila mostra
  AGUARDANDO_SALDO, o detalhe 0, e entregar → 400 com a E190, que lista as retenções > 0 na ordem *"⟨b⟩ ⟨un⟩
  bloqueados"*, *"⟨i⟩ ⟨un⟩ em inspeção"*, *"⟨t⟩ ⟨un⟩ em terceiros"* e manda liberar reserva (desta requisição só quando
  destrava) ou desbloquear. A liberação da reserva solta a entrega (`[98 RN-12]`, `[98 T5 C4]`).
- [x] **A49** — a consulta de produção acha as requisições presas por isso (feature 07).

**Fica de fora:** o bloqueio de qualidade avisar, no ato, que vai prender uma requisição separada — não pedido; a A49 acha
o legado.

## Etapa 161 — as listas que mostravam o filtro anterior (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa161-respostas-velhas-e-o-dia-local.md`. Consertos técnicos, sem regra de acesso nova e sem mexer em saldo; o status da feature não muda.

- [x] **RN-161.02 (C396)** — as Inspeções pendentes, o Histórico de inspeções e as Não conformidades: só a resposta do último pedido mexe na lista (a de um filtro anterior que chega depois, o erro dela e o fim do *carregando* dela são descartados; quem chama com `await` continua recebendo uma promessa que resolve) — `f2a10ffe`.
- [x] **Fase 5 (r1, resíduo de antes)** — a data das Inspeções pendentes (a entrada = o `created_at` do recebimento) e do Histórico (`data_inspecao`, `CURRENT_TIMESTAMP`) pelo leitor de instante (era lida como hora local: à noite, o dia de amanhã) — `84353119`.
- [x] **Os dias em espera** (`InspecoesAlmoxarifado.js:109`, `new Date(created_at)` — 3 h de erro) — resolvido na Etapa 162 (C405, `d5c430b4` — ver a seção abaixo).

## Etapa 162 — os dias em espera (2026-10-20)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa162-o-dia-de-brasilia-nos-relatorios-e-nas-reservas.md`. O status da feature não muda.

- [x] **RN-162.08 (C405, B1036)** — os *dias em espera* das Inspeções pendentes pelo `lerInstanteDoBanco` (o `created_at` lido como UTC), em blocos
  de 24 h (descartado: dias de calendário — mudança de régua, não de fuso) — `d5c430b4`.

## Etapa 245 — a devolução ao fornecedor de peça com número de série ensina o caminho (2026-11-18)

Plano: `docs/superpowers/plans/2026-11-18-almoxarifado-etapa245-devolucao-fornecedor-peca-com-serie.md`. O status da feature não muda (🟢).

**Correção (a estimativa estava errada, não esta spec):** o item 4 da estimativa de 18/11 supunha que a execução de *Devolver ao
fornecedor* baixava peça com série sem registrar o lote. **Não baixa**: a execução recusa material com série desde a Etapa 45 (RN-13, nível
6). O que estava errado era a **recusa**, que ensinava um caminho incompleto (*"dê baixa pela tela de Movimentações"*): sem o desbloqueio, a
Saída é recusada (tudo reprovado) ou deixa peça boa presa no bloqueio (parte reprovada). A frase *"depois de dar a baixa das séries em
Movimentações, a Qualidade cancela"* do manual tinha o mesmo furo — corrigida lá.

- [x] **RN-245.01/.02** — a recusa pelo fluxo real (com e sem controle de lote), nada gravado, com a literal nova dos três passos e de quem
  faz cada um — `4f52e829`, `c3ea407d` (Fase 5: quem faz cada passo).
- [x] **RN-245.03** — o caminho fecha pela rota: tudo reprovado (a Saída direta recusada; desbloquear → Saída com o lote → cancelar) e parte
  reprovada (bloqueado 0) — `4f52e829`.
- [x] **RN-245.04** — `execucao_recusada_por_serie` na lista e no `GET /:id`, amarrado ao `/executar` — `4f52e829`; Fase 5 (só DECIDIDA
  sem execução; a NC automática do recebimento fica 0, presa por teste) — `c3ea407d`.
- [x] **RN-245.05** — a janela **Registrar execução** avisa antes e apaga o botão — `f1235e25`, `c3ea407d`.
- [ ] **Aceitar série na execução** (escolher as séries na janela e baixar pelo lote delas) — **fora de propósito** (B1555): muda a decisão da
  Etapa 45 e mexe no motor; o caminho de três passos fecha.
- [ ] **O sucateamento pela NC de material com série** — não medido (D (245) 2).

## Etapa 299 — a vírgula nas telas de trabalho (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa299-virgula-nas-requisicoes-e-recebimentos.md` (B1703). Só tela; o status não muda.

- [x] **RN-299.06** — a fila *"2,5 PC"*, *"retido 2,5 PC"*, *"esperada 4,5 · recebida 2,5"*, *"L1 — 2,5 bloqueado(s)"*, *"Sem lote — 0,5"*, *"Aprovado + reprovado (0,3) precisa fechar com o retido (2,5)"* e o histórico *"1,5 / 0,5 PC"* — `064a7977`.
- [ ] A **faixa de tolerância** (*"[10.005 ; 10.021]"*) com vírgula — **fora, de propósito** (B1703 4): o valor medido é digitado com ponto decimal e a vírgula é recusada.

Testes: três cenários `[RN-299.06]` no fim de `InspecoesAlmoxarifado.test.js`.

## Etapa 301 — a vírgula no "Informe o lote", na não conformidade e na decisão (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa301-virgula-na-entrega-inspecao-devolucao-e-recebimento.md` (B1705). Só texto; o campo numérico do erro (`sem_lote`) continua número.

- [x] **RN-301.03** — *"Informe o lote: só 0,5 UN bloqueado(s) sem lote — o resto está em lote (L1: 1,5)"* — `9e3aa3f7`.
- [x] **RN-301.04** — as frases da liberação e da devolução pela não conformidade (*"… só 0,5 UN do bloqueado está sem lote e a reprovação tem 1,5 UN … (… em lote: L1: 1,5)"*, *"O lote L1 tem só 0,5 UN …"*) mudam junto com o *"Informe o lote"* — `9e3aa3f7`. Sem teste com fração (conferidas pela leitura; a do sucateamento, de mesma forma, tem — spec 15).
- [x] **RN-301.05** — *"Aprovado + reprovado (0,3) tem de fechar com o retido (1)"* — `9e3aa3f7`.
- [x] **RN-301.08** — *"Quantidade em inspeção insuficiente: 0,5"* (Etapa 300, sem teste próprio até aqui) — teste em `9e3aa3f7`.

Testes: `virgulaNaEntregaEInspecao.api.test.js`, `quantidadeArredondadaServicos.api.test.js`.

## Etapa 302 — a vírgula no resto da não conformidade (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa302-virgula-no-resto-das-mensagens.md` (B1706). Só texto; nenhum campo do JSON muda.

- [x] **RN-302.02** — o lote sem saldo, a recusa sem bloqueio e a sem físico, as mensagens do efeito (liberado, devolvido) e os dois estornos da entrada com inspeção (*"Esta entrada tem 0,5 UN em inspeção"*, *"… teve 0,5 UN reprovado(s)"*) — `858b12a0`.
- [ ] O motivo e a descrição **gravados** da não conformidade de quantidade (*"Recebido 2.5 de 2 esperada"*) — **fora** (B1706 2), texto gravado.

Sem teste com fração (conferidas pela leitura; os testes de inteiros continuam verdes).
