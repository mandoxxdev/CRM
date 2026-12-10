# Etapa 315 (Compras) — "+ Novo material" no pedido de compra

> **Status:** ✅ entregue em 10/12/2026 — código e testes `a93f1c65`. Item 8 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (2h).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.03c). Letra B: **B122** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): cadastrar o material sem sair do pedido de compra, como o "+ Novo fornecedor" e o "+ Nova OS", voltando
ao mesmo rascunho (fornecedor, itens, quantidades e valores preservados). Continua a Etapa 313 (mesma mecânica de janela).

## Desenho (o menor reversível)

- **Janela curta nova** `client/src/components/compras/NovoMaterialModal.js` — a mecânica da `NovaOsModal` (portal no `<body>`, submit com
  `stopPropagation`, Tab preso, Esc fecha com o foco dentro ou sem foco, clique no fundo não fecha, o foco volta). Campos: **Família** (só as
  raiz de `GET /compras/materiais/aux/familias`), **Código** (`GET /compras/materiais/aux/proximo-codigo?familia_id=`), **Nome do
  material**, **Categoria** (`useCategoriasMaterial('/compras/materiais/aux/categorias')`), **Unidade** (`UNIDADES_MATERIAL`, padrão `UN`),
  **NCM** e **Peso unitário (kg)**. Grava em `POST /api/compras/materiais/cadastro` (a porta do Compras), cuja resposta é a linha inteira do
  material (`materialService.createMaterial` → `SELECT m.*`); `materialParaOPedido` a converte no formato da busca do pedido.
- **No pedido** (`PedidoCompraForm.js`): botão **+ Novo material** depois de **Buscar material**, visível com `podeCadastrarFornecedor`
  (não carregando, não só-status) e `podeCriarMaterial !== false`; `podeCriarMaterial` vem de `GET /compras/materiais/aux/minhas-permissoes`
  (`acoes.criar_material`), e fica `null` (= mostra) sem resposta clara. `aoSalvarMaterial`: `colocarNoTopo` na lista da busca e
  `adicionarMaterial(novo)` — o mesmo caminho do **+**.
- `UNIDADES` saiu de `MaterialAlmoxarifadoForm.js` para `rotasCadastroMaterial.js` (`UNIDADES_MATERIAL`), importada pelos dois.
- **Servidor: nenhuma mudança.**
- **Descartado (B122):** embutir o `MaterialAlmoxarifadoForm` com `onSalvo/onCancelar` (ver a letra B: navegação, foto depois do POST,
  seções que exigem id); só pôr o material na busca sem criar o item; esconder o botão até as permissões responderem.

## Regras

- **RN-315.01 (botão):** ao lado de **Buscar material**; some no pedido já recebido (só status), enquanto o pedido carrega, e quando
  `minhas-permissoes` responde `acoes.criar_material: false`. Consulta que falha (ou sem a chave) → o botão aparece; quem decide é o
  servidor (`portaCompras.escrita('criar_material')` — hoje admin do Compras ou do sistema).
- **RN-315.02 (janela e obrigatórios):** família, código e nome (sem espaços nas pontas), categoria; peso, se vier, número ≥ 0 (aceita
  vírgula). Literais: *"Selecione a família do material."*, *"Informe o código e o nome do material."*, *"Selecione a categoria do
  material."*, *"Peso unitário inválido."*. Escolher a família preenche o código com o sugerido se o campo estava vazio ou ainda era o
  sugerido; o digitado à mão fica. Código igual ao sugerido vai com `codigo_auto: true`; NCM e peso vazios não vão no corpo.
- **RN-315.03 (salvo):** o material entra no topo da tabela da busca e vira item como no **+** (quantidade 1, IPI do pedido, NCM/peso do
  cadastro, OS do cabeçalho); toast *"Material ⟨código⟩ cadastrado e incluído no pedido"*; fornecedor, datas, itens, quantidades, valores e
  OS ficam iguais; o pedido não é salvo.
- **RN-315.04 (recusa):** 400/403 do servidor aparecem na janela (`role="alert"`, 403 pelo `formatarErroPermissao`), que fica aberta com o
  botão de salvar de volta; nada entra no pedido.
- **RN-315.05 (fechar):** Esc, **×** e **Cancelar** fecham sem gravar; reabrir começa limpo; o pedido fica igual.
- **RN-315.06 (porta):** grava só pela porta do Compras (`/compras/materiais/cadastro`) — o Almoxarifado não cadastra material.

## Tasks

- [x] `NovoMaterialModal.js` + botão, permissões e `aoSalvarMaterial` em `PedidoCompraForm.js` + `UNIDADES_MATERIAL` — `a93f1c65`.
- [x] Testes da tela: bloco "Etapa 315" de `PedidoCompraForm.test.js`, (315a) a (315g), 9 cenários contando o `test.each` — `a93f1c65`.
- [x] Documentação: novidades (seção 315, B122, topo), manual do Almoxarifado 14b.2 (parágrafo "Cadastrar um material sem sair do
  pedido"), specs (feature: status, tabela linha 04, RN-PC.03c; mapa: linha 25 → itens 9 a 19, linha 30 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Comando | Resultado |
|---|---|
| Jest `--testPathPattern="PedidoCompraForm\|NovoMaterial\|MateriaisCompras\|MaterialForm"` (`--maxWorkers=2`) | 7 suítes, 136/136 |
| Jest `--testPathPattern="MaterialAlmoxarifadoForm\|MaterialFormDica"` (o formulário que perdeu a lista de unidades) | 2 suítes, 80/80 |
| `CI=true npx react-scripts build` | compilou |

Sem mudança no servidor nem no schema: o `coordenadaGuardadaMigracao` não precisa rodar.

### Controle positivo (sabotagem; restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| S1: sem `codigo_auto` no corpo | (315a) |
| S2: `aoSalvarMaterial` não chama `adicionarMaterial` | (315b) |
| S3: botão ignora `minhas-permissoes` | (315f) |
| S4: botão só com `criar_material === true` (falha fechada) | (315f) |
| S5: recusa do servidor fecha a janela | (315d) 400 e 403 |
| S6: categoria não obrigatória | (315c) |
| S7: sem `ev.stopPropagation()` no submit da janela | **nenhum** — esperado: a janela é renderizada **fora** do `<form>` do pedido na árvore do React (depois do `</form>`), então o submit não chega a ele; a linha é defesa repetida do molde (`NovaOsModal`, `FornecedorModal`), não uma regra que esta tela exerça |
| S8: Esc não fecha | (315e) |
| S9: a sugestão da família apaga o código digitado | (315c2) |

md5 depois do restauro (iguais aos de antes): `NovoMaterialModal.js` `b562aa743bf2f9ac543b242b6e98fbb6`, `PedidoCompraForm.js`
`b9c7783d1a5e9eed81f41964f1868a20`.

### Limites conhecidos

- Só quem administra o Compras (ou o sistema) cadastra material — o comprador comum não vê o botão (achado de B122, sem mudança).
- A janela não tem subfamília, fornecedores do material, anexos nem foto: ficam em **Compras → Materiais**.
- Sem família cadastrada a lista fica só com *"Selecione a família..."* (o formulário completo aponta para Compras → Famílias; aqui não).

## Próxima tarefa detalhada — item 9 da estimativa: avisos de preço, quantidade e destino faltando antes de salvar (45min)

> **Feita na Etapa 316** (`8bbf7a17`, 10/12/2026) — plano `docs/superpowers/plans/2026-12-10-compras-etapa316-avisos-antes-de-salvar.md`. Seguiu a
> proposta: preço e quantidade; "destino" sem aviso (B123); preço só avisa, sem confirmação.

Pedido do Compras (03/12): avisar, antes de salvar, o item sem preço, sem quantidade ou sem destino.

- **Hoje (medido 10/12):** a única recusa local é `LITERAL_SEM_ITEM` (*"Inclua ao menos um item no pedido de compra"*,
  `PedidoCompraForm.js`, `handleSubmit`). Existe o aviso fixo `LITERAL_AVISO_PRECO` (*"Sem preço o custo médio do material não é alimentado
  no recebimento."*, `temItemSemPreco`, abaixo da tabela de itens) — não diz **qual** item. O servidor recusa quantidade ≤ 0 ou não número
  (`services/compras/schemas.js:159`, `QTD_ITEM_PEDIDO_INVALIDA` *"quantidade do item do pedido deve ser um número maior que zero"*) e
  aceita preço ausente/0 (decisão antiga: pedido sem preço fechado é caso real).
- **Decisão proposta (reversível, registrar como B123):** "destino" = a OS do item ou o estoque. Desde a Etapa 312, item com OS *—* e
  cabeçalho *Estoque (sem OS)* **é** destino válido (estoque) — não há "sem destino" na tela de hoje; o aviso de destino só passa a existir
  com o rateio (itens 17/18). Logo o item 9 cobre **preço** e **quantidade**: (a) quantidade vazia, zero ou negativa → recusa local antes do
  POST/PUT, com a literal do servidor e o item marcado (código do material na frase), sem chamar o servidor; (b) preço vazio/0 → **aviso**
  que nomeia os itens (não recusa), e o salvar segue — talvez com confirmação (decidir: confirmação bloqueia o fluxo de quem compra sem
  preço de propósito; preferir aviso nomeado sem confirmação).
- **Pontos de atenção:** o pedido só-status (recebido) não valida itens (o ramo do PATCH sai antes); a importação por planilha tem as
  próprias regras (não mexer); os testes que contam `toast`/`role="alert"` em `PedidoCompraForm.test.js` (cenários do preço 0) podem mudar.
- **Testes:** bloco "Etapa 316" em `PedidoCompraForm.test.js` (qtd vazia/0 não chama o POST e diz qual item; preço 0 avisa com o código e
  salva; pedido recebido segue no PATCH), com controle positivo.
