/**
 * Decide o destino de navegacao a partir do texto lido de um QR (RN-01, contrato C3).
 *
 * So devolve caminho relativo (path + query) quando o texto e uma URL http/https cujo
 * pathname comeca com /almoxarifado — QUALQUER host serve, porque o identificador util
 * esta no path (etiqueta impressa em outro ambiente continua util). Qualquer outra
 * coisa devolve null: a tela mostra o conteudo lido e NUNCA navega.
 *
 * Atencao (achado da revisao do plano): new URL('javascript:alert(1)') parseia SEM
 * lancar — o parse NAO filtra protocolo. O filtro explicito de http:/https: abaixo e
 * obrigatorio; o teste com javascript: e o controle disso.
 */
const PROTOCOLOS_PERMITIDOS = ['http:', 'https:'];

export function parseQrDestino(texto) {
  if (typeof texto !== 'string' || !texto.trim()) return null;
  let url;
  try {
    url = new URL(texto.trim());
  } catch (e) {
    return null; // nao e URL absoluta — texto solto, codigo interno etc.
  }
  if (!PROTOCOLOS_PERMITIDOS.includes(url.protocol)) return null;
  // Prefixo com barra obrigatoria: startsWith('/almoxarifado') sozinho deixava
  // /almoxarifado-admin e /almoxarifadoX passarem para fora do modulo (tela branca,
  // pois o App nao tem rota catch-all na raiz) — achado Important da revisao da etapa.
  const { pathname } = url;
  if (pathname !== '/almoxarifado' && !pathname.startsWith('/almoxarifado/')) return null;
  return pathname + url.search;
}

const SEM_ESCAPES = (s) => s.replace(/%[0-9A-Fa-f]{2}/g, ''); // %2F e %2f sao o mesmo byte: nao contam como letra
const TEM_MAIUSCULA = (s) => /[A-Z]/.test(SEM_ESCAPES(s));
const TEM_MINUSCULA = (s) => /[a-z]/.test(SEM_ESCAPES(s));
const inverterCaixa = (s) => s.replace(/[A-Za-z]/g, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()));
const ehDoModulo = (caminho) => caminho === '/almoxarifado' || caminho.startsWith('/almoxarifado/');

/**
 * Etapa 279 (RN-279.04) — corrige a caixa do link que o leitor USB digitou com as letras trocadas.
 *
 * O leitor de QR por USB "digita" o link. Dois jeitos de ele chegar com a caixa errada, e o caminho
 * `/ALMOXARIFADO/...` nao passa na RN-01 (nem as telas acham os parametros, que todas leem em minusculo):
 *
 * - INVERTIDA — o Caps Lock do computador ligado: o leitor manda Shift para as maiusculas e o Caps inverte
 *   TODAS as letras (`HTTP://H/ALMOXARIFADO/LOTES?MATERIAL_ID=3&ABA=series&SERIE=sn-1`). Sinal: caminho com
 *   maiuscula e alguma minuscula no texto (num link do sistema a origem, o caminho e os nomes sao minusculos;
 *   a minuscula que sobra e um valor que era maiusculo). Inverter o texto inteiro devolve o link original,
 *   byte a byte — nada e adivinhado.
 * - MAIUSCULAS — o leitor configurado para forcar maiusculas: nenhuma minuscula sobra, e a caixa original
 *   dos valores se perdeu. Corrige so a ESTRUTURA, que e do proprio sistema: caminho e nomes dos parametros
 *   baixam; os valores (lote, serie, codigo — texto livre do cadastro) ficam como chegaram (B1661). O `aba`
 *   (LOTES/SERIES) ja e maiusculo na etiqueta, entao chega certo.
 *
 * Quem decide se navega continua sendo `parseQrDestino` (intocada): esta funcao so devolve algo quando o
 * resultado e um link http/https cujo caminho e do almoxarifado; em qualquer outro caso, `null`.
 * Devolve `{ link, forma: 'INVERTIDA' | 'MAIUSCULAS' }`.
 */
export function corrigirCaixaDoLink(texto) {
  if (typeof texto !== 'string' || !texto.trim()) return null;
  let url;
  try {
    url = new URL(texto.trim());
  } catch (e) {
    return null;
  }
  if (!PROTOCOLOS_PERMITIDOS.includes(url.protocol)) return null;
  if (!TEM_MAIUSCULA(url.pathname)) return null; // nada a corrigir: passa byte a byte

  if (TEM_MINUSCULA(texto.trim())) {
    const link = inverterCaixa(texto.trim());
    let invertido;
    try {
      invertido = new URL(link);
    } catch (e) {
      return null;
    }
    if (!PROTOCOLOS_PERMITIDOS.includes(invertido.protocol) || !ehDoModulo(invertido.pathname)) return null;
    return { link, forma: 'INVERTIDA' };
  }

  const caminho = url.pathname.toLowerCase();
  if (!ehDoModulo(caminho)) return null;
  // url.search: ja vem sem o fragmento (#) e vazio quando a query e so "?"
  const query = url.search
    .slice(1)
    .split('&')
    .filter(Boolean)
    .map((par) => {
      const i = par.indexOf('='); // corta so no primeiro "=": lote=A=B fica A=B
      if (i < 0) return par.toLowerCase();
      return `${par.slice(0, i).toLowerCase()}=${par.slice(i + 1)}`;
    })
    .join('&');
  return { link: `${url.origin}${caminho}${query ? `?${query}` : ''}`, forma: 'MAIUSCULAS' };
}
