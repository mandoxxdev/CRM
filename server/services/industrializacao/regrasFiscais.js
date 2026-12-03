/**
 * Regras fiscais do Controle de Industrialização (Etapa 291).
 * - RN-291.05: o tipo da nota vem do CFOP (o mais frequente entre os itens), nunca da descrição.
 * - RN-291.06: chave de acesso com 44 dígitos e dígito verificador módulo 11.
 */

// Devolução (entrada e saída): 1201/1202/1410/1411/1503/1553/1660-1662, 2xxx iguais, 5201/5202/5410/5411/5413/5503/5553/5556/5660-5662, 6xxx iguais.
const DEVOLUCAO = new Set([
  '1201', '1202', '1410', '1411', '1503', '1553', '1660', '1661', '1662',
  '2201', '2202', '2410', '2411', '2503', '2553', '2660', '2661', '2662',
  '5201', '5202', '5410', '5411', '5413', '5503', '5553', '5556', '5660', '5661', '5662',
  '6201', '6202', '6410', '6411', '6413', '6503', '6553', '6556', '6660', '6661', '6662',
]);
// Remessa (industrialização, conserto, outras saídas sem venda).
const REMESSA = new Set(['5901', '5902', '5924', '5925', '5949', '6901', '6902', '6924', '6925', '6949']);

const soDigitos = (s) => String(s == null ? '' : s).replace(/\D/g, '');

/** Venda só por lista explícita (Fase 2, achado 9): 51xx, 54xx, 61xx, 64xx — os de devolução e remessa já foram tirados acima. */
const ehVenda = (c) => /^(51|54|61|64)\d\d$/.test(c) && !DEVOLUCAO.has(c) && !REMESSA.has(c);
const tipoDoCfop = (c) => (DEVOLUCAO.has(c) ? 'devolucao' : REMESSA.has(c) ? 'remessa' : ehVenda(c) ? 'venda' : 'indefinido');

/**
 * 'venda' | 'devolucao' | 'remessa' | 'indefinido' a partir dos CFOPs dos itens: o TIPO mais frequente. Empate entre tipos diferentes,
 * CFOP fora das listas (bonificação 5910, amostra 5911, conserto 5915…) ou nota sem CFOP → 'indefinido': vai para a revisão e fica fora
 * da conta até alguém escolher o tipo.
 */
function tipoPorCfop(cfops) {
  const lista = (cfops || []).map(soDigitos).filter((c) => c.length === 4);
  if (lista.length === 0) return { tipo: 'indefinido', cfop: null };
  const porTipo = new Map();
  const cfopPorTipo = new Map();
  lista.forEach((c) => {
    const t = tipoDoCfop(c);
    porTipo.set(t, (porTipo.get(t) || 0) + 1);
    if (!cfopPorTipo.has(t)) cfopPorTipo.set(t, c);
  });
  const ordenado = [...porTipo.entries()].sort((a, b) => b[1] - a[1]);
  if (ordenado.length > 1 && ordenado[0][1] === ordenado[1][1]) return { tipo: 'indefinido', cfop: lista[0] };
  const tipo = ordenado[0][0];
  return { tipo, cfop: cfopPorTipo.get(tipo) };
}

/** Chave de acesso válida: 44 dígitos e DV (módulo 11, pesos 2..9 da direita para a esquerda). */
function chaveValida(chave) {
  const c = soDigitos(chave);
  if (c.length !== 44) return false;
  let soma = 0;
  let peso = 2;
  for (let i = 42; i >= 0; i -= 1) {
    soma += Number(c[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  const dv = resto < 2 ? 0 : 11 - resto;
  return dv === Number(c[43]);
}

/** Acha a chave de acesso num texto (DANFE): 44 dígitos seguidos, ou em grupos de 4 separados por espaço. A primeira com DV válido. */
function acharChave(texto) {
  const t = String(texto || '');
  const candidatos = [];
  const reGrupos = /(?:\d{4}[\s.]?){10}\d{4}/g;
  let m;
  while ((m = reGrupos.exec(t))) candidatos.push(soDigitos(m[0]));
  const reCorrido = /\d{44}/g;
  while ((m = reCorrido.exec(t.replace(/[\s.]/g, '')))) candidatos.push(m[0]);
  return candidatos.find((c) => c.length === 44 && chaveValida(c)) || null;
}

module.exports = { tipoPorCfop, tipoDoCfop, chaveValida, acharChave, soDigitos };
