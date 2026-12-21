# 25 — Viagem que não voltou, filtros, datas, todos os alertas e consumo alto

> Status: 🟢 entregue na **Etapa 376** (2026-12-21). Plano:
> [`2026-12-21-frotas-etapa376-alertas-filtros-datas.md`](../../../docs/superpowers/plans/2026-12-21-frotas-etapa376-alertas-filtros-datas.md).
> Decisões **B1856** a **B1861** em [`docs/almoxarifado-novidades-por-etapa.md`](../../../docs/almoxarifado-novidades-por-etapa.md).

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

## Contratos

- `GET /api/frotas/{abastecimentos,viagens,manutencoes}?veiculo_id&data_inicio&data_fim` — cada um opcional, soma aos que já havia.
- `GET /api/frotas/dashboard` → `alertas` com **todos** (era até 15); `alertasCount` igual ao tamanho.
- Alerta novo: `{ tipo: 'viagem', severidade: 'alto', titulo, descricao, data, dias_restantes: null, referencia_id, veiculo_id, placa, motorista_nome }`.

## Fora

- O limite de 24 h não tem campo na tela: o Frota não tem tabela de configurações (**B1856**).
- Exportar a lista filtrada: não existe exportação nessas telas. A planilha do Painel e dos Relatórios segue com o período dela, sem veículo (**B1859**).
- Filtro por veículo e período em Checklist, Multas e Documentos: não foi pedido. O Checklist é a próxima tarefa do plano.
- Avisar o próprio motorista no celular.
