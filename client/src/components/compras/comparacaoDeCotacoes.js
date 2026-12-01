/**
 * Etapa 304 (RN-304.03 a 06) — a conta da comparacao de cotacoes lado a lado. Pura: recebe as cotacoes como o
 * `GET /compras/cotacoes/:id` devolve (cabecalho + `itens[]`) e a data de hoje (AAAA-MM-DD, local) e devolve colunas e
 * linhas prontas para a tela. Nada e gravado (B99).
 *
 * Regras do destaque (B100): so com duas ou mais celulas com preco; unidades diferentes na linha -> sem destaque;
 * preco zero ou vazio -> "sem preco", fora da disputa; empate destaca todas. Material repetido na mesma cotacao (B101):
 * menor preco, soma das quantidades, contagem de linhas.
 */

export const MIN_COMPARAR = 2;
export const MAX_COMPARAR = 6;

/** A URL da tela de comparacao para os ids marcados, na ordem dada (RN-304.01). */
export const urlDaComparacao = (ids) => `/compras/cotacoes/comparar?ids=${ids.join(',')}`;

/** Centesimos de centavo: 0.1 + 0.2 e 0.3 empatam. */
const emEscala = (v) => Math.round(Number(v) * 10000);
const precoValido = (v) => {
  const n = Number(v);
  return v !== null && v !== undefined && v !== '' && Number.isFinite(n) && n > 0 ? n : null;
};
const unidadeNormalizada = (u) => String(u ?? '').trim().toUpperCase();
const dataISO = (v) => {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v || ''));
  return m ? m[1] : null;
};

export function montarComparacao(cotacoes, hojeISO) {
  const lista = Array.isArray(cotacoes) ? cotacoes : [];
  const linhasPorMaterial = new Map();

  for (const c of lista) {
    for (const it of Array.isArray(c.itens) ? c.itens : []) {
      // Fase 2 (5): a DDL deixa `material_id` NULL; a linha sem material vira linha propria, nunca se junta a outra.
      const semMaterial = it.material_id === null || it.material_id === undefined;
      const materialId = semMaterial ? `item-${it.id}` : it.material_id;
      if (!linhasPorMaterial.has(materialId)) {
        const rotulo = [it.codigo, it.descricao].filter((p) => p !== null && p !== undefined && String(p).trim() !== '').join(' — ');
        linhasPorMaterial.set(materialId, {
          material_id: materialId, rotulo: rotulo || (semMaterial ? 'Item sem material' : `Material #${materialId}`), celulas: {},
        });
      }
      const linha = linhasPorMaterial.get(materialId);
      const preco = precoValido(it.valor_unitario);
      const atual = linha.celulas[c.id];
      if (!atual) {
        linha.celulas[c.id] = { preco, quantidade: Number(it.quantidade) || 0, unidade: it.unidade || '', linhas: 1, menor: false };
      } else {
        atual.linhas += 1;
        // Fase 5 (3): o mesmo material em unidades diferentes DENTRO da cotacao (10 UN e 1 CX) nao se soma: a celula
        // fica com as unidades juntas, sem quantidade, e a linha perde o destaque como nas unidades diferentes entre colunas.
        if (unidadeNormalizada(it.unidade) !== unidadeNormalizada(atual.unidade) && !atual.unidadeMista) {
          atual.unidadeMista = true;
          atual.unidade = `${atual.unidade} / ${it.unidade || ''}`;
          atual.quantidade = null;
        }
        if (!atual.unidadeMista) atual.quantidade += Number(it.quantidade) || 0;
        if (preco !== null && (atual.preco === null || preco < atual.preco)) atual.preco = preco;
      }
    }
  }

  const linhas = [...linhasPorMaterial.values()].map((linha) => {
    const celulas = {};
    for (const c of lista) celulas[c.id] = linha.celulas[c.id] || null;
    const presentes = Object.values(celulas).filter(Boolean);
    // Fase 2 (6): as unidades so se comparam entre as celulas com preco (as que disputam o destaque).
    const comPreco = presentes.filter((x) => x.preco !== null);
    const unidades = new Set(comPreco.map((x) => unidadeNormalizada(x.unidade)));
    const unidadesDiferentes = unidades.size > 1 || comPreco.some((x) => x.unidadeMista);
    if (!unidadesDiferentes && comPreco.length >= 2) {
      const menor = Math.min(...comPreco.map((x) => emEscala(x.preco)));
      for (const x of comPreco) x.menor = emEscala(x.preco) === menor;
    }
    return { material_id: linha.material_id, rotulo: linha.rotulo, unidadesDiferentes, celulas };
  });

  const colunas = lista.map((c) => {
    const validade = dataISO(c.validade);
    const itens = Array.isArray(c.itens) ? c.itens : [];
    return {
      id: c.id,
      numero: c.numero,
      fornecedor_nome: c.fornecedor_nome,
      data_cotacao: c.data_cotacao,
      validade: c.validade,
      status: c.status,
      valor_total: c.valor_total,
      pedido_id: c.pedido_id,
      pedido_numero: c.pedido_numero,
      vencida: Boolean(validade && hojeISO && validade < hojeISO),
      semItens: itens.length === 0,
      cotados: linhas.filter((l) => l.celulas[c.id]).length,
    };
  });

  return { colunas, linhas };
}
