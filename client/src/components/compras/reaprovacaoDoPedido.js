/**
 * Etapa 329 (RN-PC.13b, RN-329.05, B133) — o aviso, ANTES de salvar, de que o pedido aprovado volta para aprovação.
 *
 * Quem decide é o servidor (`server/services/compras/reaprovacaoDoPedido.js`): o `PUT` do pedido aprovado (ou enviado) que muda o
 * fornecedor, os itens, a quantidade de um item ou o valor total grava `pendente` e devolve `voltou_para_aprovacao`. A tela só repete a
 * comparação para avisar: o retrato do pedido como abriu contra o que está na tela. O valor total é o do servidor (o `totais` do `GET`
 * ou do `/calcular`) — a tela não soma (RN-39.05).
 */
export const LITERAL_AVISO_APROVADO = 'Este pedido está aprovado. Mudar valor, quantidade ou fornecedor faz ele voltar para aprovação.';
export const LITERAL_VOLTOU_PARA_APROVACAO = 'Pedido de compra atualizado — voltou para aprovação.';
export const STATUS_APROVADO_OU_DEPOIS = ['aprovado', 'enviado', 'recebido'];

const MOTIVO = {
  fornecedor: 'o fornecedor',
  itens: 'os itens (incluído ou retirado)',
  quantidade: 'a quantidade de um item',
  valor: 'o valor total',
};

const qtd = (v) => Number((Number(v) || 0).toFixed(6));
const unidadeDaLinha = (it) => { const u = String(it.unidade_compra || '').trim().toLowerCase(); return u === 'pç' ? 'pc' : u; };
const centavos = (v) => Math.round((Number(v) || 0) * 100);

/** `{ fornecedor, centavos (null = desconhecido), itens: Map<material, quantidades ordenadas> }`. */
export function retratoDoPedido(fornecedorId, itens, totalGeral) {
  const mapa = new Map();
  (itens || []).forEach((it) => {
    const k = String(it.material_id);
    if (!mapa.has(k)) mapa.set(k, []);
    // Etapa 330 (RN-330.06): a quantidade vai com a unidade de compra (a mesma conta do servidor; `pç` gravado como `pc`).
    mapa.get(k).push(`${unidadeDaLinha(it)}|${qtd(it.quantidade)}`);
  });
  mapa.forEach((lista) => lista.sort());
  return {
    fornecedor: fornecedorId == null ? '' : String(fornecedorId),
    centavos: totalGeral == null ? null : centavos(totalGeral),
    itens: mapa,
  };
}

/** As chaves que mudaram, na ordem do motivo do servidor. Total desconhecido de um dos lados não conta. */
export function motivosDaVolta(antes, depois) {
  if (!antes || !depois) return [];
  const motivos = [];
  if (antes.fornecedor !== depois.fornecedor) motivos.push('fornecedor');
  const mesmos = antes.itens.size === depois.itens.size
    && [...antes.itens.keys()].every((k) => depois.itens.has(k) && depois.itens.get(k).length === antes.itens.get(k).length);
  if (!mesmos) motivos.push('itens');
  const qtdMudou = [...antes.itens.entries()].some(([k, lista]) => {
    const nova = depois.itens.get(k);
    return nova && nova.length === lista.length && lista.some((q, i) => q !== nova[i]);
  });
  if (qtdMudou) motivos.push('quantidade');
  if (antes.centavos != null && depois.centavos != null && antes.centavos !== depois.centavos) motivos.push('valor');
  return motivos;
}

function juntar(partes) {
  if (partes.length <= 1) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`;
}

export const textoDaVolta = (motivos) => `Ao salvar, este pedido volta para Pendente e precisa ser aprovado de novo (mudou: ${
  juntar(motivos.map((m) => MOTIVO[m]))}).`;
