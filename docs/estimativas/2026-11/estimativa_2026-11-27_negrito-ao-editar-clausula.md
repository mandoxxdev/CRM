# Estimativa 27/11/2026 — negrito ao editar a clausula

Pedido (print de uma clausula em edicao no documento): "Ao clicar para editar alguma clausula, devo poder colocar em NEGRITO se eu quiser
sabe? deve abrir tipo um editor de texto".

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Barra de formatacao nas clausulas | 1h | componente de tela + 2 telas de edicao | 1h | — | 3e3424c / 5e21469 (campo de busca) | ~1h | 1h | 8edecb1 |

Medido antes: PropostaPreviewEditavel.js liga contentEditable em [data-clausula-campo] e le o innerHTML (oninput -> sincronizarCampoParaSource);
o PUT da clausula grava o HTML como vem (sem limpar tags); o template desenha o HTML; propostaBilingue reconhece <b> e <strong>. A tela de
duas colunas (edicaoBilingue.js) tambem le o innerHTML. Falta so a barra (execCommand dispara o input que ja grava).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-27 --ate 2026-11-27 --grupos "Formatacao=barra de formatacao|negrito ao editar"`

Fechamento: horas.js b4ccfe4 ~30min + 8edecb1 ~30min. Dentro do estimado, mesmo com o achado no salvamento (o corpo ia como texto e apagava o negrito existente).
