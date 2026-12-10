# Etapa 313 (Compras) — "+ Nova OS" no pedido de compra

> **Status:** ✅ entregue em 10/12/2026 — código e testes `88d6194c`. Item 6 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (2h).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.03). Letra B: **B120** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"Uma janela para cadastrar a OS sem sair do pedido, igual ao '+ Novo fornecedor', respeitando quem pode
cadastrar OS. O pedido continua preenchido e a OS nova já vem escolhida."* Critério de aceite do cliente: *"Ao cadastrar uma OS ou material
durante a criação do pedido, o usuário deverá retornar ao mesmo rascunho, com fornecedor, itens, quantidades, valores e demais informações
preservados."* Continua as Etapas 311/312 (o pedido só aceita OS cadastrada — sem o atalho, a OS que faltava custava o rascunho).

## Desenho (o menor reversível)

- **Janela nova e curta** (`client/src/components/compras/NovaOsModal.js`), não o `OSForm` da Fábrica: o `OSForm` tem ≈1100 linhas, carrega
  clientes, projetos e usuários do Operacional (portas que o comprador pode não ter), 32 campos detalhados, e chama `onClose()` sem o id.
  A janela tem número, tipo, data de abertura e descrição opcional. Mecânica copiada de `FornecedorModal.js` (Etapa 173): portal no
  `<body>`, `stopPropagation` no submit, Tab preso, Esc só com o foco dentro (ou sem foco), clique no fundo não fecha, foco volta. O
  formulário é um filho que só monta com a janela aberta: reabrir começa limpo.
- **Servidor sem mudança.** `POST /api/operacional/ordens-servico` devolve `{ id, message }`; o número que volta para a tela é o que foi
  mandado (aparado). O status vai `pendente` (aberto: entra na lista `GET /api/compras/aux/ordens-servico`).
- **Escolher a OS nova** (`aoSalvarOs` em `PedidoCompraForm.js`): `colocarNoTopo` na lista de OS e `mudarOsDoCabecalho(id, numero)` — o
  parâmetro novo `numeroNovo` existe porque a OS recém-cadastrada ainda não está em `ordensServico` no render em que é escolhida, e
  `numeroDaOsEscolhida` devolveria `''` (os itens iriam para "—"; medido na sabotagem S4).
- **A lista junta, não troca:** `carregarOrdensServico` passa a usar `juntarListaCarregada` (a do fornecedor), para a carga inicial que
  chega depois do cadastro não apagar a OS nova.
- **Quem vê o botão:** quem edita o pedido (`podeCadastrarFornecedor`: carregado e sem recebimento). Descartado: filtrar por grupo na tela
  — a tela não tem os grupos à mão e o servidor é quem decide; a recusa dele aparece na janela.

## Regras

- **RN-313.01 (botão):** `+ Nova OS` (`data-testid="pedido-nova-os"`) ao lado do `<select>` de OS do cabeçalho; não aparece com o pedido
  carregando nem no pedido que já teve recebimento.
- **RN-313.02 (janela):** número sugerido por `GET /operacional/ordens-servico/proximo-numero` (não sobrescreve o que já foi digitado);
  falhou (sem o módulo Operacional → 403) → campo vazio e o aviso `Não foi possível sugerir o próximo número — digite o número da OS.`. Tipo
  `fabricacao|manutencao|montagem|reparo` (padrão `fabricacao`), data de abertura `hojeLocalISO()`, descrição opcional (vazia não vai).
  Número vazio → `Informe o número da OS.`, sem chamar o servidor. Corpo do POST: `{ numero_os, tipo_os, data_abertura, status:
  'pendente' [, descricao] }`.
- **RN-313.03 (salvo):** a OS entra no topo da lista do cabeçalho (`rotuloDaOs` = o número, sem cliente), fica escolhida no cabeçalho, os
  itens cujo `os_texto` era o número da OS anterior do cabeçalho recebem o número novo (o trocado à mão fica) e o item adicionado depois
  nasce com ela. Fornecedor, datas, itens, quantidades e valores não mudam; o pedido não é salvo. Toast `OS <número> cadastrada e escolhida
  no pedido`.
- **RN-313.04 (recusa):** a mensagem do servidor (`error`) — ou `Não foi possível cadastrar a OS.` — em `role="alert"` dentro da janela,
  que fica aberta; o pedido não muda.
- **RN-313.05 (fechar):** Cancelar, × e Esc fecham sem chamar o servidor; o pedido fica igual.

## Achados (sem mudança nesta etapa; letra B, B120)

- **A porta de criação de OS deixa passar qualquer usuário logado.** O portão do `app.post('/api/operacional/ordens-servico')`
  (`server/index.js` ~21048) consulta os grupos `operacional`/`comercial` mas chama `next()` nos dois ramos (com grupo e sem grupo); o
  comentário diz "permitir apenas comercial por padrão", e o código não restringe nada. Apertar muda quem cria OS no Comercial e na Fábrica.
- **`proximo-numero` exige `checkModulePermission('operacional')`**, a criação não: o comprador sem o módulo cria a OS digitando o número.

## Tasks

- [x] `NovaOsModal.js` (janela + formulário curto) — `88d6194c`.
- [x] `PedidoCompraForm.js`: botão, `aoSalvarOs`, `mudarOsDoCabecalho(valor, numeroNovo)`, lista de OS que junta — `88d6194c`.
- [x] Testes da tela: `PedidoCompraForm.test.js`, bloco `Etapa 313 — + Nova OS no pedido`, (313a) a (313g), 8 cenários (o (313d) roda 400 e
  403) — `88d6194c`.
- [x] Documentação: novidades (seção 313, B120, topo), manual 14b.2 (linha OS) e 14b.2b (parágrafo novo), specs (feature: status, tabela,
  RN-PC.03; mapa: linha 25 → itens 7 a 19, linha 28 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Arquivo | Resultado |
|---|---|
| `PedidoCompraForm.test.js` (Jest, `--testPathPattern="PedidoCompraForm"`) | 74/74 (66 de antes + 8 novos) |
| `eslint` de `NovaOsModal.js`, `PedidoCompraForm.js` e do teste | sem aviso |
| `CI=true npx react-scripts build` | compilou |

Nenhum arquivo do servidor mudou: nenhum teste de servidor novo.

### Controle positivo (sabotagem; restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| S1: `aoSalvarOs` não escolhe a OS (sem `mudarOsDoCabecalho`) | (313b), (313c), (313f) — 71/74 |
| S2: `aoSalvarOs` zera os itens (`setItens([])`) | (313b) — 73/74 |
| S3: a janela engole a recusa (`setErro('')`) | (313d) 400 e 403 — 72/74 |
| S4: `mudarOsDoCabecalho` ignora `numeroNovo` | (313b) — 73/74 (o item ia para "—") |
| S5: Esc não fecha | (313e) — 73/74 |
| S6: botão sempre visível (sem `podeCadastrarFornecedor`) | (313g) — 73/74 |
| S7: tipo fixo `fabricacao` no POST | (313a) — 73/74 |

md5 depois do restauro: `PedidoCompraForm.js` `1c54cd63a7fd2adf5b182af5af79f279`, `NovaOsModal.js` `bb589d8fad93cfb23a6b3a936eaad63f`
(iguais aos de antes das sabotagens).

### Limites conhecidos

- A troca de `setOrdensServico(lista)` por `juntarListaCarregada` (a OS nova sobrevive a uma carga atrasada) **não tem cenário próprio**: a
  corrida exige segurar a resposta da lista no mock. A regra é a mesma do fornecedor, que tem régua na Etapa 173.
- A OS nova não leva cliente (o rótulo no `<select>` é só o número até recarregar a tela).
- Ninguém restringe quem cria OS (achado acima).

## Próxima tarefa detalhada — item 7 da estimativa: origem da OS (venda, avulsa ou interna) (1h)

> **Feita na Etapa 314** (`8b819133`, 10/12/2026) — plano `docs/superpowers/plans/2026-12-10-compras-etapa314-origem-da-os.md`. O legado sem
> proposta **não** foi derivado (fica "Não informada"); a origem no rótulo do select do pedido ficou de fora (B121).

Pedido do Compras (03/12): a OS diz se é de **venda**, **avulsa** ou **interna**. Hoje não existe; só `proposta_id` preenchido indica venda.

- **Banco:** coluna nova `ordens_servico.origem TEXT` (valores `venda|avulsa|interna`). Padrão de migração da casa: `ALTER TABLE
  ordens_servico ADD COLUMN ...` no bloco das migrações da OS (`server/index.js` ~19848, a lista `migration`), idempotente. Legado: `NULL`
  (ou derivar `venda` onde `proposta_id IS NOT NULL` num `UPDATE` único — decidir e registrar na letra B; o reversível é não derivar e
  mostrar "—").
- **Servidor:** `POST /api/operacional/ordens-servico` (`index.js` ~21048) e `PUT /:id` (~21137) aceitam `origem` (fora da lista → 400 com
  mensagem literal); o `INSERT` hoje lista as colunas à mão — acrescentar `origem`. `GET` da lista/detalhe já fazem `SELECT os.*`? conferir
  antes. A lista do pedido `GET /api/compras/aux/ordens-servico` (`server/routes/compras.js` ~214) pode devolver `origem` para o rótulo.
- **Telas:** Fábrica `client/src/components/operacional/OSForm.js` (seção básica, `<select>` Origem, padrão `avulsa`?) e a janela nova
  `client/src/components/compras/NovaOsModal.js` (mesmo `<select>`; o comprador cria OS avulsa ou interna). `OSComercialForm.js` cria a
  partir de proposta = **venda**: só mandar `origem: 'venda'` no corpo do POST (linha ~231, `formDataCompleto`) — fica ao lado da área de
  Propostas do Matheus: **só o padrão, sem refatorar**.
- **Testes:** `server/tests/api/*.api.test.js` novo pela rota real (POST com e sem origem, valor inválido → 400, PUT); Jest do `OSForm`
  (há `Etapa161Fabrica.test.js` como molde) e do `NovaOsModal` (`PedidoCompraForm.test.js`, cenário (313a) afirma o corpo com `toEqual` —
  vai precisar do campo novo).
- **Pontos de atenção:** o `INSERT` do POST está duplicado (o retry do `no column named`): mudar os dois. `normalizarMaiusculas` não deve
  pegar `origem` (o valor é código). Não tocar em Propostas.
