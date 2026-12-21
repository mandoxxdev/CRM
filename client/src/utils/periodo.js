/**
 * O periodo das telas do Frota (Relatorios desde a Etapa 12 da Frota; as listas de Abastecimentos, Viagens e Manutencoes desde a 376) e,
 * desde a Etapa 377, das listas do Almoxarifado (Movimentacoes, Devolucoes, Historico de inspecoes, Remessas a terceiros).
 */

// A data do <input type="date"> vem AAAA-MM-DD; vira DD/MM/AAAA pelo texto (sem new Date, que no fuso de Brasilia voltaria um dia).
export const dataBr = (iso) => String(iso).slice(0, 10).split('-').reverse().join('/');

// Frota Etapa 12 (E15, RN-F12.08): as duas datas e a inicial depois da final -> o aviso (o mesmo texto do servidor, RN-F12.06); senao ''.
// Compara o texto AAAA-MM-DD do <input type="date"> (a ordem do texto e a do calendario).
export function avisoDoPeriodoInvertido({ data_inicio: ini, data_fim: fim } = {}) {
  if (!ini || !fim || ini <= fim) return '';
  return `A data inicial (${dataBr(ini)}) é depois da data final (${dataBr(fim)}). Corrija o período.`;
}

/**
 * Etapa 376 (RN-376.03): enquanto a pessoa digita o ano, o campo de data ja entrega 0002, 0020 e 0202. Isso nao e um periodo: sem esta
 * conferencia cada tecla buscaria a lista e acusaria "periodo invertido" no meio da digitacao.
 */
export const dataPronta = (v) => (v && String(v) >= '1900' ? v : '');
