/**
 * Etapa 322 (RN-322.01 a 06, B129) — copiar um pedido de compra anterior.
 *
 * Pedido do Compras (03/12/2026): "Um botão cria um pedido novo a partir de um anterior, com fornecedor, itens e condições." O
 * botão **Copiar** (lista e formulário de edição) abre `/compras/pedidos/novo?copiar=<id>`; o formulário lê a origem pelo
 * `GET /compras/pedidos/:id` e a põe no MESMO formato do rascunho da Etapa 321, para reusar a mesma reposição (que já deixa de
 * fora, com aviso, o fornecedor inativo e a OS que fechou). Nada é gravado até **Salvar pedido** (o `POST` normal).
 *
 * O que NÃO vem da origem, de propósito: número (o servidor gera), data do pedido (hoje), previsão de entrega (outra compra, outro
 * prazo), status (Pendente — a cópia é um pedido novo, que passa pela aprovação), cancelamento, cotação e solicitação ligadas,
 * quantidades recebidas e o código do fornecedor do item (o servidor recalcula ao salvar). Material desativado desde a origem
 * (`material_ativo === 0`, Etapa 322 no `GET /:id`) fica de fora; a OS digitada antiga do cabeçalho também (não se aceita mais
 * texto novo desde a Etapa 311).
 */
// As chaves de CONDICOES_VAZIAS e ENCARGOS_VAZIOS do formulario (as que o payload manda sempre).
const CONDICOES_DO_PEDIDO = [
  'condicao_pagamento', 'frete_modalidade', 'transportadora', 'transportadora_telefone', 'via_transporte', 'tabela_preco', 'contato',
  'local_entrega', 'local_cobranca',
];
const ENCARGOS_DO_PEDIDO = ['total_icms_st', 'valor_frete', 'total_desconto'];

export const literalCopia = (numero) => `Cópia do pedido ${numero}: confira e clique em Salvar pedido — nada foi gravado ainda. `
  + 'Não foram copiados o número, as datas, o status e o que já foi recebido.';
export const LITERAL_FALHA_COPIA = 'Não foi possível carregar o pedido a copiar.';

const texto = (v) => (v == null ? '' : String(v));
const rotulo = (it) => it.codigo || it.descricao || `material ${it.material_id}`;

/** `{ dados, avisos }`: `dados` no formato do rascunho; `avisos` o que a cópia deixou de fora antes de repor. */
export function pedidoParaCopia(p) {
  const pedido = p || {};
  const avisos = [];
  const itens = Array.isArray(pedido.itens) ? pedido.itens : [];
  const inativos = itens.filter((it) => it.material_ativo === 0);
  if (inativos.length) {
    avisos.push(`Materiais inativos que não foram copiados: ${[...new Set(inativos.map(rotulo))].join(', ')}.`);
  }
  const osDigitada = pedido.os_id == null && texto(pedido.os_texto).trim() !== '';
  if (osDigitada) {
    avisos.push(`A OS digitada (antiga) ${texto(pedido.os_texto).trim()} não foi copiada — escolha uma OS cadastrada ou Estoque (sem OS).`);
  }
  const copiados = itens.filter((it) => it.material_ativo !== 0);
  // O IPI do pedido é o que a maioria dos itens usa (a mesma conta da edição).
  const contagem = {};
  copiados.forEach((it) => { const k = String(Number(it.ipi_percentual) || 0); contagem[k] = (contagem[k] || 0) + 1; });
  const maisUsado = Object.entries(contagem).sort((a, b) => b[1] - a[1])[0];
  return {
    avisos,
    dados: {
      fornecedorId: texto(pedido.fornecedor_id),
      fornecedorNome: pedido.fornecedor_nome || (pedido.fornecedor && pedido.fornecedor.nome) || '',
      osId: texto(pedido.os_id),
      osNumero: texto(pedido.os_numero),
      dataPedido: '',
      previsaoEntrega: '',
      observacoes: texto(pedido.observacoes),
      condicoes: Object.fromEntries(CONDICOES_DO_PEDIDO.map((k) => [k, texto(pedido[k])])),
      // Encargo 0 volta vazio: é o "não informado" do formulário novo.
      encargos: Object.fromEntries(ENCARGOS_DO_PEDIDO.map((k) => [k, Number(pedido[k]) ? String(pedido[k]) : ''])),
      ipiPadrao: maisUsado ? Number(maisUsado[0]) || 0 : 0,
      itens: copiados.map((it) => ({
        material_id: it.material_id,
        codigo: texto(it.codigo),
        descricao: texto(it.descricao),
        unidade: texto(it.unidade) || 'UN',
        quantidade: texto(it.quantidade),
        valor_unitario: texto(it.valor_unitario),
        ipi_percentual: Number(it.ipi_percentual) || 0,
        ncm: texto(it.ncm),
        peso_unitario: texto(it.peso_unitario),
        // Etapa 330 (RN-330.08): a unidade de compra e o peso total vão como estão (a linha antiga ganha a do material no formulário).
        unidade_compra: texto(it.unidade_compra),
        peso_total: texto(it.peso_total),
        observacao: texto(it.observacao),
        os_texto: texto(it.os_texto),
        // Etapa 324 (RN-324.07): a divisao do item vem junto (a OS que fechou tira a divisao inteira, com aviso, na reposicao).
        ...(Array.isArray(it.destinos) && it.destinos.length ? { destinos: it.destinos.map((d) => ({
          tipo: d.tipo, os_id: texto(d.os_id), os_numero: texto(d.os_numero), setor: texto(d.setor), quantidade: texto(d.quantidade),
        })) } : {}),
      })),
    },
  };
}
