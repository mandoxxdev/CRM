/**
 * Etapa 314 (RN-314.06, B121) — a origem da OS nas telas: de onde a OS veio.
 * Os valores sao os do servidor (`server/services/osOrigem.js`); NULL (OS antiga sem proposta) aparece como "Não informada".
 */
export const ORIGENS_OS = [
  ['venda', 'Venda'],
  ['avulsa', 'Avulsa'],
  ['interna', 'Interna (da empresa)'],
];

export const ROTULO_ORIGEM_NAO_INFORMADA = 'Não informada';

export function rotuloOrigemOs(valor) {
  const v = String(valor ?? '').trim().toLowerCase();
  const achou = ORIGENS_OS.find(([codigo]) => codigo === v);
  return achou ? achou[1] : ROTULO_ORIGEM_NAO_INFORMADA;
}
