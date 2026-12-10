/**
 * Etapa 314 (RN-314.01 a 06, B121) — a origem da OS: de onde ela veio.
 *
 * Pedido do cliente (03/12/2026): "Considerar OS originadas de vendas, OS avulsas e OS internas da empresa." Ate aqui so o
 * `proposta_id` preenchido indicava venda; avulsa e interna nao se distinguiam.
 *
 * Contrato da coluna `ordens_servico.origem` (TEXT):
 *  - valores: `venda` (nasceu de uma proposta aprovada, pelo Comercial), `avulsa` (aberta a mao para um servico de cliente sem
 *    proposta) e `interna` (servico da propria empresa). NULL = "nao informada" (so as OS antigas sem proposta).
 *  - POST sem origem (ausente, null ou ''): `venda` se veio `proposta_id`, senao `avulsa` (RN-314.03).
 *  - PUT sem origem: a coluna nao muda (RN-314.04) — o formulario de quem nao mexeu no campo nao apaga nem inventa.
 *  - Fora dos tres valores -> 400 com a mensagem literal (RN-314.02). Caixa e espacos sao tolerados ('  Venda ' -> 'venda').
 *  - Legado (RN-314.05): na subida, OS com `proposta_id` e origem NULL vira `venda`; sem proposta fica NULL — avulsa e interna
 *    nao se adivinham.
 */

const ORIGENS_OS = ['venda', 'avulsa', 'interna'];
const MSG_ORIGEM_INVALIDA = 'Origem da OS inválida: use venda, avulsa ou interna.';

function vazio(v) {
  return v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
}

/**
 * @param {object} corpo  req.body
 * @param {{ criando: boolean }} opcoes
 * @returns {{ erro: string } | { valor: string } | { manter: true }}
 */
function origemDoCorpo(corpo, { criando }) {
  const bruto = corpo ? corpo.origem : undefined;
  if (vazio(bruto)) {
    if (!criando) return { manter: true };
    return { valor: corpo && !vazio(corpo.proposta_id) ? 'venda' : 'avulsa' };
  }
  if (typeof bruto !== 'string') return { erro: MSG_ORIGEM_INVALIDA };
  const valor = bruto.trim().toLowerCase();
  if (!ORIGENS_OS.includes(valor)) return { erro: MSG_ORIGEM_INVALIDA };
  return { valor };
}

module.exports = { ORIGENS_OS, MSG_ORIGEM_INVALIDA, origemDoCorpo };
