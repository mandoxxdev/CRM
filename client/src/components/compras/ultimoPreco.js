/**
 * Etapa 308 (RN-308.03 a 06) — o último preço comprado de cada material, abaixo do valor unitário no pedido de compra e na cotação.
 *
 * Lê `GET /compras/pedidos-aux/ultimos-precos` (porta do módulo Compras — o comprador comum alcança; B111). Só pedido conta (B109).
 * O hook devolve `null` enquanto não leu (sem material, carregando ou falhou): aí a tela não mostra nada. O aviso de preço fora do
 * comum (dobro ou metade, na mesma unidade — B110) só avisa: o salvar manda o valor digitado.
 */
import React, { useEffect, useState } from 'react';
import api from '../../services/api';

export const URL_ULTIMOS_PRECOS = '/compras/pedidos-aux/ultimos-precos';

const moeda = (v) => Number(v || 0).toLocaleString('pt-BR', {
  style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4,
});
const dataBR = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};
const unidadeNormal = (u) => String(u == null ? '' : u).trim().toUpperCase();

/** As linhas do rótulo: "R$ 12,50/UN · FORN X · PC-… · 10/11/2026" (o nome só quando pedido). */
function descrever(linha, comNome) {
  const partes = [`${moeda(linha.valor_unitario)}/${linha.unidade || 'UN'}`];
  if (comNome && linha.fornecedor_nome) partes.push(linha.fornecedor_nome);
  if (linha.numero) partes.push(linha.numero);
  const d = dataBR(linha.data);
  if (d) partes.push(d);
  return partes.join(' · ');
}

/** A referência do item: a do fornecedor escolhido, senão a última de qualquer fornecedor (RN-308.03). */
export function referenciaDoItem(precos, materialId) {
  const info = precos && precos[materialId];
  if (!info || !info.ultimo) return null;
  return info.do_fornecedor || info.ultimo;
}

/** RN-308.05 — o texto do aviso, ou null. `valor` é o digitado (string ou número). */
export function avisoDePreco(valor, referencia, unidadeDoItem) {
  const v = Number(valor);
  const r = referencia ? Number(referencia.valor_unitario) : 0;
  if (!(v > 0) || !(r > 0)) return null;
  if (unidadeNormal(referencia.unidade) !== unidadeNormal(unidadeDoItem)) return null;
  if (v > 2 * r) return `Atenção: ${moeda(v)} é mais que o dobro do último preço (${moeda(r)}). Confira antes de salvar.`;
  if (v < r / 2) return `Atenção: ${moeda(v)} é menos que a metade do último preço (${moeda(r)}). Confira antes de salvar.`;
  return null;
}

/** RN-308.06 — uma leitura por conjunto de materiais + fornecedor (+ pedido em edição). */
export function useUltimosPrecos(itens, fornecedorId, excluirPedido) {
  const ids = [...new Set((itens || []).map((it) => Number(it.material_id)).filter((n) => Number.isInteger(n) && n > 0))]
    .sort((a, b) => a - b);
  const chave = `${ids.join(',')}|${fornecedorId || ''}|${excluirPedido || ''}`;
  const [precos, setPrecos] = useState(null);
  useEffect(() => {
    setPrecos(null);
    const [lista, forn, excluir] = chave.split('|');
    if (!lista) return undefined;
    let vivo = true;
    const params = { materiais: lista };
    if (forn) params.fornecedor_id = forn;
    if (excluir) params.excluir_pedido = excluir;
    Promise.resolve()
      .then(() => api.get(URL_ULTIMOS_PRECOS, { params }))
      .then((r) => {
        if (vivo && r && r.data && typeof r.data === 'object' && !Array.isArray(r.data)) setPrecos(r.data);
      })
      .catch(() => {});
    return () => { vivo = false; };
  }, [chave]);
  return precos;
}

/**
 * O rótulo, o botão "Usar" e o aviso, abaixo do campo de valor unitário. `travado` (pedido com recebimento, cotação convertida):
 * só o rótulo. `prefixo` distingue os `data-testid` da cotação (`cotacao-`).
 */
export function UltimoPreco({ item, precos, travado, onUsar, prefixo = '' }) {
  const info = precos && precos[item.material_id];
  const ref = referenciaDoItem(precos, item.material_id);
  if (!ref) return null;
  const outro = info.do_fornecedor && info.ultimo && String(info.ultimo.fornecedor_id) !== String(info.do_fornecedor.fornecedor_id)
    ? info.ultimo : null;
  const valorDigitado = String(item.valor_unitario == null ? '' : item.valor_unitario).trim();
  const jaIgual = valorDigitado !== '' && Number(valorDigitado) === Number(ref.valor_unitario);
  // Fase 2 (1): o preço da CX numa linha em UN seria o erro que esta tela existe para pegar — sem botão com unidade diferente.
  const mesmaUnidade = unidadeNormal(ref.unidade) === unidadeNormal(item.unidade);
  const aviso = travado ? null : avisoDePreco(valorDigitado === '' ? 0 : valorDigitado, ref, item.unidade);
  const id = item.material_id;
  return (
    <div className="ultimo-preco" style={{ fontSize: '0.8em', color: '#666', marginTop: 2, maxWidth: 260 }}>
      <div data-testid={`${prefixo}ultimo-preco-${id}`}>
        {info.do_fornecedor ? 'Último deste fornecedor: ' : 'Último: '}
        {descrever(ref, !info.do_fornecedor)}
        {!travado && !jaIgual && mesmaUnidade && (
          <button
            type="button"
            data-testid={`${prefixo}usar-ultimo-preco-${id}`}
            title="Usar o último preço"
            onClick={() => onUsar(String(ref.valor_unitario))}
            style={{ marginLeft: 6, fontSize: '1em', padding: '0 6px', cursor: 'pointer' }}
          >
            Usar
          </button>
        )}
      </div>
      {outro && (
        <div data-testid={`${prefixo}ultimo-preco-outro-${id}`}>Último de outro fornecedor: {descrever(outro, true)}</div>
      )}
      {aviso && (
        <div data-testid={`${prefixo}aviso-preco-${id}`} role="status" style={{ color: '#b45309', fontWeight: 600 }}>
          {aviso}
        </div>
      )}
    </div>
  );
}
