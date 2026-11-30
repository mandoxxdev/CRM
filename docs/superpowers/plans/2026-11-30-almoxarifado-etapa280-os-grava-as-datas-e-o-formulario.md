# Etapa 280 — A OS da Fábrica grava as datas e o resto do formulário (C423)

> Estimativa: `docs/estimativas/2026-11/estimativa_2026-11-30_os-grava-todas-as-datas.md` (1h30, `f0ddf379`). Núcleo/Fábrica — a
> "próxima tarefa detalhada" do plano da Etapa 170 (`2026-10-20-almoxarifado-etapa170-…md`, fim), adiada desde a 171. Etapa anterior: 279.
> Sem spec de feature (a OS não é feature do mapa do Almoxarifado — o mesmo registro da 169): o registro é o mapa (linha *Última
> atualização*), este plano, as novidades, o guia e o manual.

## Fase 0 — medido antes de prometer (sobre `05b3ba17`)

- **Quem abre o formulário.** *Fábrica → Ordens de Serviço* (`client/src/components/operacional/OrdensServico.js:59-67`): **Editar** e **Nova
  OS** montam `OSForm` (`operacional/OSForm.js`) no lugar da lista, com a linha da lista (`GET /api/operacional/ordens-servico`, `SELECT os.*`)
  como `os`. A rota `/fabrica/ordens-servico/editar/:id` (`App.js:492`) monta outra tela (`OSFormPage` → `OSDetalhesForm`), só aberta por
  link; o Comercial cria pela `OSComercialForm` (só os 14 campos básicos).
- **O que a tela manda.** `OSForm.handleSubmit` (`:253-286`) manda `{...formData}` inteiro, com os três JSON em texto (`JSON.stringify`), no
  `PUT /api/operacional/ordens-servico/:id` (editar) ou no `POST /api/operacional/ordens-servico` (nova). São **45** chaves: 13 das 16 colunas que o
  servidor já grava (a tela não manda `data_inicio`, `data_conclusao`, `custo_real`) e **32** colunas que existem na tabela (`server/index.js:19747-19778` no `CREATE`, `ALTER` em `:19803-19836`) e que
  **nem o PUT (`:21124-21161`, `UPDATE` de 16 colunas) nem o POST (`:21082` e a retentativa `:21099`, `INSERT` de 14) gravam**:
  - as 4 datas da C423: `data_entrada_pedido`, `data_entrega`, `data_ordem_producao`, `data_conferencia` (`<input type="date">` →
    `'AAAA-MM-DD'` ou `''`);
  - texto: `revisao`, `numero_orcamento_aprovado`, `vendedor`, `contrato_numero`, `pedido_numero`, `frete`, `montagem`, `nivel_necessidade`,
    `equipamento`, `nome_equipamento`, `area_instalacao`, `volume_trabalho`, `produto_processado`, `densidade`, `viscosidade`,
    `temperatura_trabalho`, `numero_serie`, `pressao_trabalho`, `embalagem`, `observacao_equipamento`, `conferente_nome`,
    `responsavel_assinatura` (22);
  - inteiro: `quantidade` (a tela manda `parseInt(...) || 1`);
  - sim/não: `teste_final_aprovado`, `teste_final_reprovado` (booleanos);
  - JSON: `documentacoes`, `configuracoes_equipamento`, `checklist_inspecao` (texto de objeto JSON).
  Ao reabrir, a tela mostra o vazio (ou o padrão: `EXW`, `Inclusa`, `Normal`, `PADRÃO`, `Segura`, 1, `00`) — o *"OS atualizada com sucesso"*
  esconde a perda. **A C423 só nomeava as quatro datas; a classe é a mesma para as 32** (o mesmo conserto: pôr as colunas na gravação).
- **A criação também perde** (a pergunta do pedido): o POST grava só os básicos — *Nova OS* na Fábrica perde as 32 do mesmo jeito.
- **O PDF** (`gerarHTMLOS`, `:13324`) lê `data_entrega || data_prevista` (*DATA DE ENTREGA PREVISTA*), `data_abertura || data_entrada_pedido`,
  `formatDate(data_conferencia) || hoje` (rodapé da conferência), `revisao` (*Rev.*), `vendedor`, `conferente_nome`, `responsavel_assinatura`.
  O `POST …/:id/gerar-pdf` lê a OS com `SELECT *` (`:21205`) — gravar muda o PDF gerado depois. O PDF já guardado só muda ao gerar de novo.
- **Quem mais grava `ordens_servico`:** só o `pdf_url` (`:21700`). `data_inicio`, `data_conclusao` e `custo_real` estão no `UPDATE`, mas nenhuma
  tela os manda (`OSForm` não tem esses campos) — cada salvar os põe em `NULL`/`0`; ninguém os grava em outro lugar, então hoje são sempre
  vazios (registrado, **não** mudado — contrato das 16 de antes fica como está).
- **Outra classe, não consertada:** o **Salvar** do `OSDetalhesForm` (`:212-223`) só mostra *"Alterações salvas com sucesso"* sem chamar o
  servidor (as especificações editadas dos itens somem). Não é o mesmo conserto (precisa de rota de itens) → **C563**.

## Decisões (letra B)

- **B1663 — o contrato das 32 colunas novas é parcial: chave ausente no corpo = a coluna não é tocada; chave presente = grava o que veio**
  (`''`/`null` apagam). Escolhido porque a OS pode ser salva por quem não manda o formulário detalhado (integração, ou um formulário futuro
  menor) e não pode apagar o que a Fábrica preencheu. **Descartado:** (a) o padrão das 16 de antes (`|| null`, sempre sobrescreve) — o primeiro
  `PUT` com só os básicos apagaria as 32; (b) mudar também as 16 de antes para parcial — muda o contrato de quem já usa a rota (o Comercial, os
  testes da 171) sem pedido; fica para quando alguém precisar. Reversível: trocar a regra é uma linha no serviço.
- **B1664 — data inválida é recusada com 400 e nada é gravado** (nenhuma coluna, nem as básicas): *"<Rótulo> inválida. Use uma data no formato
  AAAA-MM-DD."*. Aceita só `AAAA-MM-DD` de um dia que existe (30/02 recusa). **Descartado:** gravar nulo em silêncio (é o defeito que esta
  etapa tira) e aceitar data com hora (`AAAA-MM-DDTHH:MM`; a tela nunca manda — se uma integração precisar, abre-se depois).
- **B1665 — os textos novos são gravados como foram digitados** (sem passar para maiúsculas; `''` vira vazio). As 4 colunas de texto de antes
  continuam em maiúsculas (`normalizarMaiusculas`). **Descartado:** maiúsculas nos 22 — muda o que aparece no PDF (*Conferente*, *Vendedor*) sem
  pedido; a tela já mostra as letras como digitadas.
- **B1666 — os 3 campos de antes que a tela não manda** (`data_inicio`, `data_conclusao`, `custo_real`) continuam sobrescritos como antes
  (nulo/0) — ninguém os grava; mudar é a (b) da B1663.

## Regras de negócio

- **RN-280.01** — `PUT /api/operacional/ordens-servico/:id` grava cada uma das 32 colunas do formulário detalhado que vier no corpo; reabrir
  (`GET /…/:id` e a lista) devolve o gravado.
- **RN-280.02** — Coluna das 32 **ausente** do corpo não muda (B1663). `''` ou `null` apagam (gravam vazio).
- **RN-280.03** — `POST /api/operacional/ordens-servico` grava as mesmas 32 quando vierem (Nova OS da Fábrica). A criação do Comercial
  (só básicos) continua igual: as 32 ficam como o banco cria (os `DEFAULT`: `quantidade` 1, os testes finais 0).
- **RN-280.04** — As quatro datas aceitam `'AAAA-MM-DD'` de dia existente **com ano 1900 ou depois** (Fase 5 r1 — a régua do `dataDoBancoBR` do PDF), `''` ou `null`. Outro valor → **400**, nada gravado, com a
  mensagem literal por campo:
  - `data_entrada_pedido` → *"Data de entrada do pedido inválida. Use uma data no formato AAAA-MM-DD."*
  - `data_entrega` → *"Data de entrega inválida. Use uma data no formato AAAA-MM-DD."*
  - `data_ordem_producao` → *"Data da ordem de produção inválida. Use uma data no formato AAAA-MM-DD."*
  - `data_conferencia` → *"Data da conferência inválida. Use uma data no formato AAAA-MM-DD."*
- **RN-280.05** — `quantidade`: inteiro ≥ 1 e seguro (até 2^53−1, Fase 5 r1; número ou texto de dígitos); `''`/`null` → vazio. Outro → 400 *"Quantidade inválida. Use um
  número inteiro maior que zero."*
- **RN-280.06** — `teste_final_aprovado`/`teste_final_reprovado`: `true`/`false`/`1`/`0`/`'1'`/`'0'`/`'true'`/`'false'` → 1/0; `''`/`null`
  → 0. Outro → 400 *"Teste final inválido. Use verdadeiro ou falso."*
- **RN-280.07** — `documentacoes`, `configuracoes_equipamento`, `checklist_inspecao`: objeto, ou texto de um objeto JSON → grava o texto JSON;
  `''`/`null` → vazio. Outro (texto que não é JSON, lista, número) → 400 *"Documentações inválidas. Envie um objeto JSON."* /
  *"Configurações do equipamento inválidas. Envie um objeto JSON."* / *"Checklist de inspeção inválido. Envie um objeto JSON."*
- **RN-280.08** — Os 22 textos: texto ou número → grava o texto como veio; `''`/`null` → vazio; objeto/lista/booleano → 400 *"Campo
  <coluna> inválido. Envie um texto."* (só uma integração chega aqui; a tela manda sempre texto).
- **RN-280.09** — O PDF gerado **depois** do salvar imprime a *DATA DE ENTREGA PREVISTA* = `data_entrega` gravada (em `DD/MM/AAAA`), o rodapé
  *Data:* = `data_conferencia` gravada, o *Conferente*, a *Rev.* e o *Vendedor* gravados. Sem `data_entrega`, a prevista (como antes); sem
  `data_conferencia`, o dia da geração (como antes).
- **RN-280.10** — A validação das 32 roda **antes** de ler ou gravar: a recusa deixa a OS inteira como estava (nem as básicas mudam) e não
  solta reserva nenhuma (a liberação da 171 só roda depois do `UPDATE`).
- Inalterado: o portão das duas rotas, as 16 colunas de antes (inclusive maiúsculas), a liberação de reservas da 171 e as mensagens de antes.

## Contratos (congelados)

`PUT /api/operacional/ordens-servico/:id` e `POST /api/operacional/ordens-servico` — corpo: o de antes + qualquer subconjunto das 32 chaves.
Respostas de sucesso e de erro de antes inalteradas (`200 { message: 'Ordem de Serviço atualizada com sucesso', reservas_liberadas, aviso? }`;
`200 { id, message: 'Ordem de Serviço criada com sucesso' }`; 400 *"Número OS, tipo e data de abertura são obrigatórios"*; 400 *"Número de OS
já existe"*; 404). Novo: **400 `{ error: <mensagem literal da RN-280.04 a .08> }`**, a primeira coluna inválida na ordem da lista do serviço.

Serviço novo: `server/services/osCamposDetalhados.js` — `CAMPOS_DETALHADOS_OS` (lista `{ coluna, tipo, rotulo }`) e
`camposDetalhadosDoCorpo(corpo) → { erro } | { colunas: [...], valores: [...] }` (só as chaves presentes, na ordem da lista).

## Tasks (um tronco só — tudo no mesmo arquivo de rota)

- [x] **T1 (tronco)** — `28a33ad0`. Vermelho medido antes do conserto: 11 de 12 cenários caíram (o do Comercial, que só guarda o que já era, passou — esperado). Teste primeiro: `server/tests/api/osGravaFormularioDetalhado.api.test.js`, `index.js` de verdade numa pasta vazia (por
  `spawn`, molde `osEncerradaRotas.api.test.js`): RN-280.01 a .10 pela rota; o serviço por unidade (todas as mensagens); **a integração do
  gesto ao PDF** (`PUT` → `GET /:id` → `gerarHTMLOS` extraído do `index.js` real com o `diaLocal` real → o HTML tem as datas gravadas).
  Vermelho medido antes do conserto.
- [x] **T2 (tronco)** — `28a33ad0` (+ a assinatura escapada no PDF, Fase 2 I1). Seis sabotagens, todas vermelhas (PUT ignora o detalhe → 5 caem; ausente apaga → 5; POST ignora → 1; assinatura sem `esc` → 1; dia inexistente → 2; JSON `"null"` aceito → 1). `osCamposDetalhados.js` + a fiação mínima no PUT e nos dois `INSERT` do POST. Controle positivo por sabotagem (perl, md5).
- [x] **T3** — ver abaixo. Fase 5 adversarial; suítes; fechamento.

## O que esta etapa NÃO cobre

- O **Salvar** dos detalhes (`OSDetalhesForm`) que não grava as especificações dos itens (**C563**).
- `data_inicio`/`data_conclusao`/`custo_real`, sempre sobrescritos (B1666). A tela da Fábrica não muda (nenhum campo novo).
- O PDF já guardado (só muda ao gerar de novo — como desde a 169).

## Fase 2 — revisão do plano (um revisor fresco; 2 Important + 4 Minor, todos reais; nenhum ruído)

- **I1 (aceito, entrou na etapa):** a *Responsável (Assinatura)* ia para o PDF **sem escape** (`index.js:14268`, `${os.responsavel_assinatura || …}`)
  — inofensivo enquanto a coluna era sempre vazia; gravada, o texto `<img src=…>` viraria HTML no Chromium do servidor. Agora
  `esc(...)`, como o *Conferente* ao lado. Cenário novo na RN-280.09 (sabotado: tirar o `esc` derruba).
- **I2 (aceito):** texto JSON que não é objeto (`"null"`, `"true"`, `[]`) → 400 (gravado, `"null"` deixaria o **Editar** em branco:
  `formData.documentacoes.manual` de `null`). Três casos novos na RN-280.07.
- **M1 (registrado em D):** texto apagado com `''` volta, ao reabrir, como o padrão da tela (`Revisão` 00, `Frete` EXW, `Montagem` Inclusa,
  `Nível` Normal, `Equipamento` PADRÃO, `Área` Segura) e é gravado no próximo salvar — comportamento do formulário, não do servidor.
- **M2 (aceito):** vazio = `NULL` para `quantidade` e os JSON (escrito na B1663). A tela nunca manda `quantidade` vazia (`parseInt(...) || 1`).
- **M3 (aceito):** no POST a recusa de antes (*"Número OS, tipo e data de abertura são obrigatórios"*) vem **antes** da validação das 32 —
  cenário novo.
- **M4 (aceito):** B1666 dizia "4 campos" e listava 3 (corrigido). A abertura é obrigatória, então `data_entrada_pedido` e
  `data_ordem_producao` **não aparecem no PDF** — o teste do PDF prova só a entrega e a conferência (e conferente, revisão, vendedor, assinatura).

## Fase 5 — revisão adversarial (dois revisores frescos, em paralelo)

- **r1 (correção das regras; sondas pela rota com o `index.js` real):** 1 Important + 1 Minor, os dois reproduzidos e corrigidos em
  `baec9e0c`: (1) data com ano `0202` (quem digita "202" no calendário) era aceita, mas o PDF não imprime ano antes de 1900 — o rodapé voltava
  a ser o dia da geração e a entrega ficava em branco (a C423 por outro caminho); agora só ano ≥ 1900. (2) `quantidade: "99999999999999999999"`
  virava `1e20` (REAL na coluna INTEGER); agora só inteiro seguro. Sabotagem das duas guardas: cada uma derruba o cenário das recusas.
  Tentado sem quebrar: `__proto__`/`constructor` no corpo (o nome da coluna vem da lista fixa, nunca do corpo), corpo que não é objeto, a
  liberação de reservas da 171 no mesmo PUT (400 antes do `SELECT status`), a retentativa do `INSERT`, o que a tela manda de verdade, o escape
  no PDF. Os dois testes finais marcados juntos (1/1) são aceitos — a RN não proíbe (a tela desmarca o outro).
- **r2 (este teste passaria com a feature quebrada?):** 36 sabotagens na worktree própria (md5 conferido em cada uma): 27 derrubaram, 9 passaram verdes.
  Das 9: **6 faltas de asserção reais** — a quantidade `2.5` em número e `+5`; o teste final `1`, `'0'` e `null`; o `null` das datas e da
  quantidade e o `''` dos JSON; e a ordem do erro ("a primeira inválida na lista") — escritas no teste (sem mudar produção) e cada uma
  sabotada de novo (a `2.5` isolada da `1e20`, para cair pela asserção certa; o "último erro vence"; o `null` recusado no teste final): todas
  vermelhas. **3 inalcançáveis**, mantidas como estão e declaradas: validar depois do `SELECT status` (equivalente — a leitura não muda nada);
  a **retentativa** do `INSERT` sem as colunas (só roda no erro "no column named", e o `ALTER` do boot cria as 32 antes — exigiria injetar a
  falha); `undefined` apagando (JSON nunca traz `undefined`). Nenhum defeito de produção.

## Divergências do plano

- **A C423 estava incompleta** (corrigido visível no item 423 das novidades): não eram 4 datas, eram 32 campos — e a **Nova OS** perdia igual
  à edição. O plano da 170 (`OSForm.js:269`, o `UPDATE` em `:20671`) acertava a causa; as linhas andaram (hoje `:21136`).
- O contrato ganhou na Fase 2 o escape da assinatura no PDF (I1) e as recusas de JSON não-objeto (I2); na Fase 5, o ano ≥ 1900 nas datas e o
  inteiro seguro na quantidade (r1).

## Próxima tarefa detalhada

**Voltar à fila do almoxarifado: D (278) 2** — o segundo item no automático do mesmo material, com a padrão bloqueada, ainda é recusado depois
de baixar (~1h, motor). A descrição completa, com cenário reproduzido, contrato e pontos de atenção, está na "Próxima tarefa detalhada" do plano
da 278 (`docs/superpowers/plans/2026-11-30-almoxarifado-etapa278-entrega-sai-de-e-automatico-com-padrao-bloqueada.md`) e não mudou: esta etapa
não tocou em entrega nem em estoque. Estimar antes (skill `estimativa-de-tarefas`).

- **C563 (o SALVAR ALTERAÇÕES dos detalhes da OS que não grava):** precisa de decisão de produto (gravar as especificações por item numa rota
  nova de `os_itens`, ou tirar a edição da tela). Caminho reversível se for escolhida sem resposta: **tirar a edição** (o botão diz o que faz;
  as especificações vêm da proposta). Medido: a tela monta as especificações da proposta e do produto (`OSDetalhesForm.js:39-110`); o `PUT
  /api/operacional/os-itens/:id` (`index.js:21797`) existe mas só grava número, descrição, quantidade, unidade, status, etapa e observações —
  não as especificações. Gravar = coluna/JSON novo em `os_itens` + o PUT aceitar + a tela ler de lá antes da proposta.
- **B1666 (início/conclusão/custo da OS sempre sobrescritos):** só quando alguma tela os gravar — aplicar a regra da B1663 a eles.
- **O que já está pronto e não reabre:** `services/osCamposDetalhados.js` (lista + `camposDetalhadosDoCorpo`), a fiação no PUT e nos dois
  `INSERT` do POST, o escape da assinatura no PDF.
- Item 24 da estimativa de 23/11 (série e etiqueta obrigatórios) ainda depende de resposta — não comece sem ela.

## Verificação (medida sobre o último conserto de produção, `baec9e0c`; depois dele só teste (`21175c22`) e documentos)

- `NODE_OPTIONS=--max-old-space-size=4096 npm run test:api`, sozinho: **692/696 arquivos OK**. As 4 que falharam são as aceitas, de outra
  frente (não tocadas): `listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`.
  `osGravaFormularioDetalhado.api.test.js` 13/0 dentro da suíte; depois das asserções da Fase 5 r2 (só teste), rodado sozinho: **13/0**.
- `test:almoxarifado` **44/0**; `test:validation` **4/0**; `test:safealter` **3/0**; `test:sqlite` **16/0**.
- Vizinhos rodados à parte: `osEncerradaRotas` 8/0, `datasDoPdfDaOsNoDiaLocal` 6/0, `pdfOsRodape` 6/0, `filaPdfFiacao` 18/0.
- Client: `git diff --stat 05b3ba17 HEAD -- client/` vazio — **não mudou**; Jest e build do client **não rodados** (nada a provar ali).
- Nenhum clique no navegador; o PDF provado pelo HTML de `gerarHTMLOS` (o Chromium não roda no teste) — **F (280)**.

## Retro (4 números)

- Rodadas de correção até verde: **2** (Fase 5 r1 — duas guardas de produção; Fase 5 r2 — seis asserções, só teste).
- Achados: Fase 2 — **6** (2 Important + 4 Minor), todos reais, ruído 0; Fase 5 — r1 **2** reais (1 Important + 1 Minor), r2 **6** faltas de
  asserção reais + 3 mutantes inalcançáveis declarados; ruído 0.
- Paralelismo: um tronco só; a Fase 2 rodou enquanto o teste era escrito; os dois revisores da Fase 5 em paralelo (o r2 na worktree própria)
  enquanto a documentação era escrita — 0 incidente, 0 retrabalho.
- Defeito que escapou: (preencher na etapa seguinte). Da 279: nenhum novo.
