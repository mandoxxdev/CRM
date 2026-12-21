/**
 * Financeiro 2 (Etapa 373; RN-F2.01 a 03, B1832/B1833) — da condicao de pagamento do pedido ("28 ddl", "30/60/90", "a vista") aos vencimentos.
 *
 * A condicao e texto livre. O reconhecedor e RESTRITO de proposito: aceita so as formas abaixo e devolve `null` para todo o resto — um
 * vencimento errado com cara de certo e pior que um aviso para conferir. Fora: "30" sozinho (sem dizer que sao dias), "10/12" sem unidade
 * (pode ser 10 de dezembro), "30% + 30 dias", "entrada + 30/60", "30 dias da entrega" (conta de outra data), "3x", "Boleto", "PIX".
 */
const diaLocal = require('../diaLocal');

const MAXIMO_DIAS = 365;
const MAXIMO_PARCELAS = 24;
const UNIDADE = '(?:ddl|ddf|dd|d|dias?)';
const ITEM = new RegExp(`^(\\d{1,3})\\s*${UNIDADE}?$`);

function normalizar(texto) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/\b(d)\.\s?(d)\.?\s?(l|f)?\.?(?=\s|$|[^a-z0-9])/g, (m, a, b, c) => a + b + (c || '')) // "28 D.D.L."
    .replace(/\s+/g, ' ').trim()
    .replace(/^(?:no )?boleto(?: bancario)?(?: em| -| a)? /, '').replace(/ (?:no |em |- )?boleto(?: bancario)?$/, '')
    .replace(/ da (?:data da )?(?:emissao|nota|nf)(?: da (?:nota|nf))?(?: fiscal)?$/, '')
    .replace(/[ .]+$/, '');
}

/** Os dias de cada parcela, em ordem, ou `null` quando o texto nao e uma das formas aceitas. "A vista" = `[0]`. */
function diasDaCondicao(texto) {
  if (typeof texto !== 'string' || texto.length > 120) return null;
  const t = normalizar(texto);
  if (/^(?:a ?vista|pagamento a vista)$/.test(t)) return [0];
  const partes = t.split(/\s*(?:\/|,|;|-|\be\b)\s*/);
  if (!partes.length || partes.length > MAXIMO_PARCELAS) return null;
  const dias = [];
  for (const p of partes) {
    const m = ITEM.exec(p);
    if (!m) return null;
    const n = Number(m[1]);
    if (n > MAXIMO_DIAS || n < 1 || (dias.length && n <= dias[dias.length - 1])) return null;
    dias.push(n);
  }
  const comUnidade = new RegExp(`\\d\\s*${UNIDADE}$`).test(t);
  if (!comUnidade) {
    // sem "dias"/"ddl": so com duas ou mais parcelas separadas por barra, e que nao se leiam como dia/mes ("30/12") nem mes/ano ("12/26")
    if (dias.length < 2 || !/^[\d /]+$/.test(t) || dias.slice(1).some((n) => n <= 12) || (dias.length === 2 && dias[0] <= 12)) return null;
  }
  return dias;
}

const diaValido = (v) => {
  const d = String(v || '').slice(0, 10);
  return diaLocal.somarDiasISO(d, 0) ? d : null;
};

/**
 * As parcelas da nota: `{ parcelas: [{ vencimento, valor }], conferir }`. Os dias contam da EMISSAO da nota (B1832); a vista vence na entrada.
 * Condicao nao reconhecida, ou emissao ilegivel/depois da entrada: uma conta so, no dia da entrada (o de antes), com `conferir`.
 */
function parcelasDaNota({ total, condicao, emissao, entrada }) {
  const chegada = diaValido(entrada) || diaLocal.hojeLocalISO();
  const base = diaValido(emissao);
  const dias = diasDaCondicao(condicao);
  if (!dias || (dias[0] !== 0 && (!base || base > chegada))) return { parcelas: [{ vencimento: chegada, valor: total }], conferir: true };
  if (dias.length === 1) return { parcelas: [{ vencimento: dias[0] ? diaLocal.somarDiasISO(base, dias[0]) : chegada, valor: total }], conferir: false };
  const centavos = Math.round(Number(total) * 100);
  const cada = Math.floor(centavos / dias.length);
  if (!(cada > 0)) return { parcelas: [{ vencimento: chegada, valor: total }], conferir: true }; // menos de um centavo por parcela
  return {
    parcelas: dias.map((d, i) => ({
      vencimento: diaLocal.somarDiasISO(base, d),
      valor: (i === dias.length - 1 ? centavos - cada * (dias.length - 1) : cada) / 100,
    })),
    conferir: false,
  };
}

module.exports = { diasDaCondicao, parcelasDaNota };
