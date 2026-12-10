# Etapa 321 (Compras) — rascunho do pedido de compra salvo sozinho

> **Status:** ✅ entregue em 10/12/2026 — código e testes `95a0a4d1`. Item 14 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (1h30).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.14, nova). Letra B: **B128** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"O pedido em preenchimento fica guardado enquanto se digita e volta se a tela for fechada sem querer."*
Segue a próxima tarefa detalhada do plano da Etapa 320.

## Medido antes (10/12/2026)

- `PedidoCompraForm.js` guarda tudo em `useState`; fechar a aba ou navegar perdia o que foi digitado. Não havia rascunho no servidor
  nem no navegador.
- O usuário logado vem de `useAuth()` (`context/AuthContext.js`), que **lança** fora do `AuthProvider` — e `FornecedorF2.test.js` monta o
  formulário solto, sem provedor e sem mock do contexto.
- As suítes que montam o formulário (`PedidoCompraForm`, `UltimoPreco`, `CotacaoForm`, `Compras.test`) dividem o `localStorage` do
  jsdom entre os cenários de cada arquivo.

## Desenho (B128)

- `client/src/components/compras/rascunhoDoPedido.js`: `chaveDoRascunho` (`rascunho-pedido-compra:<id do usuário>`), `lerRascunho`
  (versão 1, `itens` em lista, `salvo_em` com até 7 dias — senão apaga e devolve `null`), `gravarRascunho`, `apagarRascunho`,
  `rascunhoTemConteudo`, `literalRascunho`; todo acesso ao `localStorage` em `try/catch`.
- `PedidoCompraForm.js`: `useUsuarioId` (o `useAuth` em `try/catch`: sem provedor = sem usuário = sem rascunho); `rascunhoAtivo` só no
  *Novo Pedido* sem `?material=`/`?solicitacao=`; `rascunhoPendente` lido na montagem; `dadosDoRascunho` (fornecedor e nome, OS e
  número, datas, observações, condições, encargos, IPI padrão, itens) e a assinatura JSON que arma o debounce de 1 s; `pagehide`
  grava na hora; a faixa `aviso-rascunho` com **Continuar rascunho**/**Descartar rascunho**; `aplicarNoFormulario` repõe e devolve os
  avisos (`avisos-preenchimento`); o salvar com sucesso trava e apaga.
- **Escolhido:** só no navegador; por usuário; perguntar antes de repor; nada gravado com a faixa na tela; o status não é guardado (nasce
  *Pendente* — guardar *Aprovado* esbarraria na régua da 320); fornecedor inativo/fora da lista e OS fechada (cabeçalho e item) ficam de
  fora com aviso; rascunho vazio = apagado.
- **Descartado:** rascunho no servidor (tabela e rota para algo que é do navegador no fechamento da aba); rascunho na edição (o pedido já
  está gravado — o que se perde é só a edição em curso); rascunho no pedido da Reposição (o vínculo da solicitação está na URL e sumiria
  ao repor num *Novo Pedido* puro); repor sozinho; vários rascunhos por usuário; gravar ao desmontar a tela (as suítes que dividem o
  `localStorage` herdariam faixas; o `pagehide` cobre o fechar da aba).

## Regras

- **RN-321.01 (quando guarda):** no *Novo Pedido*, 1 s depois da última mudança, e no `pagehide` (fechar ou recarregar a aba). Formulário
  sem conteúdo (só a data de hoje e o IPI 0) apaga o rascunho em vez de gravar.
- **RN-321.02 (o que guarda):** fornecedor, OS, data do pedido, previsão, observações, as 9 condições, os 3 encargos, o IPI dos itens e os
  itens (material, código, descrição, unidade, quantidade, valor, IPI, NCM, peso, observação, OS do item). **Não** guarda o status.
- **RN-321.03 (a volta):** abrir o *Novo Pedido* com rascunho mostra *"Há um rascunho de pedido não salvo, de DD/MM às HH:MM."* e *"Ele fica
  só neste navegador. Enquanto você não escolher, o que for digitado agora não é guardado."*, com **Continuar rascunho** e **Descartar
  rascunho**; nada volta sozinho. Continuar repõe tudo; fornecedor inativo/fora da lista, OS do pedido fechada e OS de item fechada ficam
  de fora com *"O fornecedor ⟨nome⟩ está inativo ou não está mais cadastrado e ficou de fora — escolha o fornecedor."*, *"A OS ⟨número⟩
  não está mais aberta e ficou de fora — o pedido ficou em Estoque (sem OS)."* e *"Itens que ficaram sem OS (a OS deles não está mais
  aberta): ⟨códigos⟩."*
- **RN-321.04 (o fim):** salvar com sucesso e **Descartar rascunho** apagam; salvar que falha mantém.
- **RN-321.05 (robustez):** chave por usuário; rascunho ilegível, de outra versão ou com mais de 7 dias é ignorado e apagado; navegador que
  recusa o armazenamento = tela normal, sem rascunho.
- **RN-321.06 (onde não há):** edição e pedido aberto pela Reposição não leem nem gravam rascunho.

## Tasks

- [x] `rascunhoDoPedido.js` e a integração no formulário (faixa, avisos, debounce, `pagehide`, apagar no sucesso) — `95a0a4d1`.
- [x] Testes: `PedidoCompraForm.test.js` (321a) a (321i); o `beforeEach` do arquivo limpa o `localStorage` e o mock do `useAuth` passou a
  ler `mockUsuarioLogado` (trocável por cenário) — `95a0a4d1`.
- [x] Documentação: novidades (seção 321, B128, topo), manual 14b.2 (parágrafo *Rascunho salvo sozinho*), specs (feature: status, linha
  Rascunho, RN-PC.14; mapa: linha 25 → itens 15 a 19, linha 36 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Comando | Resultado |
|---|---|
| Jest `PedidoCompraForm.test.js` | 106/106 |
| Jest `--maxWorkers=2 --testPathPattern="PedidoCompraForm\|HistoricoDoPedido\|NovoMaterial\|NovaOs\|Compras.test\|Compras.fornecedores\|compras/"` | 19 suítes, 350/350 |
| Jest `datasDasOsEDasTarefasNoDiaLocal` + `baixarDocumentoPedido` (também montam/citam o formulário) | 2 suítes, 21/21 |
| `CI=true npx react-scripts build` | compilou |

Servidor não tocado.

### Controle positivo (sabotagem; cópias em pasta própria do cliente, restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| CS1: debounce 0 (grava a cada tecla) | (321a) |
| CS2: sem o limite de 7 dias | (321d) |
| CS3: grava com a faixa na tela | (321i) |
| CS4: o salvar com sucesso não apaga | (321b) |
| CS5: Descartar não apaga | (321c) |
| CS6: chave sem o id do usuário | (321a) (321b) (321c) (321d) (321f) (321g) (321i) |
| CS7: `setItem` sem `try/catch` | (321e) |
| CS8: rascunho também na edição e na Reposição | (321h) |
| CS9: fornecedor do rascunho reposto sem conferir a lista | (321g) |
| CS10: o status guardado no rascunho | (321a) |

Primeira versão do (321f) (rascunho do usuário 99 escrito direto no `localStorage`) ficou **verde** na CS6 com a chave fixa
`…:64` — não distinguia "chave por usuário" de "chave fixa". Reescrito: o usuário 99 digita, o 64 abre sem faixa, o 99 volta e continua.
Um timer real armado antes dos timers falsos do (321a) gravou depois da desmontagem e sujou o (321b): a tela desmontada passou a não
gravar mais nada (efeito de limpeza que desliga `podeGuardarRascunhoRef`).

md5 depois do restauro (iguais aos de antes): `PedidoCompraForm.js` `56b022bc77305bf975d336e610d41705`, `rascunhoDoPedido.js`
`814a87ac58df61eb46f9de30da520bba`.

### Limites conhecidos

- O rascunho é do navegador: não segue o usuário para outra máquina nem para outro navegador.
- Um rascunho por usuário: começar outro pedido novo (depois de descartar) substitui o anterior.
- A edição de um pedido gravado não tem rascunho; o pedido aberto pela Reposição também não.
- O material do rascunho que foi desativado depois volta como item (o servidor decide no salvar).

## Próxima tarefa detalhada — item 15 da estimativa: copiar um pedido anterior (1h)

Pedido do Compras (03/12): *"Um botão cria um pedido novo a partir de um anterior, com fornecedor, itens e condições."*

- **Hoje (medido 10/12):** não existe cópia. `GET /api/compras/pedidos/:id` (`obterPedido` → `relerPedido`) devolve o cabeçalho, as
  condições, os encargos, `os_id`/`os_texto` e os itens (`material_id`, `codigo`, `descricao`, `unidade`, `quantidade`, `valor_unitario`,
  `ipi_percentual`, `ncm`, `peso_unitario`, `observacao`, `os_texto`), **sem** dizer se o material ainda está ativo. O `criarPedido` não
  recusa material inativo (só inexistente).
- **Desenho proposto:** ação **Copiar** na linha da lista (`Compras.js`, ao lado do lápis) e no formulário de edição, que abre
  `/compras/pedidos/novo?copiar=<id>`; o formulário novo lê o pedido de origem e o põe no formato do rascunho para reusar
  `aplicarNoFormulario` (fornecedor inativo → vazio com aviso; OS do cabeçalho/itens fechada → fora com aviso; OS digitada antiga → fora com
  aviso). Fica de fora: número, datas (data = hoje, previsão vazia), status (*Pendente*), cancelamento, cotação/solicitação, recebido.
  Material inativo → fora, com aviso que lista os códigos: para isso, `obterPedido` acrescenta `material_ativo` (0/1) a cada item (aditivo;
  teste pela rota real). Nada é salvo até **Salvar pedido** (o `POST` normal, histórico *Pedido criado*).
- **Pontos de atenção:** a rota `editar/:id` e a `novo` montam o mesmo componente no mesmo lugar — o React Router v6 o **reaproveita**
  (estado do pedido editado vazaria na cópia); dar `key` diferente às duas rotas em `App.js`. Cópia × rascunho (RN-321): no `?copiar=` não
  ler o rascunho (sem faixa) e não gravar enquanto a cópia não chegou (senão o formulário vazio apagaria o rascunho); depois de aplicada,
  a cópia passa a ser o rascunho.
- **Testes:** cliente (Jest) — o botão da lista e o do formulário levam a `?copiar=`; o que é copiado e o que não é; avisos de fornecedor
  inativo, OS fechada/digitada e material inativo; salvar manda `POST` sem número/status de origem; rascunho antigo não aparece; servidor —
  `material_ativo` no `GET /:id`. Controle positivo.
