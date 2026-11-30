# Frota — Etapa 11: o km do cadastro não volta e a foto vencida abre (plano)

> **Numeração:** o pedido chamou esta etapa de "Etapa 10", contando pelo último arquivo de plano (Etapa 9). A **Etapa 10 da Frota já
> existe** (Voltar no topo, `79aad18f`, 2026-10-30; o plano dela saiu junto com a Etapa 192 do Compras, `38612745`). Esta é a **11**
> (B101).
>
> **Itens:** **C15** (salvar o cadastro do veículo regrava o km/horímetro do formulário) e **C17** (a foto de uma tela aberta há mais de
> 2 h não abre), da letra C de [`docs/frotas/novidades-por-etapa.md`](../../frotas/novidades-por-etapa.md). Estimativa:
> `docs/estimativas/2026-11/estimativa_2026-11-30_frota-km-do-cadastro-e-foto-vencida.{txt,md}` (`a0bb673c`, 2h30).
>
> **Status:** em execução.

## Fase 0 — medido (sonda com o harness `frotasTestApp`, 2026-11-30)

- **C15 reproduzido:** veículo com km 1.800; o gestor lê a lista (abre o cadastro); o motorista lança abastecimento com km 2.500
  (o veículo vai a 2.500 pelo `updateKmVeiculoSeMaior`); o gestor salva o cadastro mudando só a cor → **200 e o km volta a 1.800**.
  Causa: `frotasService.updateVeiculo` (`server/services/frotas/frotasService.js:320`) grava `km_atual`/`horimetro_atual` do corpo
  sempre que vêm não nulos, e a página genérica (`FrotasEntityPage.handleSave`) manda o formulário inteiro (o que leu ao abrir).
- **C17 reproduzido:** não há rota para pedir um endereço novo de uma foto (`GET /api/frotas/anexos/1/url` → 404 do Express). A URL
  assinada vale 2 a 2,5 h (`uploadsAssinadosCrm.js`, `PASTAS.frotasAnexos`; B56) e só é refeita quando a lista é relida. As miniaturas
  (`FotosFrota.js`: `MiniaturasFotos`, `ColunaFotos` — 1ª foto e "+N") são `<a href=url target=_blank>`: com a URL vencida o middleware
  responde 404 vazio → página em branco.

## Regras de negócio

### C15 — o cadastro só grava o km/horímetro que o gestor mexeu

Molde "o que o formulário leu" das Etapas 124–126 do almoxarifado (`campos_lidos`), com uma diferença: lá, campo mudado por outro com
o formulário aberto recusa **sempre** (409); aqui o km muda o dia todo pelo portal, então o campo **não mexido** apenas **não é gravado**
(o número do motorista fica) e só o **mexido** em cima de um número que mudou recusa.

Definições: `lido` = o valor que o formulário leu ao abrir a edição (`leituras_lidas.<campo>`); `enviado` = o do corpo; `gravado` = o do
banco na hora de salvar. Comparação **numérica** (`Number`; `null`/`''` = 0, como o `COALESCE(km_atual, 0)` do motor). Campos:
`km_atual` e `horimetro_atual`, cada um sozinho.

- **RN-F11.01 — sem `leituras_lidas`, o de hoje.** `PUT /veiculos/:id` sem a chave grava o corpo como antes (API antiga, testes antigos).
  Chave parcial: só o campo presente em `leituras_lidas` ganha a regra; o outro segue o de hoje.
- **RN-F11.02 — campo não mexido não é gravado.** `enviado == lido` (ou `enviado` nulo/vazio/ausente) → a coluna **não muda**: o número
  que o motorista lançou com o cadastro aberto fica. Cenário: km 1.800, gestor abre, motorista lança 2.500, gestor salva só a cor →
  **200**, cor gravada, **km 2.500**.
- **RN-F11.03 — campo mexido sobre o mesmo número grava** (inclusive para baixo: é como o gestor corrige o C16). `enviado != lido` e
  `gravado == lido` → grava `enviado`. Cenário: km 18.000 (errado), gestor abre e põe 1.800 → **200**, km 1.800.
- **RN-F11.04 — campo mexido sobre número que mudou recusa.** `enviado != lido`, `gravado != lido` e `enviado != gravado` → **409**
  `LEITURA_MUDOU`, **nada gravado** (nem os outros campos do cadastro). Cenário: km 1.800, gestor abre e digita 1.900, motorista lança
  2.500, gestor salva → 409 com a mensagem do km (2.500); o km fica 2.500 e a cor não muda.
- **RN-F11.05 — o mexido que já é o gravado passa.** `enviado == gravado` (≠ lido) → **200** (o gestor digitou o mesmo que o motorista).
- **RN-F11.06 — sem janela de corrida.** A conferência e a gravação vão **no mesmo `UPDATE`** (o campo não mexido é `km_atual = km_atual`;
  o mexido leva no `WHERE` "gravado = lido ou gravado = enviado"). Lançamento do motorista que cai entre a leitura do serviço e o
  `UPDATE` não é apagado: o `UPDATE` não casa (0 linhas), o serviço relê e responde o 409 da RN-F11.04. Prova: gancho de teste
  (`frotasService._ganchos.antesDoUpdateVeiculo`) que sobe o km pelo `updateKmVeiculoSeMaior` no meio.
- **RN-F11.07 — `leituras_lidas` torto → 400** `Leituras lidas inválidas`: não objeto (array, texto, número, `null`), ou valor que não é
  número nem nulo/vazio (`"abc"`). Chave desconhecida dentro do objeto é ignorada.
- **RN-F11.08 — não é autorização.** `leituras_lidas` só pode **deixar de gravar** ou **recusar**; com `lido == gravado` o resultado é o
  de hoje. Quem não pode salvar veículo (Consulta, Motorista) continua 403 antes de tudo.
- **RN-F11.09 — a tela.** Na edição de **Veículos**, o `PUT` leva `leituras_lidas: { km_atual, horimetro_atual }` com o que o formulário
  leu ao abrir (o valor da linha da lista). O `POST` (Novo Veículo) **não** leva. As outras entidades não levam. No 409
  `LEITURA_MUDOU`: o toast mostra a literal, a janela **fica aberta** com o que o gestor digitou, e o "lido" passa a ser o
  `leituras_atuais` da resposta — salvar de novo grava o número do gestor (ele conferiu).

### C17 — clicar na foto busca um endereço novo

- **RN-F11.10 — rota do endereço novo.** `GET /api/frotas/anexos/:id/url` → **200** `{ id, url }` com uma URL assinada nova (mesmo
  formato de `paraItem`). Quem vê a lista vê a foto: gestor e Consulta, qualquer foto; o Motorista, só as fotos dos lançamentos dele
  (`motorista_id` do vínculo). Fora disso — id torto (não só dígitos), foto inexistente, lançamento sumido, lançamento de outro motorista,
  motorista sem vínculo — **404** `Foto não encontrada` (404 e não 403: não confirma que a foto existe — a régua do middleware).
  Só `frotaAuth` (sem `requirePermission`): é a mesma porta das listas (`GET /checklists`, `/abastecimentos`, `/portal/meus-registros`).
- **RN-F11.11 — o clique.** Nas miniaturas de **Meus registros** e da janela de fotos do gestor (`MiniaturasFotos`) e na coluna **Fotos**
  das listas (`ColunaFotos`: a 1ª miniatura e o "+N"), o clique simples (sem Ctrl/Shift/meio) abre a aba na hora (`window.open('',
  '_blank')`, antes do pedido — o navegador bloquearia a aba aberta depois de esperar), pede o endereço novo e leva a aba para ele.
  O `href` continua a URL da lista (Ctrl+clique, botão do meio e "abrir em nova aba" seguem como hoje). Falhou: a aba aberta fecha e
  o toast mostra a mensagem do servidor (`Foto não encontrada` no 404) ou `Não foi possível abrir a foto. Confira a internet e tente de novo.`
  Aba bloqueada (`window.open` devolve `null`): pede o endereço e tenta `window.open(url, '_blank', 'noopener')`.
- **RN-F11.12 — a miniatura que não carregou.** A `<img>` que falha ao carregar (URL vencida antes de a miniatura aparecer — `loading=lazy`)
  pede o endereço novo **uma vez** e troca o `src`; falhou de novo, fica como está (sem laço de pedidos — C18).

## Contratos congelados

### `PUT /api/frotas/veiculos/:id` (muda)

Corpo: o de hoje + **`leituras_lidas`** opcional: `{ km_atual?: number|string|null, horimetro_atual?: number|string|null }`.

| Caso | Resposta |
|---|---|
| sem `leituras_lidas` | o de hoje |
| `leituras_lidas` não objeto, ou valor não numérico | **400** `{ error: "Leituras lidas inválidas" }` |
| RN-F11.04 no km | **409** `{ error: "O KM atual deste veículo mudou para <N> km enquanto o cadastro estava aberto. Confira o número e salve de novo.", code: "LEITURA_MUDOU", leituras_atuais: { km_atual, horimetro_atual } }` |
| RN-F11.04 só no horímetro | **409** `{ error: "O horímetro atual deste veículo mudou para <N> h enquanto o cadastro estava aberto. Confira o número e salve de novo.", code: "LEITURA_MUDOU", leituras_atuais: {...} }` |
| os dois | a mensagem do **km** (um toast só); `leituras_atuais` traz os dois |
| ok | **200** o veículo (o de hoje) |

`<N>` no formato brasileiro (`numeroBR` do portal: `2.500`, `1.234,5`). Ordem: 404 do veículo e 409 da placa (de hoje) antes; o 400 do
`leituras_lidas` antes de ler o veículo.

### `GET /api/frotas/anexos/:id/url` (novo)

`frotaAuth`. **200** `{ id: number, url: "/api/uploads/frotas-anexos/<arquivo>?exp=<n>&sig=<hex32>" }`; **404**
`{ error: "Foto não encontrada" }` (RN-F11.10). Registrada antes do `app.use('/api/uploads/frotas-anexos', …)` (não colide: prefixo
`/api/frotas/anexos`).

### Tela

- `frotasApi.urlNovaDaFoto(id)` → `api.get('/frotas/anexos/${id}/url')` → `data.url`.
- `FotosFrota.js`: `abrirFotoComEnderecoNovo(anexo, evento)` (o clique) e `MiniaturaFoto` (a `<img>` com a troca única do `src`).
- `FrotasEntityPage`: config `leiturasLidas: ['km_atual', 'horimetro_atual']` em `ENTITY_CONFIGS.veiculos`; a página guarda o lido num
  `useRef` ao abrir a edição e o manda no `PUT`; no 409 `LEITURA_MUDOU` troca o lido por `leituras_atuais`.

## Tasks (sort topológico)

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Servidor C15: `updateVeiculo` com `leituras_lidas` (RN-F11.01–08), teste `server/tests/api/frotasKmDoCadastroEFotoVencida.api.test.js` | tronco | — |
| T2 | Servidor C17: `GET /anexos/:id/url` (RN-F11.10), no mesmo arquivo de teste | galho (rota nova, não toca a T1) | — |
| T3 | Tela C15: `FrotasEntityPage` + config (RN-F11.09), `client/src/components/frotas/FrotasEtapa11.test.js` | galho (contrato congelado) | — |
| T4 | Tela C17: clique e miniatura (RN-F11.11–12), mesmo arquivo de teste | galho | — |
| T5 | Integração: (a) pela rota — gestor lê, motorista lança pelo **portal**, gestor salva (200 km do motorista); mexe → 409 → salva de novo → 200 com o do gestor; (b) foto: envia pelo portal, a URL da lista vencida (assinador com `Date.now` adiantado 3 h) dá 404 e a da rota nova abre os mesmos bytes | integração | — |

Executor: um só (as quatro tasks são pequenas; galhos sequenciais na mesma árvore, sem worktree).

## Fluxo até o último gesto (Fase 2, pergunta 4)

- C15: abrir edição → mexer ou não → Salvar → (409 → toast, janela aberta, lido novo) → Salvar → 200 → `loadRows` → a lista mostra o
  gravado. Depois: o portal lê o `km_atual` (`/portal/inicio`) — o número do motorista continua o "último registrado" (o C15 dizia que o
  portal passava a perguntar menos). Excluir/criar veículo não mudam.
- C17: lista aberta há 3 h → clique → aba nova com a foto. Remover foto (Etapa 7) não muda. Lista relida assina de novo (o de hoje).

## Decisões (letra B)

- **B101** — esta etapa é a **11** (a 10 já existia). Descartado: renumerar a Etapa 10.
- **B102** — C15: campo **não mexido não é gravado**; mexido sobre número mudado → 409. Descartados: (a) 409 sempre que o km mudou com o
  cadastro aberto (o molde do almoxarifado) — o km muda o dia todo pelo portal, o gestor levaria 409 ao trocar a cor; (b) o cadastro
  nunca gravar km menor (`MAX`) — impediria o gestor de corrigir o C16; (c) tirar o km do formulário — o gestor precisa corrigir.
  Reversível: a regra mora no `updateVeiculo` e só vale com `leituras_lidas`.
- **B103** — C17: o clique **sempre** pede o endereço novo (uma requisição por clique), sem olhar o `exp` da URL. Descartado: só pedir
  quando o `exp` já passou — o relógio do celular pode estar errado em relação ao do servidor. Custo: um pedido a mais por clique (C18).
- **B104** — a rota responde 404 (não 403) para foto de outro motorista. Descartado: 403 — confirmaria que a foto existe.

## Fora desta etapa

O km do gestor recusar texto (item 10 do andamento de 30/11); a pergunta do km menor nas telas do gestor (B36); o C16 em si (o
sistema perguntar por número muito maior).
