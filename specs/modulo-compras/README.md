# Módulo Compras (core) — índice mínimo

> **⚠️ Regra permanente (12/11/2026, pedido do setor de Compras): cadastro é do Compras; o Almoxarifado só movimenta.**
> O Almoxarifado só consulta os pedidos de compra, registra a entrada (dando baixa no pedido), libera para retirada e registra a
> saída. Material, família/subfamília, categoria, tipo de material, fornecedor e fornecedores do material são cadastrados **no
> Compras**; no Almoxarifado aparecem só para consulta. Feature nova de cadastro nasce no Compras. Texto completo e o que ainda
> contraria a regra: `CLAUDE.md`, seção "Regra de negócio: cadastro é do Compras; o Almoxarifado só movimenta".

> **Status:** este módulo **não tem spec própria**, e a ausência é decisão, não esquecimento
> (decisão 11 do design da Etapa 38 / **B105**, reversível). A fatia dele que foi especificada e
> entregue — **a criação do pedido de compra** — vive em
> [`specs/modulo-almoxarifado/22-integracoes/README.md`](../modulo-almoxarifado/22-integracoes/README.md)
> como **"fatia Compras"**, porque foi ali que o elo quebrado apareceu (a reposição gerava
> solicitações que ninguém convertia em pedido, e o recebimento contra pedido da Etapa 37 era
> inerte).
> **Última atualização:** 2026-12-21 — **Etapa 381** (as recusas de situação do pedido, do fornecedor e da cotação dizem as opções como a tela: *"situação do pedido inválida (use Pendente, Aprovado, Rejeitado, Em Análise, Enviado, Recebido ou Cancelado)"*, B1917). Antes: 2026-12-21 — **Etapa 380** (o recebido e a falta de cada item no Excel da lista de pedidos, B1914, spec `recebido-solicitacao-e-avisos/`; os avisos de campo errado dos formulários do Compras com o nome do campo, B1911). Antes: 2026-12-21 — **Etapa 379** (quem fez a solicitação de compra não a aprova, B1906, spec `recebido-solicitacao-e-avisos/`; o rascunho do pedido some ao sair do sistema, B1908; a cotação que não gera pedido diz a situação por extenso, B1909). Antes: 2026-12-21 — **Etapa 378** (caixa *Falta receber* na lista de pedidos e o recebido no Excel; linha 55 da fila, B1878 e B1879, spec `recebido-solicitacao-e-avisos/`). Antes: 2026-12-21 — **Etapa 375** (recebido por pedido, solicitação que vira pedido, aviso no recebimento, pedido de cotação na comparação, número da OS; linha 54 da fila, B1846 a B1855, spec `recebido-solicitacao-e-avisos/`). Antes: 2026-12-14 — **Etapa 367** (pedido de cotação: nome e prazo que agrupam as cotações, filtro e comparar pelo pedido; linha 53 da fila, B150, spec `pedido-de-cotacao/`). Antes: 2026-12-14 — **Etapa 359 do almoxarifado fechou a G9** (a barra de módulos de Configurações segue a regra do servidor; B147, `76ba06f7`). Antes: 2026-12-14 — **Etapa 351** (nº de série e nº de controle obrigatórios na ferramenta nova; linha 9 da fila, B146 — o cadastro da ferramenta continua no Almoxarifado). Antes: 2026-12-10 — **Etapa 323** (IPI sugerido pelo cadastro do material; linha 38 da fila, B130, D-323). Antes: 2026-12-10 — **Etapa 322** (copiar um pedido de compra anterior; linha 37 da fila, B129). Antes: 2026-12-10 — **Etapa 321** (rascunho do pedido de compra salvo sozinho no navegador; linha 36 da fila, B128). Antes: 2026-12-10 — **Etapa 320** (aprovação do pedido de compra só por quem aprova; linha 35 da fila, B127, D-320). Antes: 2026-12-10 — **Etapa 319** (histórico de alterações do pedido de compra; linha 34 da fila, B126). Antes: 2026-12-10 — **Etapa 318** (número do pedido de compra só com dígitos, em sequência; linha 33 da fila, B125). Antes: 2026-12-10 — **Etapa 317** (cancelamento do pedido de compra com motivo, sem apagar; linha 32 da fila, B124). Antes: 2026-12-10 — **Etapa 316** (avisos de preço e quantidade faltando no pedido de compra; linha 31 da fila, B123). Antes: 2026-12-10 — **Etapa 315** ("+ Novo material" no pedido de compra; linha 30 da fila, B122). Antes: 2026-12-10 — **Etapa 314** (origem da OS: venda, avulsa ou interna; linha 29 da fila, B121). Antes: 2026-12-10 — **Etapa 313** ("+ Nova OS" no pedido de compra; linha 28 da fila, B120). Antes: 2026-12-10 — **Etapa 312** (a OS de cada item do pedido só entre as cadastradas; linha 27 da fila, B119). Antes: 2026-12-10 — **Etapa 311** (pedido de compra só com OS cadastrada; linha 26 da fila, B118). Antes: 2026-12-01 — **Etapa 308** (o último preço comprado embaixo do valor unitário no pedido e na cotação, com **Usar** e aviso de dobro/metade, B109 a B111 — linha 20 da fila acima; o item "preço puxado de `itens_fornecedor` (texto livre, sem `material_id`)" da lista do que não existe **estava errado** no "sem `material_id`" desde a Etapa 212) · antes: 2026-12-01 — **Etapa 307** (avisos de CNPJ e de e-mail na janela Editar fornecedor do grupo homologado, B107 e B108 — linha 19 da fila acima; o item "suíte para `FornecedoresDoGrupo.js`" das listas do que não existe **estava errado** desde a Etapa 103) · antes: 2026-12-01 — **Etapa 306** (imprimir a comparação de cotações; aviso de e-mail fora do formato no fornecedor, B105 e B106 — linha 18 da fila acima; o item "validação de formato de CNPJ/e-mail" da lista do que não existe passa a ter aviso de e-mail também) · antes: 2026-12-01 — **Etapa 305** (comparação de cotações no Excel; aviso de CNPJ com dígito errado ou já cadastrado no fornecedor, B103 e B104 — linha 17 da fila acima; o item "validação de formato de CNPJ" da lista do que não existe passa a ter aviso) · antes: 2026-12-01 — **Etapa 304** (comparar cotações lado a lado, B99 a B102 — linha 16 da fila acima; e o item `cidade`/`estado`/`cep` da lista do que não existe, que estava desatualizado) · antes: 2026-12-01 — **Etapa 303** (fornecedor inativo fora do pedido e da cotação, linha 15) · antes: 2026-11-30 — **Etapa 281** (a lixeira some da cotação que já virou pedido, B96 — linha 14 da fila acima; e o comentário falso do teste de pedido corrigido) · antes: 2026-11-25 — **Etapa 263** (foto do fornecedor na ficha, B94; Aplicação, Especificações Técnicas e Descrição fora do cadastro de material, B95 — linhas 7, 10 e 13 da fila acima) · antes: 2026-10-30 — **Etapa 193** (cadastro de material só no Compras; OS por item — linha 193) · antes: **Etapa 192** (CPF e maiúsculas no fornecedor, OS digitada e NCM no pedido, Compras → Materiais — linha 192) · antes: 2026-10-22 — **Etapa 171** (pedido de compra vinculado a uma OS — ver a linha 171 na tabela "Depois da unificação" e a feature 22) · antes: 2026-10-15 — **Etapa 111** (G17 — o log de acesso negado do servidor com o nome do módulo, o filtro da tela Logs com os 11 módulos, `NOMES_MODULO`/`moduloDaRota` no cliente e os portões de módulo testados; o G17 estava errado na contagem; "sem nenhuma linha de permissão" congelado, B63) · antes: 2026-10-15 — **Etapa 109** (B52 — o vínculo novo a grupo só grava com o grupo ativo no próprio comando, e o B52 exagerava o efeito; G7 — a lista de módulos numa fonte no cliente e uma no servidor, e o G7 estava errado: eram cinco listas, não quatro; corrida da família medida e não corrigida, B61) · antes: 2026-10-15 — **Etapa 107** (G16 — o schema do almoxarifado monta uma vez no boot e o 1º boot não semeia mais as categorias em dobro, e o G16 estava errado; G8 — as quatro barras de abas reais usam `ui/Tabs`, e o G8 estava errado em três das seis) · antes: 2026-10-15 — **Etapa 105** (G10c — inativar família pelo `PUT` segue o "Inativar" da tela; reativar subfamília sob raiz inativa recusado; `ativo` só 0/1; G12 — WAL no primeiro boot, e o G12 estava errado) · antes: 2026-10-15 — **Etapa 103** (grupo de fornecedores desativado: reativar pela tela e sem vínculo novo; G10b — família com material não muda de nível; linha na tabela "Depois da unificação") · antes: 2026-10-15 — **Etapa 100** (dívidas G1, G10, G13 de Compras) · antes: 2026-09-22 — **Etapa 41** (`7d9e7d7..ffba9b9`): a **cotação ganhou
> ITENS e vira PEDIDO de compra**. Tabela nova `itens_cotacao` (em `schema.js`, não em `index.js` —
> chega ao harness sem stub), `itens` **opcional** em `CotacaoSchema` (`8d81cc5`); `valor_total`
> com **duas regras** (derivado com itens, digitado sem); `POST /api/compras/cotacoes/:id/gerar-pedido`
> criando o pedido pelo `criarPedido` da 38 (número `PC-…`, total derivado, `data_pedido` hoje
> local) e gravando `cotacoes.pedido_id`; `DELETE /api/compras/cotacoes/:id` **próprio** (a lixeira
> pelo genérico daria **500** em produção no dia em que existisse item); cotação convertida não se
> edita nem se exclui (409), e excluir o pedido **libera** a cotação (`11591ca`). Tela com bloco de
> itens e campo *Valor total* travado (`7ecf91f`), coluna **Pedido** e botão **"Gerar pedido"** na
> aba (`bd224d2`), integração até o aux do recebimento (`dae1cee`). A revisão final achou a
> **corrida** do `gerar-pedido` (6 POSTs → 6 pedidos) — fechada por `UPDATE` condicional +
> compensação (`d6a1beb`) e provada sob FK ligada com a DDL de produção (`83a5d71`). Detalhe na
> seção *"O que a Etapa 41 mudou na aba Cotações"* · antes: 2026-09-22 — **Etapa 40**
> (`7ccfc85..03cd048`): as abas **Fornecedores**
> e **Cotações** ganharam **tela de criação e edição** — os **4 caminhos mortos** medidos desde a 38
> (`/compras/fornecedores/novo`, `/compras/cotacoes/nova` e os dois lápis) abrem formulário e gravam.
> No servidor: `GET /api/compras/fornecedores/:id` (não existia), Zod nas duas portas de fornecedor
> **sem recusar o que o modal do grupo já mandava**, `status` e `grupo_id: null` passando a ser
> **escritos** (nenhuma porta escrevia `status`; "Remover do grupo" era **no-op**), `POST`/`GET
> /:id`/`PUT` de cotação com `cotacaoService.js`, e o 409 da lixeira do fornecedor contando as
> **três** FKs (cotação e `itens_fornecedor` — a terceira ficou fora de todo mundo até a onda de
> correção). A spec da fatia continua na feature 22 do almoxarifado · antes: 2026-09-17 — **Etapa
> 39** (`39ea9d2..19ebf7d`): a aba Pedidos passou a **mostrar, filtrar e exportar o atraso**, ganhou
> a rota `PATCH …/status`, e as datas das três abas pararam de aparecer um dia antes · antes:
> 2026-09-16 — criado no fechamento da **Etapa 38** (`be71754..0a7e5c6`).

**Descartado ao criar este arquivo:** montar `specs/modulo-compras/` completo (estrutura nova sem
dono, dentro de uma etapa) e escrever a tela de Compras como feature do almoxarifado sem dizer
(mentira estrutural — o erro que o `CLAUDE.md` nomeia como o mais caro). **Reversível:** quando
Compras ganhar spec própria, a fatia migra para cá e este arquivo vira o índice dela.

## A fazer — pedidos já estimados, esperando a vez (atualizado em 18/11/2026)

> **18/11/2026: nova estimativa** — `docs/estimativas/2026-11/estimativa_2026-11-18_cadastro-e-almoxarifado-semana.md` (régua nova do
> `horas.js`, sem a parte fixa de análise + teste). Ordem: 8, depois o almoxarifado da mesma estimativa; 7, 9, 10 e 11 entram quando a
> resposta chegar (ou, sem ela, pelo caminho reversível escrito no `.md`).
> Até 12/11/2026 o cliente quis a parte de fornecedores primeiro (4 → 5 → 6, depois 1, 2, 3) — feito.
> Ordem de execução combinada com o André: um item por vez, na ordem acima. Ao fechar um item, marque aqui (hash e data) e
> comece o próximo. Pedidos e imagens: `specs/modulo-almoxarifado/01-cadastros-materiais/pedido-2026-11-12/`. Toda linha segue a
> regra "cadastro é do Compras; o Almoxarifado só movimenta" (`CLAUDE.md`).

| # | O que | Estimativa (arquivo, item) | Tempo | Estado |
|---|---|---|---|---|
| 1 | Famílias e subfamílias cadastradas no Compras (Almoxarifado só consulta) | `estimativa_2026-11-12_cadastros-so-no-compras`, 1 | 4h | **feito — Etapa 211** (servidor e tela, testes da tela, Fase 5 — hashes no plano): Compras → Famílias; o Almoxarifado consulta (B88) |
| 2 | Categorias e Tipos de Material cadastrados no Compras | `estimativa_2026-11-12_cadastros-so-no-compras`, 2 | 3h | **feito — Etapa 215** (`79a24f48`, `1cec6bc2`): Compras → Categorias e → Tipos de Material; o Almoxarifado consulta (B89) |
| 3 | Tipo de Material escolhido de uma lista (no formulário de material) | `estimativa_2026-11-12_cadastro-de-material-fornecedores`, 1 |  2h30 (revisada) | **feito — Etapa 216** (`6bd2f1ed`, `a61ac325`): lista do cadastro; a restrição de endereço compara sem acento e sem caixa (B90) |
| 4 | Vários fornecedores por material, cada um com código e descrição comercial | idem, 2 | 3h30 | **feito — Etapa 212** (`f59c0551`, `db55113a`, `e74bcb05`): vínculo = `itens_fornecedor.material_id` (B83–B85) |
| 5 | Código do fornecedor na cotação e no pedido de compra (tela e impresso) | idem, 3 | 3h | **feito — Etapa 213** (`86ab0eb4`, `7a8e6f5b`): `codigo_fornecedor` gravado na linha ao salvar (foto, B86); tela e impresso |
| 6 | Histórico de preços por fornecedor no material | idem, 4 | 2h30 | **feito — Etapa 214** (`8ec674b0`, `bd9209c4`): leitura das cotações e pedidos do material (B87) |
| 7 | Tirar o campo Aplicação | `estimativa_2026-11-18_cadastro-e-almoxarifado-semana`, 24 (era o 5 da de 12/11, 45 min na régua antiga) | 30 min | **feito — Etapa 263** (`6e9d07ca`, 25/11/2026): respondido no pedido de 25/11 (`estimativa_2026-11-25_foto-fornecedor-e-campos-do-material`, 2); sai junto com Especificações Técnicas e Descrição; o texto antigo fica só para leitura (B95). Esta linha dizia "esperando o Matheus" — a resposta veio pelo André |
| 8 | Explicação do CA; Nº e Validade do CA só para tipo de material EPI (a pergunta da img6) | idem, 1 | 1h15 | **feito — Etapa 238** (`44a3d6ae`, 18/11/2026): campos do CA só para material EPI, com a frase do que é o CA; esconder não apaga (B91) |
| 9 | Nº de série + nº de controle (etiqueta) obrigatórios — sem resposta, pela tela de Ferramentas | idem, 25 | 1h30 | **feito — Etapa 351** (`fd9a40eb`, `111eee1f`, 14/12/2026), **respondido pelo André (14/12/2026), caminho reversível:** obrigatórios para ferramenta nova, as antigas com aviso (selo *Completar*, faixa e filtro *Sem número de série*). O cadastro da ferramenta continua no **Almoxarifado → Ferramentas** (medido: não é cadastro de material do Compras; a regra não o move — limite na B146/B1751); o nº de controle da etiqueta é o código de patrimônio que já existia (descartado: campo novo). Antes: "esperando a compradora dizer a tela (img4 não foi salva)" |
| 10 | Especificações Técnicas e Observações Gerais saem; Identificação fica com Descrição e Descrição Técnica (texto antigo continua visível) | idem, 26 | 1h | **feito, com a resposta invertida em parte — Etapa 263** (`6e9d07ca`, 25/11/2026): saem Especificações Técnicas **e Descrição**; **Observações Gerais fica** e Descrição Técnica fica. O enunciado desta linha (a leitura do pedido ambíguo) **estava errado** quanto a Observações e Descrição; vale o pedido de 25/11 (B95) |
| 11 | Material criado pela sobra e pela remessa a terceiros aparece no Compras como "cadastro a completar" | idem, 27 | 1h30 | **feito pelo caminho reversível — Etapa 254** (`67194649`, `9fa64070`, `76646464`, 20/11/2026): marca na criação, aviso, filtro e selo no Compras → Materiais; salvar tira. Sem resposta da compradora: a criação continua no Almoxarifado (B92 daqui; B1593 a B1595 do almoxarifado) |
| 13 | Foto do fornecedor no cadastro e na edição de fornecedor (a mesma do grupo homologado) | `estimativa_2026-11-25_foto-fornecedor-e-campos-do-material`, 1 | 1h | **feito — Etapa 263** (`9bf903a8`, 25/11/2026): seção Foto na ficha (página e F2), trocar e tirar; mesmas rotas do grupo; tirar pelo PUT com `foto: null` (B94) |
| 14 | A lixeira some da cotação que já virou pedido (pendência declarada desde a Etapa 41, abaixo) | `estimativa_2026-11-30_lixeira-da-cotacao-com-pedido`, 1 | 45 min | **feito — Etapa 281** (`1344dfa2`, `3618a5fc`, 30/11/2026): a lixeira da aba Cotações só na cotação sem pedido; rejeitada/cancelada sem pedido continua excluível (B96) |
| 12 | Busca e lista de materiais com os fornecedores cadastrados | `estimativa_2026-11-23_almoxarifado-semana`, 1 | 1h15 | **feito — Etapa 260** (`14af4e46`, 23/11/2026): a busca acha pelo nome, código e descrição comercial do fornecedor; a lista mostra os fornecedores (B93) |
| 15 | Pedido e cotação recusam fornecedor inativo; a lista do pedido e da cotação só com ativos (o gravado marcado "(inativo)") — escolhido na Fase 0 da lista "O que ainda NÃO existe depois da 41" | `estimativa_2026-12-01_fornecedor-inativo-no-pedido-e-na-cotacao`, 1 e 2 | 1h45 | **feito — Etapa 303** (`7b6884a2`, `aaae225b`, Fase 5 `6c091805`, 01/12/2026): criar ou trocar para inativo → 400 com a literal; manter o gravado passa; importação herda e prefere o cadastro ativo (B97, B98) |
| 16 | Comparar cotações lado a lado (marcar de 2 a 6 na aba Cotações; uma coluna por cotação, uma linha por material, menor preço unitário destacado) — escolhido na Fase 0 da lista "O que ainda NÃO existe depois da 41" | `estimativa_2026-12-01_comparar-cotacoes`, 1 | 1h30 | **feito — Etapa 304** (`b799ac77`, `63c20ef1`, Fase 5 `22e43391`, 01/12/2026): só tela, lê o `GET /cotacoes/:id`; nada gravado; sem "processo de cotação" (B99 a B102) |
| 17 | Exportar a comparação de cotações para Excel (próxima tarefa do plano da 304) e, no mesmo pacote, aviso de CNPJ com dígito errado ou já cadastrado em outro fornecedor (candidato da 304 que não pede resposta por ser só aviso) | `estimativa_2026-12-01_comparacao-no-excel-e-aviso-de-cnpj`, 1 e 2 | 1h30 | **feito — Etapa 305** (`9c48dc53`, `60fe851e`, Fase 5 `979e3960`, 01/12/2026): botão **Exportar Excel** na comparação (duas folhas, números como número, destaque de `montarComparacao`); avisos de CNPJ na ficha (página e F2), **sem** recusar — o salvar e o servidor não mudam (B103, B104) |
| 18 | Imprimir a comparação de cotações e, no mesmo pacote, aviso de e-mail fora do formato na ficha do fornecedor (os dois candidatos sem resposta de negócio da próxima tarefa do plano da 305) | `estimativa_2026-12-01_imprimir-comparacao-e-aviso-de-email`, 1 e 2 | 1h30 | **feito — Etapa 306** (`d946ced2`, `15be1446`, Fase 5 `9bc078a3`, 01/12/2026): botão **Imprimir** na comparação (folha do navegador, A4 deitada, só a tabela, a hora da impressão — B105, sem PDF do servidor); aviso de e-mail na ficha (página e F2), **sem** recusar, vários por `;`/`,` (B106) |
| 19 | Avisos de CNPJ (dígito errado, já cadastrado) e de e-mail fora do formato na janela **Editar fornecedor** da tela do grupo homologado (próxima tarefa do plano da 306) | `estimativa_2026-12-01_avisos-no-fornecedor-do-grupo-homologado`, 1 | 45min | **feito — Etapa 307** (`b804f03b`, Fase 5 `99c6dc1a`, 01/12/2026): os três avisos da ficha, com as mesmas funções e frases; o repetido compara com a lista que a tela já carrega (B107); a janela deixa a conferência do navegador (B108); o `PUT` não muda |
| 20 | O último preço comprado embaixo do valor unitário no pedido e na cotação, com o botão **Usar** e aviso de preço mais que o dobro ou menos que a metade (mesma unidade) — escolhido na Fase 0 entre os três módulos pelo valor diário (o comprador digita o preço de todo item) | `estimativa_2026-12-01_ultimo-preco-no-pedido-e-na-cotacao`, 1 | 1h30 | **feito — Etapa 308** (`3d6ac9d0`, `71be2347`, `74535f6c`, Fase 5 `40169450`, 01/12/2026): `GET /api/compras/pedidos-aux/ultimos-precos` no portão do pedido (B111); só pedido, fora cancelado/rejeitado e preço 0 (B109); aviso só avisa (B110); G18, G19 |
| 21 | Histórico de preços do material na ordem certa (data em branco usa a data de lançamento no dia de Brasília; preço ilegível fora) e máscara de CNPJ na janela do grupo | `estimativa_2026-12-09_proximos-desenvolvimentos`, 1 e 2 | 1h30 | **feita — Etapa 309** (parte 1 `76e3628d`, B112; parte 2 `b0b35a3a`, 10/12/2026, B113 e B132: máscara no grupo e busca de CNPJ só com números) |
| 22 | Documento do pedido de compra no formato novo (A4 deitada, modelo Tecnopar, sem ICMS, entrega geral, peso opcional) | `estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material`, 1 | 1h30 | **feito — Etapa 310** (`54f8dec1`, 10/12/2026, B114, B115); spec `pedido-de-compra-melhorias/` |
| 23 | Prévia do pedido antes de baixar ou imprimir | idem, 2 | 45min | **feito — Etapa 310** (`c52895ab`, B116) |
| 24 | Anexos no cadastro de materiais (Compras inclui e remove, 50 MB; Almoxarifado consulta) | idem, 3 | 1h30 | **feito — Etapa 310** (`cf9ea92a`, B117, A13); spec `anexos-do-material/` |
| 25 | Itens 18 e 19 do pedido de melhorias de 03/12 (a divisão do item no recebimento, peças e kg); o 14 (rascunho), o 15 (cópia), o 16 (IPI do material) e o 17 (divisão no pedido) saíram nas linhas 36 a 39 | idem, 18 e 19 | 4h | **substituída** pela estimativa de 12/12 (`estimativa_2026-12-12_respostas-do-compras-pedido-de-compra`, itens 1 a 5, 8h45), depois das respostas do Compras: a reaprovação saiu na linha 40, a unidade de compra na 41 e os departamentos na 42; o recebimento dividido na fila |
| 26 | Pedido só com OS cadastrada: sai a OS digitada; o pedido antigo mostra o texto só para leitura | idem, 4 | 45min | **feito — Etapa 311** (`422fd0dc`, 10/12/2026, B118); spec `pedido-de-compra-melhorias/` |
| 27 | OS de cada item do pedido só entre as cadastradas (lista, padrão do cabeçalho, trocável por item); o texto antigo do item continua até trocar | idem, 5 | 1h30 | **feito — Etapa 312** (`77bcd5cf`, 10/12/2026, B119); spec `pedido-de-compra-melhorias/` |
| 28 | "+ Nova OS" no pedido: janela curta cadastra a OS sem sair do pedido, que volta com tudo preenchido e a OS nova escolhida no cabeçalho e nos itens | idem, 6 | 2h | **feito — Etapa 313** (`88d6194c`, 10/12/2026, B120); spec `pedido-de-compra-melhorias/` |
| 29 | Origem da OS: venda, avulsa ou interna (campo na Fábrica e no "+ Nova OS", coluna na lista; a antiga sem proposta "Não informada") | idem, 7 | 1h | **feito — Etapa 314** (`8b819133`, 10/12/2026, B121); spec `pedido-de-compra-melhorias/` |
| 30 | "+ Novo material" no pedido: janela curta cadastra o material pela porta do Compras sem sair do pedido, e ele volta já incluído como item; botão só para quem cadastra material | idem, 8 | 2h | **feito — Etapa 315** (`a93f1c65`, 10/12/2026, B122); spec `pedido-de-compra-melhorias/` |
| 31 | Avisos antes de salvar o pedido: os itens sem quantidade (recusa na tela) e sem preço (só aviso) pelo código; "destino" sem aviso (item sem OS vai para o estoque) | idem, 9 | 45min | **feito — Etapa 316** (`8bbf7a17`, 10/12/2026, B123); spec `pedido-de-compra-melhorias/` |
| 32 | Cancelamento do pedido com motivo, quem e quando (`POST /:id/cancelar`); as outras portas não põem `cancelado`; a lixeira saiu da lista (o `DELETE` ficou no servidor, sem botão); o cancelado continua na lista | idem, 10 | 1h30 | **feito — Etapa 317** (`65650363`, 10/12/2026, B124); spec `pedido-de-compra-melhorias/` |
| 33 | Número do pedido só com dígitos, em sequência (`000001`…): contador que não volta, continua depois dos existentes; os antigos mantêm o `PC-…` e a busca os acha | idem, 11 | 2h | **feito — Etapa 318** (`e5420329`, 10/12/2026, B125, D-318); spec `pedido-de-compra-melhorias/` |
| 34 | Histórico de alterações do pedido: criar, editar (só o que mudou, em frase) e excluir deixam trilha; bloco **Histórico de alterações** no formulário com quem, quando e o que mudou (status, cancelamento e recebimento incluídos) | idem, 12 | 2h | **feito — Etapa 319** (`257df5cd`, 10/12/2026, B126); spec `pedido-de-compra-melhorias/` |
| 35 | Aprovação do pedido só por quem aprova: `aprovado`/`rejeitado` só pelo administrador do Compras ou do sistema nas três portas (403 com a literal); o select esconde as duas opções de quem não aprova; o rejeitado abre com a faixa para corrigir e voltar a *Pendente*; histórico *Pedido aprovado*/*Pedido rejeitado* | idem, 13 | 2h | **feito — Etapa 320** (`3519425d`, 10/12/2026, B127, D-320); spec `pedido-de-compra-melhorias/` |
| 36 | Rascunho do pedido salvo sozinho: o Novo Pedido fica no navegador, por usuário, 1 s depois da última mudança; ao reabrir, a faixa pergunta **Continuar rascunho** / **Descartar rascunho**; salvar apaga; sem status, sem servidor, sem edição nem Reposição | idem, 14 | 1h30 | **feito — Etapa 321** (`95a0a4d1`, 10/12/2026, B128); spec `pedido-de-compra-melhorias/` |
| 37 | Copiar um pedido anterior: ícone **Copiar** na lista e **Copiar pedido** no pedido aberto abrem o Novo Pedido preenchido (fornecedor, itens, condições); fora com aviso o fornecedor e o material inativos e a OS fechada; sem número, datas e status da origem; nada gravado até salvar; `material_ativo` no `GET /:id` | idem, 15 | 1h | **feito — Etapa 322** (`6cd265bd`, 10/12/2026, B129); spec `pedido-de-compra-melhorias/` |
| 38 | IPI sugerido pelo cadastro do material: campo **IPI (%)** no cadastro (Compras → Materiais e + Novo material; 0 a 100, 2 casas; só o Compras grava); o item novo do pedido nasce com ele, marcado *do cadastro*, trocável; sem ele, o IPI do pedido; `ipi_percentual` na busca | idem, 16 | 1h15 | **feito — Etapa 323** (`6f8b377e`, 10/12/2026, B130, D-323); spec `pedido-de-compra-melhorias/` |
| 39 | Um item do pedido dividido entre várias OS, departamento (os da requisição) ou estoque geral, com quantidade e custo por parte; soma = quantidade do item; *dividido (n)* na linha; cópia, rascunho e histórico levam; documento do fornecedor com uma linha; tabela `itens_pedido_compra_destinos`, `GET /api/compras/aux/setores` | idem, 17 | 2h | **feito — Etapa 324** (`49a83eef`, 10/12/2026, B131, D-324) — 1ª parte: o recebimento ainda não lê os destinos (item 18); spec `pedido-de-compra-melhorias/` |
| 40 | Pedido aprovado que muda valor, quantidade ou fornecedor volta para aprovação (`pendente`, no mesmo `UPDATE`; total recalculado dos dois lados; vale para quem aprova e para o `enviado`); faixa e aviso do que mudou na tela; linha *Pedido voltou para aprovação* com o motivo no histórico | `estimativa_2026-12-12_respostas-do-compras-pedido-de-compra`, 1 | 1h15 | **feito — Etapa 329** (`1632217b`, 12/12/2026, B133); spec `pedido-de-compra-melhorias/` (RN-PC.13b) |
| 41 | Unidade de compra do item (kg, pç, m), quantidade e preço nela, peso total (kg) obrigatório em pç/m (em kg = quantidade); linha antiga sem unidade continua aceita sem peso; documento com Un e Peso (kg); histórico e reaprovação | `estimativa_2026-12-12_respostas-do-compras-pedido-de-compra`, 2 | 2h | **feito — Etapa 330** (`3990d6a4`, 12/12/2026, B134, D-330); spec `pedido-de-compra-melhorias/` (RN-PC.19) |
| 42 | Tela **Compras → Departamentos**: listar, cadastrar, renomear (só o do Compras ainda não usado), desativar e reativar (não os ligados a módulo); nome repetido sem caixa e sem acento; desativado sai das listas do pedido e da requisição, o já gravado continua; requisição e pedido novos com desativado recusam nomeando o departamento | `estimativa_2026-12-12_respostas-do-compras-pedido-de-compra`, 3 | 1h30 | **feito — Etapa 331** (`f63694f1`, 12/12/2026, B135); spec `pedido-de-compra-melhorias/` (RN-PC.20) |
| 43 | Recebimento do item dividido: o que chega vai às OS do item (fila da OS, depois reserva da OS), depois aos departamentos (fila da requisição do departamento, depois a **reserva do departamento**, nova — MANUAL, sem prazo, na tela Reservas como *Departamento ⟨nome⟩*, liberável, não transferível), depois ao estoque geral; cada nota preenche o que falta a cada destino; OS fechada, departamento desativado, material de cliente e excedente vão ao livre; estorno solta e recria a reserva do departamento | `estimativa_2026-12-12_respostas-do-compras-pedido-de-compra`, 4 | 2h | **feito — Etapa 332** (`44ae2851`, 12/12/2026, B136, B1709 no Almoxarifado); spec `pedido-de-compra-melhorias/` (RN-PC.18, 1ª parte). **Falta para 🟢:** liberar o lote converter a reserva do departamento — **feito na Etapa 335, linha 46** (a inspeção/NC foi feita na Etapa 334, linha 45; o item 5 na Etapa 333, linha 44) |
| 44 | A requisição do departamento **usa a reserva do departamento** na aprovação (como a da OS usa a da OS; OS antes do departamento); **Ajustar a separação** (tela Reservas): passa quantidade da reserva da chegada de uma OS/departamento para outro destino da divisão do mesmo item ou para o estoque, com motivo, auditoria e recusas literais, a fila do destino primeiro, a parte do item acompanha (estorno e nota seguinte); perfil novo *ajustar a separação* (Administrador e Almoxarife); Transferir recusa a reserva da OS da divisão | `estimativa_2026-12-12_respostas-do-compras-pedido-de-compra`, 5 | 2h | **feito — Etapa 333** (`c4c10b35`, revisão final `6c27420b`, 12/12/2026, B137, B1710 no Almoxarifado); spec `pedido-de-compra-melhorias/` (RN-PC.18, 2ª parte). **Falta para 🟢:** estorno da nota depois da conversão (limite, como a da OS), liberar o lote converter a reserva do departamento (feito na Etapa 335, linha 46; a inspeção/NC foi feita na Etapa 334, linha 45) |
| 45 | A **inspeção** que aprova e a **não conformidade** que aceita um item de pedido dividido seguem a divisão (OS → departamento → livre, o que falta a cada destino; a NC continua de onde a inspeção parou); a parte de cada liberação fica gravada (a nota seguinte a conta; o estorno e o Ajustar acham as reservas); o que está em inspeção e o reprovado não aceito não contam | `estimativa_2026-12-12_inspecao-do-item-dividido` | 1h | **feito — Etapa 334** (`50024666`, 12/12/2026, B138, B1711 no Almoxarifado); spec `pedido-de-compra-melhorias/` (RN-PC.18, 3ª parte). **Falta para 🟢:** liberar o lote bloqueado converter a reserva do departamento e a da OS de um destino (B136) — **feito na Etapa 335, linha 46** |
| 46 | **Liberar um lote bloqueado** passa a reserva da OS de cada destino de item dividido e a do **departamento** (com a marca de uma nota do lote) à requisição desse destino que esperava — todas as OS antes dos departamentos, o livre do lote como teto de todos, a sobra volta como era, a parte gravada não muda, o resto à fila geral; o departamento desativado depois continua casando; abono do lote impedido para a fila do departamento (só na liberação do lote) | `estimativa_2026-12-12_lote-liberado-do-item-dividido` | 1h15 | **feito — Etapa 335** (`5383fc3e`, 12/12/2026, B139, B1712 no Almoxarifado); spec `pedido-de-compra-melhorias/` (RN-PC.18, 4ª parte). **Falta para 🟢 (RN-PC.18):** o estorno da nota depois que a requisição usou a reserva da OS/do departamento na aprovação (limite B137) — **feito na Etapa 336, linha 47** |
| 47 | O **estorno da nota** depois que a requisição usou a reserva da OS ou do departamento **na aprovação**: a reserva da aprovação nasce repartida por nota de origem (marca da nota; a parte do livre sem marca) e o estorno solta só a parte da nota, só o necessário, recriada se recusado; a requisição que separou não perde; as três portas de aprovação respondem igual (`partes` aditivo) | `estimativa_2026-12-12_desfazer-nota-de-item-dividido` | 1h30 | **feito — Etapa 336** (`bb627d0d`, 12/12/2026, B140, B1713 no Almoxarifado); spec `pedido-de-compra-melhorias/` (RN-PC.18, 5ª parte). **RN-PC.18 🟢.** Restam limites declarados: a chegada e o *Ajustar* sem o abono do departamento com outro lote bloqueado (B139 (4); **feito na Etapa 337**, linha 48); as reservas de aprovação de antes da 336 sem a marca (B140 (7)) |
| 48 | A **chegada da nota** e o **Ajustar** da separação contam a reserva do departamento sobre **outro lote bloqueado** (o abono do lote impedido que a liberação do lote já tinha): a requisição do departamento que esperava recebe o material bom da nota nova, no máximo o que a nota trouxe fora de lote impedido; só o próprio departamento abona. Defeito deduzido no plano da 336, **medido pela rota antes** e reproduzido | `estimativa_2026-12-12_departamento-com-lote-bloqueado` | 1h | **feito — Etapa 337** (`5533cb6c`, 12/12/2026, B141, B1714 no Almoxarifado); spec `pedido-de-compra-melhorias/` (RN-PC.18, limite da 4ª parte). Restam limites declarados: ~~a reserva de outro dono sobre o lote bloqueado conta duas vezes (B141 (3))~~ — **resolvido na Etapa 364** (`3ff0d0e3`, B149: a posse de outro dono cuja nota está num lote bloqueado abona; esta linha dizia que contava duas vezes, o que valeu até a 363); as reservas de aprovação de antes da 336 sem a marca (B140 (7)). Próxima: o recebimento avisar a unidade de compra diferente da do estoque (D-330) |
| 49 | O **recebimento pelo pedido avisa** quando o item foi comprado numa unidade diferente da do estoque: a rota de itens do pedido devolve unidade de compra, peso, unidade do estoque (a do material agora) e se diferem (régua por classe: quilo, metro ou peça); a linha mostra *"Comprado em kg (350 kg) — o estoque conta em PC: confira a quantidade em PC antes de salvar."*; não bloqueia, não converte, sem preço | `estimativa_2026-12-12_aviso-de-unidade-no-recebimento` | 1h | **feito — Etapa 338** (`b7db8a77`, `3a4e0e3b`, 12/12/2026, B142, B1715 no Almoxarifado, D-338); spec `pedido-de-compra-melhorias/` (RN-PC.19, metade "recebimento" da D-330). Falta: a conversão (D-330, depende de resposta) |
| 50 | O **pedido gerado da cotação** e o **importado de planilha** nascem com a **unidade de compra sugerida** pela unidade do material (KG → kg com peso = quantidade; M/MT → m; o resto → pç), pç/m sem peso e sem recusa nesses dois caminhos; o `POST`/`PUT` da tela continuam exigindo o peso; reaprovação não dispara; o documento sai com *Peso (kg)* | `estimativa_2026-12-12_unidade-de-compra-na-cotacao-e-planilha` | 1h | **feito — Etapa 339** (`f00378a6`, 12/12/2026, B143, D-339); spec `pedido-de-compra-melhorias/` (RN-PC.19, a outra metade da D-330). Falta: a conversão no recebimento (D-330) e a coluna de peso na planilha (D-339), ambas esperando resposta — **valia até 14/12/2026: as duas foram respondidas pelo André e feitas (conversão na 349, planilha na 350)** |
| 51 | O **recebimento converte pelo peso** a quantidade comprada em outra unidade (peso total do item e *Peso Unitário* do cadastro, numa função só): o campo nasce no convertido, editável, com o aviso dizendo a conta; o saldo, a esperada e o excedente na unidade do estoque; a entrada baixa no pedido ÷ fator e o pedido fecha; peça arredonda para cima; sem peso, só o aviso. E **par, caixa, litro** comprados em pç passam a avisar (lista das unidades de peça). D-330 e D-338 respondidas pelo André em 14/12/2026 | `estimativa_2026-12-14_respostas-das-perguntas-abertas` (itens 1 e 2) | 2h | **feito — Etapa 349** (`13340f2a`, `55fcede0`, 14/12/2026, B144, B1749 no Almoxarifado); spec `pedido-de-compra-melhorias/` (RN-PC.19, Respostas de 14/12/2026). Plano: `docs/superpowers/plans/2026-12-14-compras-etapa349-conversao-sugerida-e-aviso-de-unidade.md` |
| 52 | A **planilha de importação do pedido** aceita as colunas opcionais **unidade de compra** (kg, pç, m) e **peso** (kg): preenchidas, o pedido nasce com elas, validadas como na tela (pç/m exigem o peso; kg tem peso = quantidade); valor inválido → a linha vai para *Linhas ignoradas* com o motivo, as outras entram; vazias, a unidade sugerida da 339. A cotação não muda. D-339 respondida pelo André em 14/12/2026 | `estimativa_2026-12-14_respostas-das-perguntas-abertas` (item 3) | 1h | **feito — Etapa 350** (`83356e91`, 14/12/2026, B145, B1750 no Almoxarifado); spec `pedido-de-compra-melhorias/` (RN-PC.19, Respostas de 14/12/2026). Plano: `docs/superpowers/plans/2026-12-14-compras-etapa350-unidade-e-peso-na-planilha.md` |
| 53 | **Pedido de cotação** (versão simples): nome, prazo e observação que agrupam as cotações da mesma compra (Compras → Cotações → *Pedidos de cotação*); cada cotação liga a um pedido; prazo vencido marcado; a aba filtra pelo pedido e *Comparar as cotações deste pedido* abre a comparação com todas (mais de 6 → as 6 mais recentes). Nada é enviado ao fornecedor. Item 28 da projeção da semana; reabre a B99 | `estimativa_2026-12-14_pedido-de-cotacao` | 2h30 | **feito — Etapa 367** (`9c357cc1`, `91127a0b`, `09feb1fe`, Fase 5 `ce9aab19`, 14/12/2026, B150); spec `pedido-de-cotacao/`. Plano: `docs/superpowers/plans/2026-12-14-compras-etapa367-pedido-de-cotacao.md` |
| 54 | **Recebido por pedido**, **solicitação aprovada que vira pedido**, **aviso ao receber pedido não aprovado**, **pedido de cotação na comparação** e **próximo número da OS** para o comprador | `estimativa_2026-12-21_compras-recebido-solicitacao-avisos` | 3h15 | **feito — Etapa 375** (`10c95178`, `b49797ef`, `df922ffd`, `d20b362d`, 21/12/2026, B1846 a B1855); spec `recebido-solicitacao-e-avisos/`. Plano: `docs/superpowers/plans/2026-12-21-compras-etapa375-recebido-solicitacao-avisos.md` |
| 55 | Caixa **Falta receber** na lista de pedidos (item não completo, fora cancelado e rejeitado; soma com **Só atrasados**) e as colunas **Itens**, **Itens completos** e **Recebido** no Excel da lista | `estimativa_2026-12-21_baixa-parcial-e-continuacoes`, 3 | 30min | **feito — Etapa 378** (`7677bd7d`, 21/12/2026, B1878, B1879); spec `recebido-solicitacao-e-avisos/`. O recebido e a falta de cada item no Excel: **feito — Etapa 380** (`10626137`, B1914) |

**Almoxarifado:** a Etapa 209 (o bloqueio sabe o lote) **foi concluída em 13/11/2026** (`e10f8c04`, Fase 5 `fa50fae9`) — esta linha dizia
"em pausa, parada na T6" e **estava errada** desde então (corrigida em 18/11/2026). A fila do almoxarifado está na estimativa de 18/11 acima.

## Unificação de 2026-10-07 — a linha `main` (Etapas 32–38) e o que ficou de cada lado

Até 2026-10-07 havia **duas linhas**: esta branch (Etapas 38–41 de Compras, acima) e a `main`,
onde outra sessão tinha feito a **Etapa 32** (pedido de compra com IPI, frete, condições,
snapshot fiscal e lote — `routes/compras/pedidos.js`, `pedidoTotais`, `pedidoLeitura`,
`opcoesPedido`) e, em 2026-10-06/07, o **lote de Compras** (Etapas 33–38, G2, G5, G6). As duas
gravavam em `pedidos_compra`/`itens_pedido_compra` com colunas diferentes. No merge da branch
na `main` (decisão **B18**, `docs/compras-novidades-por-etapa.md`) ficou assim:

| Etapa da `main` | O que era | Destino na unificação |
|---|---|---|
| 32 | Pedido de compra próprio da `main` | **Removido** — o pedido desta branch (38–41) vence porque o recebimento (37/42/71/72) depende dele. As colunas da Etapa 32 continuam no banco de produção, sem leitor. Design/plano ficam como histórico em `docs/superpowers/*/2026-09-11-compras-etapa32-*` |
| 33 | Entrega no pedido, não no item (removia `data_entrega` por item da Etapa 32) | **Sem objeto** — o pedido desta branch nunca teve entrega por item |
| 34 | Ficha do fornecedor: tela própria, 2 telefones (`telefone_vendedor`), CNPJ + CEP (`routes/cep.js`), `routes/compras/fornecedores.js` (lista com projeção, GET /:id, POST, PUT com 13 colunas) | **Vence** a Etapa 40 desta branch para fornecedor: o módulo da `main` é registrado **antes** de `routes/compras.js` e sombreia as rotas de fornecedor daqui (`:87`, `:644`, `:658`, `:680`); `FornecedorForm.js` é o da `main`. `comprasFornecedorRotas.api.test.js` (contrato da 40) foi removido; `comprasFornecedor.api.test.js` (34) fica. Cotações (40/41) seguem desta branch |
| 35, 36, 37, 38 | Material (unidades/ABC, "1 CX contém 12 UN"), Configurações por módulo, subfamílias na aba Famílias | **Reaplicadas** por cima das telas desta branch |
| G2, G6 | Lista de fornecedores sem `planilha_*`; primeiro boot em banco novo | **Ficam** (G5 era sobre as colunas da Etapa 32 — removido junto) |

**Depois da unificação (linha única, `main`):**

| Etapa | Tema | Status |
|---|---|---|
| 39 | O pedido de compra ganha o **documento da Etapa 32** sobre o pedido atual: as 24 colunas de cabeçalho e 5 de linha voltam; `pedidoTotais.js` (22 testes) e `opcoesPedido.js` restaurados; snapshot fiscal gravado no serviço e reescrito quando o fornecedor muda; `POST /pedidos/calcular`, `GET /pedidos-aux/opcoes`, `GET /almoxarifado/recebimentos-aux/pedidos-compra/:id` (sem preço); form com condições/IPI/totais; **a cotação passa a usar a mesma conta** (`somaItens` por `pedidoTotais`). Regras de ciclo de vida continuam as do pedido atual (B19) | 🟢 2026-10-07: T1 `98e12861`, `ea0936cc`, `c052a37e`, `d259377f`, `6a21c4ea` (merge `d01ad23f`); T2 `202fd4d9` (merge `afcd1be7`); T3 `a3ecbdcd` (merge `1cc47af8`); onda da revisão `71014a39`; fechamento `c81782f4`. Medido: `test:api` 295/295, client 85 suítes / 1323 testes, build limpo. Plano: `docs/superpowers/plans/2026-10-07-crm-etapa39-pedido-ganha-o-documento-da-etapa32.md` |
| **78** (numeração unificada: continua da 77 do almoxarifado; "40" já existia na linha da branch) | O **documento impresso** do pedido (PDF pelo Puppeteer da proposta; `GET /pedidos/:id/documento` e `/documento.pdf`) — a task que a Etapa 32 deixou "a fazer" | 🟢 2026-10-08: T1 `be62b9f6`, `a01ef932`, `e263afd7` (merge `ff57b804`); T2 `661ef423` (merge `85a969c1`); onda da revisão `6e5267b6`, `51bb00fe`. Medido: `test:api` 296/296, client 86 suítes / 1338 testes, build limpo; PDF real conferido (45 itens, 3 folhas, cabeçalho repetido, rodapé numerado). Plano: `docs/superpowers/plans/2026-10-07-crm-etapa78-documento-impresso-do-pedido.md` |
| **79** | O **PDF e o preview da proposta exigem login** (A5, colateral da 78): `authenticateToken` em `GET /api/propostas/:id/premium` e `/pdf`; régua de regressão das rotas `/api` abertas do `index.js` | 🟢 2026-10-08: `b786f506`. Medido: `test:api` 297/297, client 86 suítes / 1338 testes; prova real 401 sem token / 200 com Bearer. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa79-proposta-pdf-exige-login.md` |
| **80** | **Fila no Chromium compartilhado dos PDFs** (B32): `services/filaPdf.js` + `enfileirarPdf` nos dois chamadores (proposta e pedido de compra); ociosidade pela fila; `protocolTimeout` 60 s; `PDF_RECICLAR_APOS` | 🟢 2026-10-08: `4395f406`, `11b3a305`, revisão `f2e55444`. Medido: `test:api` 299/299, client 86 suítes / 1338 testes; prova real 16 PDFs concorrentes: antes 12/16 OK e 33 Chromium, depois 16/16 e 1. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa80-fila-do-chromium-dos-pdfs.md` |
| **81** | **Arquivos enviados só com login**: rotas autenticadas do PDF da OS e do contrato (`services/arquivosProtegidos.js`), 4 montagens estáticas removidas (OS, contrato, cotações, comprovantes), `nosniff` + CSP `sandbox` nas 13 pastas públicas; client baixa por blob | 🟢 2026-10-08: T1 `de1f9bb8` (merge `cf721b00`), T2 `9b3a1c97` (merge `640f0d3e`), revisão `52fe8195`, `defcf287`. Medido: `test:api` 300/300, client 88 suítes / 1353 testes, build limpo; prova real 401/200, contrato removido 404, OS com travessão 200. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa81-uploads-que-abrem-sem-login.md` |
| **82** | **URL assinada para chat, fotos da proposta e avatares** (assinador genérico com a pasta na chave; chat 8 h com renovação por mensagem, fotos 12 h, avatar 24 h com `foto_src`) **+ filtros de imagem por base64/multer** pelo tipo real | 🟢 2026-10-08: T1 `4ef91c01`; T2 `1653296f` (merge `bd339000`); T3 `65a17770`, `f15ffe8d` (merge `c66eae79`); revisão `5066bffc`, `0af3b4d5`. Medido: `test:api` 304/304, client 93 suítes / 1376 testes, build limpo; prova real: crus 404, assinados 200, assinatura cruzada 404, PDF com fotos. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa82-url-assinada-chat-fotos-avatares.md` |
| **83** | **Todo upload de imagem pelo tipo real**: os 10 multers restantes por `services/imagemUpload.js`, SVG só no logo da empresa, recusa de formato = 400 "Formato de imagem não suportado" (antes 500), multer morto do chat removido, esquemático multipart consertado | 🟢 2026-10-08: `099da718`, revisão `8c4fb6e7`. Medido: `test:api` 304/304, client 93 suítes / 1376 testes, build limpo; prova real `foto.html` → `.png`, SVG de produto 400, SVG de logo aceito, `.jfif` → `.jpg`. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa83-uploads-de-imagem-pelo-tipo-real.md` |
| **84** | **O token sai do endereço**: `authenticateToken` (agora `services/authenticateToken.js`) e o socket do chat (`criarAuthSocket`) só aceitam o token no cabeçalho; `?token=` → 401 `TOKEN_NA_URL` com aviso no log sem o token; backup inalterado | 🟢 2026-10-08: T1 `45bdbc14`, T2 `25bb5b80`, revisão `6f16510d`. Medido: `test:api` 306/306, client 93 suítes / 1376 testes (sem mudança); prova real login e socket. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa84-login-sem-token-na-url.md` |
| **85** | **Arquivo grande demais com mensagem clara**: `multerComLimiteNoErro` embrulha o multer do `index.js` (18 uploads) e `tratarArquivoGrandeDemais` → 413 "Arquivo grande demais (máximo N MB)" | 🟢 2026-10-08: `7b572c1a`. Medido: `test:api` 307/307; prova real produto 11 MB → 413 "máximo 10 MB", avatar 6 MB → "máximo 5 MB". Plano: `docs/superpowers/plans/2026-10-08-crm-etapa85-arquivo-grande-mensagem-clara.md` |
| **86** | **Erros dos módulos viram mensagem**: Router `rotasModulos` antes dos tratadores (cobre as rotas registradas depois do `listen`), `services/errosApi.js` (4xx em português, só mensagem do nosso código), uploads do almoxarifado/chat com limite no erro, foto de material com o motivo | 🟢 2026-10-08: `bf8d27fe`, `82d1290e`, revisão `6bc0e4b6`, `ad169d71`, `09d195a3`. Medido: `test:api` 308/308, client 93 suítes / 1382 testes, build limpo; prova real foto 11 MB → 413 JSON, assinatura 3 MB → "máximo 2 MB", certificado `.txt` → 400. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa86-erros-dos-modulos-viram-json.md` |
| **87** | **PDF da OS na fila do Chromium compartilhado**: bloco próprio com as mesmas opções de página; sem launch próprio, interceptação, `networkidle0` e sleep de 2 s; fechar o navegador com prazo de 10 s; logo da OS embutido também em produção | 🟢 2026-10-08: `b69a8ffc`, revisão `38275637`, `1a069f88`, `1329e0ab`. Medido: `test:api` 309/309; PDF antes/depois idêntico (3 págs, 614.379 bytes, texto igual), 4,7 s → 0,45 s; proposta + OS concorrentes com no máximo 1 Chromium. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa87-pdf-da-os-na-fila.md` |
| **88** | **PDF da OS com "Página X de Y"**: rodapé do Chromium (`services/pdfOs.js`), `@page` com margem inferior de 10 mm, sem a estimativa por itens | 🟢 2026-10-08: `e445837e`, revisão `d0adb583`. Medido: `test:api` 310/310; OS de 3 e 12 itens com o mesmo total de páginas (3 e 6) e o rodapé certo em cada uma (conferido nas páginas renderizadas). Plano: `docs/superpowers/plans/2026-10-08-crm-etapa88-rodape-paginas-pdf-da-os.md` |
| **89** | **Número de OS com caractere especial não quebra o PDF**: `nomeArquivoPdfOs` limpa só o nome do arquivo | 🟢 2026-10-08: `393f8e1b`. Medido: `test:api` 311/311; prova real `OS 1/2 "A"` antes 500, depois 200 com o número original no documento. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa89-numero-os-quebra-pdf.md` |
| **90** | **Medição**: "Cliente: CLI (ID: 1)" no PDF da OS — abreviação proposital (3 letras + código) desde o primeiro commit, igual nas telas da OS | ⚪ 2026-10-08: sem código; pergunta **D-90** no doc de novidades. Plano: `docs/superpowers/plans/2026-10-08-crm-etapa89-numero-os-quebra-pdf.md` (próxima tarefa) |
| **100** | **Dívidas de Compras com correção conhecida**: `DELETE /api/compras/grupos/:id` acima do genérico (G1, "Remover grupo" funciona; ficha do fornecedor mostra "Grupo desativado (#N)"); `validateFamiliaAtiva` recusa subfamília em material novo, legado editável e corrigível pela tela, atalhos de Sobras/Remessas com o par certo (G10); export de pedidos com `IPI %`/`Frete`/`ICMS-ST`/`Desconto` e importação que os lê com leitor estrito (G13). G11 já estava corrigida na 38 (`0c890f24`) — o doc estava desatualizado; G15 avaliada e mantida (motivo no doc) | 🟢 2026-10-15: G1 `f8033192`, G10 `4b091ff6`, G13 `cef3d856` (+ o commit de docs). Medido: `test:api` 343/343, `test:almoxarifado` 44/44, validation/safealter/sqlite verdes, client 97 suítes / 1512 testes, build limpo. Plano: `docs/superpowers/plans/2026-10-15-crm-etapa100-dividas-de-compras.md` |
| **103** | **Grupo desativado e família que muda de nível**: `POST /api/compras/grupos/:id/reativar` + `?incluir_inativos=1` nos dois GET de grupo (padrão inalterado); POST/PUT de fornecedor recusam grupo **novo** inexistente ("Grupo não encontrado") ou desativado (literal L-G), o mesmo valor passa e não é regravado (FK de produção); telas `GruposFornecedores` (seção de desativados com "Reativar") e `FornecedoresDoGrupo` (aviso, sem vincular; 404 "Grupo não encontrado"). G10b: `PUT /api/almoxarifado/familias/:id` recusa mudança de nível com material (contando inativos), raiz com sub inativa virando sub e `parent_id` não numérico. Achado e **não** corrigido: G10c (PUT `ativo: 0` com materiais) | 🟢 2026-10-15: G10b `2e3a09eb`, servidor de grupo `28b90f06`, telas `98d4653f`, onda da revisão `b168775f` (+ o commit de docs). Medido: `test:api` 351/351, `test:almoxarifado` 44/44, validation/safealter/sqlite verdes, client 100 suítes / 1542 testes, build limpo. Plano: `docs/superpowers/plans/2026-10-15-crm-etapa103-familia-e-grupo-desativado.md` |
| **105** | **Família inativada pela API e WAL no boot**: `PUT /api/almoxarifado/familias/:id` com `ativo` ativo → inativo recusa família com item ativo com a mesma contagem e a mesma literal do `DELETE` (helper único), e a recusa de subfamília ativa passa a valer só na transição; `ativo` informado normalizado para 0/1, o resto 400 "Ativo inválido: use 0 ou 1"; reativar subfamília sem mudar de pai com o pai inativo → 400 (pai inexistente → "Família pai não encontrada"). G12: `configureSqlite` pede o WAL por `exec` exclusivo antes da fila do pré-open e loga o modo **lido** — o G12 dizia "o WAL entra no boot seguinte"; **estava errado** (medido: `delete` em todo boot). Achado e não corrigido: G16 (seed de setores em dobro no 1º boot) | 🟢 2026-10-15: G10c `80b15bc9`, G12 `1ace8b88`, onda da revisão `4379f2da` e `d46126c9` (+ o commit de docs). Medido: `test:api` 352/352, `test:almoxarifado` 44/44, validation/safealter verdes, `test:sqlite` 10/10, client 100 suítes / 1542 testes, build limpo; boot em pasta nova em WAL 6 de 6 (antes 1 de 7). Plano: `docs/superpowers/plans/2026-10-15-crm-etapa105-familia-inativa-e-wal.md` |
| **107** | **Schema uma vez no boot e abas unificadas**: `initSchema` do almoxarifado single-flight por conexão (a chamada do registrador e a da extended viram uma execução; falha não fica guardada) — o G16 dizia que o banco nascia completo; **estava errado**: categorias 54/27 e índice de nome único ausente em 6 de 14 boots novos (consulta A9 para quem já nasceu assim). G8: `ui/Tabs` com `badge`; Admin, Minha Conta, OS comercial e Almoxarifado → Configurações migradas, comportamento preso em teste antes de cada migração; o G8 listava Compras/Financeiro e Operacional, que **não têm** barra (código morto apagado) | 🟢 2026-10-15: G16 `1fff24f4`; G8 `c48efd13`, `1e49c8aa`, `617b122b`, `7af44575`, `6abdee95`, `c52024d9`; Fase 5 `72f01b83`, `e6b69780` (+ o commit de docs). Medido: `test:api` 357/357, `test:almoxarifado` 44/44, validation/safealter verdes, `test:sqlite` 10/10, client 107 suítes / 1574 testes, build limpo; boot em pasta nova limpo 8 de 8 (antes categorias em dobro em 6 de 14). Plano: `docs/superpowers/plans/2026-10-15-crm-etapa107-schema-uma-vez-e-abas.md` |
| **109** | **Corrida do grupo e lista de módulos**: `POST`/`PUT /api/compras/fornecedores` gravam o grupo novo com `INSERT … SELECT … WHERE EXISTS (grupo ativo)` / `UPDATE … AND EXISTS` e relêem quando não gravam (mesmas literais da 103; grupo apagado na janela → 400 em vez de 500) — o B52 dizia "vínculo em grupo desativado"; **o estado era permitido** (igual a vincular antes de desativar), o defeito era a ordem. G7: `services/modulosSistema.js` alimenta `MODULE_ADMIN_KEYS`/`DEFAULT_MODULOS_TIPO` (mesmos valores e ordem); `constants/modulosMeta.js` alimenta a seleção de módulos e o cadastro de usuário (rótulo "Cálculos de Engenharia"); teste cruzado que lê o cliente; o G7 **estava errado** (cinco listas com nome, não quatro; mais dez parciais — G17). Divergências de permissão mantidas (B60). Medido e não corrigido: corrida da família x material (B61, 30 de 30) | 🟢 2026-10-15: B52 `083384ea`, G7 `0c4da131` (+ o commit de docs). Medido: `test:api` **361/361**; `test:almoxarifado` **44/44**; `test:validation` 4/4, `test:safealter` 3/3, `test:sqlite` **10/10**; client **109 suítes / 1582 testes**; `CI=true react-scripts build` **Compiled successfully**. Plano: `docs/superpowers/plans/2026-10-15-crm-etapa109-corrida-do-grupo-e-lista-de-modulos.md` |
| **111** | **Listas parciais de módulo (G17)**: o 403 de módulo do servidor grava `nome_modulo` de `services/modulosSistema.js` (`nome`; almoxarifado, engenharia_projetos, frota e todolist iam crus; a combinação das engenharias vira "A ou B"); registro do log em `services/acessoNegadoLog.js` e os dois portões de módulo em `services/portaoDeModulo.js` (mesmo corpo, agora executados em teste — achado da revisão final); no cliente `NOMES_MODULO` (acesso negado, "Carregando …" — engenharia passa a "Cálculos de Engenharia" —, filtro da tela Logs com 11 módulos) e `moduloDaRota` (portão de rota, prefetch, menu lateral); teste cruzado nomes servidor x cliente x `App.js`. O G17 **estava errado** na contagem (dez → catorze pontos). Regra do "sem nenhuma linha de permissão" medida e congelada, não alinhada (B63); Admin com dois nomes mantido (B62) | 🟢 2026-10-15: `965abd13`, `49b80c84`, `cd438336`, `d40f4659`, `c29331e5`, `05f4c34f` (+ o commit de docs). Medido: `test:api` **365/365**; `test:almoxarifado` verde; `test:validation` 4/4, `test:safealter` 3/3, `test:sqlite` **10/10**; client **115 suítes / 1602 testes**; `CI=true react-scripts build` **Compiled successfully**. Plano: `docs/superpowers/plans/2026-10-15-crm-etapa111-listas-parciais-de-modulo.md` |
| **171** | **Pedido de compra vinculado a uma OS** (pergunta da usuária de Compras): `pedidos_compra.os_id` opcional no cabeçalho (um pedido = uma OS ou estoque, B1086), `os_id` no `POST`/`PUT` com as recusas `OS #<id> não encontrada` e `A OS <n> está <status> — não aceita compra nova`, `os_numero` lido vivo na lista/detalhe/documento, `?os_id=` na lista, `GET /api/compras/aux/ordens-servico` no portão de Compras, campo e coluna **OS** na tela; do lado do almoxarifado, a nota do pedido com OS reserva para a OS, a OS cancelada/concluída solta, OS com pedido não se exclui. Contratos na feature 22, seção "Etapa 171" | 🟢 2026-10-22: `7d43f662..fb5a4e36` (T1 `c0c4746b`, T4 `19ef34b1`/merge `2621b581`, Fase 5 `c22283cd`). Medido: `test:api` **495/495**; `test:almoxarifado` 44/44; `test:validation` 4/4, `test:safealter` 3/3, `test:sqlite` 16/16; client **173 suítes / 2205 testes**; `CI=true react-scripts build` **Compiled successfully**. Plano: `docs/superpowers/plans/2026-10-22-almoxarifado-etapa171-pedido-de-compra-vinculado-a-os.md` |
| **173** | **F2 abre o cadastro completo do fornecedor** (pedido e reclamação da usuária de Compras): no pedido de compra, na cotação e no grupo homologado, F2 ou o botão **+ Novo fornecedor F2** abre a ficha da Etapa 34 numa janela (`FornecedorModal`, portal, `role="dialog"`); salvar escolhe o fornecedor novo sem salvar o pedido; o modal de 3 campos do grupo homologado saiu (a ficha completa, grupo travado). Só client; nenhuma rota nova. Decisões B1120–B1124 | 🟢 2026-10-22: `1f889f51..5b67cfa8` (T1 `1f889f51`, T2 `0cbaa535`, T3 `f86947bb`, T4 `85b4bbdc`, T5 `15b8b91a`, Fase 5 `5b67cfa8`). Medido sobre a main com a 172: `test:api` **498/498**; `test:almoxarifado` 44/44; `test:validation` 4/4, `test:safealter` 3/3, `test:sqlite` 16/16; client **175 suítes / 2244 testes**; `CI=true react-scripts build` **Compiled successfully**. Plano: `docs/superpowers/plans/2026-10-22-almoxarifado-etapa173-f2-abre-o-cadastro-do-fornecedor.md` |
| **192** | **CPF e maiúsculas no fornecedor, OS digitada e NCM no pedido, Compras → Materiais** (pedido do André de 30/10): `fornecedores.cpf` validado no servidor, exclusivo com CNPJ no estado final do PUT e no `WHERE` (corrida); 7 textos livres em maiúsculas (`pt-BR`), busca por `condicaoDeBusca` em fornecedores, pedidos, cotações e recebimento; `snap_fornecedor_cpf` no documento; `pedidos_compra.os_texto` (60, exclusivo com `os_id`, sem reserva — **isto dizia que a OS digitada é aceita; estava certo até 10/12/2026; desde a Etapa 311 o servidor recusa OS digitada nova e só o pedido antigo guarda o texto, só leitura, B118**); `GET /compras/materiais` com `ncm`/`peso_unitario`; rotas `/api/compras/materiais/cadastro` e `/aux/*` com os handlers do Almoxarifado, gate = administrador do módulo Compras ou Almoxarife/Engenharia/Administrador, e o handler roda como perfil COMPRAS (nunca mexe em estoque). **Várias OS no mesmo pedido: só planejado** — `docs/superpowers/plans/2026-10-30-compras-varias-os-no-pedido-planejamento.md` (25 h) | 🟢 2026-10-30: `ad99f567` `e8bd4374` CPF/maiúsculas · `003a73fb` `3235fdbe` OS digitada/NCM · `bcbd4ed2` `950c70d8` materiais · `8c1db785` integração · Fase 5 `7b2143fd` `3be6487d` `ef5ca142` `18b1bfc4` `2acd4dcc` `3a293902`. Plano: `docs/superpowers/plans/2026-10-30-compras-etapa192-cpf-maiusculas-os-digitada-ncm-materiais.md` |
| **193** | **Cadastro de material só no Compras; OS por item do pedido** (pedidos 7 e 8 do André de 30/10): Almoxarifado → Materiais só consulta (Ver, ficha desligada), PUT/DELETE/foto do almoxarifado → 403 *O cadastro de material é feito em Compras → Materiais.* (chave `ALMOX_CADASTRO_MATERIAL=liberado`), POST do almoxarifado só no formato de sobra/remessa; gate do Compras = admin do módulo Compras + admins do sistema; Compras com foto, inativar/reativar e proprietário (`/aux/clientes` só id e razão social); pelo Compras não se desliga série/lote de material com histórico (B79). `itens_pedido_compra.os_texto` (60, só justificativa; **texto livre até 10/12/2026 — desde a Etapa 312 só o número de uma OS cadastrada, B119**) no formulário, documento, Excel, busca e importação. O plano de várias OS (25 h) foi **substituído**. **Depois (04/11):** Compras → Materiais passa a ter a MESMA lista do Almoxarifado (`TabelaMateriais`, `f99f2c7b`) — a 192 tinha feito uma lista diferente, e o pedido era mover a tela (B82) | 🟢 2026-10-30: K1 `19c69056` `d08fe42d` · O1 `6a944fb5` `506abcb4` · integração `d378f91d` · Fase 5 `4aff81aa` `d750afd2` `1bf416a6` `ef76ab8a` `a3c9ab8c` `a156987d` `417600ed` `7f6c5f8e` `400547b3` `262c6bd5`. Plano: `docs/superpowers/plans/2026-10-30-compras-etapa193-cadastro-so-no-compras-e-os-por-item.md` |

A partir da unificação, **o desenvolvimento é na `main`**; o índice da linha `main`
(Etapas 32–38) está em `docs/compras-novidades-por-etapa.md` e nos planos
`docs/superpowers/plans/2026-10-0[67]-crm-etapa3[3-8]-*.md`.

## Onde o código mora

- **Rotas:** `server/routes/compras.js` — **36 rotas** `/api/compras/*` medidas em 2026-09-22 no
  fechamento da 41 (`grep -cE "^app\.(get|post|put|patch|delete)\('/api/compras"`; eram 34 na 40, 30
  na 39): as **23** extraídas de
  `server/index.js` na Etapa 38 (`be71754`) e montadas no harness
  (`server/tests/helpers/testApp.js`), as **6** portas novas de pedido da própria 38, o
  **`PATCH /api/compras/pedidos/:id/status`** da Etapa 39 (`19ebf7d`), as **4** da Etapa 40:
  **`GET /api/compras/fornecedores/:id`** (`6795b39`) e **`POST` / `GET /:id` / `PUT
  /api/compras/cotacoes`** (`29dd6a8`), e as **2** da Etapa 41 (`11591ca`): **`POST
  /api/compras/cotacoes/:id/gerar-pedido`** (`:379`) e **`DELETE /api/compras/cotacoes/:id`**
  (`:387`, registrada **acima** do genérico `:393` — a posição é comportamento, provada por
  sabotagem: movida para baixo, o (8) e o (10) de `comprasCotacaoItens` caem). As duas portas de
  fornecedor que já existiam (`POST`, `PUT`) ganharam `validate(FornecedorSchema)` na 40, sem mudar
  a resposta.
  Antes da 38 **nenhum teste batia em `/api/compras`**.
  ⚠️ **Três rotas ficaram em `index.js` de propósito:** `/api/compras/solicitacoes-compra`
  (`:18465`, `:18500`, `:18525`). Elas operam `solicitacoes_compra`, tabela do **core**, que **não
  é** `solicitacoes_compra_almoxarifado` — juntá-las confundiria dois fluxos diferentes.
- **Serviços e schemas:** `server/services/compras/pedidoCompraService.js` (desde a **41**
  exporta `resolverItens` — a frase `'Material não encontrado'` tem **um** dono — e `excluirPedido`
  **libera a cotação** que apontava para o pedido, `cotacoes_liberadas` na resposta, `11591ca`),
  `server/services/compras/cotacaoService.js` (**Etapa 40**, `29dd6a8` — `criarCotacao`,
  `obterCotacao`, `atualizarCotacao`, importando `erro`/`assertFornecedor` do serviço de pedido;
  **Etapa 41**, `11591ca` + `d6a1beb` + `ffba9b9` — itens gravados por `DELETE`+`INSERT`,
  `somaItens` arredondada a 2 casas, `excluirCotacao` com cascata e 409, `gerarPedidoDaCotacao`
  com `UPDATE … WHERE pedido_id IS NULL` e compensação),
  `server/services/compras/schemas.js` (os **primeiros Zod do módulo core**; desde a 40 também
  `FornecedorSchema` e `CotacaoSchema`, `008a041`; desde a 41 `CotacaoItemSchema` com três literais
  próprias e `itens` **opcional** em `CotacaoSchema`, `8d81cc5`) e
  `server/services/compras/planilhaCompras.js`.
  **Fornecedor continua SQL na rota + `validate()`** — não ganhou serviço, por decisão (D9 da 40).
- **Telas:** `client/src/components/Compras.js` (as três abas),
  `client/src/components/compras/PedidoCompraForm.js` (lazy, rotas `/compras/pedidos/novo` e
  `/compras/pedidos/editar/:id`), e desde a **Etapa 40**
  `client/src/components/compras/FornecedorForm.js` (`23b86f3`, rotas `/compras/fornecedores/novo` e
  `/compras/fornecedores/editar/:id`) e `client/src/components/compras/CotacaoForm.js` (`b692413`,
  rotas `/compras/cotacoes/nova` e `/compras/cotacoes/editar/:id`; desde a **41** com o bloco de
  **itens** copiado do `PedidoCompraForm` — busca por `GET /compras/materiais?search=`, linhas,
  campo *Valor total* **travado** com a soma enquanto há linha, `7ecf91f`; cotação **convertida**
  abre travada com faixa `role="status"` e link para o pedido, `abb46f4`; total arredondado a 2
  casas, `327d33f`). A aba Cotações de `Compras.js` ganhou na 41 a coluna **Pedido** (link para a
  edição do pedido), o botão **"Gerar pedido"** (`bd224d2`) que não aceita clique repetido em voo
  (`a09dfe8`) e a coluna `Pedido` no fim do Excel. O modal de edição de fornecedor
  que já existia em `client/src/components/FornecedoresDoGrupo.js` (Fornecedores homologados → grupo)
  **continua**, e é o consumidor que o retrofit de Zod não podia recusar.
  ⚠️ **Este caminho estava ERRADO aqui** (dizia `client/src/components/PedidoCompraForm.js`, sem o
  diretório `compras/`): o arquivo não existe nesse lugar, e quem seguisse a linha concluiria que a
  tela sumiu. Medido em 2026-09-17.
- **Tabelas:** `pedidos_compra`, `cotacoes`, `fornecedores` e afins são do core; mas
  **`itens_pedido_compra` NÃO é** — o `CREATE TABLE` está em
  `server/services/almoxarifado/schema.js:1311` (o design da Etapa 37 dizia o contrário, e
  **estava errado**). **`itens_cotacao` (Etapa 41, `8d81cc5`) seguiu o mesmo caminho de
  propósito:** `schema.js:1349`, 8 colunas (espelho de `itens_pedido_compra` **sem**
  `quantidade_recebida`, com `valor_unitario` de **mesmo nome** para o custo médio do recebimento
  herdar), FK para `cotacoes(id)` e `materiais_almoxarifado(id)`, índice por `cotacao_id`. O motivo
  não é precedente: `initSchema` roda no harness (`testApp.js:32`), então tabela em `schema.js`
  chega a toda suíte com a DDL de produção sem stub — a classe de divergência da F1 da 40. Já
  **`cotacoes.pedido_id`** é coluna em tabela core e por isso toca **três** lugares: `ALTER` em
  `index.js` (após o `CREATE TABLE cotacoes`, erro `duplicate` ignorado), o stub de
  `testApp.js` e o `SELECT_LINHA` do serviço.

## As três abas — o que cada uma faz, e o que NÃO faz

| Aba | Lista | Cria / edita | Apaga |
|---|---|---|---|
| **Pedidos** | ✅ `GET /api/compras/pedidos` — **desde a Etapa 39 com `atrasado`/`dias_atraso` derivados, badge vermelho `Atrasado há N dias`, checkbox `Só atrasados` (`?atrasados=1`) e as colunas `Atrasado`/`Dias de atraso` no Excel** | ✅ **desde a Etapa 38**: formulário + importação por planilha, `PUT` enquanto nenhum recebimento tocou o pedido; **desde a Etapa 39**, pedido que já teve recebimento abre em modo "só status" e salva por `PATCH /api/compras/pedidos/:id/status` | ✅ rota própria, 409 se já houve recebimento, e **libera** a solicitação da reposição |
| **Fornecedores** | ✅ — desde a **Etapa 40** o filtro *Inativo* deixou de ser inerte (antes nenhuma porta escrevia `status`) e o `<select>` mostra só `Ativo`/`Inativo` (`b692413`) | ✅ **desde a Etapa 40**: `FornecedorForm` em `/compras/fornecedores/novo` e `/editar/:id` (`23b86f3`) — 7 textos + grupo (opcional) + **status só na edição**; erro do servidor em `role="alert"`, toast *"Fornecedor salvo"*. Servidor: `GET /:id` novo com projeção nomeada (sem `planilha_*`), `POST`/`PUT` com `FornecedorSchema` (`6795b39`, `008a041`). O `PUT` é **substituição total** dos 7 textos (caracterizado, não mudado) | ⚠️ genérico, **409** com pedido (`59abaea`, Etapa 38), com **cotação** (`6795b39`, RN-E12) e com **itens cadastrados** (`bdaadd8`, F1 da onda — a terceira FK); precedência pedido → cotação → itens |
| **Cotações** | ✅ — `<select>` de status com `em_analise/aprovado/rejeitado/cancelado` e o botão passou a dizer **"Nova Cotação"** (era "Novo Cotação", `b692413`); **desde a Etapa 41** a lista traz `pedido_id`/`pedido_numero` (`LEFT JOIN pedidos_compra`, `11591ca`), a aba mostra a coluna **Pedido** (link `PC-…` para `/compras/pedidos/editar/:id`, ou `-`) e o botão **"Gerar pedido"** só na cotação sem pedido e não rejeitada/cancelada (`bd224d2`; travado enquanto o `POST` está em voo, `a09dfe8`); Excel com a coluna `Pedido` no fim | ✅ **desde a Etapa 40**: `CotacaoForm` em `/compras/cotacoes/nova` e `/editar/:id` (`b692413`) — número **digitado** (o do documento do fornecedor, `UNIQUE` → 409 com o número na frase), fornecedor, data (nasce hoje **local**), validade, valor total, status, observações. ~~**cabeçalho só** … valor total (campo de entrada, não derivado)~~ — **era verdade até a 40; desde a 41** (`7ecf91f`) a tela tem o bloco **Itens** (busca de material, quantidade, valor unitário, subtotal) e o *Valor total* tem **duas regras**: **derivado e travado** com ≥ 1 linha, **digitável** sem linha (D3 da 41 — os quatro cenários de cabeçalho da 40 seguem válidos); total arredondado a 2 casas (`327d33f`). Cotação **convertida** abre **travada** (faixa com o `PC-…` e link, sem Salvar, `abb46f4`) e o `PUT` responde 409 (`11591ca`, RN-F15). Servidor: `POST`/`GET /:id`/`PUT` por `cotacaoService.js` (`29dd6a8`), desde a 41 com `itens[]` na resposta e `valor_total` = Σ quando há itens (`11591ca`); **`POST /:id/gerar-pedido`** cria o pedido pelo `criarPedido` da 38 e grava o vínculo (`11591ca`, atômico por CAS desde `d6a1beb`) | ~~⚠️ genérico, sem guarda (cotação não tem filhos)~~ — **era verdade até a 40; desde a 41** (`11591ca`) é **rota própria** `DELETE /api/compras/cotacoes/:id`, registrada **acima** do genérico: **409** se a cotação já gerou pedido (*"Cotação ⟨numero⟩ já gerou o pedido ⟨PC⟩ — não pode ser excluída"*), senão apaga os **itens antes** do cabeçalho (com FK ligada em produção o genérico daria **500** — provado com a DDL de produção em `83a5d71`). O genérico mantém `cotacoes` no mapa, **sombreado**, como `pedidos`. Desde a **Etapa 281** (`1344dfa2`) a aba só mostra a lixeira na cotação **sem** pedido; o 409 fica para lista desatualizada |

**A Etapa 38 consertou UMA das três abas, a Etapa 39 aprofundou a MESMA aba, a Etapa 40 fechou
as outras DUAS, e a Etapa 41 ligou Cotações a Pedidos.** ~~Cotações e fornecedores seguem sem tela de criação — são **4 caminhos mortos**
medidos (`/compras/fornecedores/novo`, `/compras/cotacoes/nova` e os dois lápis de edição em
`Compras.js`), e continuam sendo o **próximo candidato declarado** ("tema B")~~ — **era verdade até
a 39**; a Etapa 40 (`7ccfc85..03cd048`) abriu os quatro caminhos com `FornecedorForm` e
`CotacaoForm`, e o "tema B" deixou de existir como candidato. A Etapa 41 (`7d9e7d7..ffba9b9`)
deu itens à cotação e a converteu em pedido — o "próximo alcançável" nomeado no fechamento da 40.
O que ainda **não** existe em Compras está nas seções seguintes.

## O que a Etapa 41 mudou na aba Cotações (`7d9e7d7..ffba9b9`)

Range: design `7d9e7d7`, plano `d870404`, Fase 2 `183ac38`, T1 `8d81cc5`, T2 `11591ca`, T3
`7ecf91f`, T4 `bd224d2`, T5 `dae1cee`, onda de correção F4 `a09dfe8`, F5 `abb46f4`, F6 `327d33f`,
F1 `d6a1beb`, F2 `83a5d71`, F3+F3b `ffba9b9` (todos conferidos com `git merge-base --is-ancestor`
no fechamento). Contratos completos (schemas, literais, rotas, ordem das guardas) na feature 22 do
almoxarifado, item *"Cotação com itens e conversão em pedido de compra"*, e no design
(`docs/superpowers/specs/2026-09-22-crm-etapa41-cotacao-itens-pedido-design.md`, §5).

**Os fatos novos, medidos** (Fase 0 de 2026-09-22 contra `820860a`,
`.superpowers/sdd/etapa41-fase0-servidor.md` / `-cliente.md`; revisões em
`.superpowers/sdd/2026-09-22-crm-etapa41-cotacao-itens-pedido/`):

- **`itens_cotacao` nasceu em `schema.js`, não em `index.js`** (`8d81cc5`, `schema.js:1349`).
  Espelho das 9 colunas de `itens_pedido_compra` **menos** `quantidade_recebida` (cotação não é
  recebida): `id, cotacao_id, material_id, codigo, descricao, quantidade, valor_unitario, unidade`;
  `codigo/descricao/unidade` são copiados do material por `resolverItens` (a mesma do pedido, agora
  **exportada** de `pedidoCompraService`) porque a tela de edição lê por linha, e `valor_unitario`
  tem o mesmo nome da linha do pedido para a conversão copiar sem renomear e o custo médio do
  recebimento (U1 da 37) herdar o preço. O handoff da 40 dizia que `itens_pedido_compra` tinha **5**
  colunas — a Fase 0 mediu **9**.
- **`itens` é OPCIONAL na cotação** (D2): a cotação de cabeçalho ("R$ 1.500 o lote") continua
  válida, os quatro cenários da 40 que criam cotação só com `{ numero, fornecedor_id }` seguem
  iguais, e quem exige itens é a **conversão** (400 *"cotação sem itens não pode gerar pedido"*).
  `valor_total` ganhou **duas regras** (D3): com itens é Σ(quantidade × valor unitário) e o do
  payload é **ignorado**; sem itens é o do payload. A tela espelha: campo travado com linha,
  digitável sem.
- **`cotacoes.pedido_id`** (D6): a origem aponta para o pedido, 1:1, `ALTER` em `index.js` + stub do
  harness + `SELECT_LINHA` — três lugares, não um. Descartado `pedidos_compra.cotacao_id` (tocaria a
  tabela que o recebimento lê e permitiria N pedidos por cotação) e `status = 'convertida'`.
- **A conversão é do servidor** (D5): `POST /api/compras/cotacoes/:id/gerar-pedido`, sem corpo,
  chama `pedidoCompraService.criarPedido` com `{ fornecedor_id, data_pedido: hojeLocalISO(),
  observacoes, itens }` — herda `PC-…`, total derivado, `resolverItens`, `assertFornecedor` —,
  grava `pedido_id` + `status = 'aprovado'` (gerar **é** aprovar, D7) e responde 201 com o pedido
  relido. Guardas nesta ordem: 409 já gerou → 400 `rejeitado`/`cancelado` → 400 sem itens → 400
  fornecedor apagado → 400 **fornecedor inativo** (a **primeira** porta do Compras a olhar
  `fornecedores.status`; `assertFornecedor` segue sem olhar, D8 — **deixou de valer na Etapa 303**: pedido e cotação passam por
  `assertFornecedorAtivo`, `7b6884a2`). O `data_pedido` entrou na Fase 2
  (I4): `criarPedido` não põe default e o pedido nascia com data NULL.
- **Excluir o pedido gerado LIBERA a cotação** (`excluirPedido`, `cotacoes_liberadas` na resposta):
  o design original dizia que `pedido_id` ficava como rastro — a Fase 2 (I2) traçou o beco (nem
  regenera, nem se exclui, só SQL resolve) e inverteu, pelo precedente da I1 da 38 com as
  solicitações. O `status = 'aprovado'` **fica** (a aprovação aconteceu); o pedido regenerado nasce
  **da cotação**, não do pedido editado.
- **A corrida que a revisão final achou e a onda fechou** (RN I1 = UX C1, `d6a1beb`): o 409 era lido
  antes de uma dezena de `await` e o `UPDATE` do vínculo era incondicional — **6 POSTs em paralelo
  → 6 pedidos**, 5 sem cotação apontando, todos no aux do recebimento; duplo clique na tela
  reproduzia com dois. Conserto sem transação: `UPDATE cotacoes SET pedido_id = ? … WHERE id = ? AND
  pedido_id IS NULL` vira a guarda (CAS); `changes === 0` → **compensa** com `excluirPedido` do
  perdedor (nunca apontado, passa com FK ON) e lança o 409 com o vencedor. Cenários (11) (6 em
  `Promise.all` → 1×201 + 5×409, `COUNT` +1) e (12) (`DELETE` × `gerar` → 0 órfãos). Descartado:
  fila em memória por id (o CAS cobre as duas corridas sem estado no processo). Metade cliente:
  `gerandoRef` + `disabled` no botão (`a09dfe8`) — a guarda por **estado** não protegia (sabotagem
  verde), por isso `useRef`.
- **A suíte não via a ordem UPDATE → DELETE sob FK** (RN I2, `83a5d71`): mover o `UPDATE cotacoes
  SET pedido_id = NULL` para depois do `DELETE FROM pedidos_compra` ficava **verde** nas 20 e dava
  **500** em produção. `comprasCotacaoFkProducao.api.test.js` (3 cenários) abre um segundo banco
  com a **DDL de produção lida de `index.js`/`schema.js` em tempo de execução** (não copiada — cópia
  diverge na primeira edição), `PRAGMA foreign_keys = ON` afirmado, **controle positivo dentro do
  cenário** (`UPDATE pedido_id = 999` e `DELETE` cru têm de falhar com `SQLITE_CONSTRAINT`), e então
  `excluirPedido`, `excluirCotacao` e a compensação do F1 resolvendo com `foreign_key_check` vazio.
  A sabotagem "FK OFF no próprio teste" derruba os três — o controle do controle.
- **Ponto flutuante** (UX I2, `327d33f` + `ffba9b9`): 3 × 0,1 mostrava `0.30000000000000004` no
  campo travado e gravava o mesmo double em `cotacoes.valor_total`; `arredondar2` na tela (no
  `value`, no `<p>Total</p>` e na carga do `GET /:id`, por causa das cotações gravadas antes) e
  `somaItens` arredondada no servidor. **`criarPedido` continua somando cru** (fora do escopo,
  declarado): um pedido gerado de 3 × 0,1 nasce com `pedidos_compra.valor_total` sem arredondar.
- **Cotação convertida abre travada** (UX I1, `abb46f4`): o `GET /:id` já trazia `pedido_id` e a
  tela ignorava — o comprador editava tudo e levava o 409 só no Salvar. Agora: faixa `role="status"`
  *"Esta cotação já gerou o pedido ⟨PC⟩ — não pode mais ser editada"* com link, 13 controles
  `disabled`, Salvar não renderizado.

**O que ainda NÃO existe em Compras depois da 41** (por decisão, declarados): ~~**comparar cotações**
de fornecedores diferentes para o mesmo material (exige "processo de cotação" com N fornecedores —
entidade nova)~~ — **exagerado; entregue na Etapa 304** (`b799ac77`, `63c20ef1`, `22e43391`, 01/12/2026): comparar as cotações que o
comprador **marca** não precisa de entidade nova (`itens_cotacao.material_id` casa as linhas; o `GET /cotacoes/:id` já trazia os itens).
~~O que continua não existindo é o **"pedido de cotação"** — agrupar as cotações de um mesmo pedido de preço (quem foi convidado, quando
fecha); fica para quando a compradora pedir (B99)~~ — **deixou de valer na Etapa 367** (`9c357cc1`, `91127a0b`, `09feb1fe`, 14/12/2026, B150): a
versão simples existe (nome, prazo, cotações ligadas, filtro e comparar pelo pedido; spec `pedido-de-cotacao/`); continua não existindo
convidar ou enviar ao fornecedor e registrar quem aprova; preço puxado de `itens_fornecedor` (texto livre, ~~sem `material_id`~~ — **estava errado desde a Etapa 212**: a linha do catálogo tem `material_id`; o preço dela continua sem uso no pedido, e desde a **Etapa 308** o formulário mostra o **último preço comprado** — de pedido, B109 —, com **Usar**); status
`convertida` (o vínculo é `pedido_id`); pré-carga do pedido por `?cotacao=`; item de cotação sem
material do catálogo; recebimento olhando a cotação; `TabelaItens` compartilhada; ~~`assertFornecedor`
olhando status nas portas de pedido~~ — **era verdade até a Etapa 303; desde ela** (`7b6884a2`, `aaae225b`, 01/12/2026) pedido e cotação
recusam fornecedor inativo novo, manter o gravado passa, e a lista da tela mostra só os ativos (B97, B98); `window.confirm` no "Gerar pedido" (reversível — excluir o
pedido libera); ~~a lixeira da aba continua visível para a convertida (409 no toast)~~ — **era verdade
até a Etapa 281; desde ela** (`1344dfa2`, `3618a5fc`, 30/11/2026) a lixeira só aparece na cotação sem pedido (o
critério de `pedido_id` do "Gerar pedido", sem o de status), e o 409 do servidor fica para lista desatualizada; ~~o `ALTER …
pedido_id` falha no **primeiro** boot de banco **novo** (fila do sqlite3 fora do `serialize`,
padrão herdado das cinco colunas de `fornecedores` — produção já tinha `cotacoes`; letra G com a
consulta A18)~~ — **esta lista estava desatualizada** (visto no fechamento da Etapa 281): desde `b3abc723` (G6) o `ALTER` roda no
callback do `CREATE TABLE cotacoes` (`server/index.js`, perto da linha 19525), e o primeiro boot em banco novo não falha mais;
~~a frase morta de `comprasPedidoEditarExcluir.api.test.js:93` (*"`cotacoes` e tabela
CORE que o harness nao stuba"* — falsa desde `008a041`) **não foi tocada**~~ — **corrigida na Etapa 281** (`1344dfa2`,
`3618a5fc`): o comentário diz agora que o `CREATE` local é no-op desde `008a041` (a tabela no harness) e que `pedido_id` entrou
no harness em `8d81cc52` (Etapa 41 T1); e os que a 40 já
declarava — ~~foto do fornecedor na tela nova~~ (feita na Etapa 263, `9bf903a8`; esta lista não tinha sido atualizada); ~~`cidade`/`estado`/`cep`~~ — **esta lista estava desatualizada** (medido na Fase 0 da Etapa 304, 01/12/2026): a ficha do fornecedor tem **CEP** (que consulta o endereço e preenche só os vazios), **Cidade** e **Estado** desde a Etapa 34 (`977c6022`, 06/10/2026), e a ficha componente da 173 (`1f889f51`, `FornecedorFicha.js`) os manteve; CNPJ/e-mail (**desde a Etapa 305**, `60fe851e`, a ficha **avisa** o CNPJ com dígito errado e o já cadastrado em outro fornecedor, sem recusar — B103; e-mail continua sem conferência — **desde a Etapa 306**, `15be1446`, a ficha **avisa** o e-mail fora do formato, sem recusar, B106; o servidor continua aceitando qualquer CNPJ e e-mail); perfis no core
(G30); paginação; ~~suíte para `FornecedoresDoGrupo.js`~~ — **estava errado desde a Etapa 103** (`98d4653f`, 15/10/2026, `FornecedoresDoGrupo.test.js` com os cenários do grupo desativado; medido na Fase 0 da Etapa 307, que acrescentou `FornecedoresDoGrupoAvisos.test.js`, `b804f03b`).

## O que a Etapa 40 mudou nas abas Fornecedores e Cotações (`7ccfc85..03cd048`)

Range: design `7ccfc85`, plano `43b24c1`, Fase 2 `84ace0b`, T1 `008a041`, T2 `6795b39`, T3
`29dd6a8`, T4 `23b86f3`, T5 `b692413`, T6 `d64ede0`, onda F2 `55a3214`, F4 `01732dd`, F3-cliente
`795e47d`, F1 `bdaadd8`, F3-servidor `8cde2ee`, F5 `03cd048`. Contratos completos (schemas,
literais, rotas) na feature 22 do almoxarifado, seção *"Contratos da fatia Compras — fornecedores
e cotações"*.

**O que a etapa descobriu e nenhuma spec dizia** (medido na Fase 0 de 2026-09-21 contra `90597c7`,
`.superpowers/sdd/etapa40-fase0-servidor.md` / `-cliente.md`):

- **`GET /api/compras/fornecedores/:id` não existia.** A lista era `SELECT *` sem `LIMIT`, carregando
  o JSON inteiro de `planilha_dados` de cada fornecedor, e `ItensFornecedor.js` editava por
  "lista + `find`". A 40 criou a porta com **projeção nomeada** (sem as três colunas `planilha_*`) —
  a lista continua `SELECT *`, declarado.
- **Nenhuma porta escrevia `fornecedores.status`.** O `POST` gravava `'ativo'` fixo e o `PUT` não
  incluía a coluna; o filtro *"Inativo"* da aba, o `?status=` de `GET /fornecedores` e os `WHERE
  status = 'ativo'` do grupo e do seletor do recebimento eram **inertes** (10/10 `ativo` em
  produção). Desde `6795b39` o `PUT` aceita `status: 'ativo' | 'inativo'` (ausente → não mexe); o
  `POST` continua gravando `'ativo'` e **ignora** a chave.
- **"Remover do grupo" era no-op.** `FornecedoresDoGrupo.js` mandava `grupo_id: null` e a rota fazia
  `body.grupo_id != null ? … : undefined` — `null` virava "ausente", a coluna não entrava no `UPDATE`,
  e o botão respondia *sucesso* sem mudar nada. Nunca reportado porque os 10 fornecedores de produção
  nasceram todos pelo modal do grupo e ninguém tentou tirar um. Desde `6795b39`, `null`/`''`/`0`
  **limpam**; ausente não mexe.
- **`fornecedores` tem TRÊS FKs, não duas.** O comentário do genérico e o design da 40 (D10/RN-E12)
  enumeravam `pedidos_compra` e `cotacoes`; **`itens_fornecedor`** (`index.js:19285-19296`, a lista
  de preços do fornecedor) ficou fora — fornecedor com itens e sem pedido/cotação passava pelas duas
  contagens e a lixeira respondia **500** em produção, exatamente o defeito que a F5 da 38 dizia ter
  fechado. Achado da revisão final (lente RN, I1), consertado em `bdaadd8` com terceira contagem
  (409 *"Fornecedor possui itens cadastrados — não pode ser excluído"*) e o stub de `itens_fornecedor`
  no harness. **Descartado:** cascatear `DELETE FROM itens_fornecedor` (irreversível, apagaria lista
  importada sem avisar).
- **`GET /grupos/:id/fornecedores` filtrava `status = 'ativo'`** — inofensivo enquanto `inativo` era
  inalcançável; com a tela nova, um fornecedor inativado dentro de um grupo **sumia** do grupo (sem
  selo, sem "Remover") e não entrava no "Vincular". Desde `8cde2ee` a rota devolve todos os status
  (ativos primeiro, `NULL` legado junto dos ativos) e `795e47d` pinta o selo *Inativo* e tira inativos
  do "Vincular". `listarFornecedoresAux` (seletor do recebimento) **continua** só com ativos, de
  propósito.
- **`cotacoes` é cabeçalho chapado** (`numero UNIQUE`, `fornecedor_id NOT NULL` + FK, `valor_total`,
  duas datas, `status DEFAULT 'em_analise'`, `observacoes`) e **zero `cotacao_itens`** em qualquer
  grafia. Por isso a cotação da 40 é só cabeçalho e `valor_total` é digitado (D1/D8).

**O que ainda NÃO existia em Compras depois da 40** (todos por decisão, declarados): ~~itens de cotação
e "converter cotação em pedido" (o próximo alcançável — ver o plano da 40, "Próxima tarefa
detalhada")~~ — **entregues na Etapa 41** (`7d9e7d7..ffba9b9`, seção acima); foto do fornecedor na tela nova (segue no modal do grupo); ~~`cidade`/`estado`/`cep` na
tela~~ (verdade nesta linha até a unificação de 07/10/2026; desde ela **estava desatualizado**: a Etapa 34 da `main`, `977c6022`, já trazia CEP, Cidade e Estado na ficha — corrigido na Fase 0 da Etapa 304); validação de formato de CNPJ/e-mail e `UNIQUE` de CNPJ (o CNPJ ganhou **aviso** na ficha na Etapa 305, `60fe851e`, sem recusa e sem `UNIQUE` — B103; o e-mail, na Etapa 306, `15be1446` — B106; e os dois na janela Editar fornecedor do grupo homologado, na Etapa 307, `b804f03b` — B107, B108); ~~`assertFornecedor` checando `status`
(pedido e cotação aceitam fornecedor inativo)~~ — feito na Etapa 303 (`7b6884a2`, `aaae225b`); perfis no core (G30); paginação da lista de
fornecedores; ~~suíte para `FornecedoresDoGrupo.js` (o arquivo não tem teste — o F3-cliente foi
verificado só por build e suíte inteira)~~ — **verdade até a Etapa 103; desde ela estava errado** (`98d4653f`, `FornecedoresDoGrupo.test.js`, 8
cenários do grupo desativado). O plano da 306 repetiu a frase; medido na Fase 0 da Etapa 307, que acrescentou
`FornecedoresDoGrupoAvisos.test.js` (`b804f03b`, os avisos de CNPJ e de e-mail da janela Editar fornecedor). O F3-cliente (inativo com selo no
grupo) continua sem cenário próprio.

## O que a Etapa 39 mudou nesta aba (`39ea9d2..19ebf7d`)

- **Atraso derivado na leitura** (`437aed2`): a régua única é `derivarAtraso` em
  `server/services/compras/pedidoCompraService.js`, consumida pela rota **e** pelo alerta do
  almoxarifado. Nenhuma coluna nova, nenhuma migration. Contrato completo na feature 22.
- **`PATCH /api/compras/pedidos/:id/status`** (`19ebf7d`): a única porta que muda o status de um
  pedido que já teve recebimento — o `PUT` continua recusando com 400, e isso é deliberado (ele faz
  `DELETE` + `INSERT` das linhas e zeraria `quantidade_recebida`). `GET /:id` ganhou
  `teve_recebimento: 0|1` para a tela decidir o modo **antes** de montar o formulário.
- **⚠️ O defeito escapado da Etapa 38, corrigido aqui** (`235c067`): `formatDate` desta tela era
  `new Date(str).toLocaleDateString('pt-BR')`, e `new Date('2026-09-16')` é **meia-noite UTC** — em
  `America/Sao_Paulo` a aba mostrava **`15/09/2026`** em `Data Pedido`, `Previsão Entrega`,
  `Cadastrado em` e `Data`/`Validade`, **e no Excel exportado**. Como a importação lê `DD/MM/AAAA`,
  **exportar e reimportar o próprio Excel do CRM movia as duas datas um dia para trás a cada volta**.
  Agora a formatação é por `split('-')` da string, sem `new Date`, e vale para exibição e export; o
  `hojeISO` do formulário passou a ser local (era UTC: entre 21h e 0h o pedido nascia com a data de
  amanhã). **Regra desta base, escrita porque custou uma etapa: data não passa por `new Date(str)`.**
  **Etapa 170 (B1080) — a regra acima estava errada num ponto:** o *Cadastrado em* da exportação é o `created_at`
  (`CURRENT_TIMESTAMP`, em UTC), e cortar os 10 primeiros caracteres dava o **dia UTC** (das 21h à meia-noite, o de amanhã). Ele passou a sair
  no dia de Brasília do instante (`formatarDataDoBanco`); as colunas só de data continuam cortadas da string, sem `new Date`. Também na 170:
  o *Salva em* da planilha do fornecedor, depois de recarregar, na hora de Brasília (antes 3 h adiantado).
- **Ainda não tratado nesta aba** (Minor da revisão final, declarado): a exportação faz **1 `GET
  /compras/pedidos/:id` por pedido** (N+1, sem teto), e com `Só atrasados` ligado e nenhum resultado
  a tela diz *"Nenhum pedido encontrado"* sem mencionar o filtro.

## Autorização — UMA camada, e isso é declarado

Todas as rotas têm `authenticateToken` + `checkModulePermission('compras')` e **nenhum
`requirePermission`**, inclusive as portas de **escrita** criadas na Etapa 38, o
**`PATCH …/pedidos/:id/status`** da Etapa 39, as **quatro rotas da Etapa 40** (`GET
/fornecedores/:id`, `POST`/`GET /:id`/`PUT /cotacoes` — a revisão final sondou as quatro com
`setUser(null)` → 401) e as **duas da Etapa 41** (`POST /cotacoes/:id/gerar-pedido`, `DELETE
/cotacoes/:id` — a revisão final montou as rotas com espiões: negando `authenticateToken` → 401,
negando `checkModulePermission` → 403, `COUNT(pedidos_compra)` = 0 e cotação viva): quem tem o
módulo `compras` cria, edita, importa, muda status, converte cotação e apaga
pedido, fornecedor e cotação. Acrescentar `ACAO_PERFIS` ao core exige decidir os
perfis do módulo inteiro e é **etapa própria** (B101).
⚠️ **Consequência declarada do `PATCH`:** ele aceita **qualquer** dos 7 status, inclusive em pedido
já recebido. Não existe máquina de estados no módulo — o `status` é campo livre dentro do enum desde
a Etapa 38, e a porta nova herdou isso em vez de inventar uma régua que só ela conheceria.

**A única exceção, e ela é condicional:** `POST /api/compras/pedidos` com `solicitacao_id` exige
`can(user, 'gerenciar_reposicao')` **antes de qualquer escrita** (`3e43069`), porque a escrita em
`solicitacoes_compra_almoxarifado` é a mesma que o almoxarifado gateia — e o furo era alcançável
por clique.

## Defeito pré-existente conhecido, medido e CONGELADO — ✅ CORRIGIDO na Etapa 100 (`f8033192`)

> **Esta seção descrevia o estado até a Etapa 99 e deixou de valer:** a Etapa 100 (G1) subiu
> `DELETE /api/compras/grupos/:id` para cima do genérico; "Remover grupo" desativa o grupo, e os dois
> cenários que congelavam o 400 (`comprasPedidosRotas` (4) e `comprasPedidoEditarExcluir` (8)) passaram a
> provar o 200. O texto abaixo fica como histórico.

`app.delete('/api/compras/:tipo/:id')` está registrado **antes** de
`app.delete('/api/compras/grupos/:id')` e o **sombreia**: `grupos` não está no mapa de tabelas do
genérico, então apagar um grupo responde **`400 'Tipo inválido'`**. Medido na Fase 0 da Etapa 38 e
**caracterizado por teste** (não consertado) — o cenário existe para **detectar reordenação** das
rotas, que é o que quebraria o `PUT`/`DELETE` de pedido. Consertá-lo é escopo de quem for cuidar da
aba Grupos.
