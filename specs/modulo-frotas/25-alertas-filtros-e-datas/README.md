# 25 — Viagem que não voltou, filtros, datas, todos os alertas e consumo alto

> Status: 🟢 entregue na **Etapa 376** (2026-12-21). Plano:
> [`2026-12-21-frotas-etapa376-alertas-filtros-datas.md`](../../../docs/superpowers/plans/2026-12-21-frotas-etapa376-alertas-filtros-datas.md).
> Decisões **B1856** a **B1861** em [`docs/almoxarifado-novidades-por-etapa.md`](../../../docs/almoxarifado-novidades-por-etapa.md).
> **Etapa 378** (2026-12-21): o mesmo filtro no Checklist Diário e em Multas, e a planilha de um veículo só (RN-378.01 a 03, decisões **B1883** a **B1885**).

## Regras

- [x] **RN-376.01** — viagem `em_andamento` há **mais** de 24 h (`HORAS_VIAGEM_SEM_RETORNO`, relógio de Brasília) gera o alerta `viagem`, gravidade
  alta, com veículo, motorista, desde quando, condutor e destino. Saída só com o dia conta do fim do dia; sem saída (ou com data impossível), do
  lançamento. `b6243887`
- [x] **RN-376.02** — veículo excluído só alerta se a viagem ainda prende um motorista. **Ver viagem** abre
  `/frota/viagens?veiculo_id=…&status=em_andamento` (há no máximo uma em andamento por veículo). Concluir, editar ou excluir a viagem e o Retorno do
  portal limpam o cache do painel. `b6243887`, `38455801`
- [x] **RN-376.03** — Abastecimentos, Viagens e Manutenções filtram por veículo e período **no servidor**, sobre a lista inteira, com os dois dias das
  pontas. Data torta ou período invertido → 400 com a frase dos Relatórios. O escopo do motorista continua valendo. `b6243887`, `38455801`
- [x] **RN-376.04** — a viagem sem saída entra no período pelo dia do lançamento, na lista e na planilha (`diaDaViagemSql`). `b6243887`
- [x] **RN-376.05** — datas em `dd/mm/aaaa` nas listas, no painel e na frase do alerta de CNH; a saída da viagem mostra a hora. A ordem e a planilha
  não mudam. `b6243887`, `38455801`
- [x] **RN-376.06** — o painel recebe todos os alertas, críticos primeiro; a tela abre com 15 e o botão **Ver todos (N)**. `b6243887`, `38455801`
- [x] **RN-376.07** — consumo alto da máquina: L/h de um abastecimento acima de 1,5 vez o esperado (`consumoMaquinaAcimaDoEsperado`). Só com o consumo
  esperado preenchido, com 5 h ou mais desde o anterior e com o anterior em data igual ou mais antiga. `b6243887`

### Etapa 378 — Checklist, Multas e a planilha de um veículo

- [x] **RN-378.01** — Checklist Diário filtra por veículo e período no servidor, pela **data do checklist** (`data_checklist`), com as pontas; torto ou
  invertido → 400; o escopo do motorista continua valendo. `28510a5a`
- [x] **RN-378.02** — Multas, o mesmo, pelo dia da multa (`diaDaMultaSql`: a data da infração; sem ela, o dia de Brasília do lançamento) — a régua do
  custo por veículo e da aba Multas. Soma ao filtro **Status** que já havia. `28510a5a`
- [x] **RN-378.03** — `GET /api/frotas/exportar.xlsx?veiculo_id`: as cinco abas de lançamento (Viagens e KM, Checklist, Abastecimentos, Manutenções, Multas)
  só com o veículo; **Cadastro Frota** e **Documentos** inteiros, como no período; soma ao período; o arquivo vira
  `controle-de-frota-(placa)-(data).xlsx`. Torto → 400 *"Veículo inválido."*; inexistente → 404 *"Veículo não encontrado."*; o excluído sai (é o
  histórico). Na tela, **Relatórios** ganhou **Planilha de** (*Todos os veículos* ou a placa), que só vale para a planilha. `28510a5a`

## Contratos

- `GET /api/frotas/{abastecimentos,viagens,manutencoes,checklists,multas}?veiculo_id&data_inicio&data_fim` — cada um opcional, soma aos que já havia
  (Checklist e Multas desde a Etapa 378).
- `GET /api/frotas/exportar.xlsx?data_inicio&data_fim&veiculo_id` — `veiculo_id` desde a Etapa 378 (RN-378.03).
- `GET /api/frotas/dashboard` → `alertas` com **todos** (era até 15); `alertasCount` igual ao tamanho.
- Alerta novo: `{ tipo: 'viagem', severidade: 'alto', titulo, descricao, data, dias_restantes: null, referencia_id, veiculo_id, placa, motorista_nome }`.

## Fora

- O limite de 24 h não tem campo na tela: o Frota não tem tabela de configurações (**B1856**).
- Exportar a lista filtrada: não existe exportação nessas telas. A planilha dos Relatórios tem o período e, desde a Etapa 378, o veículo (**Planilha de**);
  a do Painel continua inteira. *Dizia "sem veículo" (B1859): deixou de ser verdade na Etapa 378.*
- Filtro por veículo e período em Documentos: não foi pedido (documento vence, não acontece num dia). *Dizia também Checklist e Multas: feitos na Etapa 378.*
- Avisar o próprio motorista no celular.
