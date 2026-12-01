/**
 * Etapa 303 (RN-303.06) — o seletor de fornecedor do pedido de compra e da cotação mostra só os ativos.
 *
 * A lista inteira continua no estado da tela (é dela que saem o endereço do fornecedor e o documento): o filtro é só na hora de
 * montar as opções. O fornecedor já GRAVADO no documento aberto para edição continua na lista mesmo inativo, marcado "(inativo)" —
 * o servidor aceita salvar com ele (manter o mesmo passa, B97) e recusa trocar para outro inativo.
 * `status` NULL (legado) ou ausente (o fornecedor que o F2 acabou de criar volta sem `status`) conta como ativo, como no servidor.
 */
export const fornecedorInativo = (f) => String((f && f.status) || '').trim().toLowerCase() === 'inativo';

export function fornecedoresParaEscolha(lista, idGravado) {
  const gravado = idGravado == null ? '' : String(idGravado);
  return (Array.isArray(lista) ? lista : [])
    .filter((f) => !fornecedorInativo(f) || (gravado !== '' && String(f.id) === gravado));
}

export const rotuloDoFornecedor = (f) => (fornecedorInativo(f) ? `${f.razao_social} (inativo)` : f.razao_social);

export const AVISO_FORNECEDOR_INATIVO_PEDIDO = 'Fornecedor inativo — o pedido pode ser salvo com ele, mas ele não pode ser escolhido em '
  + 'pedidos novos. Para voltar a usá-lo, reative-o em Compras → Fornecedores.';
export const AVISO_FORNECEDOR_INATIVO_COTACAO = 'Fornecedor inativo — a cotação pode ser salva com ele, mas ele não pode ser escolhido em '
  + 'cotações novas. Para voltar a usá-lo, reative-o em Compras → Fornecedores.';
