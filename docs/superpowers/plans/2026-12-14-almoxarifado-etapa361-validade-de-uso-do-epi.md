# Almoxarifado — Etapa 361: validade de uso do EPI e alerta de troca

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 360. Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-14_lista-obrigatoria-e-epi.md`
> (`94d404ba`, item 2, 2h30). Feature 25 (entrega de EPI), item *"Validade de uso / data de troca / alerta de troca"*, aberto desde a 178.
> Letra B: **B1783** a **B1789** (`docs/almoxarifado-novidades-por-etapa.md`) e **B148** (`docs/compras-novidades-por-etapa.md`, o campo no
> cadastro). Execução sem subagentes (pedido desta etapa): as revisões das Fases 2 e 5 são minhas.

## Medição (Fase 0, 14/12/2026)

- **Onde o EPI é cadastrado:** é um material (`materiais_almoxarifado`) com uma das três marcas (`tipos_material.is_epi`, `tipo_material = 'epi'`,
  categoria `EPIs` — `epiService.ehEpiSql`). O CA (`ca_numero`, `ca_validade`) entra pelo **mesmo** handler de criar/editar material, nas duas
  portas: `POST/PUT /api/compras/materiais/cadastro[/:id]` (`portaCompras.escrita`) grava; `PUT /api/almoxarifado/materiais/:id` recusa para todos
  (`recusarCadastroNoAlmoxarifado`, 193) e o `POST /api/almoxarifado/materiais` só aceita o formato da sobra/remessa (`restringirCriacaoNoAlmoxarifado`,
  lista fechada — chave nova recusada com 403). **O EPI já é cadastrado pelo Compras**: nada a registrar como limite.
- **Tela:** `MaterialAlmoxarifadoForm.js` é o formulário das duas portas; os campos do CA aparecem só com `ehEpi`; a ficha "Ver" do Almoxarifado
  é o mesmo formulário com `rotas.somenteLeitura` (`<fieldset disabled>`). Molde de campo novo: o IPI (Etapa 323, `6f8b377e`): coluna por
  `safeAlter`, Zod, `MATERIAL_UPDATE_COLUMNS`, `createMaterial`, `CAMPOS_LIDOS` (servidor e cliente).
- **Entrega:** `epiService.registrarEntrega` monta o objeto `entrega` e o grava num `INSERT` só (tabela append-only, triggers); `camposDoRegistro`
  monta o que vai no HMAC. A lista de materiais da tela (`GET /almoxarifado/materiais`) é `SELECT m.*` — o campo novo chega sozinho.
- **Ficha:** `epiService.fichaDoColaborador` (`COLUNAS_LISTA` + evidência); o descritor do PDF e da tela é `montarFichaEpi` (`fichaEpiPdf.js`); o
  PDF tem colunas medidas (Etapa 185) — coluna nova na tabela mexeria na régua; as linhas da evidência (fonte 7) são o lugar barato.
- **Alertas:** a central (`GET /alertas/central`, `ver_alertas` = ADMINISTRADOR, ALMOXARIFE, GESTOR, COMPRAS) percorre o `ALERT_REGISTRY` inteiro
  (16 entradas); a varredura diária (`varrerAlertasRegistrados`) manda e-mail de cada entrada para `alertas_estoque_emails`. Não há alerta de CA
  vencendo para copiar (a entrega só recusa o CA vencido). Janelas: chaves `alerta_*_dias` semeadas no `schema.js` e listadas na tela de
  Configurações (lista fixa `CAMPOS`). **Exposição:** as entregas de EPI são de `entregar_epi` (ADMINISTRADOR, ALMOXARIFE) desde a 178/181; o
  GESTOR e o COMPRAS veem a central.

## Decisões

- **B1783** — o campo **Dias de uso do EPI** (`materiais_almoxarifado.epi_dias_uso`, inteiro de 1 a 3650 ou vazio) no cadastro do material, ao lado do
  CA, só para EPI, gravado pela porta do Compras; no Almoxarifado aparece na ficha de consulta, desabilitado. Recusa: *"Dias de uso do EPI deve ser
  um número inteiro entre 1 e 3650"*. **Descartado:** no tipo de material (todos os EPIs do tipo teriam o mesmo prazo — luva e capacete não têm).
- **B1784** — os dias são **gravados na entrega** (`entregas_epi_almoxarifado.dias_uso`, no `INSERT`) e a data de troca é calculada deles: mudar o
  cadastro depois não muda a ficha de quem já recebeu. Entram no HMAC **só quando preenchidos** (a chave não existe no registro das entregas
  sem dias) — as entregas antigas continuam verificando íntegras. **Descartado:** ler o cadastro de hoje (a ficha mudaria sozinha); pôr a chave
  sempre no HMAC (quebraria a verificação de todas as entregas antigas).
- **B1785** — **data de troca** = o dia de Brasília da entrega + os dias de uso (uma função só: `epiTroca.dataDeTroca`). **Vencida** quando a data
  de troca é anterior a hoje; no próprio dia é *"troca hoje"*.
- **B1786** — o **alerta** é a 17ª entrada da central, `EPI_TROCA_VENCENDO` (*"Troca de EPI"*), janela `alerta_epi_troca_dias` = **7** (palpite,
  muda pela tela de Configurações). Entra a entrega com dias de uso cuja troca é até hoje + 7, **só a mais recente** de cada colaborador e EPI
  (a troca registrada substitui a anterior) e só de colaborador **ativo** no cadastro (desligado ou excluído não troca). **Descartado:** alertar
  toda entrega (depois da troca a antiga ficaria alertando para sempre).
- **B1787** — **quem vê:** o cartão só aparece na central para quem tem `entregar_epi` (a entrada declara `acao`); **sem e-mail** na varredura
  diária — a lista de e-mails dos alertas não é filtrada por perfil, e o nome do colaborador com o EPI é o dado que a 181 tirou do histórico.
  **Reversível:** tirar o `email: false` da entrada. **Descartado:** mostrar o cartão a todos da central (GESTOR e COMPRAS leriam quem recebeu o quê).
- **B1788** — **devolução preparada:** o alerta só olha a entrega *ainda com o colaborador* — uma condição nomeada (`epiTroca.AINDA_COM_O_COLABORADOR_SQL`)
  que hoje é sempre verdadeira; a Etapa 362 a troca pela da devolução.
- **B1789** — **telas:** a ficha (tela) ganha a coluna *Troca em* só quando alguma entrega tem data de troca (com *(vencida)* quando passou); o PDF
  ganha, na entrega com dias, a linha *"Troca prevista em: dd/mm/aaaa (N dias de uso)"* no bloco da evidência — sem dias, a ficha e o PDF saem
  iguais aos de antes. A Nova entrega mostra *"· troca a cada N dias"* ao lado do CA quando o cadastro tem os dias.

## Regras (RN-361.xx)

- **RN-361.01** — `POST/PUT /api/compras/materiais/cadastro` gravam `epi_dias_uso` (inteiro 1..3650; vazio = ausente; `null` limpa); fora disso
  400 com a literal da B1783; o PUT preserva quando omitido; `campos_lidos` cobre o campo (409 de quem mudou por outro). O `POST
  /api/almoxarifado/materiais` com `epi_dias_uso` → 403 (formato da operação).
- **RN-361.02** — a entrega grava os `dias_uso` do cadastro no momento; sem dias no cadastro, `null`. Mudar o cadastro depois não muda a entrega.
- **RN-361.03** — o HMAC: entrega com dias leva `dias_uso` no registro (mexer nele → *registro alterado*); sem dias, o registro é o de antes (a chave
  não existe) e a verificação e a cadeia seguem íntegras.
- **RN-361.04** — a ficha devolve por entrega `dias_uso` e `data_troca` (AAAA-MM-DD do dia de Brasília da entrega + dias; `null` sem dias).
- **RN-361.05** — o alerta: entra a entrega mais recente de cada colaborador ativo e EPI, com dias, troca ≤ hoje + janela; vencida antes de hoje;
  fora: sem dias, troca além da janela, substituída por entrega posterior do mesmo EPI, colaborador inativo. Linha: colaborador, matrícula, EPI,
  entrega, data de troca, dias restantes (negativo = vencida).
- **RN-361.06** — a central mostra `EPI_TROCA_VENCENDO` só a quem tem `entregar_epi` (ADMINISTRADOR, ALMOXARIFE); COMPRAS e GESTOR não recebem a
  entrada; a varredura não enfileira e-mail dela.
- **RN-361.07** — telas: formulário (campo, só EPI, consulta desabilitada), ficha (coluna condicional), PDF (linha condicional), Nova entrega
  (texto), central (cartão), Configurações (janela).

## Contrato (congelado)

- Material: chave `epi_dias_uso` (number | null) no corpo do POST/PUT do Compras e nas leituras (`m.*`).
- `GET /api/almoxarifado/epi/ficha/:colaborador_id` → cada entrega ganha `dias_uso` (number | null) e `data_troca` (string AAAA-MM-DD | null).
- `GET /api/almoxarifado/alertas/central` → entrada `{ chave: 'EPI_TROCA_VENCENDO', titulo: 'Troca de EPI', dias, total, linhas }` (só com
  `entregar_epi`); linha: `entrega_id, numero, colaborador_id, colaborador_nome, matricula, material_codigo, material_nome, criado_em, dias_uso,
  data_troca, dias_restantes`.
- Configuração `alerta_epi_troca_dias` (semeada `7`).

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [ ] **T1** — servidor: `epiValidadeDeUso.api.test.js` (vermelho), coluna/Zod/merge/campos lidos, `epiTroca.js`, entrega, ficha, alerta, central e
  varredura; atualizar os testes que travam listas. Controle positivo.
- [ ] **T2** — telas: formulário, ficha, PDF, Nova entrega, central, Configurações, com Jest (vermelho antes). Controle positivo.
- [ ] **T3** — vizinhos e suítes inteiras.
- [ ] **T4** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).
