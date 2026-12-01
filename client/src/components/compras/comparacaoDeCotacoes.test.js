/**
 * Etapa 304 (RN-304.03 a 06, B100, B101) — a conta da comparacao de cotacoes, sem tela.
 * A tela (`CompararCotacoes.js`) so desenha o que `montarComparacao` devolve; as regras do destaque moram aqui.
 */
import { montarComparacao } from './comparacaoDeCotacoes';

const HOJE = '2026-12-01';
const cot = (id, extra = {}) => ({
  id, numero: `COT-${id}`, fornecedor_id: id * 10, fornecedor_nome: `Fornecedor ${id}`, valor_total: 0,
  data_cotacao: '2026-11-20', validade: '2026-12-10', status: 'em_analise', itens: [], ...extra,
});
const item = (material_id, valor_unitario, extra = {}) => ({
  material_id, codigo: `M-${material_id}`, descricao: `Material ${material_id}`, unidade: 'UN', quantidade: 1, valor_unitario, ...extra,
});
const celula = (r, materialId, cotacaoId) => r.linhas.find((l) => l.material_id === materialId).celulas[cotacaoId];

describe('Etapa 304 — montarComparacao', () => {
  test('(304p1) RN-304.04 uma linha por material, na ordem da primeira aparicao; ausente e null (nao cotado)', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 10), item(51, 3)] }),
      cot(2, { itens: [item(52, 8), item(50, 9)] }),
    ], HOJE);
    expect(r.linhas.map((l) => l.material_id)).toEqual([50, 51, 52]);
    expect(r.linhas[0].rotulo).toBe('M-50 — Material 50');
    expect(celula(r, 51, 2)).toBeNull();
    expect(celula(r, 52, 1)).toBeNull();
    expect(celula(r, 51, 1)).toMatchObject({ preco: 3, quantidade: 1, unidade: 'UN', linhas: 1 });
  });

  test('(304p2) RN-304.05 o menor preco da linha ganha o selo; os outros nao; empate destaca os dois', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 10), item(51, 5)] }),
      cot(2, { itens: [item(50, 9.5), item(51, 5)] }),
      cot(3, { itens: [item(50, 12)] }),
    ], HOJE);
    expect([1, 2, 3].map((c) => celula(r, 50, c).menor)).toEqual([false, true, false]);
    expect(celula(r, 51, 1).menor).toBe(true);
    expect(celula(r, 51, 2).menor).toBe(true);
  });

  test('(304p3) RN-304.05 so uma cotacao com preco na linha -> sem selo (nada a comparar)', () => {
    const r = montarComparacao([cot(1, { itens: [item(50, 10)] }), cot(2, { itens: [item(51, 4)] })], HOJE);
    expect(celula(r, 50, 1).menor).toBe(false);
    expect(celula(r, 51, 2).menor).toBe(false);
  });

  test('(304p4) B100 preco zero ou vazio vira "sem preco" (null) e nao disputa; o menor e entre os que tem preco', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 0)] }),
      cot(2, { itens: [item(50, null)] }),
      cot(3, { itens: [item(50, 7)] }),
      cot(4, { itens: [item(50, 8)] }),
    ], HOJE);
    expect(celula(r, 50, 1)).toMatchObject({ preco: null, menor: false });
    expect(celula(r, 50, 2)).toMatchObject({ preco: null, menor: false });
    expect(celula(r, 50, 3).menor).toBe(true);
    expect(celula(r, 50, 4).menor).toBe(false);
  });

  test('(304p5) B100 unidades diferentes na linha -> nenhum selo e a linha marcada; caixa e espaco nao contam como diferenca', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 10, { unidade: 'KG' }), item(51, 4, { unidade: 'un ' })] }),
      cot(2, { itens: [item(50, 2, { unidade: 'UN' }), item(51, 5, { unidade: 'UN' })] }),
    ], HOJE);
    const l50 = r.linhas.find((l) => l.material_id === 50);
    expect(l50.unidadesDiferentes).toBe(true);
    expect([celula(r, 50, 1).menor, celula(r, 50, 2).menor]).toEqual([false, false]);
    const l51 = r.linhas.find((l) => l.material_id === 51);
    expect(l51.unidadesDiferentes).toBe(false);
    expect(celula(r, 51, 1).menor).toBe(true);
  });

  test('(304p6) B101 o mesmo material duas vezes na cotacao: menor preco, soma das quantidades, "2 linhas"', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 10, { quantidade: 2 }), item(50, 8, { quantidade: 3 })] }),
      cot(2, { itens: [item(50, 9)] }),
    ], HOJE);
    expect(celula(r, 50, 1)).toMatchObject({ preco: 8, quantidade: 5, linhas: 2, menor: true });
    expect(celula(r, 50, 2).menor).toBe(false);
    // RN-304.06: "itens cotados" conta MATERIAIS, nao linhas — as duas linhas do 50 sao um material so.
    expect(r.colunas[0].cotados).toBe(1);
  });

  test('(304p7) RN-304.05 compara em centesimos de centavo: 0.1+0.2 empata com 0.3', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 0.1 + 0.2)] }),
      cot(2, { itens: [item(50, 0.3)] }),
      cot(3, { itens: [item(50, 0.3001)] }),
    ], HOJE);
    expect([1, 2, 3].map((c) => celula(r, 50, c).menor)).toEqual([true, true, false]);
  });

  test('(304p9) Fase 2 (2) material repetido com uma linha sem preco: o preco da celula e o da linha com preco, e disputa', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 0), item(50, 10)] }),
      cot(2, { itens: [item(50, 12)] }),
      cot(3, { itens: [item(50, 0), item(50, null)] }),
    ], HOJE);
    expect(celula(r, 50, 1)).toMatchObject({ preco: 10, linhas: 2, menor: true });
    expect(celula(r, 50, 3)).toMatchObject({ preco: null, linhas: 2, menor: false });
  });

  test('(304p10) Fase 2 (5) item sem material vira linha propria, nunca se junta ao de outra cotacao', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(null, 10, { id: 901, codigo: null, descricao: 'Avulso A' })] }),
      cot(2, { itens: [item(null, 5, { id: 902, codigo: null, descricao: 'Avulso B' })] }),
    ], HOJE);
    expect(r.linhas.map((l) => l.rotulo)).toEqual(['Avulso A', 'Avulso B']);
    expect(r.linhas.every((l) => Object.values(l.celulas).filter(Boolean).length === 1)).toBe(true);
    expect(r.linhas.some((l) => Object.values(l.celulas).some((x) => x && x.menor))).toBe(false);
  });

  test('(304p11) Fase 2 (3) codigo vazio: o rotulo e so a descricao, sem "null —"', () => {
    const r = montarComparacao([cot(1, { itens: [item(50, 1, { codigo: '  ' })] }), cot(2, { itens: [item(50, 2, { codigo: null })] })], HOJE);
    expect(r.linhas[0].rotulo).toBe('Material 50');
  });

  test('(304p12) Fase 2 (6) unidade diferente numa celula SEM preco nao apaga o destaque das que tem', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 10, { unidade: 'UN' })] }),
      cot(2, { itens: [item(50, 0, { unidade: 'KG' })] }),
      cot(3, { itens: [item(50, 12, { unidade: 'UN' })] }),
    ], HOJE);
    expect(r.linhas[0].unidadesDiferentes).toBe(false);
    expect(celula(r, 50, 1).menor).toBe(true);
  });

  test('(304p13) Fase 5 (3) o mesmo material em duas unidades DENTRO da cotacao: nao soma, sem destaque na linha', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 5, { quantidade: 10, unidade: 'UN' }), item(50, 100, { quantidade: 1, unidade: 'CX' })] }),
      cot(2, { itens: [item(50, 6, { quantidade: 10, unidade: 'UN' })] }),
    ], HOJE);
    expect(celula(r, 50, 1)).toMatchObject({ quantidade: null, unidade: 'UN / CX', linhas: 2, menor: false });
    expect(r.linhas[0].unidadesDiferentes).toBe(true);
    expect(celula(r, 50, 2).menor).toBe(false);
    // as duas cotacoes mistas do mesmo jeito ("UN / CX" nas duas): a marca igual nao pode liberar o destaque
    const r2 = montarComparacao([
      cot(1, { itens: [item(50, 5, { unidade: 'UN' }), item(50, 100, { unidade: 'CX' })] }),
      cot(2, { itens: [item(50, 6, { unidade: 'UN' }), item(50, 90, { unidade: 'CX' })] }),
    ], HOJE);
    expect(r2.linhas[0].unidadesDiferentes).toBe(true);
    expect([celula(r2, 50, 1).menor, celula(r2, 50, 2).menor]).toEqual([false, false]);
  });

  test('(304p8) RN-304.03/06 colunas: vencida pela data local, sem itens, itens cotados', () => {
    const r = montarComparacao([
      cot(1, { validade: '2026-11-30', itens: [item(50, 1)] }),
      cot(2, { validade: '2026-12-01', itens: [item(50, 1), item(51, 1)] }),
      cot(3, { validade: null, valor_total: 1500 }),
    ], HOJE);
    expect(r.colunas.map((c) => c.vencida)).toEqual([true, false, false]);
    expect(r.colunas.map((c) => c.semItens)).toEqual([false, false, true]);
    expect(r.colunas.map((c) => c.cotados)).toEqual([1, 2, 0]);
    expect(r.colunas[2].valor_total).toBe(1500);
  });
});
