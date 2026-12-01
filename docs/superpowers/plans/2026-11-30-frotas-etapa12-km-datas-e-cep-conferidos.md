# Frota — Etapa 12: km, datas dos relatórios e CEP conferidos (plano)

> **Itens:** **E11** (o km das telas do gestor aceita texto torto), **E15** (período dos relatórios fora do formato ou invertido) e
> **C28** (o CEP da empresa aparece como foi digitado na linha da origem), de
> [`docs/frotas/novidades-por-etapa.md`](../../frotas/novidades-por-etapa.md). Item 10 do andamento de 30/11. Estimativa:
> `docs/estimativas/2026-11/estimativa_2026-11-30_frota-km-datas-e-cep-conferidos.{txt,md}` (`25ca98f1`, 2h).
>
> **Status:** em execução.

## Fase 0 — medido (sonda com o harness `frotasTestApp`, 2026-11-30)

Cruzado com o que a spec já tinha medido (E11: Etapa 3, Fase 5 — `"130,5"` → 201 com km nulo; E15: Etapa 4 — datas invertidas → vazio):
as duas medidas continuam verdadeiras, e a sonda achou **mais** do que a E11 dizia (ela citava só abastecimento e viagem):

| Gesto (gestor, chamada direta) | Hoje |
|---|---|
| `POST /veiculos` `km_atual: 'abc'` | 201, km **0** |
| `PUT /veiculos/:id` `km_atual: 'abc'` | 200, km do veículo vira **NULL** (apaga a leitura) |
| `POST /abastecimentos` `km_abastecimento: '130,5'` | 201, km nulo |
| `POST /viagens` `km_saida: 'abc'` | 201, km nulo |
| `PUT /viagens/:id` `km_saida: ''` | 200, km **0** |
| `POST /manutencoes` `km_manutencao: 'abc'`, `proxima_revisao_km: '-5'` | 201, nulo e **-5** |
| `POST /checklists` `km: 'abc'` | 201, km nulo |
| `GET /relatorios/custos-por-veiculo`, `/relatorios/consumo`, `/exportar.xlsx` com `data_inicio=2026-11-30&data_fim=2026-11-01`, `data_inicio=outubro`, `data_inicio=2026-02-30` | 200 (tabela vazia ou inteira, sem aviso) |

C28: `enderecoDaOrigem` (`server/services/frotas/frotasService.js`) formata o CEP com 8 dígitos e, fora disso, devolve o texto cru
(`CEP 123`). O campo **CEP** de Configurações → Empresa (`client/src/components/Configuracoes.js`) é texto livre e a tela **salva a cada
tecla** (`handleChange` → `PUT /api/configuracoes/:chave`, rota genérica do núcleo).

A tela do gestor (`FrotasEntityPage`) usa `type="number"` nos campos de km e troca `''` por `null` antes de mandar: o texto torto só chega
por chamada direta. A régua de km do portal (`portalService.lerKm`: texto só com dígitos e ponto decimal, número finito ≥ 0) e a do
horímetro do gestor (`numeroOpcional` → `Horímetro inválido`) já existem.

## Regras de negócio

### E11 — o km do gestor recusa o que não é número

- **RN-F12.01 — a régua.** Um km do gestor vale se for número finito ≥ 0, ou texto só com dígitos e ponto decimal (`"1800"`, `"130.5"`,
  com espaços nas pontas). Ausente, `null` ou `''` = **não informado**. Qualquer outra coisa (`"130,5"`, `"abc"`, `"1e3"`, `"0x10"`,
  negativo, `true`, objeto, lista) → **400** `KM inválido`, **nada gravado**. É a régua do portal e do horímetro do gestor.
- **RN-F12.02 — os campos.** Veículo (`km_atual`; e `horimetro_atual`, que no cadastro ainda não tinha régua — torto → `Horímetro
  inválido`), abastecimento (`km_abastecimento`), viagem (`km_saida`, `km_retorno`, `km_rodado`), registro do gestor (`km` de
  `POST /checklists`) e manutenção (`km_manutencao`, `proxima_revisao_km`). POST e PUT.
- **RN-F12.03 — no PUT, o número igual ao gravado passa sem conferência.** O formulário manda de volta o que leu; um número gravado
  antes desta regra (ex.: `-5` na próxima revisão) não trava a edição do resto. Igual = `Number(enviado) === Number(gravado)` com
  gravado não nulo.
- **RN-F12.04 — o não informado segue o de hoje, menos o 0 inventado.** POST: não informado = vazio (no veículo, 0, como hoje). PUT da
  viagem e da manutenção: não informado **mantém** o gravado (antes `''` gravava **0** — o `Number('')`); PUT do abastecimento: `null`/`''`
  apaga e ausente mantém (o de hoje); PUT do veículo: vazio mantém (o de hoje, Etapa 11).

Ordem: o 400 do km vem **depois** do 404 do registro (o PUT precisa do gravado para a RN-F12.03) e **antes** de qualquer gravação; no POST,
depois dos obrigatórios de sempre (`Veículo, litros e data são obrigatórios` etc.).

### E15 — o período dos relatórios

- **RN-F12.05 — formato.** `data_inicio` e `data_fim` (query) são opcionais; ausente ou `''` = sem limite. Presente, tem de ser uma data
  de calendário que existe, no formato `AAAA-MM-DD` (aceita hora depois — `2026-11-01T10:00` —, como o `slice(0, 10)` de hoje). Fora
  disso (`outubro`, `2026-02-30`, `01/11/2026`, lista) → **400** `Data inicial inválida. Use o formato AAAA-MM-DD.` ou
  `Data final inválida. Use o formato AAAA-MM-DD.` (a inicial primeiro).
- **RN-F12.06 — invertido.** As duas presentes e o dia inicial depois do final → **400**
  `A data inicial (30/11/2026) é depois da data final (01/11/2026). Corrija o período.` (datas em DD/MM/AAAA). O mesmo dia nas duas vale.
- **RN-F12.07 — onde.** `GET /api/frotas/relatorios/custos-por-veiculo`, `GET /api/frotas/relatorios/consumo` e
  `GET /api/frotas/exportar.xlsx` (no serviço: `relatorioCustosPorVeiculo`, `relatorioConsumo`, `exportarPlanilha`). A autorização vem
  antes (Motorista continua 403).
- **RN-F12.08 — a tela.** Em **Relatórios**, com as duas datas preenchidas e a inicial depois da final: aparece, logo abaixo da barra, o
  aviso `A data inicial (30/11/2026) é depois da data final (01/11/2026). Corrija o período.` (o mesmo texto do servidor); a tela **não
  pede** os relatórios (as tabelas e a linha "Período: …" continuam as do último período aplicado); **Exportar planilha** mostra o mesmo
  texto em aviso vermelho e não baixa. Corrigiu uma das datas: o aviso some e as tabelas recarregam (o de hoje). O aviso some na
  impressão (fica na barra que já some).

### C28 — o CEP da empresa

- **RN-F12.09 — a linha da origem.** `enderecoDaOrigem`: CEP com exatamente 8 dígitos (com ou sem traço) sai `CEP 00000-000`; qualquer
  outro valor **sai da linha** (antes saía cru). O resto da linha não muda.
- **RN-F12.10 — o campo em Configurações → Empresa.** O **CEP** guarda só números, até 8, e se formata enquanto se digita (`09844`,
  `09844-1`, `09844-100`); colar `CEP: 09844100` vira `09844-100`. Ao abrir a tela, um CEP gravado com 8 dígitos aparece formatado; outro
  valor aparece como está. Com 1 a 7 dígitos (ou um valor antigo que não tem 8), aparece embaixo do campo
  `CEP incompleto: digite os 8 números.`. A tela continua salvando a cada tecla; o servidor do núcleo **não** passa a recusar (recusaria o
  CEP pela metade enquanto se digita).

## Contratos congelados

| Rota | Caso | Resposta |
|---|---|---|
| `POST/PUT /api/frotas/veiculos`, `/abastecimentos`, `/viagens`, `/manutencoes`; `POST /checklists` | km torto (RN-F12.01/02) | **400** `{ error: "KM inválido" }` |
| `POST/PUT /api/frotas/veiculos` | `horimetro_atual` torto | **400** `{ error: "Horímetro inválido" }` |
| `GET /relatorios/custos-por-veiculo`, `/relatorios/consumo`, `/exportar.xlsx` | data torta | **400** `{ error: "Data inicial inválida. Use o formato AAAA-MM-DD." }` / `"Data final inválida. Use o formato AAAA-MM-DD."` |
| idem | invertido | **400** `{ error: "A data inicial (DD/MM/AAAA) é depois da data final (DD/MM/AAAA). Corrija o período." }` |
| `GET /api/frotas/meta` e `GET /portal/inicio` | CEP da empresa sem 8 dígitos | `origemEndereco` / `origem.endereco` sem o pedaço `CEP …` |

Serviço: `frotasService.lerKmDoGestor(v)`, `frotasService.lerPeriodo({ data_inicio, data_fim })` → `{ data_inicio, data_fim }` normalizados
para `AAAA-MM-DD` ou `null`. Tela: `utils/cnpj.js` ganha `mascararCEPDigitando(valor)`.

## Tasks (sort topológico)

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Servidor E11 (RN-F12.01–04) — `server/tests/api/frotasKmDatasECep.api.test.js` | tronco | — |
| T2 | Servidor E15 (RN-F12.05–07) — mesmo arquivo | galho (não toca a T1) | — |
| T3 | Servidor C28 (RN-F12.09) — mesmo arquivo, com a tabela `configuracoes` criada no teste | galho | — |
| T4 | Tela E15 (RN-F12.08) — `client/src/components/frotas/FrotasEtapa12.test.js` | galho (contrato congelado) | — |
| T5 | Tela C28 (RN-F12.10) — `client/src/components/Configuracoes.cep.test.js` | galho | — |
| T6 | Integração: (a) pela rota, o gestor abre a viagem gravada com km, troca só o destino e salva → 200 com o km intacto; manda `"130,5"` → 400 e o km do veículo não muda; (b) relatório invertido 400 e o mesmo período corrigido 200 com a linha; (c) CEP `123` gravado em `configuracoes` → `/meta` sem CEP, `09844100` → `CEP 09844-100` | integração | — |

Executor: um só (tasks pequenas, sequenciais na mesma árvore).

## Fase 2 (revisão do plano, feita pelo próprio executor — passada única)

As quatro perguntas:

1. **Contratos e mensagens:** cada recusa tem literal; a ordem 404 → 400 está escrita. Acrescentado: lista (`?data_inicio=a&data_inicio=b`)
   é data torta; `''` é sem limite (o `|| null` da rota da planilha).
2. **RN × spec:** a E11 citava só abastecimento e viagem; a sonda achou veículo, manutenção e registro — entram (RN-F12.02), e o
   `horimetro_atual` do cadastro, que não tinha régua.
3. **Galhos:** T2/T3 não dependem da T1 (funções diferentes); T4/T5 só da mensagem congelada.
4. **Até o último gesto:**
   - E11: abrir a edição de um registro com número gravado antes da régua (negativo) → mudar outro campo → salvar. Sem a RN-F12.03 isso
     viraria 400 num campo que o gestor nem mexeu — **achado, tratado pela RN-F12.03**. Depois do 200: a lista relê; o `MAX` do km do
     veículo recebe o número já conferido (antes recebia o cru, e `updateKmVeiculoSeMaior` ignorava NaN).
   - E15: digitar a inicial depois da final → aviso → **Exportar** (que usa o período digitado, não o aplicado) → sem a guarda na tela
     baixaria pedindo ao servidor e mostraria o 400; com a guarda, aviso antes. **Imprimir** imprime o último aplicado com a linha dele
     (coerente). Corrigir → carrega.
   - C28: digitar CEP → salva a cada tecla (formatado) → Frota lê na hora (`/meta`, `/portal/inicio`). O pedido de compra (Compras,
     `opcoesPedido`) também lê `empresa_cep` cru: com a máscara, o que se digitar daqui em diante já sai formatado; o valor antigo fica
     até alguém editar (declarado, não mexido — fora do Frota).

## Decisões (letra B)

- **B105** — E11 cobre **todos** os km do gestor (veículo, abastecimento, viagem, registro, manutenção), não só os dois que a E11 citava.
  Descartado: só abastecimento e viagem (o cadastro do veículo **apagava** o km com texto torto — pior que os dois citados).
- **B106** — E11: `"130,5"` (vírgula) é **recusado**, não lido como 130,5. Descartado: aceitar vírgula — a régua do portal e do horímetro
  recusa, e `"1.800,5"` x `"1,800.5"` seria ambíguo; a tela manda número. Reversível: a régua mora numa função só.
- **B107** — E15: data torta e período invertido viram **400** (não "período ignorado"). Descartado: ignorar a data torta e devolver
  tudo — o relatório sairia com o total de tudo e o texto "Período: …" mentiria.
- **B108** — C28: CEP sem 8 dígitos **sai** da linha da origem (não aparece cru). Descartado: recusar no servidor de Configurações — a
  tela salva a cada tecla e recusaria o CEP pela metade; e mostrar cru (o de hoje). Na tela, máscara + aviso.

## Fora desta etapa

C29 (o Status do cadastro); o CEP cru no pedido de compra (Compras); a pergunta do km menor nas telas do gestor (B36).
