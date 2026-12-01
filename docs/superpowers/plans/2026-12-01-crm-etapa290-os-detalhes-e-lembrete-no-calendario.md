# Etapa 290 (núcleo/Comercial e Fábrica) — o Salvar dos detalhes da OS grava, e o lembrete de proposta no calendário abre só o lembrete

**Data:** 2026-12-01. **Numeração:** a do almoxarifado (as etapas de núcleo a seguem; a anterior é a 289).
**Origem:** os avisos **C563** (da Etapa 280) e **C564** (da Etapa 282) de `docs/almoxarifado-novidades-por-etapa.md`.
Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_os-detalhes-e-lembrete-no-calendario.*` (2h, `dadf4a2d`, antes do código).
Sem spec de feature (a OS e as Atividades não são feature do mapa do Almoxarifado — o mesmo registro da 280 e da 282): o registro é a linha
*Última atualização* do mapa, este plano, as novidades, o guia e o manual. O Matheus mexe nas Propostas: nada aqui toca modelo ou PDF da proposta.

## Medido antes (Fase 0, sobre `39e3917f`, lido no código)

**C563.** `client/src/components/OSDetalhesForm.js` — a tela de *Ver Detalhes* (Comercial → Ordens de Serviço, e *Ver OS* nas Propostas
Aprovadas; na Fábrica, a rota `/fabrica/ordens-servico/editar/:id`, só por link) — `handleSalvar` (`:212-223`) só faz
`toast.success('Alterações salvas com sucesso')`, sem chamada nenhuma. O resto da cadeia **já existe**:
- a criação da OS pelo Comercial (`OSComercialForm.js:245`) grava cada item em `os_itens` com `observacoes` = JSON
  `{ codigo_produto, especificacoes_tecnicas, descritivo_original }`;
- a tela **lê** esse JSON (`:43-58`) e mescla, nesta ordem: especificações do produto → `descritivo_tecnico` do item → as salvas (prioridade)
  — *(Fase 2 M5: para itens de `os_itens` o `descritivo_tecnico` não existe; na prática, produto → as salvas)*;
- o PDF da OS (`POST …/gerar-pdf`, `index.js` ~`:21445`) usa `especificacoes_tecnicas` do JSON do item quando não está vazio, senão as do produto.
Falta só gravar. O `PUT /api/operacional/os-itens/:id` existente substitui o item inteiro (número, descrição, quantidade, unidade, status,
etapa, observações) e exige o módulo Operacional — a tela abre também pelo Comercial (portão `exigirComercialOuOperacionalNaOS`, Etapa 148).
Quando a OS não tem `os_itens` (`GET …/:id/itens` vazio), a tela mostra os itens **da proposta** (`GET /propostas/:id`) — não há onde gravar.

**C564.** `CalendarioAtividades.js:203` — o `onSelectEvent` do calendário abre o editor (`setEditingEvent` + `setShowModal(true)`) para todo
evento e depois chama o `onSelectEvent` da tela; o de `Atividades.js:303` abre a janela do lembrete quando `tipo === 'lembrete'` e há
`proposta_id`. O lembrete de proposta chega de `GET /api/atividades` com `id: 'lembrete_<n>'`, `origem: 'lembrete'`, `proposta_id`
(`index.js:15646`). **Uma atividade de verdade pode ter tipo `lembrete`** (opção *Lembrete* do editor, `:445`) e chega com
`origem: 'atividade'` e sem `proposta_id` — o filtro tem de ser pela **origem**, não pelo tipo (pelo tipo, a atividade do tipo Lembrete
deixaria de abrir o editor e não abriria janela nenhuma).

## Decisões (letra B)

- **B1688 (C563, gravar em vez de tirar a edição).** O plano da 280 sugeria, como reversível, *tirar* a edição. Medido: a gravação, a leitura
  e o PDF já usam o mesmo lugar (`os_itens.observacoes`) — só faltava a rota; gravar é o que o botão promete e é reversível (uma rota nova,
  aditiva, sem coluna nova). Descartado: tirar a edição (perde o que a tela já sabe ler e o PDF já imprime); usar o `PUT os-itens/:id` (troca o
  item inteiro e barra o Comercial, que é quem abre a tela).
- **B1689 (C563, o que vai gravado).** Grava-se o **conjunto inteiro** que a tela mostra para o item (produto + descritivo + o editado), não só
  o campo mudado: o PDF usa as do item **no lugar** das do produto quando não estão vazias — gravar só o campo mudado faria o PDF perder as outras.
  As outras chaves do JSON (`codigo_produto`, `descritivo_original`) ficam como estavam. Descartado: gravar só a diferença (o PDF imprimiria uma
  linha só).
- **B1690 (C563, OS sem itens próprios).** Itens vindos só da proposta: a tela mostra as especificações **só para leitura**, sem o botão de
  salvar, com a frase *"Os itens desta OS vêm da proposta: as especificações são só para consulta."* Descartado: criar os itens da OS no salvar
  (muda a lista de itens da OS e o PDF sem pedido) e gravar na proposta (é do Comercial/Propostas, outra tela, outro dono).
- **B1692 (Fase 5, achado 2).** **GERAR PDF** com especificação alterada e não salva avisa
  *"Há alterações não salvas nas especificações: clique em SALVAR ALTERAÇÕES antes de gerar o PDF."* e não gera. Descartado: salvar sozinho antes
  de gerar; gerar com aviso (o PDF errado ficaria guardado na OS). Na mesma revisão: com o portão das Propostas desligado, a gravação nova fica
  na régua antiga do módulo (Comercial ou Operacional), não só no login.
- **B1691 (C564).** O clique no lembrete de proposta (origem `lembrete`) abre **só** a janela do lembrete (que já tem *Visualizar Proposta* e
  *Remover Lembrete*). Descartado: abrir direto a proposta (a janela já leva lá e permite remover; tirar a janela tiraria o remover).

## Regras (RN) e contrato

### Rota nova — `PUT /api/operacional/ordens-servico/:id/itens/:itemId/especificacoes`

Login + `exigirComercialOuOperacionalNaOS` (o mesmo portão das rotas da OS que a tela já lê). Corpo `{ "especificacoes_tecnicas": { … }, "observacoes_lidas": "<texto que a tela carregou>" | null }` (`observacoes_lidas` opcional; a tela sempre manda — Fase 2 I1).

| RN | Cenário | Resposta |
|---|---|---|
| RN-290.01 | item da OS, corpo válido | **200** `{ "message": "Especificações salvas", "especificacoes_tecnicas": {…gravado}, "observacoes": "<texto novo>" }` (o texto novo é a próxima base da tela); `observacoes` passa a ter o objeto novo em `especificacoes_tecnicas`, com as outras chaves do JSON como estavam; `observacoes` vazio/nulo vira `{ "especificacoes_tecnicas": … }`; `especificacoes_tecnicas` antigo gravado como texto JSON é trocado pelo objeto; `updated_at` muda |
| RN-290.02 | item não existe, é de outra OS, ou o id não é número (`abc`) | **404** `{ "error": "Item não encontrado nesta OS" }`, nada gravado |
| RN-290.03 | `especificacoes_tecnicas` ausente, não é objeto (lista, texto, nulo), chave vazia, valor que não é texto, número finito, sim/não ou nulo, ou `observacoes_lidas` que não é texto nem nulo | **400** `{ "error": "Especificações inválidas: envie um objeto com textos ou números." }`, nada gravado; a validação vem **antes** do 404 (não lê o banco) |
| RN-290.04 | `observacoes` do item tem texto que não é um objeto JSON | **409** `{ "error": "As observações deste item não estão no formato esperado; as especificações não foram salvas." }`, nada gravado |
| RN-290.05 | o item mudou desde o que a tela carregou (`observacoes_lidas` diferente do gravado — outra pessoa salvou), ou entre a leitura e a gravação | **409** `{ "error": "O item foi alterado ao mesmo tempo por outra pessoa. Recarregue a tela e salve de novo." }`, nada gravado — a base conferida antes, e `UPDATE … WHERE id = ? AND os_id = ? AND observacoes IS ?` no próprio comando (apagado no meio: 404) |
| RN-290.06 | usuário que a tela barra (sem Comercial nem Operacional) | **403** do portão, nada gravado; só Comercial ou só Operacional: 200 |
| RN-290.07 | depois do 200 | `GET /api/operacional/ordens-servico/:id/itens` devolve o JSON com as especificações gravadas (o que a tela e o PDF leem) |

### A tela (`OSDetalhesForm`)

| RN | Cenário | O que acontece |
|---|---|---|
| RN-290.08 | itens da OS (`os_itens`), um campo editado, **SALVAR ALTERAÇÕES** | um `PUT` da rota nova por item **editado** (só eles), com o conjunto inteiro do item e a base carregada; tudo 200 → *"Alterações salvas com sucesso"*; a base passa a ser o texto da resposta; duplo clique manda um `PUT` só (Fase 2 I2) |
| RN-290.09 | nada editado | nenhum `PUT`; *"Nenhuma alteração para salvar."* (toast de informação) |
| RN-290.10 | um `PUT` recusado | toast de erro com a frase do servidor (ou *"Erro ao salvar alterações"* sem frase); para no primeiro recusado; os já gravados deixam de contar como editados; o recusado e os seguintes continuam editados (salvar de novo tenta só eles) |
| RN-290.11 | itens só da proposta (a OS não tem `os_itens`) | o valor não abre para edição, o **SALVAR ALTERAÇÕES** não aparece, e a frase *"Os itens desta OS vêm da proposta: as especificações são só para consulta."* aparece acima dos itens; se a leitura dos itens da OS **falhar** (Fase 5), a frase é *"Não foi possível carregar os itens desta OS: as especificações abaixo são as da proposta, só para consulta. Recarregue a tela para editar."* |
| RN-290.14 | (Fase 5) **GERAR PDF** com item editado e não salvo | *"Há alterações não salvas nas especificações: clique em SALVAR ALTERAÇÕES antes de gerar o PDF."* (aviso), sem abrir aba nem gerar |

### O calendário de Atividades (`CalendarioAtividades`)

| RN | Cenário | O que acontece |
|---|---|---|
| RN-290.12 | clique num lembrete de proposta (`origem === 'lembrete'`) | o editor de atividade **não** abre; a tela recebe o clique (abre a janela do lembrete) |
| RN-290.13 | clique numa atividade de verdade — inclusive uma do **tipo Lembrete** | o editor abre como antes, com o título dela, e a tela também recebe o clique |

## Tasks (um tronco só — duas frentes pequenas e independentes, executadas em sequência por um só executor)

- [x] T1 — rota nova (`1221dd82`): teste `server/tests/api/osEspecificacoesDoItem.api.test.js` (spawn do `index.js` real, molde
  `osGravaFormularioDetalhado.api.test.js` + usuários do `osModeloContratoPortao.api.test.js`) vermelho; serviço
  `server/services/osEspecificacoesDoItem.js` (validar + mesclar) e a rota no `index.js` ao lado das de `os-itens`; controle positivo por sabotagem.
- [x] T2 — a tela da OS (`5d553a0e`): Jest novo `OSDetalhesForm.salvar.test.js` (não no `OSDetalhesForm.test.js` — divergência abaixo) (RN-290.08 a 11) vermelho, conserto, controle positivo.
- [x] T3 — o calendário (`6a1ab9d9`): Jest novo `CalendarioAtividades.lembrete.test.js` (RN-290.12/13, com o `react-big-calendar` simulado guardando as
  props) vermelho, conserto, controle positivo.
- [x] T4 — integração (no teste da T1, `[RN-290.01/07]`): o cenário da rota que entra por gravar → `GET …/itens` (o que a tela lê) prova que o que o `PUT` grava é o que a tela
  relê (RN-290.07); a tela é provada contra o contrato (mock só na fronteira HTTP).
- [x] T5 — Fase 5 (`013db878`), suítes sozinhas e fechamento (abaixo).

## Fase 2 — revisão do plano (um revisor fresco; 2 Important + 5 Minor, todos reais; nenhum ruído)

- **I1 (aplicado):** o `observacoes IS ?` só pegava quem gravasse entre a leitura e a gravação do mesmo pedido; duas telas abertas — A salva,
  depois B salva com o conjunto inteiro que carregou antes — davam 200 a B, que apagava a gravação de A em silêncio. Agora a tela manda a base que
  carregou (`observacoes_lidas`) e o servidor confere (RN-290.05); a resposta traz a base nova.
- **I2 (aplicado):** duplo clique no SALVAR mandava dois `PUT` com a mesma base e o segundo levaria o 409 *"outra pessoa"* — `ref`, como o
  VER PDF da Etapa 81.
- **M3 (aplicado):** id que não é número → 404 (escrito em RN-290.02); `especificacoes_tecnicas` antigo em texto é trocado pelo objeto (RN-290.01).
- **M4 (registrado em "não cobre"):** o campo apagado não volta pela tela.
- **M5 (corrigido no Medido antes):** para itens de `os_itens` o passo do `descritivo_tecnico` nunca se aplica (a coluna não existe nesse
  item; `descritivo_original` não é lido) — a ordem real é produto → as salvas.
- **M6 (aplicado):** a tela decide pela origem dos itens (`origemItens`), não pelo `item.id` (o item da proposta também tem id).
- **M7 (registrado em "não cobre"):** a OS criada por quem só tem o Comercial fica sem itens próprios.
- **De passagem (achado ao escrever a tela, corrigido):** com o produto não achado (ou item sem código), as especificações gravadas no item
  sumiam ao reabrir — os dois ramos não mesclavam as salvas.

## O que esta etapa NÃO cobre

- **Um campo apagado não volta pela tela** (Fase 2 M4): a tela esconde a linha de valor vazio; gravado vazio, ele vale sobre o do produto ao
  reabrir e no PDF (que também pula o vazio). Não há como trazê-lo de volta pela tela (a linha some com o valor vazio).
- **Quem cria a OS só com o Comercial** (sem o Operacional) fica sem itens próprios — a criação dos itens (`POST /os-itens`) exige o
  Operacional — e cai no só leitura (Fase 2 M7). Não mudado aqui.
- Gravar especificações em OS cujos itens vêm só da proposta (**B1690**) — e a proposta continua sem mudar pela OS.
- O PDF já guardado: só muda ao **gerar de novo** (o mesmo da 280).
- A prova até o PDF é pela coluna que o PDF lê (o `gerar-pdf` precisa do Chromium e fica fora da suíte, como na 280).
- O `PUT /api/operacional/os-itens/:id` antigo continua como está (nenhuma tela o chama).
- OS concluída ou cancelada: a tela já deixava editar e continua deixando — não há regra de status para as especificações.

## Fase 5 — revisão adversarial (um revisor fresco, quatro lentes; 1 Important + 4 Minor, todos tratados; nenhum ruído) — `013db878`

1. **(Important, reproduzido pelo revisor com uma sonda Jest)** editar outro valor do mesmo item com o salvar em andamento: o fim do salvar
   copiava o item com `_editado: false` e a edição nova nunca ia (a tela mostrava, o banco e o PDF não). Agora o valor não abre para edição
   enquanto salva. A guarda dentro do `handleEditarEspecificacao` é segunda linha e **inalcançável** com a do clique (o campo aberto fecha ao
   clicar no botão — o `onBlur`): sabotá-la não derruba nada, e foi mantida.
2. **GERAR PDF** com alteração não salva dizia sucesso com o PDF sem ela → avisa e não gera (**B1692**, RN-290.14).
3. A camada de comunicação (`services/api.js`) repete uma vez depois de erro de rede; se a primeira gravou, a repetição com a base velha tomava
   o 409 *"outra pessoa"*. O servidor responde 200 sem gravar de novo quando o gravado já é o mandado (`jaGravado`).
4. Com `PROPOSTAS_PORTAO_DE_MODULO=desligado` a rota nova ficava só com o login. A escrita volta à régua antiga
   (`checkAnyModulePermission(['comercial','operacional'])`), como a lista de OS da 149. Na régua antiga, o usuário **sem grupo** passa (o
   Comercial por padrão, B63) — o teste usa um usuário com grupo sem Comercial nem Operacional.
5. Falha ao ler os itens da OS caía no "vêm da proposta" → frase própria, só consulta (RN-290.11).

Conferido sem achado: a base que a tela guarda é o texto que o `GET …/itens` devolve (`SELECT *`), e a da resposta encadeia; nenhum produto nem
item do banco local tem valor aninhado (o 400 "para sempre" é teórico); todo `os_itens` tem id; no calendário só o `onSelectEvent` abre o editor
com evento (agenda e "+N" também passam por ele); o `Atividades.js` continua abrindo a janela do lembrete pelo calendário e pelo cartão.

## Divergências do plano

- A tela ganhou um arquivo de teste próprio (`OSDetalhesForm.salvar.test.js`) em vez de crescer o `OSDetalhesForm.test.js` (do PDF, Etapa 81):
  os dois montam a tela com mocks diferentes de itens.
- Achado ao escrever a tela (não estava no plano): com o produto não achado (ou item sem código), as especificações gravadas no item sumiam ao
  reabrir — os dois ramos de fallback não mesclavam as salvas. Corrigido na T2 (cenário `[RN-290.07] produto nao achado`).
- RN-290.05 mudou na Fase 2 (a base vem da tela) e a RN-290.14 nasceu na Fase 5.

## Próxima tarefa detalhada

**Voltar à fila do almoxarifado: D (289) 1** — a parte automática do item com série e lote entra na conferência antes da baixa (~1h15, motor).
A descrição completa, com o defeito, o caminho provável, a prova e o que não reabrir, está na "Próxima tarefa detalhada" do plano da 289
(`docs/superpowers/plans/2026-12-01-almoxarifado-etapa289-sai-de-pelo-lote-na-prateleira-bloqueada.md`) e não mudou: esta etapa não tocou em
entrega nem em estoque. Estimar antes (skill `estimativa-de-tarefas`). Candidatos depois: **C571** (pede decisão), **D (287) 1**.

- **O que já está pronto e não reabre:** `services/osEspecificacoesDoItem.js` (validar, mesclar, a base e a repetição), a rota e o portão da
  escrita, a tela da OS (origem dos itens, salvar por item, a guarda do salvar, o aviso do PDF) e o filtro do calendário pela origem.
- **Se o Comercial voltar à pauta:** a **D (290)** 1 (o valor apagado não volta pela tela — a linha some com o valor vazio; caminho: manter a
  linha enquanto edita, ou um botão de restaurar o valor do produto) e a criação da OS por quem só tem o Comercial (os itens não são gravados —
  `POST /os-itens` exige o Operacional; a OS fica só para consulta).

## Verificação (depois de `013db878` e `8645d2e6`, cada suíte sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`, sobre `013db878`): **701/707 arquivos OK**. Os 6 que falharam: os 4 aceitos, de
  outro desenvolvedor (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`), e **2 desta
  etapa**: `osModeloContratoPortao` e `familiasListaOsPortao` enumeram as rotas montadas nos prefixos da OS e recusaram a rota nova não
  declarada — declarada nas duas (`8645d2e6`), rodados sozinhos depois: **9/9** e **10/10** (**divergência**: o plano não previu os
  inventários). `osEspecificacoesDoItem.api.test.js` **12/12** dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente (`--maxWorkers=2`): Jest **275/275 suítes, 3522/3522 testes**; `CI=true react-scripts build` saída 0.
- Controle positivo: servidor 14 sabotagens (10 da T1, 2 da base e do tipo da base, 2 da Fase 5), tela 10, calendário 2 — cada uma derrubou o
  cenário dela.

## Retro (4 números)

- **Rodadas de correção até verde:** 3 — a revisão do plano (base da tela e duplo clique, antes da tela), a revisão final (`013db878`) e os dois inventários de rotas da OS que a suíte completa pegou (`8645d2e6`).
- **Achados:** revisão do plano 7 reais (2 Important + 5 Minor), 0 ruído; revisão final 5 reais (1 Important reproduzido + 4 Minor), 0 ruído.
- **Paralelismo:** nenhum galho em paralelo (um executor; as duas revisões rodaram enquanto o teste e a documentação andavam). Sem retrabalho.
- **Defeito que escapou:** a preencher na etapa seguinte.
