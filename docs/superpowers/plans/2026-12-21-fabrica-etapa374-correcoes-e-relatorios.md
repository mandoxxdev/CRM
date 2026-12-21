# Etapa 374 (Fabrica 1) — correções de registro, OS em lista, histórico e planilhas

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_fabrica-correcoes-e-relatorios.txt`. Specs: `specs/modulo-fabrica/01` e `02` (regras
> RN-FB.01 a 15 e os contratos). Decisões B1838 a B1845.
> **Fatia visível:** a etapa inteira.

## Fase 0 — medido no código

- `PUT /horas-extras/:id`, `/rejeitar` e `PUT /controle-presenca/:id` não existiam; os formulários já os chamavam.
- O `PUT` da atividade ignorava colaborador, OS e início (C408), e **Finalizar** mandava a linha inteira da tela.
- `POST /controle-presenca` era `INSERT OR REPLACE`: registrar de novo apagava o registro do dia, por fora de qualquer regra de correção.
- A lista de OS da requisição (Etapa 354) pede só login e devolve número e situação: serve à Produção sem rota nova.
- O histórico do item já tinha rota e nenhuma tela.

## Tasks

- [x] T1 hora extra, presença, atividade e apontamento fora do `index.js`, com regra, trilha e conferência de versão — `1ad199bb`
- [x] T2 OS da ordem conferida e removível — `63196a94`
- [x] T3 telas, util único, histórico no quadro, planilhas — `7aacdca1`
- [x] T4 integração pelo servidor de verdade (`fabricaPeloServidorReal.api.test.js`)
- [x] T5 documentos

## Divergências e achados da revisão própria

- **O almoço era somado** às horas trabalhadas, em vez de descontado (B1841).
- **Banco novo:** a coluna `status_fabricacao.quantidade` não nascia (o ALTER chegava antes do CREATE) e apontar dava erro. Só o teste pelo servidor de
  verdade viu.
- **Colaboradores nunca mostrava ninguém "Trabalhando":** a consulta usava uma coluna que `alocacao_equipamentos` não tem, e o erro era engolido.
- Salvar uma atividade sem nenhum campo conhecido virou erro 500 na primeira versão nova; o teste da Etapa 163 pegou.
- `os_id` nulo não tirava a OS (`??` trata nulo como ausente). O mesmo vale para `maquina_id`, `cliente_id` e `projeto_id`: não mexido (D (374)).

## Verificação

Servidor: `fabricaHoraExtraPresencaAtividade` 16, `fabricaPeloServidorReal` 5, `atividadeEditadaGuardaOFim` 7, `osEHoraExtraPorQuemPode` 2,
`filtrosDaFabricaEAlmoxarifado` 15, `respostasVelhasEDiaLocal` 10, `quemVeColaboradorERequisicao` 2, `financeiroContasEBaixa` 31,
`financeiroCaixaERelatorios` 19, `financeiroContasDaNota` 9, `financeiroContasVencidas` 9, `portaoDeModulo` 11, um a um, sem falha. Tela: os 9
arquivos da Fábrica e das datas (132 testes, 32 novos); build sem aviso. Sabotagens: 10 no servidor e 12 na tela, todas vermelhas.
**A suíte inteira não foi rodada nesta execução** (fica com quem integra).

## Retro

Rodadas até verde: 3. Achados da revisão: 5 reais, 0 ruído. Galhos em paralelo: nenhum. Defeito da etapa anterior que escapou: nenhum conhecido.
Defeito que escapou desta: a preencher na próxima etapa.

## Próxima tarefa detalhada

**Tirar a máquina da ordem de produção.** Em **Fábrica → Ordens de Produção → Editar**, escolher *— Selecionar —* em **Máquina** e salvar mantém a máquina
antiga: em `server/services/producao/producaoService.js`, `updateOp` faz `data.maquina_id ?? cur.maquina_id`. Fazer como a OS: ausente mantém, nulo tira,
inexistente é recusado (molde: `lerOsDaOp`, e o cenário RN-FB.13 de `fabricaPeloServidorReal.api.test.js`). A tela já manda `null`. Conferir junto
`cliente_id` e `projeto_id`, que nenhuma tela manda hoje. Depois, se a **B1839** for respondida com sim, **reabrir a hora extra**:
`PUT /horas-extras/:id/reabrir`, administrador, motivo obrigatório, volta a pendente e limpa `aprovado_por`/`rejeitado_por`, com registro em Logs.
