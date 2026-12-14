# 01 — Cadastros de Materiais

> **+ Etapa 360 (2026-12-14, `58d10706`, `86a6ae4d`; B1778 a B1782): a *"Escolha da lista obrigatória"* vale também no estorno, no bloqueio,
> no desbloqueio e na devolução** — `TIPOS_OBRIGATORIAVEIS` ganha `ESTORNO`, `BLOQUEIO`, `DESBLOQUEIO` e `DEVOLUCAO_DE_MATERIAL` (a caixa da tela de
> Devoluções; `DEVOLUCAO` continua sendo a da Nova Movimentação), todas desligadas. Marcada, `exigirMotivoDaLista` recusa o gesto sem `motivo_id`
> **antes** de mexer em estoque: o estorno na rota (antes de `cancelarMovimentacao`, fora da trava), o bloqueio/desbloqueio e a devolução no serviço
> (antes do motor / do `INSERT`). A decisão da NC **não** segue a caixa DESBLOQUEIO (B1781). As janelas tiram *"Outro (digitar)"*, avisam antes de
> enviar e travam com a lista vazia. As afirmações *"Ficou de fora, de propósito: o estorno/bloqueio/desbloqueio obrigatório"* abaixo **deixaram de
> valer** (estavam certas até a 359).

> **+ Etapa 355 (2026-12-14, `742f1356`; B1767, B1768): o filtro *Status* da lista de Materiais ganha *Baixo* e segue o selo da linha** (`getStatus` → `situacao`, `filtrarPorStatus`; só *Inativos* vai ao servidor) — a C398 abaixo, que esta spec dava como "fica", **foi resolvida** (a régua do P.O. respondida na projeção da semana: *"até 1,5 × o mínimo"*). Seção "Etapa 355" no fim. O status da feature não muda.

> **+ Etapa 353 (2026-12-14, `f4c5a69f`, `e90fa8a9`; B1757 a B1760): o motivo da lista aparece na lista de devoluções e no documento da não
> conformidade**, lido do lançamento (sem coluna nem índice novos): `GET /devolucoes` e `GET /nao-conformidades` (e `/:id`) ganham
> `motivo_da_lista_id` e `motivo_da_lista` (o nome do cadastro hoje, com *"(desativado)"*); a tela de Devoluções ganha a coluna *"Motivo da lista"* e o
> painel de detalhes da NC a linha *"Motivo da lista: ⟨nome⟩"*. Fecha a D (347) 1 e a D (348) 1.

> **+ Etapa 352 (2026-12-14, `3602a256`, `923e7b13`; B1752 a B1756): a conclusão da contagem do inventário aceita o motivo da lista** — a última
> fatia da D (341) 1. `AJUSTE_INVENTARIO` entra no cadastro de motivos (`/tipos` com 19) **e** na *"Escolha da lista obrigatória"* (marcado, a
> conclusão com `aplicar_ajustes` sem `motivo_id` → 400 com as literais da 342); o `motivo_id` é julgado na rota depois do 403 e da justificativa,
> antes de ler a conferência e da `comLockDosMateriais`; **cada** AJUSTE_INVENTARIO grava o id pelo 4º argumento e *"Nome — justificativa"*, com o
> `motivo` fixo *"Ajuste de conferência ⟨número⟩"*; `motivo_id` sem `aplicar_ajustes` → 400 *"O motivo da lista só vale ao aplicar os ajustes"*. O
> modal **Concluir** ganhou *"Motivo da lista (opcional)"* (`#inv-motivo-lista`; com a obrigatória, *"Motivo da lista *"* e Confirmar travado).
> *Ajustes por motivo* passa a contar o ajuste de inventário com motivo no nome do motivo (B1755).

> **+ Etapa 348 (2026-12-13, `31b1706a`, `cb97e8aa`; B1744 a B1748): a decisão da não conformidade aceita o motivo da lista na
> liberação — complemento opcional da justificativa, só em ACEITAR / ACEITAR_SOB_DESVIO (nas outras, 400 *"O motivo da lista só vale para Aceitar ou
> Aceitar sob desvio"*), julgado contra DESBLOQUEIO (já tipo do cadastro desde a 346 — o cadastro não muda) antes de ler a NC e da trava; o
> DESBLOQUEIO da liberação grava o id pelo 4º argumento e *"Nome — justificativa"*, com o `motivo` fixo *"Liberação por não conformidade"* (a recusa
> do estorno continua casando); o modal Decidir oferece o campo opcional.** 5ª fatia da D (341) 1. O inventário ficou de fora (B1744): o
> `AJUSTE_INVENTARIO` é tipo dedicado e não está no cadastro.
>
> **+ Etapa 347 (2026-12-13, `084060c0`, `834c8947`; B1739 a B1743): a devolução aceita o motivo da lista como complemento do código fixo — o
> cadastro **não** muda (DEVOLUCAO já era um dos 15 tipos da rota, o tipo simples da v2; `GET /tipos` continua com 18), `POST /devolucoes` aceita
> `motivo_id` opcional junto com o `motivo` (o código, ainda obrigatório), julgado antes do `INSERT` da devolução e fora da trava, e grava o id nas
> pernas ENTRADA_DEVOLUCAO, SUCATA e RETRABALHO (não no BLOQUEIO da quarentena); a janela Nova devolução oferece o campo opcional.** 4ª fatia da
> D (341) 1. O status não muda (🟡: o de antes).

> **+ Etapa 346 (2026-12-13, `6371efa4`, `93b722a6`; B1735 a B1738): o desbloqueio avulso aceita o motivo da lista — o cadastro de motivos aceita
> o tipo DESBLOQUEIO (`TIPOS_DE_MOTIVO`, `GET /tipos` com 18), `POST /materiais/:id/desbloquear` aceita `{ quantidade, motivo_id, justificativa?,
> lote_id? }` e grava o `motivo_id` na linha DESBLOQUEIO (o `motivo` continua *"Desbloqueio avulso"* — nunca o da liberação por NC), e a janela
> Desbloquear Material oferece a lista.** 3ª fatia da D (341) 1. O status não muda (🟡: o de antes).

> **+ Etapa 345 (2026-12-13, `112737b6`, `3cb6ecda`; B1731 a B1734): o bloqueio avulso aceita o motivo da lista — o cadastro de motivos aceita o
> tipo BLOQUEIO (`TIPOS_DE_MOTIVO`, `GET /tipos` com 17), `POST /materiais/:id/bloquear` aceita `{ quantidade, motivo_id, justificativa? }` e grava
> o `motivo_id` na linha BLOQUEIO (o `motivo` continua *"Bloqueio avulso"*), e a janela Bloquear Material oferece a lista.** 2ª fatia da D (341) 1.
> O status não muda (🟡: o de antes).

> **+ Etapa 344 (2026-12-12, `8dcfb3ca`, `24a5afbe`; B1727 a B1730): o estorno aceita o motivo da lista — o cadastro de motivos aceita o tipo
> ESTORNO (`TIPOS_DE_MOTIVO`), `POST /movimentacoes/:id/cancelar` aceita `{ motivo_id, justificativa? }` e grava o `motivo_id` na linha ESTORNO, e a
> janela de estorno oferece a lista.** 1ª fatia da D (341) 1. O status não muda (🟡: o de antes).

> **+ Etapa 343 (2026-12-12, `5499fa24`, `c38573a4`; B1724 a B1726): as telas de movimentação seguem a escolha da lista obrigatória — no tipo
> marcado, a Nova Movimentação e a janela rápida de Materiais não oferecem *"Outro (digitar)"*, apagam o texto digitado antes da lista, param no
> Registrar sem motivo e travam o Registrar quando o tipo não tem motivo ativo; lê `GET /motivos-movimentacao/obrigatorios` (falha aberta).** 2ª parte:
> o item *"tornar obrigatório escolher do cadastro"* **fecha**. O status não muda (🟡: o de antes).

> **+ Etapa 342 (2026-12-12, `70e5cd0b`, `a7879f44`; B1720 a B1723): a escolha do motivo da lista pode ficar obrigatória por tipo — configurável na
> aba Motivos de Movimentação, desligada por padrão, conferida só nas três portas manuais (v1, v2, `/transferencias`) e nunca no motor.** 1ª parte
> do item *"tornar obrigatório escolher do cadastro"*; o status não muda (🟡: falta esconder o *"Outro (digitar)"* do tipo obrigatório nas telas, e
> o de antes).

> **+ Etapa 341 (2026-12-12, `d1db8209`, `69eb8943`, `a27173da`; B1718, B1719): a entrada e a saída rápidas da tela de Materiais oferecem o motivo do cadastro, e a rota antiga (`POST /movimentacoes`) passa o `motivo_id` ao motor — a parte "v1/modal rápido" do item dos motivos.** O status não muda (🟡: falta o de antes).

> **+ Etapa 340 (2026-12-12, `03e35692`; B1716, B1717): o relatório *Movimentações por motivo* — o item "movimentações por motivo" do checklist dos motivos (que estava incompleto: ajustes e perdas já tinham relatório).** O status não muda (🟡: falta o de antes — os itens 24 a 26 da estimativa de 18/11 e os abertos da spec).

> **+ Etapa 302 (2026-12-01, `858b12a0`; B1706): inativar com saldo (*"o saldo físico é 2,5 (bloqueado 0,5)"*) e ligar ou desligar o controle por lote e por série (*"há 0,3 sem lote atribuído"*, *"o físico é 0,4"*) com vírgula (D (301) 2).** Continua 🟡 pelo que já faltava.

> **⚠️ Regra permanente (12/11/2026, pedido do setor de Compras): cadastro é do Compras; o Almoxarifado só movimenta.**
> O Almoxarifado só consulta os pedidos de compra, registra a entrada (dando baixa no pedido), libera para retirada e registra a
> saída. Material, família/subfamília, categoria, tipo de material, fornecedor e fornecedores do material são cadastrados **no
> Compras**; no Almoxarifado aparecem só para consulta. Feature nova de cadastro nasce no Compras. Texto completo e o que ainda
> contraria a regra: `CLAUDE.md`, seção "Regra de negócio: cadastro é do Compras; o Almoxarifado só movimenta".
> Esta feature descreve telas do Almoxarifado que gravam famílias, categorias e tipos de material: isso **vai para o Compras** (estimativa de 12/11/2026, `docs/estimativas/2026-11/estimativa_2026-11-12_cadastros-so-no-compras.md`).

> **+ Etapa 263 (2026-11-25, `6e9d07ca`): Aplicação, Especificações Técnicas e Descrição saem do formulário de material (pedido de 25/11).**
> - [x] Os três campos fora do cadastro novo e da edição (Compras e consulta do Almoxarifado) — `6e9d07ca`
> - [x] Texto antigo só para leitura (*"⟨Campo⟩ (campo retirado — só leitura)"*), só quando há texto — `6e9d07ca`
> - [x] O POST/PUT não manda as três chaves; o servidor preserva o gravado (provado em `materialCamposRetirados.api.test.js`) — `6e9d07ca`
> - [x] Descrição Técnica e Observações Gerais ficam — `6e9d07ca`
> - [ ] Tirar as colunas do banco — **fora de propósito**: ficam, para o texto antigo continuar lido pela busca e pelo catálogo da requisição (B1619).

> **+ Etapa 160 (2026-10-19, `eaf682e9`, `d5cd52ea`, Fase 5 `ff3e7d78`): a busca da lista de Materiais acha a letra acentuada em qualquer caixa e aparada (C393, B1019), a lista mostra só a resposta do último pedido, e o filtro dos Estoques mínimos apara e não trava com material sem nome (C395)** — ver a seção "Etapa 160", no fim; o status não muda.

> **Status:** 🟡 — **continua 🟡. Etapa 126 (`6a1ecee0..11a12cad`): o *Editar* da aba Famílias manda o nome, o tipo de uso e a descrição
> que leu (`campos_lidos`) e o salvar que desfaria a mudança de outro administrador é recusado nomeando os campos (D (125), B815,
> B816); as outras abas de Configurações seguem a regra do servidor (C261, na feature 23)** — ver a seção "Etapa 126", no fim. Não
> fecha item do checklist. Antes: **Etapa 125 (`13f3f37e..4d07084d`): o formulário de material manda os outros 37 campos que
> leu (`campos_lidos`) e o salvar que desfaria a mudança de outra pessoa — ou do recebimento, no custo — é recusado nomeando os campos
> (D (124), B805, B806, B809); o *Reativar* da aba Famílias não manda o nome (B807); a aba Famílias fica somente leitura para quem o
> servidor recusa (C259, B808)** — ver a seção "Etapa 125", no fim. Não fecha item do checklist. Antes: **Etapa 124 (`a5e9d30f..5b5e3998`): o formulário de material manda a família e a subfamília que
> leu e o salvar que desfaria a mudança de outra pessoa é recusado (D (123), B800); a aba Famílias lista as inativas e as reativa
> sem apagar descrição e tipo de uso (B802, B803)** — ver a seção "Etapa 124", no fim. Não fecha item do checklist. Antes:
> **Etapa 123 (`40b7e08e..0106f6b5`): reorganizar famílias confere e grava no mesmo passo (C221),
> o dono do material tem de estar em Clientes (C216) e o pai 0 deixa de nascer e vira família principal no boot (C223)** — ver a
> seção "Etapa 123", no fim. Não fecha item do checklist (regras de integridade do cadastro). Antes: **Etapa 116 (`fe93cc10..96a90ce2`): o formulário de material manda os controles que leu ao
> abrir e o salvar que desfaria o controle mudado por outra pessoa é recusado (C233); o estorno de Saída com séries (e a
> exclusão de requisição) com a série desligada depois é recusado (C232)** — ver a seção "Etapa 116", no fim. Não fecha item
> do checklist (regra de integridade do cadastro). Antes: **Etapa 115 (`e60e34e1..385d938f`): o salvar que liga ou desliga lote/série grava sob a trava do
> material (C226) e desligar a série com séries em estoque exige `ajustar_estoque` (C225)** — ver a seção "Etapa 115", no
> fim. Não fecha item do checklist (regra de integridade do cadastro). Antes: **Etapa 113 (`508eb6c4..6ed479a6`): inativar material com saldo ou retenção é recusado para
> todos (C217, C227), reativar confere a família (C220) e a lista de Materiais ganha Inativos + Reativar** — ver a seção
> "Etapa 113", no fim. Não fecha item do checklist (regra de integridade do cadastro). Antes: **Etapa 112 (`a8cda2ad..d7b0cae8`): ligar controle por lote ou por série num material
> com saldo não identificado passa a exigir `ajustar_estoque` (C222)** — ver a seção "Etapa 112", no fim. Não fecha item
> do checklist (regra de integridade do cadastro). Antes: **Etapa 110 (`233f4787..e5584a85`): o Saldo Inicial do cadastro passa pelo motor de estoque (C215) e a
> corrida família × cadastro fecha dos dois lados (C218)** — ver a seção "Etapa 110", no fim. Não fecha item do checklist
> (as duas são regra de integridade do cadastro, não campo novo). Antes: **a Etapa 66 fecha mais um item** (motivos de movimentação —
> `de04974..40dd180`). Seguem abertos: tabela de conversões genérica, grupo acima de família,
> **transportadoras e tipos de documento**, `almoxarifadoApi.js`, e o que a Etapa 66 deixou de fora
> do próprio item de motivos (ver o item no checklist). Histórico do status: a Etapa 26 fechou as
> categorias hardcoded; a Etapa 34 pagou a ficha técnica/anexos na tela (`eb89b5e`). Etapa 2 entregue (2026-08-04): ~21 colunas novas no material (técnicos, reposição, controles, ABC, unidades compra/consumo + fatores), subfamílias via `parent_id` em famílias, `MaterialSchema`/`MaterialUpdateSchema` (Zod) com validação e auditoria de criação/atualização, form em 6 seções.
> **Spec original:** seções 4.1, 4.2, 4.3
> **Última atualização:** 2026-10-01 (**Etapa 66 (`de04974..40dd180`) — motivos de movimentação
> viraram cadastro.** Ver a seção "Entregue na Etapa 66", no fim.)
> Antes: 2026-09-16 (**Etapa 34 (`746a106..054f727`) — a tela de materiais ganhou
> anexos.** Clipe na coluna de ações de cada linha abrindo o modal **Anexos** (entidade `material`,
> `eb89b5e`); zero linhas de servidor na etapa inteira. E a frase "plugar aqui é uma linha", que
> esta spec repetia desde a Etapa 32, **estava errada** — ver a correção no item de checklist de
> anexos.)
> Antes: 2026-08-29 (**Etapa 26 (`1bca087..9d86a84`) — o catálogo de categorias
> virou cadastro e as três telas pararam de hardcodar a lista.** Ver a seção "Entregue na Etapa
> 26", no fim.)
> Antes: 2026-08-13 (**Etapa 8c, Task 1 (`028da1e`) — criar material virou serviço
> e o gerador de código passou a aguentar lote.** Ver a seção "Entregue na Etapa 8c, Task 1", no
> fim. Nada disso estava documentado nesta feature até agora.)
> Antes: 2026-08-11 (auditoria spec×código: corrigida a afirmação falsa sobre `controle_lote`/`controle_certificado`; refs de linha trocadas por nomes)
> **📋 Plano de implementação:** [docs/superpowers/plans/2026-08-04-almoxarifado-etapa2-cadastros.md](../../../docs/superpowers/plans/2026-08-04-almoxarifado-etapa2-cadastros.md) — Tasks 3, 4, 6 (subfamílias, campos do material, form) · Design: [docs/superpowers/specs/2026-08-04-almoxarifado-etapa2-cadastros-design.md](../../../docs/superpowers/specs/2026-08-04-almoxarifado-etapa2-cadastros-design.md)

## Objetivo

Cadastro completo de materiais com todos os campos da spec, famílias/subfamílias formais, unidades com conversão e cadastros complementares.

## O que já existe

- Tabela `materiais_almoxarifado` (criada em `services/almoxarifado/schema.js`; colunas v3 e as da Etapa 2 adicionadas via `safeAlter` no mesmo arquivo): codigo UNIQUE, nome, descricao, categoria/categoria_id, familia_id, subcategoria_id, subfamilia_id, unidade, foto, localizacao_padrao_id, quantidade_atual/minima/maxima, custo_unitario/custo_medio, fornecedor_id, ncm, tipo_material, material_critico, controle_lote, controle_certificado, controle_serie, controle_validade, controle_corrida, requer_inspecao, requer_foto, classe_abc, fabricante, codigo_fabricante, peso_unitario, dimensoes, material_construtivo, norma, marca, modelo, aplicacao, ponto_reposicao, lote_economico, unidade_compra/fator_conversao_compra, unidade_consumo/fator_conversao_consumo, permite_saldo_negativo, ativo.
- CRUD completo: rotas GET/POST/PUT/DELETE de `/materiais` em `routes/almoxarifado.js` (validação de família ativa obrigatória, soft delete, foto ≤10 MB, código automático por família/setor). **Desde a Etapa 8c, Task 1 (2026-08-13, `028da1e`), o POST é um chamador magro:** a criação mora em `services/almoxarifado/materialService.createMaterial` — ver a seção do fim; POST/PUT migrados para `validate(MaterialSchema)`/`validate(MaterialUpdateSchema)` (Zod, com coerção de strings do form) na Etapa 2; PUT preserva qualquer campo omitido do payload (inclusive os novos); toda criação/edição grava auditoria (`CRIACAO`/`ATUALIZACAO`) com diff dos campos alterados em `auditoria_log_almoxarifado`.
- Famílias: `familias_material_almoxarifado` + CRUD (rotas de `/familias` em `routes/almoxarifado.js`) com `tipo_uso` (administrativo/industrial/ambos); ganhou `parent_id` na Etapa 2 (subfamílias, máx. 2 níveis, validação de hierarquia em POST/PUT/DELETE).
- Categorias: 27 seeds em `CATEGORIAS_SEED`, **CRUD completo desde a Etapa 26** (`GET [?todos=1]`/`POST`/`PUT`/`DELETE` em `routes/almoxarifado/extended.js`, gate `requirePermission('configurar')`, soft delete, auditoria com entidade `categoria`, `CREATE UNIQUE INDEX idx_categorias_almox_nome`) + aba **Categorias** em `ConfiguracoesAlmoxarifado.js`. A coluna `parent_id` da tabela **existe e continua sem uso nenhum** — a hierarquia nunca foi construída, e o CRUD da Etapa 26 não a toca (a lista é plana, de propósito). Unidades de medida (12 seeds). Tipos de material (20 no enum + tabela com flags EPI/controlado/assinatura).
- Front: `MateriaisAlmoxarifado.js`, `MaterialAlmoxarifadoForm.js` (reorganizado em 6 seções na Etapa 2: Identificação · Classificação com cascata família→subfamília · Dados Técnicos · Estoque e Reposição · Controles · Unidades e Custos), aba Famílias em `ConfiguracoesAlmoxarifado.js`.
- Testes: cobertura parcial em `almoxarifado.test.js` (material inativo, foto em `materialPhoto.test.js`); Etapa 2 adiciona `server/tests/api/materialCompleto.api.test.js` e `server/tests/api/subfamilias.api.test.js`.

## Checklist

### Campos faltantes no material (spec 4.1)
- [x] Descrição técnica completa (separada da resumida) — coluna `descricao_tecnica` (já existia) agora exposta no form, separada de `especificacoes`
- [x] Unidade de compra + unidade de consumo + fator de conversão (`unidade_compra`/`fator_conversao_compra`, `unidade_consumo`/`fator_conversao_consumo`; `unidade` única continua existindo em paralelo)
- [x] Fabricante + código do fabricante
- [x] Peso unitário e dimensões
- [x] Material construtivo, especificação técnica, norma aplicável, marca, modelo, aplicação
- [x] Ponto de reposição + lote econômico (`ponto_reposicao`, `lote_economico`) — prazo médio de reposição (`prazo_reposicao_dias`) **continua fora do `MaterialSchema`** (usado só em rotina de bulk existente), não migrado nesta etapa
- [x] Controles adicionais: `controle_serie`, `controle_validade`, `controle_corrida`.
  **Correção 2026-08-11:** esta spec afirmava que `controle_lote`/`controle_certificado` "continuam sem verificação efetiva na saída — a aplicação é da feature 10". Isso é **falso desde a Etapa 6** (2026-08-09/10): `stockService.registrarMovimentacao` recusa entrada/saída sem lote em material com `controle_lote` (com isenção declarada dos 4 fluxos internos — decisão de 2026-08-10), e o `receiptService` recusa item de nota sem lote e usa `controle_certificado` para mandar o item para quarentena. Teste dedicado: `server/tests/api/loteControleObrigatorio.api.test.js` (10 casos). A correção vale **só** para essas duas flags — `controle_validade`/`controle_serie`/`controle_corrida` seguem sem enforcement (Etapas 6b/6c).
- [x] Necessidade de inspeção no recebimento / de fotografia (flags `requer_inspecao`, `requer_foto`)
- [x] Classe ABC (`classe_abc`, validado A/B/C) + último custo (`custo_unitario`, já existente, atualizado pelo motor da Etapa 1)
- [x] Ficha técnica e documentos anexos na tela do material — **`eb89b5e`** (Etapa 34, 2026-09-16): cada linha da tabela de materiais ganhou um **botão de clipe** na coluna de ações (`title` "Anexos e documentos deste material") que abre o modal **Anexos** com o subtítulo `código — nome` e, dentro, o bloco completo (listar, enviar, baixar, remover) na entidade `material`. O botão **não** é gateado por perfil (RN-03 do design, decisão B68): quem enxerga a tela vê o clipe; quem pode *enviar* e *remover* é decidido **dentro** do bloco, pelo backend. A metade "ficha técnica" já estava paga pelos campos técnicos da Etapa 2 (itens acima) — o que faltava era só o anexo. *(Esta linha dizia, até 2026-09-16: "tabela `anexos_documento_almoxarifado` já existe, entidade `material`; não trabalhado nesta etapa" — era verdade na Etapa 2.)*
      **Etapa 32 (`e708125..fd71958`): o MECANISMO existe, está testado, e falta SÓ o plug desta
      tela.** A entidade é `material`, já no mapa fechado do serviço.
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
      **"plugar aqui é uma linha"**; isso **ESTAVA ERRADO**, e ficou errado nesta spec (e em mais
      quatro) por duas semanas. O certo, medido no design `6ccaf40` e confirmado na execução: das
      cinco telas que faltavam, **três — Materiais, Devoluções e o item da remessa a terceiros —
      não tinham casa nenhuma para o bloco** (sem linha expansível, sem painel de detalhe), então
      foi preciso construir antes uma **casca de modal** (`AnexosModal` + `titulo` opcional em
      `AnexosDocumento`, `746a106`) e um **botão por linha**; esta tela é uma das três. E mesmo as
      duas que tinham painel (requisição e recebimento) não foram uma linha: o bloco precisou
      **sair do ternário de `loadingDetalhe`** (`c5d9e99`) para não remontar a cada refetch, e o da
      requisição precisou de **gate por `warehouseMode`** (`a88d715`, decisão B71). O texto da
      Etapa 32 fica acima **de propósito** — o mecanismo que ele descreve continua exato; errada
      era só a estimativa do custo do plug.

### Famílias / subfamílias / grupos
- [x] **Decisão tomada (2026-08-04):** subfamílias formalizadas via `parent_id` na própria `familias_material_almoxarifado` (máximo 2 níveis — subfamília não pode ter filhos). Material ganhou `subfamilia_id`, validado como filha da `familia_id` do material (400 caso contrário). `subcategoria_id`/categoria hierárquica não foram tocados — convivem sem relação formal com o novo `parent_id`.
- [ ] Grupo (nível acima de família) — não avaliado nesta etapa

### Cadastros complementares (spec 4.3)
- [x] Unidades de medida · fornecedores (módulo compras) · clientes · setores · localizações · perfis de acesso
- [ ] Conversões entre unidades (tabela + API) — **não criada**; decisão de escopo do design (item 3): ficou só como colunas `fator_conversao_compra`/`fator_conversao_consumo` + validação no material, sem tabela genérica de conversão
- [x] Motivos de movimentação e motivos de ajuste (cadastro, hoje texto livre) — **FEITO na Etapa 66 (2026-10-01)**:
  cadastro `de04974` (tabela, CRUD com gate `configurar`, auditoria), uso na movimentação `56d8b38` (`motivo_id` na v2,
  na `/transferencias` e no motor; o livro grava o nome da época + o id), aba em Configurações `448e5d7`, escolha na
  tela de movimentação + justificativa no livro/extrato `139dda2`, relatório "Histórico de movimentações" com colunas
  Motivo/Justificativa e filtro por motivo `1998227`, integração ponta a ponta `f6c9979`, revisão adversarial
  `40dd180`. **Escopo:** o cadastro **acompanha** o texto livre (B261). **Ficou de fora, de propósito:**
  - [x] tornar obrigatório escolher do cadastro (por tipo, configurável) — **feito nas Etapas 342 e 343 (2026-12-12)**. **1ª parte, Etapa 342**: a regra e a
    configuração. [x] chave `motivo_cadastro_obrigatorio_tipos` (JSON, nasce `'[]'`), `GET/PUT /motivos-movimentacao/obrigatorios` (GET `auth`,
    PUT `configurar`, auditoria) e o `PUT /configuracoes` recusando a chave — `70e5cd0b` (B1720); [x] as três portas manuais recusam o tipo
    marcado sem `motivo_id` (duas literais: com e sem motivo ativo para o tipo), o motor não confere — `70e5cd0b` (B1721, B1722); [x] o bloco
    *"Escolha da lista obrigatória"* na aba Motivos de Movimentação — `a7879f44` (B1723). **2ª parte, Etapa 343:** [x] a Nova Movimentação (com a
    transferência) — `5499fa24` — e a janela rápida de Materiais — `c38573a4` — leem os tipos marcados (gancho `motivoObrigatorio.js`, uma vez por
    abertura, falha aberta — B1724); no tipo marcado o select não tem *"Outro (digitar)"*, o texto digitado antes da lista é apagado e o Registrar sem
    motivo para na tela com a literal do servidor (B1726); tipo marcado cuja lista chegou vazia mostra a literal de "sem motivo ativo" no lugar do
    campo e trava o Registrar — a busca que falha não trava (B1725). *Esta linha dizia "[ ] Falta: … esconderem o Outro"; ficou feito na 343.*;
  - [x] motivo do cadastro na v1 (`POST /movimentacoes`, movimentação rápida da tela de Materiais) — **feito na Etapa 341 (2026-12-12,
    `d1db8209` a rota, `a27173da` a janela)**: a v1 passa o `motivo_id` ao motor com a régua da v2 (texto + id juntos = 400 "os dois", B1718;
    a resposta diz o motivo gravado, B1719) e a janela rápida oferece a lista do tipo + "Outro (digitar)" + complemento. Os quatro tipos da v1
    (ENTRADA, SAIDA, AJUSTE, DEVOLUCAO) casam exato com o cadastro (medido; a D8 da 66 não morde aqui).
  - [x] estorno — **feito na Etapa 344 (2026-12-12)**: [x] o cadastro aceita ESTORNO (POST/PUT, `?tipo=ESTORNO`, `GET /tipos` com 16) — `8dcfb3ca`
    (B1727); [x] `POST /movimentacoes/:id/cancelar` com `{ motivo_id, justificativa? }` ou `{ motivo }`, as literais da Etapa 66, o `motivo_id`
    julgado na rota fora da trava e gravado no `INSERT` da linha ESTORNO dentro da seção — `8dcfb3ca` (B1729); [x] a janela de estorno com a lista,
    *"Outro (digitar)"* e complemento — `24a5afbe`; [x] a aba tira ESTORNO da *"Escolha da lista obrigatória"* — `24a5afbe` (B1728). *Esta linha dizia
    "estorno … continua texto fixo" junto com os outros; o estorno saiu dela.* Ficaram de fora, de propósito: o estorno obrigatório (B1728) e o
    estorno no *Movimentações por motivo* (B1730); *[x] O estorno obrigatório entrou na Etapa 360, como caixa desligada da escolha da lista obrigatória — `58d10706`, `86a6ae4d` (B1778; revoga a B1728).*
  - [x] bloqueio avulso — **feito na Etapa 345 (2026-12-13)**: [x] o cadastro aceita BLOQUEIO (POST/PUT, `?tipo=BLOQUEIO`, `GET /tipos` com 17) —
    `112737b6` (B1731); [x] `POST /materiais/:id/bloquear` com `{ quantidade, motivo_id, justificativa? }`, as literais da Etapa 66 julgadas no
    serviço antes do motor e da trava, o `motivo` fixo *"Bloqueio avulso"*, a justificativa *"Nome — complemento"* e o id pelo 4º argumento do motor
    (`motivoIdDoCadastro`) — `112737b6` (B1732); [x] o *Movimentações por motivo* conta o bloqueio — `112737b6` (B1733); [x] a janela Bloquear
    Material com a lista, *"Outro (digitar)"* e complemento — `3cb6ecda`; [x] a aba tira BLOQUEIO da *"Escolha da lista obrigatória"* — `3cb6ecda`
    (B1731). *Esta linha dizia "bloqueio/desbloqueio … continuam texto fixo" junto com os outros; o bloqueio saiu dela.* Ficou de fora, de
    propósito: o bloqueio obrigatório (B1731) e o bloqueio da devolução para Quarentena (texto do processo); *[x] O bloqueio obrigatório entrou na Etapa 360 — `58d10706`, `86a6ae4d` (B1778; revoga a B1731).*
  - [x] desbloqueio avulso — **feito na Etapa 346 (2026-12-13)**: [x] o cadastro aceita DESBLOQUEIO (POST/PUT, `?tipo=DESBLOQUEIO`, `GET /tipos`
    com 18) — `6371efa4` (B1735); [x] `POST /materiais/:id/desbloquear` com `{ quantidade, motivo_id, justificativa?, lote_id? }`, as literais da
    Etapa 66 julgadas no serviço antes do motor e da trava, o `motivo` fixo *"Desbloqueio avulso"*, a justificativa *"Nome — complemento"* e o id
    pelo 4º argumento do motor (`motivoIdDoCadastro`) — `6371efa4` (B1736); [x] o desbloqueio com motivo chamado *"Liberação por não conformidade"*
    continua estornável — `6371efa4` (RN-346.07); [x] o *Movimentações por motivo* conta o desbloqueio — `6371efa4` (B1737); [x] a janela
    Desbloquear Material com a lista, *"Outro (digitar)"*, complemento e o lote do 209 — `93b722a6` (B1738); [x] a aba tira DESBLOQUEIO da
    *"Escolha da lista obrigatória"* — `93b722a6` (B1735). *A linha de baixo dizia "desbloqueio … continuam texto fixo" e que "DESBLOQUEIO
    colidiria com o rótulo da liberação por NC"; a colisão era só pelo `motivo` do livro, que continua fixo — o desbloqueio saiu dela.* Ficou de
    fora, de propósito: o desbloqueio obrigatório (B1735) e a liberação por NC (texto do processo); *[x] O desbloqueio obrigatório entrou na Etapa 360 — `58d10706`, `86a6ae4d` (B1778; revoga a B1735); a liberação por NC continua fora dela (B1781).*
  - [x] devolução — **feita na Etapa 347 (2026-12-13)**, como **complemento** do código fixo (que continua obrigatório, B1740): [x] o motivo é
    julgado contra DEVOLUCAO — que **já** era um tipo do cadastro (um dos 15 da rota, o tipo simples da v2), sem mudar `TIPOS_DE_MOTIVO` — `084060c0`
    (B1739); [x] `POST /devolucoes` com `motivo_id` opcional, as literais da Etapa 66 antes do `INSERT` da devolução e fora da trava, nada gravado na
    recusa — `084060c0` (B1741); [x] o id e a justificativa *"Nome — observações"* nas pernas ENTRADA_DEVOLUCAO, SUCATA e RETRABALHO pelo 4º argumento
    (`motivoIdDoCadastro`), o BLOQUEIO da quarentena sem o id — `084060c0` (B1741); [x] o Histórico filtrado e o *Movimentações por motivo* trazem as
    pernas — `084060c0`; [x] a lista obrigatória marcada em DEVOLUCAO não vale para a tela de Devoluções — `084060c0` (B1739); [x] a janela Nova
    devolução com o campo opcional *"Motivo da lista (opcional)"* — `834c8947` (B1743). *O plano da 346 dizia "um tipo novo DEVOLUCAO em
    `TIPOS_DE_MOTIVO`"; **estava errado**: DEVOLUCAO já estava lá (teria aparecido duas vezes no `/tipos`).* Ficou de fora, de propósito: a coluna do
    motivo da lista na **lista de devoluções** (sem coluna nova na devolução, B1742) e a devolução de material de cliente (outra porta). *[x] A coluna
    entrou na Etapa 353, lida do lançamento, sem coluna nova — `f4c5a69f` (B1757, B1759).* *[x] Desde a Etapa 360 a tela de Devoluções tem a sua caixa na escolha da lista obrigatória, **Devolução de material** (`DEVOLUCAO_DE_MATERIAL`), desligada; a caixa DEVOLUCAO continua valendo só na Nova Movimentação — `58d10706`, `86a6ae4d` (B1778).*
  - [x] não conformidade — **feita na Etapa 348 (2026-12-13)**, como **complemento** da justificativa (que continua obrigatória): [x] o motivo é
    julgado contra DESBLOQUEIO, o tipo do lançamento da liberação, que o cadastro já tinha desde a 346 — `31b1706a` (B1745); [x] `POST
    /nao-conformidades/:id/decidir` com `motivo_id` opcional, as literais da Etapa 66 antes de ler a NC e da trava, e a recusa da decisão que não
    libera — `31b1706a` (B1746, B1747); [x] o DESBLOQUEIO da liberação com o id (4º argumento), *"Nome — justificativa"* e o `motivo` fixo — o estorno
    continua recusado — `31b1706a` (B1747); [x] o Histórico filtrado e o *Movimentações por motivo* trazem a liberação — `31b1706a`; [x] o modal
    Decidir com o campo opcional, só com Aceitar / Aceitar sob desvio numa NC automática de inspeção — `cb97e8aa` (B1748). Ficou de fora, de
    propósito: guardar o motivo na própria NC (sem coluna nova; o id fica no lançamento) e a aceitação que não libera (não há lançamento). *[x] O
    documento (o painel de detalhes — não há PDF da NC) passou a mostrar o motivo na Etapa 353, lido do lançamento da liberação — `e90fa8a9`
    (B1757, B1760).*
  - [x] inventário — **feito na Etapa 352 (2026-12-14)**, como **complemento** da justificativa da conclusão (que continua obrigatória): [x]
    `AJUSTE_INVENTARIO` no cadastro (`/tipos` com 19) — `3602a256` (B1752); [x] e na *"Escolha da lista obrigatória"*, conferida na conclusão com
    `aplicar_ajustes` — `3602a256` (B1753); [x] `PUT /conferencias/:id/concluir` com `motivo_id`, as literais da Etapa 66 antes de ler a conferência e
    da trava, e a recusa sem `aplicar_ajustes` — `3602a256` (B1754); [x] cada AJUSTE_INVENTARIO com o id (4º argumento), *"Nome — justificativa"* e o
    `motivo` fixo — `3602a256` (B1754); [x] o Histórico filtrado, o *Movimentações por motivo* e o *Ajustes por motivo* (no nome do motivo) trazem o
    ajuste — `3602a256` (B1755); [x] o modal Concluir com o campo, opcional ou obrigatório — `923e7b13` (B1756). *O plano da 348 dizia que o tipo
    devia "ficar **fora** da Escolha da lista obrigatória"; o pedido da Etapa 352 foi o contrário — a regra por tipo vale (B1753).* Ficou de fora, de
    propósito: guardar o motivo na própria conferência (o id fica nos lançamentos) e a conclusão sem ajustes (não há lançamento).
    *Antes da 352 esta linha dizia: "[ ] inventário — continua com o texto que o processo grava (*"Ajuste de conferência ⟨número⟩"*) + a
    justificativa da conclusão — D (341) 1, a próxima fatia."* *Esta linha dizia "inventário e NC — os tipos deles não estão na rota genérica"; para a NC isso **não impedia**: a liberação é um
    DESBLOQUEIO, tipo do cadastro desde a 346. Para o inventário vale: `AJUSTE_INVENTARIO` é tipo dedicado e precisa entrar no cadastro (medido na
    Etapa 348).*
  - [x] a escolha da lista obrigatória nos gestos com lista — **feita na Etapa 360 (2026-12-14)**: [x] ESTORNO, BLOQUEIO, DESBLOQUEIO e
    `DEVOLUCAO_DE_MATERIAL` marcáveis, desligados — `58d10706` (B1778); [x] a recusa antes de mexer em estoque, nas quatro portas, com as frases da
    342 (a da devolução própria) — `58d10706` (B1779, B1780); [x] a decisão da NC fora da caixa DESBLOQUEIO, provado — `58d10706` (B1781); [x] as
    janelas (estorno, Bloquear/Desbloquear, Nova Devolução) e a aba — `86a6ae4d` (B1782). Ficou de fora, de propósito: a decisão da NC (B1781) e o
    bloquear/desbloquear **série** (tela de Lotes, sem lista de motivos);
  - [ ] regra própria por motivo de ajuste (ex.: dupla aprovação por motivo) — feature 06;
  - [ ] migrar o texto livre antigo para o cadastro — não, como nas categorias (consulta A6);
  - [x] indicador "movimentações por motivo" — **feito na Etapa 340 (2026-12-12, `03e35692`)**: a chave `movimentacoes-por-motivo`
    do registro de relatórios (grupo Movimentações, sem gate): por motivo **do cadastro** e tipo, lançamentos, materiais e o último, com filtros
    de período, motivo e material, e planilha (B1716, B1717). Gráfico não (a tela de Relatórios não desenha gráfico — D (340) 1). *Esta linha
    dizia "o mínimo foi a coluna e o filtro" e **estava incompleta** desde a Etapa 67: os ajustes (`ajustes-por-motivo`, Etapa 67) e as perdas
    (`perdas-por-motivo`, Etapa 129) já tinham relatório por motivo; faltavam os outros tipos.*
- [ ] Tipos de documento · transportadoras
- [ ] Grupos de e-mail (parcial em `configuracoes_almoxarifado`) · regras de aprovação (feature 06)

### Frontend
- [x] Form de material com os novos campos, em seções (`MaterialAlmoxarifadoForm.js`: Identificação · Classificação com cascata família→subfamília · Dados Técnicos · Estoque e Reposição · Controles · Unidades e Custos)
- [x] Remover listas de categorias hardcoded duplicadas em `MateriaisAlmoxarifado.js`, `MaterialAlmoxarifadoForm.js`, `ConferenciaEstoque.js` → usar `/almoxarifado/categorias` — **FEITO na Etapa 26 (2026-08-29, `f047948`)**, via o hook único `client/src/hooks/useCategoriasMaterial.js`; nenhuma das três constantes existe mais. A dívida estava aberta desde a Etapa 2 e a Etapa 8c encostou nela sem resolver (a sobra da transformação usa "Sucata e sobras reaproveitáveis", que existe no `CATEGORIAS_SEED` e **não** existia na lista do front).
  > **AVISO PARA QUEM FOR MEDIR ESTA SPEC: esta linha estava CERTA e a Fase 0 da Etapa 26 a
  > ignorou.** A varredura de abertura daquela etapa escreveu "3 arquivos" e nomeou **dois**
  > (contou duas linhas do mesmo `MaterialAlmoxarifadoForm.js` como se fossem arquivos
  > diferentes), deixando `MateriaisAlmoxarifado.js` de fora — **e esta linha aqui já nomeava os
  > três corretamente e já dizia "mexe em três telas"**. A Fase 2 pegou o erro (achado A1) antes de
  > qualquer código, mas executado como estava o plano teria violado a própria RN-01 da etapa e
  > deixado esta pendência impossível de marcar como fechada. **A regra que saiu disso: ler a spec
  > da feature ANTES de medir o código** — foi a segunda etapa seguida (a 24 foi a primeira) em que
  > uma varredura sobre "o que existe no client" errou tendo a resposta pronta no repositório.
- [ ] Criar `client/src/services/almoxarifadoApi.js` (camada de service, padrão de `frotasApi.js`) — **não criado**

## Regras essenciais + testes de API exigidos

| Regra | Teste |
|-------|-------|
| Código interno é único; duplicado → 409/400 | `materialCompleto.api.test.js`: "REGRESSÃO: POST código duplicado → 400 Código já existe" · `materialServiceCriacao.api.test.js`: "codigo repetido SEM codigo_auto continua dando 400 'Código já existe'" |
| Com `codigo_auto`, colisão de código regera em vez de recusar (até 5 tentativas) e cadastro em lote não repete número | `materialServiceCriacao.api.test.js`: "proximo-codigo em LOTE nao repete: 5 criacoes concorrentes dao 5 codigos distintos" |
| `GET /proximo-codigo` usa o MAIOR número, não o material de maior `id` | `materialServiceCriacao.api.test.js`: "proximo-codigo usa o MAIOR numero, nao o material de maior id" |
| Material exige família ativa | regra existe na rota (`POST /materiais`); **sem teste de API dedicado** nesta etapa |
| Subfamília deve ser filha da família do material; senão 400 | `subfamilias.api.test.js`: "POST material com familia A + subfamília de B → 400", "POST material com familia raiz + subfamília raiz (não filha) → 400" |
| Fator de conversão ≤ 0 (com unidade compra/consumo informada) → 400 | `materialCompleto.api.test.js`: "POST fator_conversao_compra: 0 ... → 400", "POST unidade_consumo sem fator_conversao_consumo → 400" |
| `classe_abc` fora de A/B/C → 400 | `materialCompleto.api.test.js`: "POST classe_abc inválida (X) → 400", "PUT classe_abc inválida (X) → 400" |
| Alteração de cadastro mantém histórico (spec 29) | `materialCompleto.api.test.js`: "PUT altera nome+marca → auditoria com dados_anteriores/dados_novos SÓ dos campos alterados" |
| Soft delete não some com histórico de movimentações | regra pré-existente; **sem teste de API dedicado** nesta etapa |
| Motivo de movimentação: nome único (maiúsculas, acento, espaços e invisíveis), tipos válidos, gate `configurar`, desativar não apaga (Etapa 66) | `motivosMovimentacaoCrud.api.test.js` (18 cenários) |
| Movimentação com `motivo_id`: grava nome da época + id; 5 recusas literais nas três portas (v2, `/transferencias`, serviço); v1 ignora (Etapa 66) | `motivosMovimentacaoUso.api.test.js` (11 cenários) |
| Motivo da lista obrigatório por tipo: desligado por padrão, a configuração (gate, recusas, ordem, auditoria, valor corrompido falha aberto), as três portas manuais recusam o tipo marcado sem `motivo_id`, o motor e o estorno não, o `PUT /configuracoes` recusa a chave (Etapa 342) | `motivoDaListaObrigatorio.api.test.js` (8 cenários) |
| O motivo da lista no bloqueio avulso: o cadastro aceita BLOQUEIO (e a escolha obrigatória não), o bloqueio com `motivo_id` grava id, *"Bloqueio avulso"* e o texto, as recusas da Etapa 66 sem bloquear, sem `motivo_id` como antes, o Histórico e o *Movimentações por motivo* trazem o BLOQUEIO (Etapa 345) | `motivoDoBloqueio.api.test.js` (8 cenários); a janela em `InspecoesBloqueioMotivo.test.js` (9); a aba em `MotivosObrigatoriosConfig.test.js` |
| O motivo da lista lido do lançamento (Etapa 353): `GET /devolucoes` com o id e o nome nos quatro destinos, null sem motivo, duas devoluções do mesmo material cada uma com o seu, renomeado e desativado; `GET /nao-conformidades` e `/:id` com o id e o nome na NC aceita com motivo, null na sem motivo, na devolvida, na aberta, na manual aceita e com um desbloqueio avulso no mesmo material, duas NCs do mesmo material, desativado | `motivoDaListaNasDevolucoes.api.test.js` (4), `motivoDaListaNoDocumentoDaNc.api.test.js` (4); tela: `DevolucoesMotivoDaListaColuna.test.js` (2), `NaoConformidadesMotivoNoDetalhe.test.js` (2) |
| O motivo da lista na conclusão do inventário (Etapa 352): o cadastro aceita AJUSTE_INVENTARIO (`/tipos` com 19); cada ajuste grava id, *"Ajuste de conferência ⟨número⟩"* e *"Nome — justificativa"*; as recusas da Etapa 66 e o motivo sem `aplicar_ajustes`, sem concluir nem ajustar; sem `motivo_id` como antes; a obrigatória marcada em AJUSTE_INVENTARIO recusa a conclusão com ajustes sem `motivo_id` e não a sem ajustes; o Histórico, o *Movimentações por motivo* e o *Ajustes por motivo* trazem o ajuste | `motivoDoInventario.api.test.js` (6 cenários); tela: `ConferenciaMotivoDaLista.test.js` (8) |
| O motivo da lista na decisão da não conformidade (Etapa 348): Aceitar e Aceitar sob desvio com `motivo_id` gravam id, *"Liberação por não conformidade"* e *"Nome — justificativa"*; o estorno continua recusado; as recusas da Etapa 66 e a decisão que não libera, sem decidir nem liberar; sem `motivo_id` como antes; a NC manual julga e não grava; o Histórico e o *Movimentações por motivo* trazem a liberação | `motivoDaNaoConformidade.api.test.js` (7 cenários); tela: `NaoConformidadesMotivoDaLista.test.js` (7) |
| O motivo da lista na devolução (Etapa 347): o cadastro já aceita DEVOLUCAO e o `/tipos` continua com 18; a obrigatória em DEVOLUCAO não vale para a tela de Devoluções; ESTOQUE grava id, o código no motivo e *"Nome — observações"*; QUARENTENA (o BLOQUEIO sem o id), SUCATA e RETRABALHO; as recusas da Etapa 66 sem gravar nada; sem `motivo_id` como antes; o Histórico e o *Movimentações por motivo* trazem as pernas | `motivoDaDevolucao.api.test.js` (11 cenários); tela: `DevolucoesMotivoDaLista.test.js` (7) |
| O motivo da lista no desbloqueio avulso: o cadastro aceita DESBLOQUEIO (e a escolha obrigatória não), o desbloqueio com `motivo_id` grava id, *"Desbloqueio avulso"* e o texto (também com lote), as recusas da Etapa 66 sem desbloquear, sem `motivo_id` como antes, o Histórico e o *Movimentações por motivo* trazem o DESBLOQUEIO, o motivo com o nome da liberação por NC continua estornável (Etapa 346) | `motivoDoDesbloqueio.api.test.js` (10 cenários); a janela em `InspecoesDesbloqueioMotivo.test.js` (8); a aba em `MotivosObrigatoriosConfig.test.js` |
| O motivo da lista no estorno: o cadastro aceita ESTORNO (e a escolha obrigatória não), o estorno com `motivo_id` grava id e texto, as recusas da Etapa 66 sem estornar, sem `motivo_id` como antes, o Histórico traz o ESTORNO e o *Movimentações por motivo* não (Etapa 344) | `motivoDoEstorno.api.test.js` (8 cenários); a janela em `MovimentacoesEstornoMotivo.test.js` (7) |
| As telas seguem a escolha da lista obrigatória: sem "Outro" no tipo marcado, o texto digitado antes apagado, o aviso no Registrar, o tipo sem motivo ativo com aviso e Registrar travado, a transferência, a leitura e a busca que falham sem travar (Etapa 343) | `MovimentacoesMotivoObrigatorio.test.js` (8 cenários), `MateriaisMovRapidaMotivoObrigatorio.test.js` (6 cenários) |
| A escolha da lista obrigatória no estorno, bloqueio, desbloqueio e devolução (Etapa 360): as quatro caixas aceitas e desligadas; marcadas, o gesto sem `motivo_id` recusado antes de mexer em estoque (*exige* e *semMotivo*; a frase da devolução própria); cada caixa só no seu gesto; DESBLOQUEIO não pega a decisão da NC | `motivoObrigatorioNosGestos.api.test.js` (7 cenários); telas: `MovimentacoesEstornoMotivo`, `InspecoesBloqueioMotivo`, `DevolucoesMotivoDaLista`, `MotivosObrigatoriosConfig` (RN-360.06) |
| Ponta a ponta pela rota: cadastrar → listar por tipo → movimentar → livro/extrato → relatório filtrado → renomear não reescreve → desativar recusa → estorno fora do filtro (Etapa 66) | `motivosMovimentacaoIntegracao.api.test.js` (8 cenários) |
| Histórico de movimentações: colunas Motivo/Justificativa e filtro por `motivo_id` (por id, não por texto) (Etapa 66) | `relatorioMotivoMovimentacao.api.test.js` (5 cenários) |

## Dependências

- Fundação (00) para os testes de API.
- Histórico de alteração de cadastro depende da auditoria unificada (00.3 / 23).

## Entregue na Etapa 2 (2026-08-04)

Plano completo em [docs/superpowers/plans/2026-08-04-almoxarifado-etapa2-cadastros.md](../../../docs/superpowers/plans/2026-08-04-almoxarifado-etapa2-cadastros.md) (Tasks 3, 4, 6 desta feature; Tasks 1, 2, 5, 7 em `02-localizacoes-enderecamento`). Principais arquivos:

- Backend: `server/services/almoxarifado/schema.js` (colunas novas do material + `familias_material_almoxarifado.parent_id`, via `safeAlter`), `server/services/almoxarifado/schemas.js` (`MaterialSchema`/`MaterialUpdateSchema`), `server/routes/almoxarifado.js` (POST/PUT `/materiais` com Zod + auditoria; POST/PUT/DELETE `/familias` com validação de hierarquia de `parent_id`).
- Frontend: `client/src/components/almoxarifado/MaterialAlmoxarifadoForm.js` (6 seções, cascata família→subfamília). **Desde a Etapa 37 (linha `main`, 2026-10-07):** a aba *Famílias* de `ConfiguracoesAlmoxarifado.js` cadastra subfamílias ("Nova subfamília" no cartão da raiz, árvore na lista); `GET /familias` conta itens por `subfamilia_id` para subs; `GET /familias/:id/itens` e `GET /materiais?subfamilia_id=` idem; `DELETE /familias/:id` passou a recusar subfamília com itens ativos (antes passava — era defeito). ⚠️ Esta spec dizia, por omissão, que a tela de subfamília estava entregue; o guia (`:751`, `:4620`) é que registrava "só via API". Plano: `docs/superpowers/plans/2026-10-07-crm-etapa37-subfamilias-na-aba-familias.md`.
- Testes: `server/tests/api/materialCompleto.api.test.js`, `server/tests/api/subfamilias.api.test.js`; regressão em `test:api`, `test:almoxarifado`, `test:validation`, `test:safealter`.
- Não entregue nesta etapa: tabela genérica de conversão entre unidades, grupo acima de família, ficha técnica/anexos na tela, motivos/transportadoras/tipos de documento, remoção das categorias hardcoded do front, `almoxarifadoApi.js`, `prazo_reposicao_dias` no `MaterialSchema`.

## Entregue na Etapa 8c, Task 1 (2026-08-13, `028da1e`)

Esta feature não foi o **objetivo** da Etapa 8c — a etapa é a transformação no terceiro (feature
14) —, mas foi ela que precisou criar material a partir de outro serviço, e o cadastro **não tinha
por onde**. O que mudou aqui, e que até agora não estava documentado em lugar nenhum desta spec:

- **A criação de material deixou de ser um `INSERT` inline no handler HTTP.** O único
  `INSERT INTO materiais_almoxarifado` de produção vivia dentro do `app.post('/api/almoxarifado/materiais')`,
  junto com **quatro efeitos que quem só olha o `INSERT` não enxerga**: a movimentação de saldo
  inicial (só quando `quantidade_atual > 0`, para não sujar o extrato de todo material sem saldo),
  o `syncSaldoLocalizacaoPadrao`, a auditoria `CRIACAO` e a releitura enriquecida com a família.
  Qualquer outro caminho teria de fazer HTTP para o próprio servidor ou reimplementar os cinco
  passos. Agora existe **`services/almoxarifado/materialService.createMaterial`** e a rota é um
  chamador magro. **O gate `requirePermission('criar_material')` FICA NA ROTA**, de propósito: os
  caminhos internos já passaram pelo gate deles, e duplicar a checagem recusaria chamada de serviço
  para serviço.
- **`GET /proximo-codigo` deixou de usar `ORDER BY id DESC`.** Aquilo devolvia o código do registro
  de **maior `id`**, não o de **maior número**: cadastrar `CHP-010` e depois `CHP-002` fazia o
  gerador olhar `CHP-002` (id maior) e propor `CHP-003`, que já podia existir. Passou a usar o
  **MAX do sufixo numérico** (`MAX(CAST(substr(codigo, …) AS INTEGER))`, com `GLOB '[0-9]*'` além do
  `LIKE` — sem ele, `CHP-ESPECIAL` viraria `0` em silêncio e `CHP-12A` viraria `12`, competindo com
  os números de verdade).
- **Campo novo e explícito `codigo_auto`** (`MaterialShape`/`MaterialSchema`). Quando verdadeiro, o
  `codigo` recebido é **sugestão**: a colisão de UNIQUE faz o serviço **regerar pelo `proximoCodigo`
  da família e tentar de novo**, até `TENTATIVAS_CODIGO_AUTO` = **5**. **Sem `codigo_auto`, o
  comportamento é idêntico ao de sempre** — colisão continua sendo `400 "Código já existe"`, e a
  tela de cadastro manual **não muda em nada** (quem digitou o código quer saber que ele já existe,
  não ganhar outro). É isso que permite cadastrar **vários materiais em sequência**, o caso do modal
  de transformação da 8c: `proximoCodigo` **só lê**, então N chamadas concorrentes devolveriam o
  mesmo número — a colisão é resolvida onde ela de fato acontece, no `INSERT`.
  *(Descartado: reservar o número numa tabela de sequência — custa tabela nova, caminho de limpeza
  para números reservados e não usados, e uma segunda fonte de verdade sobre qual código existe,
  para um problema que o retry resolve em 6 linhas. Descartado: tornar `codigo` opcional no
  `MaterialSchema` quando há família — mudaria o contrato da API para todo mundo por causa de um
  caso.)*
- Testes: `server/tests/api/materialServiceCriacao.api.test.js` (13 casos), **três deles guardas de
  refactor** que comparam a linha gravada pela **rota** com a gravada pelo **serviço**, coluna a
  coluna — lista de campos escolhida a dedo aprovaria o refactor que esqueceu a coluna que ninguém
  lembrou de listar.

> **Correção de uma expectativa que virou afirmação em outros documentos:
> `buildLocalizacaoPath`/`formatLocalizacaoLabel` NÃO ficaram duplicados.** O plano da 8c mandava
> mantê-las em `routes/almoxarifado.js` alegando que tinham outros usos ali (listagem de
> localizações) e registrar a duplicação como dívida conhecida. **O plano estava errado**: o único
> chamador era o `resolveLocalizacaoFromFk` logo abaixo, que passou a delegar. As duas foram
> **REMOVIDAS da rota** e vivem só em `materialService.js` — há um comentário no lugar delas em
> `routes/almoxarifado.js` dizendo exatamente isso. **A dívida que se esperava registrar aqui não
> existe.** *(Verificado por leitura do código em 2026-08-13: não há definição dessas funções em
> `routes/almoxarifado.js`, só a menção no comentário.)* O que **de fato** foi divergência do plano
> e vale como registro: as funções foram copiadas **literalmente** do handler em vez de reescritas —
> reescrevê-las mudaria, calado, o rótulo gravado na coluna `localizacao` de todo material criado
> pelo serviço, e a guarda de refactor não pegaria porque o corpo de teste não manda
> `localizacao_padrao_id`.

## Entregue na Etapa 26 (2026-08-29, `1bca087..9d86a84`)

**A dívida "categorias hardcoded no front" fechou** — estava aberta desde a Etapa 2 (2026-08-04),
foi encostada e não resolvida pela Etapa 8c, e era a pendência mais antiga desta feature ainda de
pé. Junto com ela, o catálogo deixou de ser semente morta e virou cadastro.

**O estado que a etapa encontrou, medido:** duas listas de categorias coexistindo, **sem uma única
categoria em comum**. A das telas — 11 nomes em maiúsculas (`CONSUMÍVEL`, `FERRAMENTA`, `EPI`…) —
hardcoded em três componentes. A do servidor — as 27 de `CATEGORIAS_SEED`, taxonomia de
metalúrgica — semeada em `categorias_material_almoxarifado` e **com zero materiais usando**. O
`GET /api/almoxarifado/categorias` já existia e já era consumido por `ConfiguracoesAlmoxarifado.js`
(o seletor de catálogo por setor); o que não existia era **POST/PUT/DELETE** e nenhum formulário de
material lia dali. No banco de desenvolvimento: **2 materiais, ambos `CONSUMÍVEL`**.

### Task 1 (`1bca087`) — o catálogo virou cadastro

- **POST/PUT/DELETE** em `routes/almoxarifado/extended.js`, ao lado do `GET` que já morava lá.
  **Molde híbrido por assunto**, e a escolha está escrita no código porque o molde óbvio é o
  errado: gate e auditoria dos **centros de custo** (mesmo arquivo — o `auditarCadastro` de
  famílias é closure **não exportada** de `routes/almoxarifado.js`, inalcançável dali); régua de
  nome e unicidade dos **setores**; soft delete dos **tipos de material** na versão corrigida pela
  Etapa 23 (`AND ativo = 1`, 404 para inexistente, 200 `ja_inativo` idempotente **sem auditar**).
  **Famílias não é molde de nada aqui** — tem `parent_id`, validação de pai, bloqueio de inativação
  com filhas e código automático, e **não tem unicidade de nome**, que é justamente o que a etapa
  precisava.
- **`CREATE UNIQUE INDEX idx_categorias_almox_nome`** em `services/almoxarifado/schema.js` — a
  tabela não tinha índice nenhum.
- **`?todos=1`** no `GET` (molde do centro de custo, o GET vizinho no mesmo arquivo), sem o qual a
  aba de CRUD não teria como reativar o que desativou.
- **`categoria: 'Categoria'`** em `ROTULOS_ENTIDADE` (`auditLabels.js`) — sem isso a entidade nova
  apareceria crua no filtro da tela de auditoria.
- Testes: `server/tests/api/categoriasCrud.api.test.js` (11 cenários), com matriz de perfis
  (7 perfis × 3 verbos = 21 acessos indevidos nomeados no vermelho).

**Duas correções que a execução fez no plano** (o plano estava incompleto, não errado):

1. **A RN-06 só falava de CRIAR duplicada.** Sem a mesma régua no `PUT`, renomear para um nome já
   ocupado devolvia **500** em vez de 400 — e a tela, que mostra o `error` do servidor cru, diria
   "erro interno" para um erro de preenchimento.
2. **O `CREATE UNIQUE INDEX` não podia ficar solto.** O plano dizia "aplica limpo (medido)" — e o
   medido foi o **dev**. Numa base de cliente com dois nomes iguais, a exceção subiria pelo
   `initSchema` inteiro e derrubaria o módulo por causa de duas linhas de catálogo. Ficou em
   `try/catch` com log que traz o `GROUP BY ... HAVING COUNT(*) > 1` pronto. **Consequência
   declarada:** se houver duplicatas em produção, o índice **não é criado** e a regra de unicidade
   não vale — é a consulta **A7** do documento de apresentação.

### Task 2 (`f047948`) — as três telas pararam de hardcodar

Ponto único de busca: **`client/src/hooks/useCategoriasMaterial.js`**, consumido por
`MaterialAlmoxarifadoForm.js`, `ConferenciaEstoque.js` e `MateriaisAlmoxarifado.js`. Devolve os
**nomes**, porque é nome que `materiais.categoria` guarda. **Sem cache de módulo, de propósito**
(ao contrário de `useAlmoxPermissoes`): com cache, a categoria recém-criada na aba não apareceria
no select até um reload completo — o mesmo "a tela mente" que a etapa existe para corrigir.

**Dois defeitos que a medição encontrou e que o design não tinha visto:**

- **A tela mostrava a primeira opção da lista** para material gravado com categoria fora dela. O
  `<select>` é controlado por state e o React **não dispara `onChange`** para valor ausente das
  opções: DOM `select.value = "Chapas"` enquanto o payload mandava `"CONSUMÍVEL"`. O design tinha
  descrito o bug **errado** ("salvar trocaria a categoria em silêncio") — não troca, e o real é
  pior, porque não deixa rastro. Corrigido concatenando o valor atual, rotulado
  `(fora de catálogo)`.
- **"Nascer vazio" não bastava.** `materialService.createMaterial` faz
  `categoria: categoria || 'OUTROS'`: mandar vazio trocaria "nasce `CONSUMÍVEL`" por "nasce
  `OUTROS`" — as duas fora do catálogo, e a segunda escolhida pelo **servidor**, sem sequer
  aparecer na tela. Por isso o submit **barra o vazio antes do POST** (*"Selecione a categoria do
  material"*). A trava é **só do vazio**: categoria fora de catálogo continua salvando.

### Task 3 (`c87fe92`) — a aba Categorias em Configurações

Criar, renomear, desativar e **reativar**, com o aviso da RN-05 no renomear e a mensagem do
servidor exibida crua. O `GET` vai sempre com `?todos=1`; o `PUT` de rename **omite** `ativo` (a
rota preserva), e o de reativação manda `ativo: 1` explícito.

### Task 4 (`9d86a84`) — integração

`server/tests/api/categoriaIntegracao.api.test.js` (4 cenários): criar pela rota → aparecer no
`GET` → classificar material → **ler pela tela-contrato da auditoria**
(`GET /auditoria?entidade=categoria`), conferindo rótulo, autor e de/para, e que
`/auditoria/opcoes` passa a **oferecer** `categoria` no filtro.

### O que esta etapa deliberadamente NÃO fez

- **Não migrou material nenhum.** A coluna `materiais.categoria` continua com o valor que tinha.
  A consulta de produção é a **A6** do documento de apresentação; a decisão é do usuário.
- **Renomear não propaga** (RN-05) — a coluna é texto livre, não chave estrangeira. Está declarado
  na tela e virou a decisão **B58**.
- **Categoria não virou chave estrangeira.** É o que tornaria a RN-05 desnecessária, e é migração
  de schema sobre o cadastro de material: etapa própria.
- **`parent_id` da tabela continua sem uso.** O CRUD trata a lista como plana.

## Etapa 108 (2026-10-15, `cd7d5118..bc415eb6`) — o campo Proprietário ganha guarda na edição

Não fecha item deste checklist (a regra é da feature 13): o `PUT /materiais/:id` passa a recusar com 403 a troca do
proprietário de material com saldo, retenção ou livro para quem não tem `ajustar_material_cliente`, antes de qualquer
validação do cadastro (B713–B715). O formulário não mudou. Achados de cadastro registrados, **não** resolvidos: o **Saldo
Inicial** da criação grava ENTRADA fora do motor (`materialService.createMaterial`, C215 — a Etapa 110) e a API aceita
`proprietario_cliente_id` de cliente inexistente (C216). A cor continua 🟡.

## Etapa 110 (2026-10-15, `233f4787..e5584a85`) — o Saldo Inicial pelo motor, e a corrida da família

- [x] **Saldo Inicial pelo motor (C215)** — `a5173c00`. `POST /materiais` com `quantidade_atual` > 0 (arredondada a
  1e-6): sem `movimentar` → 403 *"Cadastrar material com saldo inicial exige a permissão "movimentar" (seu perfil: …) — …"*
  (rota, depois do Zod); com `controle_lote`, `controle_serie`, `requer_inspecao` ou `proprietario_cliente_id` → 400
  *"O material ⟨código⟩ não pode nascer com saldo inicial: ⟨motivos⟩. …"* (serviço, antes da família); o permitido é
  `stockService.registrarMovimentacao(ENTRADA, motivo 'Saldo inicial de cadastro', destino = a padrão)` sobre o material
  gravado com 0; a recusa do motor (ex.: padrão bloqueada, B723) apaga o material recém-criado (B724). Decisão B721
  (descartado: tirar o campo).
- [x] **Corrida família × cadastro (C218, B61 de Compras)** — `96f28b29`. `createMaterial` grava com `INSERT … SELECT
  … WHERE EXISTS` (família raiz ativa, sub ativa filha) em toda tentativa do `codigo_auto`; o `PUT` de material, quando
  valida família/sub, leva a mesma condição no `UPDATE`; o `DELETE` e o `PUT {ativo: 0}` de família levam `NOT EXISTS`
  material ativo e subfamília ativa. Não gravou → relê e responde a literal de hoje (409 só quando a família vira duas
  vezes, E3, ou o PUT de material perde por outra coisa, E4). Decisão B722.
- [x] **Aviso na tela (RN-11)** — `28907d0d`. Frase sob o Saldo Inicial no cadastro novo com lote, série, inspeção ou
  cliente; não trava o campo (B725).
- [x] **Integração** — `7c578b56` (rota e serviço, K1–K3).
- [x] **Fase 5** — `e5584a85`: o PUT de família não regrava o `ativo` omitido (B727) e a 2ª tentativa do "já inativada por
  outro" leva a condição; 9 cenários novos das sabotagens verdes.
- [ ] **Fora, de propósito (B726):** ~~reativar material em família inativa (**C220**)~~ — *feita na Etapa 113*, mudar o nível de família e criar
  subfamília sob raiz sendo inativada (**C221**) — *feita na Etapa 123 (seção abaixo)*, ~~ligar lote/série/inspeção num material com saldo (**C222**)~~ — *a
  C222 foi feita na Etapa 112 (seção abaixo).*

**A C215 estava parcialmente errada — fica dito.** Ela dizia que o saldo inicial pulava "as regras da Entrada da tela"
inclusive o documento do material de cliente e a inspeção. **Estava errado**: a Entrada manual não exige nenhum dos dois
(medido: 201); quem exige é o Recebimento. Por isso o saldo inicial desses dois casos é **recusado**, não convertido em
Entrada manual — e o furo da Entrada manual é a **C219**. **A B61 de Compras dizia que a importação de material usava o
mesmo `createMaterial` — estava errado**: não existe importação de material (o único `INSERT INTO materiais_almoxarifado`
do servidor é o do serviço).

## Entregue na Etapa 66 (2026-10-01, `de04974..40dd180`) — motivos de movimentação viram cadastro

Plano: `docs/superpowers/plans/2026-10-01-almoxarifado-etapa66-motivos-de-movimentacao.md`.

| Task | Commit | O que entregou |
|---|---|---|
| T1 (tronco) | `de04974` | tabela `motivos_movimentacao_almoxarifado` (`nome`, `nome_normalizado` UNIQUE, `tipos` JSON, `ativo`), serviço `services/almoxarifado/motivoMovimentacao.js`, `GET/POST/PUT/DELETE /api/almoxarifado/motivos-movimentacao` (+ `GET …/tipos`), escrita com `configurar`, auditoria `motivo_movimentacao` |
| T2 (tronco) | `56d8b38` | `motivo_id` na movimentação: resolvido no topo de `stockService.registrarMovimentacao` (antes da desestruturação), `movimentacoes_almoxarifado.motivo_id`, `MovimentacaoSchema.motivo_id: z.unknown()` — a mesma mensagem nas três portas |
| T4 (galho) | `448e5d7` | aba **Motivos de Movimentação** em Configurações |
| T5 (galho) | `139dda2` | select de motivos por tipo + "Outro (digitar)" + complemento na Nova Movimentação; justificativa no livro e no extrato (RN-08) |
| T3 (galho) | `1998227` | Histórico de movimentações: colunas Motivo/Justificativa e filtro `motivo_id`; o render genérico de parâmetros ganhou `tipo: 'select'` com `opcoes_url` |
| T6 (integração) | `f6c9979` | ponta a ponta pela rota (8 cenários) |
| Fase 5 | `40dd180` | nome com espaços/invisíveis; complemento não-texto na `/transferencias`; a tela não perde a escolha calada |

**Medido na Fase 0, que nenhum documento dizia:** o motor exige **`justificativa`**, não `motivo` — a tela só funcionava
porque copiava o texto nos dois campos; o livro e o extrato mostravam só o `motivo`, então o porquê digitado em
bloqueio, inventário e estorno (gravado em `justificativa`) **nunca aparecia**; e o relatório "Histórico de
movimentações" não tinha coluna de motivo, nem no export.

**O plano da etapa tinha um erro, registrado lá:** dizia "export CSV" — o export do histórico é **XLSX**; o teste
confere os cabeçalhos do XLSX.

**Para a rastreabilidade futura:** `motivo` na linha do livro é o nome **da época** (renomear não reescreve); o filtro por
motivo é pelo **id** (`m.motivo_id`), nunca pelo texto.

## Etapa 112 (2026-10-15, `a8cda2ad..d7b0cae8`) — ligar lote ou série com saldo não identificado

- [x] **A guarda (C222)** — `528a44a0`. `PUT /materiais/:id` que liga `controle_lote` ou `controle_serie` (0 → 1 contra o
  gravado) num material com **sobra sem lote atribuído ≠ 0** (lote; a conta de `lotService.resumoLotesDoMaterial`) ou
  **físico ≠ séries presentes** (série; `EM_ESTOQUE` + `BLOQUEADA`), por quem não tem `ajustar_estoque` → 403 *"Ligar o
  controle ⟨nomes⟩ no material ⟨código⟩ exige a permissão "ajustar_estoque" (seu perfil: ⟨perfil⟩): ⟨partes⟩. …"*, depois da
  guarda do dono e antes da família. Para quem não pode regularizar, o `UPDATE` leva a régua e o controle gravado como
  condição; a releitura responde na ordem dono → controle → família → E4. Decisões **B728**–**B731**.
- [x] **Integração** — `51df3c3c` (lote, série, material de cliente e o caminho do Almoxarife, até a Saída depois de
  regularizar).
- [x] **Fase 5** — `d7b0cae8` (10 cenários das sabotagens que passavam; nenhuma mudança de produção).
- [ ] **Fora, de propósito:** aviso ao Administrador que liga com saldo não identificado (**C224**); desligar a série com
  séries presentes (**C225**); a Entrada que começou antes de o controle ser ligado (**C226**) *(as duas — Etapa 115, seção
  abaixo; a C225 só para o Almoxarife e a Engenharia)*; reativar material em
  família inativa (**C220**) e inativar material com saldo (**C217**, **C227**) — a Etapa 113 (*feita, seção abaixo*).

**A C222 estava parcialmente errada — fica dito.** Ela dizia que ligar **inspeção** com saldo também travava a saída.
**Estava errado**: *Requer inspeção* não é lida por saída nenhuma (quem retém no Recebimento é *Material crítico*). E dizia
que o Administrador regulariza o lote "com um Ajuste" — **também errado**: o Ajuste sozinho corrige o total; o que dá lote
ao saldo é a Entrada com o lote + o Ajuste do total (B730). O plano desta etapa partiu de "recusar para todos e zerar o
saldo"; a revisão do plano derrubou (consumo fictício, impossível no material de cliente, tranca a regularização de séries
— B728).

## Etapa 113 (2026-10-15, `508eb6c4..6ed479a6`) — a situação do material não prende saldo

Plano: `docs/superpowers/plans/2026-10-15-almoxarifado-etapa113-situacao-do-material.md`.

- [x] **Inativar com saldo (C217, C227)** — `082c210a`. `DELETE /materiais/:id` e `PUT /materiais/:id` com `ativo` 1 → 0 num
  material com físico ou retenção ≠ 0 (6 casas) → 400 *"Não é possível inativar o material ⟨código⟩: o saldo físico é …"*,
  para todos (B733). A condição vai no `UPDATE` (`SEM_SALDO_SQL`; no DELETE também `ativo = 1`), sob
  `trava.naTravaDoMaterial` (o motor lê `ativo` e credita dentro dela); não gravou → relê. O DELETE de material já inativo
  não escreve e a auditoria é pelo `changes`.
- [x] **Reativar confere a família (C220)** — `082c210a`. `ativo` 0 → 1 valida família/subfamília com as literais de sempre e
  leva `condicaoFamiliaSql` (B736). O PUT leva sempre `AND ativo IS ⟨lido⟩` (B737).
- [x] **Lista e tela** — `GET /materiais?status=inativo` em `082c210a`; filtro Inativos, selo, Reativar e a mensagem do
  servidor no toast do Inativar em `e6671ce8` (B735).
- [x] **Integração** — `9abef080` (Saída → inativar; Devolver ao cliente → inativar; reativar família → reativar material;
  reserva → cancelar → inativar; conferência aberta → reativar → concluir).
- [x] **Fase 5** — `6ed479a6`: o estorno de movimento de material inativo é recusado (no motor, `cancelarMovimentacao`;
  o crédito do estorno de Saída leva `AND ativo = 1`), a recusa do PUT que inativa e liga o lote relê o saldo, e 14
  cenários das sabotagens que passavam (B738).
- [ ] **Fora, de propósito (B734):** documento aberto não impede inativar — conferência e nota travam depois (**C228**); a
  requisição pendente de material inativado é aprovada sem reserva (**C229**, Etapa 114). *(Paga na Etapa 114 — `a113a657`,
  `071f6c7b`: a aprovação, o envio e a separação recusam; ver a spec 04. A frase "a separação recusa depois", da C229,
  **estava errada**: a separação aceitava.)*

**O design desta etapa tinha uma premissa errada — fica dito.** Ele declarava como furo a corrida "Entrada que leu *ativo*
antes do Inativar e grava depois", dizendo que o motor não pega a trava do material. **Estava errado**: desde a Etapa 97 o
motor inteiro roda em `naTravaDoMaterial`; o `UPDATE` que inativa passou a usar a mesma trava e a corrida fecha.

## Etapa 115 (2026-10-15, `e60e34e1..385d938f`) — ligar e desligar o controle com saldo, sob a trava do material

Plano: `docs/superpowers/plans/2026-10-15-almoxarifado-etapa115-controle-com-saldo-sob-a-trava.md`.

- [x] **O salvar que muda o controle espera a trava (C226)** — `8072b497`. `PUT /materiais/:id` que liga **ou desliga**
  `controle_lote`/`controle_serie` grava o `UPDATE` em `trava.naTravaDoMaterial` (`materialService.mudaControle`); o renomear
  continua fora. Sob a trava a Entrada sem lote termina antes (a régua da 112 vê o saldo dela: 403 para quem não regulariza)
  ou começa depois (exige lote). Decisão **B745**.
- [x] **Desligar a série com séries presentes exige `ajustar_estoque` (C225)** — `8072b497`. 1 → 0 com ≥ 1 série
  `EM_ESTOQUE`/`BLOQUEADA`, por quem não regulariza → 403 com três textos (E1a/E1b/E1c, pela conta `min(n, floor(n − físico))`),
  depois da 403 de ligar e antes da família; a condição `SEM_SERIE_PRESENTE_SQL` no `UPDATE` e a releitura. O Administrador
  desliga (as séries ficam). Decisões **B746**, **B747**.
- [x] **Regularizar séries sob a trava** — `8072b497` (**B748**; a segunda aba da corrida recebe 400 da validação no lugar
  do 409).
- [x] **Os dois controles lidos no `WHERE`** — `8072b497` para quem não regulariza (**B749**); `385d938f` para todos
  (**B750** — inverte o cenário da 112 "o Administrador mantém ligado e fica ligado").
- [x] **Integração** — `0324037d` (o caminho que a E1 manda, o Almoxarife sem pedir a ninguém, o legado com físico 0 e a
  Entrada real pela v2 com o salvar disparado no meio dela).
- [x] **Fase 5** — `385d938f`: o estorno de Saída relê `controle_serie` sob a trava antes de `reverterSaida` (26/30 rodadas
  deixavam séries órfãs); a guarda prévia do desligar relê o saldo de inativar (RN-07); 15 cenários (`controleSobATravaFase5`,
  `controleSobATravaSabotagem`).
- [ ] **Fora, de propósito:** o Administrador que desliga com séries presentes não é avisado e as séries ficam (**C225**, o
  resto; a alternativa é a **B746** (c)); estornar/devolver Saída com série depois de desligar não volta as séries (**C232**);
  o formulário aberto há minutos desfaz o controle mudado nesse meio-tempo (**C233**, próxima — Etapa 116); **C224** (P.O.).

**A B731 dizia "desligar o controle continua livre" — para a série com séries presentes isso deixou de valer** (B746); o
lote e a série sem série presente continuam livres. **E o plano desta etapa afirmava, na R4, que "outra aba liga a série na
janela de um renomear → 409 E4" protegia o renomear — estava largo demais:** a conferência só pega a mudança que cai entre a
leitura e a gravação do próprio salvar; o formulário manda os controles de quando foi aberto (**C233**).

## Etapa 116 — o formulário diz o que leu, e o estorno não devolve saldo sem as séries (2026-10-16)

Plano: `docs/superpowers/plans/2026-10-15-almoxarifado-etapa116-controles-lidos-e-estorno-sem-serie.md`.

- [x] **`controles_lidos` no PUT (C233)** — `58e8fbbf`. `PUT /materiais/:id` com `controles_lidos: { controle_lote,
  controle_serie }`: lido ≠ gravado **e** gravaria ≠ gravado → 409 (*"O controle por ⟨nomes⟩ do material ⟨código⟩ foi
  ⟨ligado|desligado|mudado⟩ por outra pessoa depois que você abriu o cadastro — …"*), logo depois do 404, para todos (B752,
  B753). Sem a chave → o comportamento da 115. Declarado no `MaterialUpdateSchema` (senão o `z.object` descarta).
- [x] **O formulário manda os lidos** — `d7d9ef6c` (ref gravado em `loadMaterial`; não vai no POST); `96a90ce2` (troca de
  material sem desmontar; lote lido).
- [x] **Estorno de Saída com séries, série desligada (C232)** — `333f13cd`. 400 E2 antes do claim; o ramo de saída do estorno
  roda inteiro sob a trava com o controle relido; parte das séries já reentrou → a literal da 6b (B754).
- [x] **Excluir requisição com a mesma regra** — `00783173` (achado da Fase 5).
- [x] **Estorno de Saída já devolvida (B756)** — `333f13cd`, `00783173` (conferência atômica dos dois lados; devolução viva).
  Ver a spec 12.
- [x] **Integração** — `4f693c7f`.
- [ ] **Fora, de propósito:** a devolução de Saída com séries depois de desligar (**B755**); séries reentradas antes de o
  Administrador desligar (**C234**); os outros campos do cadastro no "último que salva vence".

**O plano desta etapa dizia "o estorno (Administrador ou Almoxarife)" — estava errado:** estornar exige `ajustar_estoque`
(Administrador e Gestor). A seção "Etapa 115" acima marcava a C232 e a C233 como abertas; as duas fecharam aqui (a C232 menos
a devolução).

## Etapa 123 — reorganizar famílias sem corrida, o dono que existe e o pai 0 (2026-10-16)

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa123-a-reorganizacao-de-familias-sem-corrida-e-o-dono-que-existe.md`.

- [x] **Gravações de família com a conferência no comando (C221)** — `9f035163`. `POST /familias` com pai: `INSERT … SELECT …
  WHERE EXISTS` (pai raiz ativa); `PUT /familias/:id`: `parent_id IS <lido>` sempre, o pai conferido ativo e raiz, `NOT EXISTS`
  material quando o nível muda, `NOT EXISTS` subfamília quando vira sub. Não gravou → uma releitura só, pelas **mesmas** funções da
  primeira passada (404 → pai mudou 409 → itens → subfamílias ativas → reativação → inativas → materiais → pai); desfeito na janela →
  uma tentativa a mais; de novo → 409. Literal nova só no `POST`: *"A família principal mudou enquanto a subfamília era criada —
  nada foi gravado. Tente de novo."* (B793).
- [x] **Dono que existe (C216)** — `c97fe07f`. `materialService.assertDonoExiste` (`SELECT 1 FROM clientes`): no `createMaterial`
  (saldo inicial → dono → família) e no `PUT /materiais/:id` só quando o dono muda para um id, depois do 403 da troca. 400 *"O
  cliente dono informado (#⟨n⟩) não existe em Clientes — escolha um cliente cadastrado ou deixe o material como estoque próprio."*
  Cliente inativo aceito; sem condição no comando (B794).
- [x] **Pai 0 (C223)** — `c63c1b4b`. `POST /familias` com a régua do `PUT` (`/^[1-9]d*$/`, senão *"Família pai não encontrada"*,
  depois do nome); `schema.migrateRepararFamiliaPaiZero` (ledger `reparo_familia_pai_zero`, no `initSchema`) (B795).
- [x] **Integração** — `bbef8aea` (rota e serviço).
- [x] **Fase 5** — `91e95c80`: o `ativo` informado sem transição confere o lido (B796), o `PUT` de material confere o par
  família/subfamília lido (B798), o *Inativar* que não grava não diz "já inativa" (B797); `0106f6b5`: seis cenários das sabotagens.
- [ ] **Fora, de propósito:** o pai que aponta para família inexistente (não reparado; A73); o formulário aberto há minutos ainda grava
  a família que mostra (o "último que salva vence", D (123)).

**A C223 estava errada — fica dito.** Ela dizia "legado de antes da Etapa 103"; a 103 fechou o `PUT`, e o `POST /familias`
continuou gravando `parent_id = 0` com `"0"` (e `"1.5"` como pai 1) até esta etapa. **A C221 estava incompleta:** o terceiro nível
(raiz que vira sub com sub nascendo nela; sub que entra numa raiz que está virando sub) e a mudança para uma raiz sendo inativada
são a mesma forma e não estavam nela. **A seção "Etapa 108" acima diz "cliente inexistente" sem dizer como ele aparece — e a C216
dizia "o cliente foi apagado": estava errado**, o sistema não apaga cliente (só inativa).

## Etapa 124 — a família que o formulário leu, e a aba Famílias que reativa (2026-10-16)

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa124-a-familia-que-o-formulario-leu-e-a-reativacao-que-a-recusa-pede.md`
(design e plano `a5e9d30f`).

- [x] **O par lido (D (123))** — `879b362b`. `familia_lida: {familia_id, subfamilia_id}` declarada no `MaterialUpdateSchema`
  (`numFromForm`: `null` atravessa, `''` é ausente); `materialService.familiaDesfeita`: por coluna presente, lido ≠ gravado **e**
  merged ≠ gravado → 409 *"A família do material ⟨código gravado⟩ foi mudada por outra pessoa depois que você abriu o cadastro —
  salvar desfaria essa mudança, e nada foi gravado. Recarregue o material e salve de novo."* (ou *"A subfamília …"*; a família
  vence). Depois do 409 dos controles (116), antes do 403 do dono. Sem a chave, o de antes (B800).
- [x] **O formulário manda o par lido** — `1a1ebf1c` (ref gravado em `loadMaterial`, número ou `null`; não vai no POST).
- [x] **A aba Famílias lista as inativas e reativa** — `2105505e`, `98bfcca5` (`GET /familias?ativo=all`; selo *Inativa*,
  inativas depois; *Reativar* → `PUT {nome, ativo: 1}`; a inativa sem *Adicionar item*, *Nova subfamília*, *Inativar* e
  *Cadastrar primeiro item*; a subfamília ativa sob principal inativa no bloco das órfãs) (B802).
- [x] **`PUT /familias/:id` preserva `descricao` e `tipo_uso` omitidos** — `ee6c3774` (no próprio `UPDATE`, `CASE WHEN`)
  (B803; o defeito era anterior — nenhuma tela os omitia antes do *Reativar*).
- [x] **Integração** — `fa0fa1f9` (duas abas pela rota; a C231 seguida até aprovar).
- [x] **Fase 5** — `ee6c3774`, `98bfcca5`, `5b5e3998` (três revisores; 90 sabotagens, 12 cenários sem prova viraram teste).
- [ ] **Fora, de propósito:** os outros campos do cadastro (nome, descrição, unidade…) continuam no "último que salva vence"
  (D (124), candidata da 125); o *Reativar* da família manda o nome da lista (D (124)); o administrador do sistema sem perfil vê os
  botões da aba e a rota recusa (C259, anterior); o legado com a subfamília no `familia_id` (A75).

**A seção "Etapa 123" acima marca "o formulário aberto há minutos ainda grava a família que mostra" como fora** — fechado aqui.
**A spec dizia, na lista de Famílias (topo), "CRUD (rotas de `/familias`)" como se a tela cobrisse o CRUD:** a tela não reativava
(a aba só pedia as ativas) — **estava incompleto**; a reativação existia só pela API até esta etapa.

## Etapa 125 — o cadastro que o formulário leu, inteiro (2026-10-16)

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa125-o-cadastro-que-o-formulario-leu-inteiro.md` (design e plano
`13f3f37e`).

- [x] **Os campos lidos (D (124))** — `0bedb9fe`, `d2cbd4e1`. `campos_lidos` (37 colunas, `services/almoxarifado/camposLidos.js`, um tipo
  só `string | number | boolean | null`) declarada no `MaterialUpdateSchema`; `materialService.camposDesfeitos`: por coluna presente,
  lido ≠ gravado **e** merged ≠ gravado, comparados normalizados (texto `''`/`null`; número; mínimo e máximo com `null` = 0 — B809; id
  `0`/`null`; caixa 0/1) → 409 *"O campo "⟨rótulo⟩" do material ⟨código⟩ foi mudado por outra pessoa depois que você abriu o
  cadastro — salvar desfaria essa mudança, e nada foi gravado. Recarregue o material e salve de novo."* (plural: *"Os campos … foram
  mudados … essas mudanças, …"*). Depois do 409 dos controles e do da família, antes do 403 do dono. Cada coluna lida vai também no
  `WHERE` do `UPDATE` (Fase 5) — a mudança que cai dentro do salvar dá o 409 geral (B798). O custo unitário entra (B806). Sem a chave,
  o de antes (B805).
- [x] **O formulário manda os campos lidos** — `07f8124d` (`CAMPOS_LIDOS` exportada; ref gravado em `loadMaterial` com os valores crus;
  não vai no POST).
- [x] **`PUT /familias/:id` com o nome omitido preserva o gravado** — `3308faae`, `d2cbd4e1` (`CASE WHEN` no próprio `UPDATE`; informado
  vazio, `null` ou não texto → 400 *"Nome é obrigatório"*) (B807).
- [x] **A aba Famílias: *Reativar* `{ativo: 1}` e somente leitura para quem o servidor recusa** — `d4948a7b`, `4d07084d`
  (`podeGravarConfigAlmox`; os gestos de família somem, os de material ficam; a frase *"Somente leitura — …"*) (B807, B808).
- [x] **Integração** — `ddba344d` (duas abas pela rota; a Entrada com custo pelo motor; a família reativada sem o nome).
- [x] **Fase 5** — `d2cbd4e1`, `4d07084d` (três revisores; a janela do salvar fechada; 228 sabotagens, 43 cenários novos).
- [ ] **Fora, de propósito:** o *Editar* da aba Famílias (nome, descrição e tipo de uso da lista) continua no "último que salva vence"
  (D (125), candidata da 126); os campos que o formulário não manda (categoria/subcategoria antigas, fornecedor por código, unidade e
  fator de consumo); as outras abas de Configurações com o administrador do sistema (C261).

**A seção "Etapa 124" acima marca "os outros campos do cadastro" e "o *Reativar* manda o nome da lista" como fora** — fechados aqui.

## Etapa 126 — o Editar da família que leu (2026-10-16)

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa126-configuracoes-que-o-servidor-recusa.md` (design e plano `6a1ecee0`).

- [x] **`PUT /familias/:id` com `campos_lidos`** — `897044e2`, `11a12cad` (`services/almoxarifado/familiaCamposLidos.js`: `nome`
  "Nome", `tipo_uso` "Tipo de uso", `descricao` "Descrição"; lido ≠ gravado **e** o que gravaria ≠ gravado, normalizados pela mesma
  função — nome aparado, tipo de uso fora da lista = `'ambos'`, descrição vazia/NULL = `''` → 409 *"O campo "⟨rótulo⟩" da
  ⟨família|subfamília⟩ ⟨código⟩ foi mudado por outra pessoa depois que você abriu a edição — salvar desfaria essa mudança, e nada foi
  gravado. Recarregue a lista e edite de novo."*; forma inválida → 400 *"Campos lidos inválidos"* antes da leitura do banco; a coluna
  lida **e** informada vai no `WHERE` com o valor do `current` → a mudança dentro do salvar dá o 409 geral *"A família mudou enquanto
  era salva — …"*). Sem a chave, o de antes (B815).
- [x] **O *Editar* da aba manda o que leu** — `5140841e` (os valores crus da lista; não vai no *Nova* nem no *Reativar*; no 409 o
  formulário fica e a lista recarrega; os lidos não se atualizam no recarregar — B816).
- [x] **Integração** — `470b49e8` (dois Administradores pela rota; o segundo salvar com os mesmos lidos; o Inativar e o Reativar
  depois; o serviço direto).
- [x] **Fase 5** — `11a12cad` (três revisores; 112 sabotagens, 10 cenários novos e duas asserções).
- [ ] **Fora, de propósito:** a recusa geral por uma mudança equivalente no mesmo instante do salvar (D (126)); a tabela de conversões e
  o grupo acima de família (do P.O.).

**A seção "Etapa 125" acima marca o *Editar* da aba Famílias como fora** — fechado aqui.

## Etapa 160 — os filtros e as buscas que não casavam (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa160-filtros-da-fabrica-e-do-almoxarifado.md`. Consertos técnicos, sem regra de acesso nova e sem mexer em saldo: a medição chave por chave das telas do
Almoxarifado (nenhuma rota ignora uma chave que a tela manda; o defeito estava na comparação).

- [x] **RN-160.04 (C393, B1019)** — `GET /api/almoxarifado/materiais?search=` pela `condicaoDeBusca` (nome, código, descrição, fornecedor — as colunas de antes); não texto/só espaços = sem filtro — `eaf682e9`.
- [x] **RN-160.06 (C395)** — a lista de Materiais descarta a resposta (e a falha) de um pedido que não é o último; o filtro *"Filtrar materiais..."* dos Estoques mínimos pela `casaBusca` — `d5cd52ea`, asserções da Fase 5 `ff3e7d78`.
- [x] **O filtro *Status* (*"OK"* × o selo *"Baixo"*)** — ~~fica: é régua de negócio (C398, do P.O.)~~ **resolvido na Etapa 355** (`742f1356`, B1767): o filtro ganhou *Baixo* e segue o selo.

## Etapa 161 — o QR da etiqueta abre só aquele material (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa161-respostas-velhas-e-o-dia-local.md`. Consertos técnicos, sem regra de acesso nova e sem mexer em saldo; o status da feature não muda.

- [x] **RN-161.11 (C400)** — o QR (`?material_id=`) mostra só o material da etiqueta (o código continua na busca, e um filtro por id corta o *MAT-0010* que a busca parcial de *MAT-001* traria); soma com os outros filtros; mexer na busca ou *Limpar filtros* solta; editar o material volta sem o filtro; o inativo não é achado (de antes) — `3acfec05`.

## Etapa 254 — o material da sobra e da remessa com "cadastro a completar" (item 27 da estimativa de 18/11) (2026-11-20)

Plano: `docs/superpowers/plans/2026-11-20-almoxarifado-etapa254-ajuste-poupa-caixa-e-cadastro-a-completar.md`. Pedido que **esperava resposta** da compradora; seguido o caminho reversível (B1593). O status da feature não muda (🟡).

- [x] **RN-254.10** — `POST /api/almoxarifado/materiais` (sobra e remessa) grava `cadastro_a_completar = 1`; a porta do Compras grava 0; com
  `ALMOX_CADASTRO_MATERIAL=liberado`, 0 — `67194649`.
- [x] **RN-254.11** — o `PUT` do Compras com campo do cadastro tira a marca no mesmo `UPDATE`; reativar, inativar, recusa e os campos de
  concorrência sozinhos não tiram — `67194649`, Fase 5 `76646464`.
- [x] **RN-254.12** — `a_completar=1` na lista (as duas portas) — `67194649`.
- [x] **RN-254.13 / .14** — Compras → Materiais: aviso com a contagem, **Ver só esses** / **Ver todos**, selo; aviso no formulário do Compras —
  `9fa64070`, `76646464`.
- [ ] **Tirar a criação de material da sobra e da remessa** — fora de propósito (B1593, B74 do Compras): espera a compradora.
- [ ] **Marcar o material antigo** — fora (B1594): não há registro de quais vieram da sobra.

## Etapa 302 — a vírgula nas recusas do cadastro (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa302-virgula-no-resto-das-mensagens.md` (B1706). Só texto; nenhum campo do JSON muda.

- [x] **RN-302.02** — *"Não é possível inativar o material ⟨c⟩: o saldo físico é 2,5 (bloqueado 0,5)"*; *"há 0,3 sem lote atribuído"*; *"o físico é 0,4 e há 0 série(s) em estoque"*; *"… e o físico é 0,5"*; o cadastro de séries (*"passaria o fisico (2,5)"*) — `858b12a0`.

Testes: `virgulaNoRestoDasMensagens.api.test.js`, `situacaoMaterial`, `controleComSaldo`, `controleSobATravaSabotagem` passam a ler a vírgula.

## Etapa 355 — o filtro Status segue o selo e ganha Baixo (2026-12-14)

Plano: `docs/superpowers/plans/2026-12-14-almoxarifado-etapa355-aviso-do-material-de-cliente-e-filtro-baixo.md`. Commit `742f1356`. Fonte: C398.

- [x] **RN-355.04** — o filtro *Status* tem *Todos status*, *OK*, *Baixo*, *Crítico*, *Zerado*, *Inativos*; *OK*/*Baixo*/*Crítico*/*Zerado* mostram as linhas cujo `getStatus(m).situacao` é essa (Baixo = mínimo > 0 e saldo até 1,5 × o mínimo). `742f1356`
- [x] **RN-355.05** — só *Inativos* manda `status=inativo` ao servidor; as outras filtram na tela (`statusParaOServidor`). Nas duas telas (`MateriaisAlmoxarifado`, `compras/MateriaisCompras`). `742f1356`

**Fora (D (355) 2, B1768):** o `?status=ok|critico|zerado` de `GET /almoxarifado/materiais` e de `GET /compras/materiais/cadastro` continua com a régua antiga em SQL (para a integração).

Testes: `MateriaisFiltroBaixo.test.js` (4) e `MateriaisCompras.test.js` (a lista congelada de opções ganhou *Baixo*; cenário novo do filtro).
