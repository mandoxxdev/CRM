/**
 * Números do Controle de Industrialização sem float (RN-291.02): dinheiro em centavos inteiros, quantidade e valor unitário em
 * ×10 000 inteiro. A API recebe e devolve texto decimal ("1234.56"); aceita também o formato brasileiro digitado ("1.234,56").
 * A conversão é feita sobre os DÍGITOS do texto — nunca por parseFloat — para não perder centavo em 0.1 + 0.2.
 */

/** Texto decimal → inteiro escalado (casas = 2 para centavos, 4 para milésimos). null se não for número. Arredonda meio para cima. */
function paraInteiro(valor, casas) {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) return null;
    valor = valor.toFixed(Math.max(casas, 10)).replace(/0+$/, '').replace(/\.$/, '');
  }
  let s = String(valor).trim().replace(/\s|R\$/g, '');
  if (s === '') return null;
  let negativo = false;
  if (s.startsWith('-')) { negativo = true; s = s.slice(1); }
  // Formato brasileiro: vírgula decimal, ponto de milhar. Sem vírgula, o ponto é o decimal (como no XML e na API).
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d*\.?\d*$/.test(s) || s === '.' ) return null;
  const [inteira = '0', frac = ''] = s.split('.');
  const fracCasas = (frac + '0'.repeat(casas)).slice(0, casas);
  const resto = frac.slice(casas);
  let n = BigInt(inteira || '0') * BigInt(10 ** casas) + BigInt(fracCasas || '0');
  if (resto && Number(resto[0]) >= 5) n += 1n;
  const r = Number(n);
  return negativo ? -r : r;
}

const paraCentavos = (v) => paraInteiro(v, 2);
const paraMilesimos = (v) => paraInteiro(v, 4);

/** Inteiro escalado → texto decimal ("1234.56"). */
function paraTexto(inteiro, casas) {
  if (inteiro === null || inteiro === undefined) return null;
  const neg = inteiro < 0;
  const abs = String(Math.abs(Math.trunc(inteiro))).padStart(casas + 1, '0');
  return `${neg ? '-' : ''}${abs.slice(0, -casas)}.${abs.slice(-casas)}`;
}
const centavosParaTexto = (c) => paraTexto(c, 2);
const milesimosParaTexto = (m) => paraTexto(m, 4);

/** qtd (×10 000) × unitário (×10 000) → centavos, arredondado. */
function totalDoItemCentavos(quantidadeMilesimos, unitarioMilesimos) {
  const p = BigInt(quantidadeMilesimos) * BigInt(unitarioMilesimos); // escala 10^8
  const centavos = (p + (p >= 0n ? 500000n : -500000n)) / 1000000n; // para 10^2
  return Number(centavos);
}

/**
 * qtd × valor unitário, os dois em TEXTO com quantas casas vierem (o XML traz até 10 no unitário) → centavos, arredondado meio para
 * cima. Em BigInt sobre os dígitos: 520 × 8,765 dá 4557,80 exato (em centavos o unitário viraria 8,77 e a conta não fecharia).
 */
function multiplicarParaCentavos(quantidade, unitario) {
  const escala = (v) => {
    let s = String(v == null ? '0' : v).trim();
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    const neg = s.startsWith('-'); if (neg) s = s.slice(1);
    if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') return null;
    const [i = '0', f = ''] = s.split('.');
    return { n: BigInt((i || '0') + f) * (neg ? -1n : 1n), casas: f.length };
  };
  const a = escala(quantidade); const b = escala(unitario);
  if (!a || !b) return null;
  const casas = a.casas + b.casas; // o produto tem a soma das casas
  let p = a.n * b.n;
  if (casas <= 2) return Number(p * 10n ** BigInt(2 - casas));
  const div = 10n ** BigInt(casas - 2);
  const neg = p < 0n; if (neg) p = -p;
  const r = (p + div / 2n) / div;
  return Number(neg ? -r : r);
}

/** Reais formatados em pt-BR para relatórios: 1234.56 → "R$ 1.234,56". */
function reaisBR(centavos) {
  const neg = centavos < 0;
  const t = centavosParaTexto(Math.abs(centavos || 0));
  const [i, d] = t.split('.');
  return `${neg ? '-' : ''}R$ ${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${d}`;
}

module.exports = { paraCentavos, paraMilesimos, centavosParaTexto, milesimosParaTexto, totalDoItemCentavos, multiplicarParaCentavos, reaisBR };
