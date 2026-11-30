# Frota — Etapa 11: o km do cadastro não volta e a foto vencida abre (plano)

> **Numeração:** o pedido chamou esta etapa de "Etapa 10", contando pelo último arquivo de plano (Etapa 9). A **Etapa 10 da Frota já
> existe** (Voltar no topo, `79aad18f`, 2026-10-30; o plano dela saiu junto com a Etapa 192 do Compras, `38612745`). Esta é a **11**
> (B101).
>
> **Itens:** **C15** (salvar o cadastro do veículo regrava o km/horímetro do formulário) e **C17** (a foto de uma tela aberta há mais de
> 2 h não abre), da letra C de [`docs/frotas/novidades-por-etapa.md`](../../frotas/novidades-por-etapa.md). Estimativa:
> `docs/estimativas/2026-11/estimativa_2026-11-30_frota-km-do-cadastro-e-foto-vencida.{txt,md}` (`a0bb673c`, 2h30).
>
> **Status:** **entregue** em 2026-11-30 (`020e199c` servidor, `51032062` tela, `6210ba7d` Fase 5, mais o fechamento).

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
| T1 | Servidor C15: `updateVeiculo` com `leituras_lidas` (RN-F11.01–08), teste `server/tests/api/frotasKmDoCadastroEFotoVencida.api.test.js` | tronco | feita, `020e199c` |
| T2 | Servidor C17: `GET /anexos/:id/url` (RN-F11.10), no mesmo arquivo de teste | galho (rota nova, não toca a T1) | feita, `020e199c` |
| T3 | Tela C15: `FrotasEntityPage` + config (RN-F11.09), `client/src/components/frotas/FrotasEtapa11.test.js` | galho (contrato congelado) | feita, `51032062` |
| T4 | Tela C17: clique e miniatura (RN-F11.11–12), mesmo arquivo de teste | galho | feita, `51032062` |
| T5 | Integração: (a) pela rota — gestor lê, motorista lança pelo **portal**, gestor salva (200 km do motorista); mexe → 409 → salva de novo → 200 com o do gestor; (b) foto: envia pelo portal, a URL da lista vencida (assinador com `Date.now` adiantado 3 h) dá 404 e a da rota nova abre os mesmos bytes | integração | feita, `020e199c` (no arquivo do servidor) |

Executor: um só (as quatro tasks são pequenas; galhos sequenciais na mesma árvore, sem worktree).

## Ajustes da Fase 2 (revisor fresco, 2026-11-30)

Sem trava; três Importantes e cinco Menores, todos tratados antes ou durante a execução:

- **F2-1 (Importante)** — km NULL legado no banco com lido 0: `WHERE km_atual = 0` não casaria. **Feito:** o `WHERE` usa
  `COALESCE(coluna, 0) IN (lido, enviado)`; 0 linhas no `UPDATE` → relê e responde o 409 com o número de agora (decide uma vez, sem
  tentar de novo).
- **F2-2 (Importante)** — `urlNovaDaFoto` devolve a URL crua; com a base da API absoluta a aba abriria na origem do front. **Feito:** o
  clique e a miniatura passam a URL por `urlDaFoto` (`resolverUrlAssinada`).
- **F2-3 (Importante)** — **o 409 abriria um segundo C15**: trocando os **dois** lidos por `leituras_atuais`, o horímetro velho que
  continuava no formulário contaria como "mexido" na segunda gravação e desceria a leitura. **Feito (divergência da RN-F11.09):** o campo
  **não mexido** passa a mostrar o número de agora (formulário e lido); só o mexido fica como digitado.
- **F2-4 (Menor)** — "vazio = 0" contra "vazio = não mexido": a RN-F11.02 vem **antes** da comparação (vazio nunca grava).
- **F2-5 (Menor)** — `leituras_lidas.km_atual = "1.800"` vira 1,8 (a mesma régua de dígitos do `numeroOpcional`). A tela manda o número
  da linha; não mexido. Texto torto no **enviado** continua o de hoje (fora: item 10 do andamento).
- **F2-6 (Menor)** — o `Date.now` adiantado no T5(b) só afeta o assinador (o harness não tem JWT nem limitador).
- **F2-7 (Menor)** — `window.open('', '_blank')` deixa o `opener`: **feito**, `aba.opener = null`. Aba bloqueada: `window.open(url,
  '_blank', 'noopener')` sempre devolve `null`, a falha fica invisível — aceito.
- **F2-8 (Menor)** — a RN-F11.12 custa até 3 pedidos por miniatura vencida (a imagem, o endereço novo, a imagem de novo): citado no C18.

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

## Fase 5 (revisão adversarial, dois revisores frescos em paralelo, 2026-11-30)

- **C15 (correção das RN, tela, força dos testes):** nada refutado. Sondas executadas: decimais (1800.5, 10.25), km NULL legado (vazio →
  200, banco vazio; lido vazio + 500 → grava 500), veículo apagado no meio pelo gancho → 404 (não 500), outras rotas que gravam km (todas
  pelo `MAX`). **Achado Menor fora do escopo, reproduzido:** o **Status** tem o mesmo defeito (manutenção em andamento com o cadastro
  aberto → salvar a cor volta a `ativo`) — registrado como **C29**, não mexido.
- **C17 (autorização, tela, força dos testes):** nada Importante. Escopo igual ao das listas (motorista inativo 404, perfil fora da
  lista vê só a dele), nenhuma rota anterior captura a nova, ids estranhos → 404 ou 400 do Express (nunca 500). **Dois Menores, ambos
  corrigidos em `6210ba7d`:** (1) aba bloqueada nas duas tentativas → o clique não fazia nada e não avisava; agora avisa
  *"O navegador bloqueou a nova aba. Permita abrir janelas deste site e tente de novo."*; (2) faltava teste com base da API absoluta
  (tirar o `urlDaFoto` passava verde) — cenário novo, controle positivo vermelho.

## Fechamento

- **Verificação final** (2026-11-30, depois de `6210ba7d`, `test:api` sozinho): `test:api` **693/697 arquivos OK** — as 4 falhas são as aceitas, de outra frente (`propostaBilingueTemplate`, `propostaPdfExigeLogin`, `listasNotificacoesPortao`, `propostaModeloPortao`); `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **267 suítes, 3480/3480**; `build` com `CI=true` **"Compiled successfully."**. Etapa: servidor `frotasKmDoCadastroEFotoVencida` **19/19**; tela `FrotasEtapa11` **11/11**; os 29 arquivos de Frota do servidor saem com 0.
- **Divergências do plano:** RN-F11.09 (no 409 o não mexido mostra o número de agora — F2-3); a aba bloqueada avisa (Fase 5, mensagem
  nova *"O navegador bloqueou a nova aba. Permita abrir janelas deste site e tente de novo."*); o número da etapa (11, não 10 — B101).

### Retro (4 números)

- **Rodadas de correção até verde:** 1 (Fase 5, tela).
- **Achados da revisão:** Fase 2 — 8 (3 Importantes, 5 Menores), todos aceitos; Fase 5 — 3 reais (Menores: 2 corrigidos, 1 fora do
  escopo registrado como C29), 0 ruído.
- **Paralelismo:** 0 galhos em paralelo (um executor, tasks pequenas); 2 revisores da Fase 5 em paralelo.
- **Defeito que escapou:** — (preencher na próxima etapa). Da etapa anterior (10): nenhum conhecido.

### Próxima tarefa detalhada

O módulo continua **pronto para uso** (B72). Por ordem:

1. **C29 — o Status do cadastro pelo mesmo caminho do km** (pequena, ~45 min): acrescentar `status` às leituras do formulário
   (`ENTITY_CONFIGS.veiculos.leiturasLidas` na tela; no servidor, `LEITURAS_DO_CADASTRO` em `server/services/frotas/frotasService.js` hoje
   compara **número** — o Status é texto, então precisa de comparação própria, sem o `COALESCE(…, 0)`). Ponto de atenção: o Status é
   escolhido de propósito pelo gestor (pôr em manutenção, inativar); a regra "não mexido não grava / mexido sobre o que mudou recusa" serve
   igual. Contrato: o mesmo 409 `LEITURA_MUDOU`, mensagem própria (*"O status deste veículo mudou para … enquanto o cadastro estava
   aberto. Confira e salve de novo."* — a congelar no plano).
2. **Item 10 do andamento de 30/11 (Frota: km, datas dos relatórios e CEP conferidos, 2h):** o km das telas do gestor recusar texto
   (E11; `numeroOpcional` já existe para o horímetro), data de início depois da de fim nos relatórios (E15), CEP da empresa (C28).
3. **Depende do André:** os 4 veículos; a seção 3 do formulário; o consumo da máquina (D12); a tela "Novo Checklist" (C5).
4. **Antes de apresentar:** o roteiro da Etapa 11 no guia (`docs/frotas/README.md`), clicado (E29).
