# Etapa 357 (Frota) — o km menor pergunta nas telas do gestor e o consumo esperado da maquina

> Estimativa: itens 5 e 6 de `docs/estimativas/2026-12/estimativa_2026-12-14_frota-revisao-km-consumo-menu.md` (3h, informada em 14/12).
> Fontes: B36/D10 e D12 (`docs/frotas/novidades-por-etapa.md`). Ponto de partida: a "proxima tarefa detalhada" da Etapa 356
> (`2026-12-14-frotas-etapa356-revisao-vigente-consumo-e-menu.md`).

## Medido antes (Fase 0)

- **B36/D10.** A pergunta do portal: `portalService.conferirMenorQueAtual(veiculo, medicao, leitura, confirmar)` — 409 `KM_MENOR_QUE_ATUAL`
  *"KM menor que o atual do veículo (1.800 km). Confira o hodômetro antes de salvar."* / `HORIMETRO_MENOR_QUE_ATUAL` *"Horímetro menor que o
  atual do veículo (125 h). Confira o painel antes de salvar."*; `confirmar_km_menor: true` (so o booleano) grava. O portal chama
  `frotasService.createAbastecimento` **depois** da pergunta dele — a pergunta do gestor nao pode ser incondicional no servico. As rotas do
  gestor sao as do `crudRoutes` (`createFn(db, req.user, req.body)`). Leituras de cada tela do gestor: Abastecimentos (`km_abastecimento`,
  `horimetro_abastecimento`), Viagens (`km_saida`, `km_retorno`, `horimetro_saida`, `horimetro_retorno`), Manutencoes (`km_manutencao`;
  `proxima_revisao_km` e futuro, nao conta). Veiculos e a propria fonte do km (o cadastro tem a regra da Etapa 11). A tela antiga do checklist
  saiu na 356. Dois testes antigos fixam o contrario: `frotasKmHorimetro` RN-F3.13 ("o gestor lanca km menor sem 409") e B37 ("o motorista
  pela rota do gestor nao passa pela regua").
- **D12.** O alerta *Consumo baixo* (`getAlertas`) compara a media de km/L de 60 dias com `consumo_medio_esperado` (70%); so carro. O L/h e
  calculado na leitura (`comLitrosPorHora`, nada gravado). O cadastro do veiculo nao tem "consumo esperado em L/h". O PUT do veiculo grava
  `consumo_medio_esperado` com `data.x != null ? Number : current` — apagar o campo manteria o numero (o campo novo nao herda isso).

## Regras de negocio

- **RN-357.01** — ao **criar** pela tela do gestor (Abastecimentos, Viagens, Manutencoes), leitura menor que a atual do veiculo → 409 com o
  mesmo `code` e a mesma frase do portal; nada gravado. Cada leitura contra a dela: km contra `km_atual`, horimetro contra `horimetro_atual`
  (o km primeiro). Na viagem, a leitura que conta e a ultima (retorno, se veio; senao saida) — a de km e a de horimetro.
- **RN-357.02** — o mesmo corpo com `confirmar_km_menor: true` grava (lancamento atrasado). So o booleano `true` confirma.
- **RN-357.03** — **editar** (PUT) nao pergunta: corrigir uma linha antiga sempre teria leitura menor que a atual.
- **RN-357.04** — a pergunta vale para quem chamar a rota do gestor (o motorista tambem; B37 muda). O portal continua com a dele (uma vez so).
- **RN-357.05** — as recusas duras vem antes da pergunta (km torto 400, litros 400, retorno menor que a saida 400, viagem unica 409): quem
  confirma nao leva um 400 depois.
- **RN-357.06** — tela: no formulario **novo**, o 409 desses dois `code` mostra a frase e o botao **Confirmar mesmo assim** (reenvia com
  `confirmar_km_menor: true`); mexer no formulario tira o aviso; no editar, nunca aparece.
- **RN-357.07** — o cadastro do veiculo ganha **Consumo esperado (L/h, máquina)**, opcional: vazio grava nulo (e apaga no editar); numero
  maior que zero grava; outra coisa → 400 *"Consumo esperado (L/h) inválido"*.
- **RN-357.08** — alerta *Consumo baixo* da maquina: cada abastecimento dos ultimos 60 dias de veiculo ativo com L/h calculado e
  consumo esperado preenchido, com L/h **menor que 50%** do esperado (`consumoMaquinaAbaixoDoEsperado`, uma funcao so, limiar
  `LIMIAR_CONSUMO_MAQUINA = 0.5`) → alerta medio *"Consumo baixo — placa"*, *"Abastecimento de DD/MM/AAAA: X L/h (esperado Y L/h)"*. Sem o
  esperado, nenhum alerta.

## Contratos

- `POST /api/frotas/abastecimentos|viagens|manutencoes`: + `confirmar_km_menor` (booleano). 409 `{ error, code }`, `code` em
  `KM_MENOR_QUE_ATUAL`/`HORIMETRO_MENOR_QUE_ATUAL`, frases literais acima (numero em pt-BR, ate 6 casas). PUT inalterado.
- `frotasService.create{Abastecimento,Viagem,Manutencao}(db, user, data, opcoes)` — `opcoes.perguntarLeituraMenor` so pelas rotas
  (`crudRoutes` `opts.createOpcoes`); chamadas internas (portal, testes) seguem sem.
- `frotasService.conferirMenorQueAtual` passa a morar no `frotasService` (o portal usa a mesma, sem copia da frase).
- Veiculo: `consumo_lh_esperado` (REAL, `safeAlter`) no POST/PUT/GET. Alerta: `{ tipo: 'consumo', severidade: 'medio', titulo, descricao,
  data, referencia_id: veiculo_id, veiculo_id, abastecimento_id }`.

## Tasks (tronco, em ordem; execucao inline)

- [ ] **T1 — B36 servidor.** Mover a pergunta; `opcoes` nos tres `create*`; `crudRoutes`. Testes `frotasEtapa357.api.test.js` (RN-357.01..05) e os
  dois antigos invertidos (RN-F3.13, B37) com o motivo.
- [ ] **T2 — B36 tela.** `FrotasEntityPage`: aviso + **Confirmar mesmo assim** so no novo. Teste de tela.
- [ ] **T3 — D12 servidor.** Coluna, cadastro, alerta, funcao do limiar. Testes no mesmo arquivo da T1.
- [ ] **T4 — D12 tela.** Campo no cadastro. Teste de tela.
- [ ] **T5 — integracao.** Pela rota: cadastrar a maquina com o esperado → abastecimento do portal e do gestor (com a pergunta) → o alerta
  aparece no painel; apagar o esperado pelo PUT → some.
- [ ] **T6 — fechamento e verificacao final das duas etapas.**
