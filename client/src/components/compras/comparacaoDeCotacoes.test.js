/**
 * Etapa 304 (RN-304.03 a 06, B100, B101) — a conta da comparacao de cotacoes, sem tela.
 * A tela (`CompararCotacoes.js`) so desenha o que `montarComparacao` devolve; as regras do destaque moram aqui.
 */
import * as XLSX from 'xlsx';
import { montarComparacao, planilhaDaComparacao } from './comparacaoDeCotacoes';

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

/**
 * Etapa 305 (RN-305.03 a 06, B104) — a planilha da comparacao. Traduz o retorno de `montarComparacao`; o destaque vem de
 * `cel.menor`, nunca recalculado aqui.
 */
describe('Etapa 305 — planilhaDaComparacao', () => {
  const folha = (folhas, nome) => folhas.find((f) => f.name === nome).data;

  test('(305p1) RN-305.02/04 duas folhas; Comparação com 3 colunas por cotacao na ordem da tela, numero como numero', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 10, { quantidade: 2 }), item(51, 3)] }),
      cot(2, { itens: [item(50, 9.5, { quantidade: 4 })] }),
    ], HOJE);
    const folhas = planilhaDaComparacao(r);
    expect(folhas.map((f) => f.name)).toEqual(['Comparação', 'Cotações']);
    const linhas = folha(folhas, 'Comparação');
    expect(Object.keys(linhas[0])).toEqual([
      'Material', 'Preço unit. COT-1', 'Qtd COT-1', 'Un COT-1', 'Preço unit. COT-2', 'Qtd COT-2', 'Un COT-2',
      'Menor preço', 'Fornecedor do menor preço',
    ]);
    expect(linhas[0]).toEqual({
      Material: 'M-50 — Material 50', 'Preço unit. COT-1': 10, 'Qtd COT-1': 2, 'Un COT-1': 'UN',
      'Preço unit. COT-2': 9.5, 'Qtd COT-2': 4, 'Un COT-2': 'UN', 'Menor preço': 9.5, 'Fornecedor do menor preço': 'Fornecedor 2',
    });
    // material que a cotacao 2 nao tem: "não cotado", sem quantidade nem unidade; sem destaque (so uma com preco)
    expect(linhas[1]).toEqual({
      Material: 'M-51 — Material 51', 'Preço unit. COT-1': 3, 'Qtd COT-1': 1, 'Un COT-1': 'UN',
      'Preço unit. COT-2': 'não cotado', 'Qtd COT-2': '', 'Un COT-2': '', 'Menor preço': '', 'Fornecedor do menor preço': '',
    });
  });

  test('(305p2) RN-305.04 sem preço, empate, unidades diferentes, unidade mista e "2 linhas"', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(50, 5), item(51, 0), item(52, 7, { unidade: 'KG' }), item(53, 2, { unidade: 'UN' }), item(53, 3, { unidade: 'CX' }), item(54, 1), item(54, 2)] }),
      cot(2, { fornecedor_nome: '', itens: [item(50, 5), item(51, 4), item(52, 6, { unidade: 'UN' }), item(53, 1), item(54, 1)] }),
    ], HOJE);
    const [l50, l51, l52, l53, l54] = folha(planilhaDaComparacao(r), 'Comparação');
    // empate: os dois; fornecedor vazio cai para o rotulo da cotacao
    expect([l50['Menor preço'], l50['Fornecedor do menor preço']]).toEqual([5, 'Fornecedor 1 / COT-2']);
    // preco zero: "sem preço" com a quantidade e a unidade; nao disputa (so uma com preco -> sem destaque)
    expect([l51['Preço unit. COT-1'], l51['Qtd COT-1'], l51['Un COT-1'], l51['Menor preço']]).toEqual(['sem preço', 1, 'UN', '']);
    // unidades diferentes na linha: o aviso no lugar do fornecedor, sem menor preco
    expect([l52['Menor preço'], l52['Fornecedor do menor preço']]).toEqual(['', 'Unidades diferentes — compare com cuidado']);
    // unidade mista dentro da cotacao: sem quantidade, as unidades juntas e as 2 linhas
    expect([l53['Preço unit. COT-1'], l53['Qtd COT-1'], l53['Un COT-1']]).toEqual([2, '', 'UN / CX (2 linhas)']);
    // material repetido na mesma unidade: soma e "(2 linhas)"
    expect([l54['Qtd COT-1'], l54['Un COT-1']]).toEqual([2, 'UN (2 linhas)']);
  });

  test('(305p3) RN-305.03 rotulo: numero vazio vira #id; rotulo repetido ganha (#id) e nenhuma coluna se perde', () => {
    const r = montarComparacao([
      cot(7, { numero: 'COT-X', itens: [item(50, 1)] }),
      cot(8, { numero: 'COT-X', itens: [item(50, 2)] }),
      cot(9, { numero: null, itens: [item(50, 3)] }),
    ], HOJE);
    const folhas = planilhaDaComparacao(r);
    const chaves = Object.keys(folha(folhas, 'Comparação')[0]);
    expect(chaves.filter((k) => k.startsWith('Preço unit.'))).toEqual(['Preço unit. COT-X', 'Preço unit. COT-X (#8)', 'Preço unit. #9']);
    expect(folha(folhas, 'Comparação')[0]['Preço unit. COT-X (#8)']).toBe(2);
    expect(folha(folhas, 'Cotações').map((c) => c['Cotação'])).toEqual(['COT-X', 'COT-X (#8)', '#9']);
  });

  test('(305p4) RN-305.05 folha Cotações: datas, vencida, situacao, itens e valor total como numero', () => {
    const r = montarComparacao([
      cot(1, { pedido_cotacao_nome: 'Chapas', pedido_cotacao_prazo: '2026-12-30', validade: '2026-11-30', status: 'rejeitado', valor_total: 36.5, itens: [item(50, 1)] }),
      cot(2, { data_cotacao: null, validade: null, status: null, valor_total: null, fornecedor_nome: null, itens: [item(50, 1), item(51, 1)] }),
      cot(3, { status: 'em_analise', valor_total: '1500.25' }),
    ], HOJE);
    expect(folha(planilhaDaComparacao(r), 'Cotações')).toEqual([
      { 'Cotação': 'COT-1', Fornecedor: 'Fornecedor 1', Data: '20/11/2026', Validade: '30/11/2026', Vencida: 'Sim', 'Situação': 'Rejeitado',
        'Itens cotados': 1, 'Materiais na comparação': 2, 'Valor total': 36.5, 'Pedido de cotação': 'Chapas', 'Prazo do pedido de cotação': '30/12/2026' },
      { 'Cotação': 'COT-2', Fornecedor: '', Data: '', Validade: '', Vencida: 'Não', 'Situação': 'Em análise',
        'Itens cotados': 2, 'Materiais na comparação': 2, 'Valor total': 0, 'Pedido de cotação': '', 'Prazo do pedido de cotação': '' },
      { 'Cotação': 'COT-3', Fornecedor: 'Fornecedor 3', Data: '20/11/2026', Validade: '10/12/2026', Vencida: 'Não', 'Situação': 'Em análise',
        'Itens cotados': 0, 'Materiais na comparação': 2, 'Valor total': 1500.25, 'Pedido de cotação': '', 'Prazo do pedido de cotação': '' },
    ]);
  });

  test('(305p5) RN-305.06 com o xlsx de verdade: preco, quantidade, menor preco e total gravados como numero (tipo n)', () => {
    const r = montarComparacao([
      cot(1, { valor_total: 20, itens: [item(50, 10, { quantidade: 2 })] }),
      cot(2, { valor_total: 19, itens: [item(50, 9.5, { quantidade: 2 })] }),
    ], HOJE);
    const [comparacao, cotacoes] = planilhaDaComparacao(r);
    const ws = XLSX.utils.json_to_sheet(comparacao.data);
    // linha 2 (a 1 e o titulo): B=preco COT-1, C=qtd COT-1, E=preco COT-2, H=menor preco
    expect(['B2', 'C2', 'E2', 'H2'].map((c) => [ws[c].t, ws[c].v])).toEqual([['n', 10], ['n', 2], ['n', 9.5], ['n', 9.5]]);
    expect([ws.A1.v, ws.H1.v]).toEqual(['Material', 'Menor preço']);
    const ws2 = XLSX.utils.json_to_sheet(cotacoes.data);
    expect([ws2.I1.v, ws2.I2.t, ws2.I2.v, ws2.G2.t]).toEqual(['Valor total', 'n', 20, 'n']);
  });
});

describe('Etapa 305 — planilhaDaComparacao, Fase 2', () => {
  test('(305p6) Fase 2 (2) a 1a linha "não cotado" na cotacao A: toda linha tem toda chave, titulos na ordem (xlsx real)', () => {
    const r = montarComparacao([
      cot(1, { itens: [item(51, 3)] }),
      cot(2, { itens: [item(50, 9), item(51, 4)] }),
    ], HOJE);
    // a 1a linha da tabela e o 51 (aparece primeiro na cotacao 1); o 50 so a 2 cotou
    const data = planilhaDaComparacao(r)[0].data;
    const chaves = Object.keys(data[0]);
    for (const row of data) expect(Object.keys(row)).toEqual(chaves);
    const ws = XLSX.utils.json_to_sheet(data);
    expect(['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1', 'I1'].map((c) => ws[c].v)).toEqual([
      'Material', 'Preço unit. COT-1', 'Qtd COT-1', 'Un COT-1', 'Preço unit. COT-2', 'Qtd COT-2', 'Un COT-2', 'Menor preço', 'Fornecedor do menor preço',
    ]);
    expect([ws.B3.v, ws.C3.v, ws.D3.v, ws.E3.v]).toEqual(['não cotado', '', '', 9]);
  });

  test('(305p7) Fase 2 (3) nenhuma cotacao com itens: a folha Comparação tem uma linha que explica, com os titulos', () => {
    const r = montarComparacao([cot(1), cot(2)], HOJE);
    const [comparacao, cotacoes] = planilhaDaComparacao(r);
    expect(comparacao.data).toEqual([{
      Material: 'Nenhuma das cotações tem itens', 'Preço unit. COT-1': '', 'Qtd COT-1': '', 'Un COT-1': '',
      'Preço unit. COT-2': '', 'Qtd COT-2': '', 'Un COT-2': '', 'Menor preço': '', 'Fornecedor do menor preço': '',
    }]);
    expect(cotacoes.data.map((c) => c['Materiais na comparação'])).toEqual([0, 0]);
  });
});

describe('Etapa 305 — planilhaDaComparacao, Fase 5', () => {
  test('(305p8) Fase 5 (1) o sufixo (#id) que cai num rotulo existente nao apaga coluna: tres cotacoes, tres colunas', () => {
    const r = montarComparacao([
      cot(1, { numero: 'X (#3)', itens: [item(50, 1)] }),
      cot(2, { numero: 'X', itens: [item(50, 2)] }),
      cot(3, { numero: 'X', itens: [item(50, 3)] }),
    ], HOJE);
    const [comparacao, cotacoes] = planilhaDaComparacao(r);
    const precos = Object.entries(comparacao.data[0]).filter(([k]) => k.startsWith('Preço unit.'));
    expect(precos).toEqual([['Preço unit. X (#3)', 1], ['Preço unit. X', 2], ['Preço unit. X (#3-2)', 3]]);
    expect(new Set(cotacoes.data.map((c) => c['Cotação'])).size).toBe(3);
  });
});
