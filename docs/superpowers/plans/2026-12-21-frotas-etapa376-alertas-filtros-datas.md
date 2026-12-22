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

## Continuação — Etapa 378 (item 4): Checklist, Multas e a planilha de um veículo

- [x] **O mesmo filtro no Checklist Diário e em Multas, e a planilha por veículo** (era a próxima tarefa desta etapa) — `f7551ed6`. Medido antes: o
  campo, o endereço e o aviso já funcionavam; `listChecklists`/`listMultas` aceitavam `veiculo_id`; a planilha só era pedida pelo Painel (inteira) e
  pelos Relatórios (com período). Feito: `data_inicio`/`data_fim` nas duas listas (Checklist pela `data_checklist`; Multas por `diaDaMultaSql`, parâmetros
  repetidos por ponta); `exportarPlanilha` com `veiculo_id` nas cinco abas de lançamento (Cadastro e Documentos inteiros), 400 torto, 404 inexistente,
  placa no nome do arquivo; na tela, `filtroVeiculoPeriodo` nas duas entidades e **Planilha de** nos Relatórios. Decisões **B1883** a **B1885**.
- Verificação: servidor `frotasEtapa378` 5 e os 40 arquivos de Frota um a um, sem falha; tela `FrotasEtapa378` 4 e os 31 arquivos de Frota e o
  `Etapa164FrotasFinanceiro` um a um, sem falha (o `FrotasEtapa376` fixava "Multas não tem filtro" e passou a usar Documentos); build com `CI=true`.
  Sabotagens: 4 no servidor (multa só pela data da infração, Checklist sem período, aba Multas sem veículo, rota sem repassar o veículo) e 2 na tela
  (Checklist sem o filtro, a API sem o veículo), todas vermelhas pela asserção certa. **A suíte inteira não foi rodada** e nenhum clique foi dado.

## Próxima tarefa detalhada (feita na Etapa 380, `ae2986ee` — plano `2026-12-21-crm-etapa380-continuacoes-2.md`; ficou só no portal, B1915)

**O km muito maior que o atual também pergunta (C16 da Frota).** Hoje um km digitado a mais (18.000 num carro de 1.800), uma vez confirmado ou lançado pelo
gestor, vira o `km_atual` e todo lançamento certo depois pergunta *"KM menor que o atual do veículo (18.000 km)…"*. Medido: a pergunta mora em
`conferirMenorQueAtual(veiculo, medicao, leitura, confirmar)` de `server/services/frotas/frotasService.js` (409 `KM_MENOR_QUE_ATUAL` /
`HORIMETRO_MENOR_QUE_ATUAL`, confirmada por `confirmar_km_menor: true`), chamada pelo portal (`portalService.js`, quatro pontos) e pelas telas do gestor
ao criar (`conferirLeiturasDoGestor`, só com `opcoes.perguntarLeituraMenor`). A tela trata os dois códigos em `FrotasPortalMotorista.js`
(`CODES_LEITURA_MENOR`) e em `FrotasEntityPage.js` (`!editing?.id && … 409`). Contrato proposto: um terceiro código, `KM_MUITO_MAIOR_QUE_ATUAL`
(e o do horímetro), com o mesmo `confirmar_km_menor` (o nome do campo fica, para não mudar o contrato do portal), quando o salto passa de um limite —
constante nova em `frotasService.js`, no molde de `HORAS_VIAGEM_SEM_RETORNO` (o Frota não tem tabela de configurações, B1856). **Pontos de atenção:**
o primeiro lançamento de um veículo com `km_atual` 0 não pode perguntar; a frase tem de dizer o número digitado e o atual; os testes que fixam as
frases de 409 (`grep -rn "menor que o atual" server/tests client/src`) e a ordem 400 → 409 do portal (RN-F3.03) continuam valendo. Fatia visível: a
pergunta no celular do motorista.

Se a **B1856** for respondida com outro número, é só `HORAS_VIAGEM_SEM_RETORNO` em `frotasService.js`; o título do
alerta e os testes seguem a constante. Se a **B1858** for respondida, `LIMIAR_CONSUMO_ALTO_MAQUINA`, no mesmo arquivo.
