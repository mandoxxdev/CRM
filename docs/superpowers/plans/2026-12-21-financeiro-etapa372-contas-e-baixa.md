# Etapa 372 (Financeiro 1) — contas a pagar e a receber: criar, editar e dar baixa

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_financeiro-contas-e-baixa.txt`. Spec: `specs/modulo-financeiro/01-contas-e-baixa`
> (regras RN-F1.01 a 11 e o contrato das rotas). Decisões B1825 a B1831.
> **Fatia visível:** a etapa inteira.

## Fase 0 — medido no código

- **Nova** e **Editar** apontavam para endereços sem rota própria; o `*` do App.js devolvia a própria lista.
- A única gravação em `contas_pagar` era `gerarContaPagar` (nota fiscal); em `contas_receber`, nenhuma.
- A exclusão morava no fim do `server/index.js`, com o portão do módulo certo; aceitava "12abc" como 12 e não olhava a baixa.
- Painel: a receita do mês somava pela data do recebimento **ou** pela do vencimento — a conta que venceu em novembro e foi recebida em dezembro
  contava nos dois meses. As despesas só pela data do pagamento; a paga sem data não contava em mês nenhum.

## Tasks

- [x] T1 painel em `services/financeiro/painel.js` — `24260a72`
- [x] T2 motor e rotas das contas — `cff82763`
- [x] T3 telas — `55f21c92`
- [x] T4 integração pela rota: criar → vencida → pagar → painel → desfazer (`financeiroContasEBaixa.api.test.js`)
- [x] T5 documentos

## Divergências e achados da revisão própria

- O plano previa rotas novas no App.js: não precisou. O `*` já traz a mesma tela, que fica montada; os filtros sobrevivem à ida ao formulário.
- A sabotagem da conferência na edição não derrubou nada: faltava o cenário da baixa que entra entre a leitura e a gravação do PUT e do DELETE.
  Escrito (RN-F1.05) e então vermelho.
- "1.500" na máscara de centavos do sistema viraria 15,00 ao colar: o campo é livre (B1831).
- A lista tem o período **Este Mês** por padrão: a conta criada com vencimento anterior não aparece. A tela avisa ao salvar.
- A resposta atrasada de um filtro antigo podia cobrir a lista recarregada depois da baixa: a tela só aceita a última.
- Painel: status vazio conta como pendente (como a lista já fazia), categoria vazia e *Outros* viram uma fatia, e despesa em mês seguinte a um mês
  zerado dá +100% (dava 0%).

## Verificação

Servidor: `financeiroContasEBaixa` 31/31; vizinhos `financeiroContasVencidas` 9, `vencimentosFrotasFinanceiroNoDiaLocal` 17 (sobe o servidor de
verdade), `permissoesNoServidor` 9, `portaoDeModulo` 11, `acessoNegadoLog` 7, `buscaSemCaixaNasBuscasRestantes` 10, `comprasPedidoIntegracao` 7,
`recebimentoContraPedidoIntegracao` 5, `recebimentoProcessamentoConcorrente` 11 e outros 8 arquivos de portão, log e pedido, todos sem falha.
Tela: `FinanceiroContasEBaixa` 31, `FinanceiroContasVencidas` 4 e a de Etapa 164; build sem aviso. 13 sabotagens, todas vermelhas no cenário certo
(a da edição, depois do cenário novo). Sonda com o servidor real em pasta vazia: criar, dois Pagar ao mesmo tempo (200 e 409), painel de novembro 0 e
de dezembro 99,90, exclusão recusada e as linhas na aba Logs. **A suíte inteira não foi rodada nesta execução** (fica com quem integra). Nenhum
clique foi dado.

## Retro

Rodadas até verde: 2 (o primeiro teste não criava a tabela de usuários). Achados da revisão: 6 reais, 0 ruído. Galhos em paralelo: nenhum.
Defeito que escapou: a preencher na próxima etapa.

## Próxima tarefa detalhada

**Fluxo de caixa e bancos: criar e editar** (feature 02 do mapa). **Novo Registro**, **Novo Banco** e os **Editar** dessas listas ainda não abrem
nada. O que já está pronto: `ContaForm` como molde, `lerValorBR` (o saldo do banco pode ser negativo: a função recusa o sinal), as rotas GET no
`index.js` e o DELETE em `routes/financeiroContas.js`. Decidir antes: se a baixa de uma conta deve lançar no fluxo de caixa (hoje não lança) e, se
sim, o que o **Desfazer baixa** faz com o lançamento.
