# Etapa 380 (Almoxarifado, Compras, Financeiro e Frota) — continuações, 2ª parte

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_continuacoes-2.txt` (5 itens, 3h). Decisões **B1911** a **B1915** na letra B de
> `docs/almoxarifado-novidades-por-etapa.md` (a **B1914** em `docs/compras-novidades-por-etapa.md`).
> **Fatia visível:** os avisos dos formulários com o nome do campo; *Pagamentos do período* em Relatórios Financeiros; *"valvula"* acha *"VÁLVULA"* nos seletores;
> duas colunas novas no Excel dos pedidos; a pergunta do km muito maior no celular do motorista.
> Fora de escopo por pedido: Propostas, `Layout.js` e Lista de Preços.

Cada item é a "próxima tarefa detalhada" de um plano anterior: (1) da 379 (`2026-12-21-crm-etapa379-regras-de-acesso.md`); (2) da 378 do Financeiro
(`2026-12-21-financeiro-etapa378-baixa-parcial.md`); (3) da 377 do Almoxarifado, registrada na 378 (B1890); (4) da 375 do Compras, registrada na 378 (B1879);
(5) da 376 da Frota (C16).

## Fase 0 — medido no código (21/12/2026)

- **(1)** `validate(schema)` (`server/services/almoxarifado/validation.js`) é usado pelo Almoxarifado, pela requisição de material e pelo **Compras**; o
  `formatZodError` também é chamado direto em 6 rotas do Almoxarifado. Uma recusa é montada à mão no serviço de requisição (`requisitionCreateService.js`, a
  quantidade que arredonda a zero). 20 arquivos de teste (18 do servidor, 2 de tela) fixavam o texto; a tela não interpreta o caminho do campo (nenhum
  código fora dos testes lê `itens.N`).
- **(2)** `pagamentosEfetivos(t)` (`services/financeiro/pagamentos.js`) já junta os pagamentos e a conta quitada antes da 378; o painel lê só 5 colunas dele.
- **(3)** Não havia utilitário de normalização sem acento no client — só funções locais (`MaterialAlmoxarifadoForm.js`, `FrotasPerfisAcesso.js`,
  `familiaVaziaDiagnostico.js`). `casaBusca` (`utils/buscaNoNavegador.js`) é usado em 4 telas do Almoxarifado e 2 do Operacional.
- **(4)** `GET /compras/pedidos/:id` já traz `quantidade` e `quantidade_recebida` por linha; a importação compara o cabeçalho inteiro (`CHAVES_*`).
- **(5)** `conferirMenorQueAtual` é chamado pelo portal em 4 pontos e pelas telas do gestor ao criar; a tela do gestor (`FrotasEntityPage.js`) só conhece os dois
  códigos do menor.

## Regras (RN)

- **RN-380.01** A recusa do `validate(schema)` cita o campo pelo nome da tela: um mapa dos nomes próprios (`status` → *Situação*, `os_id` → *OS*,
  `data_cotacao` → *Data da cotação*, `ipi_percentual` → *Percentual de IPI*…) e, fora dele, a regra geral (sem `_id`, sem sublinhado, acento nas palavras
  conhecidas, primeira letra maiúscula). A posição na lista vira *"(item N)"*, contando do 1; a posição inteira, *"Item N"*. O erro do objeto inteiro: só a frase.
- **RN-380.02** As frases padrão do Zod (inglês) viram português pelo `issue.code`: *"campo obrigatório"*, *"valor inválido (deve ser um número)"*, *"… um número
  inteiro"*, *"… um texto"*, *"não pode ficar em branco"*, *"deve ser maior que N"*, *"deve ser no mínimo N"*, *"deve ser no máximo N"*, *"deve ter no máximo N
  caracteres"*, *"inclua pelo menos um"*, *"valor inválido (use A, B)"*, *"e-mail inválido"*, *"formato inválido"*. A frase escrita no schema passa inteira.
- **RN-F4.01** Relatório pelo dia do pagamento: cada pagamento no dia dele; a conta em aberto sem pagamento não entra.
- **RN-F4.02** A conta quitada antes da 378 (sem linha de pagamento) vale um pagamento do valor todo no dia da baixa; sem a data, no vencimento (B1894).
- **RN-F4.03** Agrupar por dia (padrão, em ordem de calendário), pessoa ou categoria (maior total primeiro; sem nome: *"Sem categoria"* / *"Sem fornecedor"*).
- **RN-F4.04** Período obrigatório; recusas 400: *"Informe o período: a data inicial e a data final."*, *"Data inicial inválida."*, *"A data inicial não pode
  ser depois da final."*, *"Agrupamento inválido."*; portão do módulo Financeiro (403 sem ele).
- **RN-F4.05** Desfazer um pagamento o tira do relatório, também de mês fechado (B1912).
- **RN-F4.06** Na tela: *Pagamentos do período* e *Recebimentos do período* em Relatórios, filtros próprios (começa no mês corrente), cartões, linha por
  pagamento e planilha (*Resumo* e *Pagamentos*/*Recebimentos*).
- **RN-380.03** Os filtros feitos na tela do Almoxarifado (seletores de material da Nova requisição e do Novo recebimento, Estoques Mínimos, Liberação por
  Valor, Perfis de Acesso, aprovadores das Regras) não contam o acento, dos dois lados. O mínimo de 2 letras do seletor não muda.
- **RN-380.04** Excel da lista de pedidos: **Recebido do item** e **Falta do item** no fim, número, unidade de compra, 3 casas; linha sem material e pedido sem
  item vazios; falta nunca negativa.
- **RN-380.05** Portal da Frota: leitura que passa da última do veículo por mais de 2.000 km (ou 200 h) → 409 `KM_MUITO_MAIOR_QUE_ATUAL` /
  `HORIMETRO_MUITO_MAIOR_QUE_ATUAL`, nada gravado.
- **RN-380.06** `confirmar_km_menor: true` (só o booleano) confirma e grava; o veículo sobe para o número confirmado.
- **RN-380.07** Não pergunta: no limite exato, no primeiro lançamento (atual 0), nas telas do gestor. As recusas duras vêm antes (RN-F3.03).

## Contratos

| Porta | Antes | Agora |
|---|---|---|
| `validate(schema)` (400) | *"Dados inválidos — itens.0.quantidade: …"*; Zod em inglês | *"Dados inválidos — Quantidade (item 1): …"*; Zod em português |
| `POST /api/requisicoes-material` (quantidade que arredonda a zero) | *"Dados inválidos — itens.1.quantidade: quantidade deve ser maior que zero"* | *"Dados inválidos — Quantidade (item 2): quantidade deve ser maior que zero"* |
| `GET /api/financeiro/relatorios/pagamentos-pagar` e `…-receber` | — | `?de&ate` (obrigatórios), `?agrupar=dia\|pessoa\|categoria`; `{ hoje, agrupar, de, ate, totais: { quantidade, principal, juros, desconto, valor_pago }, grupos: [{ nome, quantidade, total, pagamentos: [{ id, conta_id, dia, descricao, pessoa, categoria, principal, juros, desconto, valor_pago, antiga }] }] }` |
| `POST /api/frotas/portal/registros` e `/portal/abastecimentos` | 409 só no menor | + 409 `{ error, code: 'KM_MUITO_MAIOR_QUE_ATUAL' \| 'HORIMETRO_MUITO_MAIOR_QUE_ATUAL' }`; confirma com `confirmar_km_menor: true` |

Frases do item 5: *"KM muito maior que o último registrado no veículo: 18.000 km digitados, 1.800 km registrados (16.200 km a mais). Confira o hodômetro antes
de salvar."* e *"Horímetro muito maior que o último registrado no veículo: 321 h digitadas, 120 h registradas (201 h a mais). Confira o painel antes de salvar."*

## Tasks

Todas `tronco` (uma pessoa só na árvore; o pedido proibiu a suíte inteira e mandou commit local, sem push).

- [x] T1 RN-380.01/02 — `services/rotuloDeCampo.js`, `validation.js`, a recusa do serviço de requisição, 20 testes com o texto novo literal — `abd6a858`
- [x] T2 RN-F4.01 a F4.06 — rotas, `relatorioDePagamentos`, `pagamentosEfetivos` com mais colunas, tela e planilha — `e4754413`
- [x] T3 RN-380.03 — `normalizarBuscaSemAcento`/`casaBuscaSemAcento` e as 4 telas — `d0481cc3`
- [x] T4 RN-380.04 — duas colunas no Excel — `10626137`
- [x] T5 RN-380.05 a 07 — `conferirMuitoMaiorQueAtual` no portal e os dois códigos na tela — `ae2986ee`
- [x] T6 documentos — commit do fechamento

## Testes (rodados um a um, sem a suíte inteira, por pedido)

- **Novos:** `validacaoComRotulos` 7/0, `financeiroRelatorioPagamentos` 11/0, `frotasKmMuitoMaior` 6/0; tela: `buscaNoNavegador.test.js` (3 novos),
  `FinanceiroCaixaERelatorios.test.js` (1 novo, 21/21), `Compras.test.js` (1 novo, 45/45), `FrotasPortalKmHorimetro.test.js` (2 novos).
- **Que fixavam o texto, atualizados com o texto novo escrito no teste:** `anexoDocumento` 22, `comprasCotacaoRotas` 10, `comprasIpiDoMaterial` 5,
  `comprasPedidoCriar` 13, `comprasPedidoDocumento` 31, `comprasPedidoEditarExcluir` 13, `comprasPedidoOs` 28, `epiValidadeDeUso` 15, `motivoDoEstorno` 8,
  `movimentacaoV1Lote` 37, `quantidadeArredondadaRequisicao` 17, `recebimentoComOs` 31, `recebimentoPortasIntegracao` 4, `recebimentoTipoEnum` 7,
  `requisicaoAssinaturaEntrega` 9, `requisicaoComOsCadastrada` 27, `movimentoRegras` 9 (o `includes('quantidade')` virou o texto inteiro),
  `toolManutencao` 15, `toolManutencaoRetorno` 17, `comprasSchemasFornecedorCotacao` 19 (não mudou: monta a frase do próprio Zod); tela `CotacaoForm` 22 e
  `PedidoCompraForm` (158 os dois juntos). Todos verdes.
- **Vizinhos:** Financeiro `financeiroBaixaParcial` 28, `financeiroContasEBaixa` 31, `financeiroContasVencidas` 9, `financeiroCaixaERelatorios` 19,
  `financeiroContasDaNota` 9, `vencimentosFrotasFinanceiroNoDiaLocal` 17; tela do Financeiro 5 arquivos, 76/76. Almoxarifado: 18 arquivos de tela das 4 telas
  (`Configuracoes*`, `Recebimentos*`, `RequisicaoForm*`, `TabRegrasAprovacao`, `Etapa16*`), 204/204. Frota: os 41 arquivos do servidor um a um, todos verdes
  depois do ajuste abaixo; tela da Frota 31 arquivos, 345/345.
- **Teste antigo que mudou de propósito:** `frotasKmDoCadastroEFotoVencida` (19/0) lançava 18.000 num carro de 1.800 pelo portal para montar o C16; passou a
  confirmar (`confirmar_km_menor: true`), que é o caso do C16.
- **Build** com `CI=true`: *"Compiled successfully."*
- **Controle positivo** (cada sabotagem restaurada por cópia, md5/cmp conferido): `validation.js` da HEAD → 6 dos 7 cenários caem (o do objeto inteiro já
  passava, era igual antes); `status` → *Status* no mapa → cai o cenário do mapa; sem tirar o `_id` → caem 3; o dia antigo sem a data da baixa → 8 dos 11 do
  relatório; tela sem esconder a *Situação* nos pagamentos → cai o cenário novo; as 4 telas da HEAD e o utilitário sem tirar as marcas → 8 caem (2 do
  utilitário, 6 das telas); Excel sem a guarda do material e sem o `Math.max` → cai o (380a) com `-0.5` e `0, 1` na linha do frete; Frota sem a guarda do
  atual 0 → cai o RN-380.07, e `<` no lugar de `<=` no limite → caem os dois cenários do limite exato.

## Divergências do previsto

- **(1)** O plano da 379 falava em 18 arquivos; foram 20 (18 do servidor e 2 de tela) mais `movimentoRegras`, que conferia só a palavra *quantidade* em
  minúscula. Os cenários pela rota usaram a v1 de movimentações; a recusa montada no serviço de requisição já tinha teste pela rota
  (`quantidadeArredondadaRequisicao`).
- **(1)** `ipi_percentual` ia ser *"IPI (%)"*, e ficou *"Percentual de IPI"*: com a posição, *"IPI (%) (item 1)"* ficava com dois parênteses.
- **(5)** A pergunta ficou **só no portal** (o pedido: "no portal"). As telas do gestor perguntam só o menor; se perguntassem o salto, o
  `FrotasEntityPage.js` precisaria do código novo (B1915).
- **Revisão:** própria, com cenário concreto (pedido), não por agente novo.

## Próxima tarefa detalhada

*(Feita na Etapa 381 — `ddb19d0f`, B1916; o (b) abaixo também, `02fe51f0`, B1918. Plano: `2026-12-21-crm-etapa381-continuacoes-3.md`.)*

**Ligar colaborador a usuário no cadastro do colaborador (B1905, o "depois dela" da 379).** Hoje "a própria hora extra" (RN-379.05) é reconhecida por quem
**lançou** (`horas_extras.registrado_por`) ou pelo **e-mail** do colaborador igual ao do usuário logado; colaborador sem e-mail, ou com e-mail diferente,
escapa da regra.

- **Contrato:** coluna `colaboradores.usuario_id` (nula; `ALTER` no callback do `CREATE`, como as outras do Operacional); o cadastro do colaborador ganha um
  seletor *Usuário do sistema* (lista de `/usuarios`, só para quem administra o Operacional); um usuário liga a no máximo um colaborador (409 *"Este usuário já
  está ligado ao colaborador X."*). A regra da própria hora extra passa a ser: `registrado_por = eu` **ou** `colaborador.usuario_id = eu` **ou** (sem ligação)
  e-mail igual — o e-mail fica como reserva para os colaboradores antigos.
- **Pontos de atenção:** a lista de horas extras devolve `propria` sem mandar o e-mail (RN-379.05) — manter; a tela trava o **Aprovar** pelo `propria`;
  os testes `fabricaHoraExtraPresencaAtividade` e `osEHoraExtraPorQuemPode` fixam as frases da 379; `Layout.js` não se toca.
- **Também na fila (menores):** (a) a pergunta do km muito maior nas telas do gestor, se a B1915 for respondida com "sim" (o código novo no
  `FrotasEntityPage.js`); (b) os outros 2 usos de `casaBusca` (Operacional) sem acento, se pedido (B1889/B1913); (c) a B1834 (a baixa lança no fluxo de
  caixa?) continua esperando resposta — se vier "sim", o relatório de pagamentos não muda (lê os pagamentos, não o caixa).

## Retro (4 números)

- Rodadas de correção até verde: 1 por item (os testes que fixavam texto, e o `frotasKmDoCadastroEFotoVencida`, que dependia do salto sem pergunta).
- Achados de revisão própria: 1 real — a tela do relatório podia desenhar a resposta do tipo anterior (contas) com o desenho dos pagamentos; o trocar de tipo
  passou a limpar o relatório e o desenho confere a forma da resposta.
- Paralelismo: nenhum (uma árvore, sequencial, por pedido).
- Defeito que escapou: preencher na etapa seguinte.
