# Etapa 376 (Frota 1) — viagem que não voltou, filtros, datas, todos os alertas, consumo alto

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_frota-alertas-filtros-datas.txt`. Spec e contratos:
> `specs/modulo-frotas/25-alertas-filtros-e-datas/README.md`. Decisões B1856 a B1861. **Fatia visível:** a etapa inteira.

## Fase 0 — medido no código

- `getAlertas` não olhava viagem. "Aberta" é `em_andamento`: é o estado que `conferirViagemUnica` usa para prender carro e motorista.
- O Frota não tem tabela de configurações (12 tabelas em `schema.js`): o limite é uma constante.
- As três listas já aceitavam `veiculo_id` no servidor, sem campo na tela; período, nenhuma. Nenhuma tem limite de linhas, total ou exportação própria.
- `lerPeriodo`/`filtroDoPeriodo` (Etapa 12 da Frota) já validavam o período dos relatórios: reusados.
- `diaEHora` do `rotulosFabrica.js` com data sem hora inventaria *00:00*: a lista escolhe entre `dia` e `diaEHora`.
- O corte de 15 era no servidor; dois testes o fixavam (`frotasPendencia`, `vencimentosFrotasFinanceiroNoDiaLocal`).
- O "abaixo" da máquina (Etapa 357, B125 da Frota) é L/h de **um** abastecimento abaixo de **50%** do esperado, dos últimos 60 dias.

## Tasks

- [x] T1 alerta da viagem aberta, com o cache do painel limpo — `b6243887`
- [x] T2 filtro por veículo e período — `b6243887` (servidor), `38455801` (tela)
- [x] T3 datas — `38455801`; a frase da CNH em `b6243887`
- [x] T4 ver todos — `b6243887`, `38455801`
- [x] T5 consumo alto — `b6243887`
- [x] T6 integração: portal → alerta → lista filtrada → conclusão → outro motorista sai com o carro
- [x] T7 documentos

## Achados da revisão própria

- O campo de data entrega 0002, 0020 e 0202 enquanto se digita o ano: cada tecla buscaria a lista e acusaria período invertido.
- A resposta de um filtro velho podia chegar depois da do novo e trocar a lista.
- A viagem sem saída sumia da planilha com período.
- Veículo excluído com viagem aberta continua prendendo o motorista: esconder o alerta seria pior.
- Concluída a viagem, o alerta ficava até 45 s no painel, pelos dois caches.
- Completar o tanque pouco depois do anterior dá um L/h enorme sem vazamento nenhum: daí o mínimo de 5 horas.
- O comentário do código citava a B123 para a regra do consumo; **estava errado**, é a B125 da Frota.

## Verificação

Servidor: `frotasEtapa376` 12, e os 40 arquivos de Frota e vizinhos um a um, sem falha (dois ajustados: fixavam o corte de 15). Tela: `FrotasEtapa376` 8;
os 30 arquivos de Frota e o `Etapa164FrotasFinanceiro` um a um, sem falha; build com `CI=true` sem aviso. Sabotagens: 9 no servidor e 6 na tela. Uma da
tela (o ano pela metade) passou verde na primeira rodada: o cenário só provava com a data inicial preenchida; ganhou o caso da final sozinha e ficou
vermelha. **A suíte inteira não foi rodada** (fica com quem integra) e nenhum clique foi dado.

## Retro

Rodadas até verde: 2. Achados da revisão: 7 reais, 0 ruído. Galhos em paralelo: nenhum. Defeito que escapou da etapa anterior da Frota (357): nenhum
conhecido. Desta: a preencher na próxima.

## Próxima tarefa detalhada

**O mesmo filtro no Checklist Diário e em Multas, e a planilha por veículo.** Na tela é ligar `filtroVeiculoPeriodo: true` nas duas entidades de
`client/src/components/frotas/frotasEntityConfigs.js`: o campo, o endereço e o aviso já funcionam. No servidor, `listChecklists` e `listMultas` já aceitam
`veiculo_id`; falta `data_inicio`/`data_fim` no molde de `listAbastecimentos` (`filtroDoPeriodo` + `lerPeriodo`). Em Multas use `diaDaMultaSql` (a data da
infração; sem ela, a do lançamento), com os parâmetros repetidos por ponta, como em `listViagens`. Na planilha, `exportarPlanilha` passaria a aceitar
`veiculo_id` nas abas de lançamento. Se a **B1856** for respondida com outro número, é só `HORAS_VIAGEM_SEM_RETORNO` em `frotasService.js`; o título do
alerta e os testes seguem a constante. Se a **B1858** for respondida, `LIMIAR_CONSUMO_ALTO_MAQUINA`, no mesmo arquivo.
