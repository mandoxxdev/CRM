/**
 * Etapa 330 (RN-PC.19; RN-330.01 a 03, B134) — a UNIDADE DE COMPRA do item do pedido (kg, pç, m) e o PESO TOTAL (kg).
 *
 * Resposta do Compras (12/12/2026, pergunta 1): ha fornecedor que cobra por peca, mas o peso tem de ser informado mesmo assim; e ha
 * peca comprada por metro (quantidade e preco em metro) que tambem tem kg. O item guarda a unidade de compra, a quantidade e o preco
 * nessa unidade (o total continua quantidade x preco) e o peso total sempre.
 *
 * - `unidade_compra` e coluna NOVA, nao a `unidade`: a `unidade` e a do estoque (do material), a que o recebimento do almoxarifado le.
 *   Valor gravado `pc` (sem acento); o rotulo e `pç`.
 * - RN-330.01: item com unidade de compra `pc` ou `m` sem `peso_total` > 0 -> 400 que NOMEIA os itens (antes de qualquer escrita).
 * - RN-330.02: item em `kg` -> `peso_total` = `quantidade` (o peso do corpo e ignorado).
 * - RN-330.03: item SEM unidade de compra e o regime antigo (pedido antigo, cotacao, importacao): peso opcional. Quem garante que o
 *   item NOVO nasce com unidade de compra e a tela (B134: exigir no servidor quebrava a cotacao, a importacao e os chamadores diretos).
 */
const UNIDADES_DE_COMPRA = ['kg', 'pc', 'm'];
const ROTULO_UNIDADE_DE_COMPRA = { kg: 'kg', pc: 'pç', m: 'm' };
// Continuacao 3 (Etapa 381, B1917): o campo como a tela, nao o nome da coluna
const UNIDADE_COMPRA_INVALIDA = 'a unidade de compra deve ser kg, pç ou m';
const PESO_TOTAL_INVALIDO = 'o peso total deve ser maior que zero';

const mensagemItensSemPeso = (rotulos) => `Itens sem peso: ${[...new Set(rotulos)].join(', ')} — informe o peso total (kg) de cada item.`;

/** `'KG'`, `'Pç'`, `' m '` -> `kg`/`pc`/`m`; vazio/nulo -> `null`; outro texto volta como veio (o Zod recusa). */
function normalizarUnidadeDeCompra(v) {
  if (v === undefined || v === null) return null;
  const t = String(v).trim().toLowerCase();
  if (t === '') return null;
  if (t === 'pç' || t === 'pc' || t === 'pç.' || t === 'pc.') return 'pc';
  return t;
}

const rotuloDaUnidadeDeCompra = (v) => {
  const u = normalizarUnidadeDeCompra(v);
  return u && ROTULO_UNIDADE_DE_COMPRA[u] ? ROTULO_UNIDADE_DE_COMPRA[u] : null;
};

const pesoInformado = (v) => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)) && Number(v) > 0;

/**
 * Completa cada item resolvido com `unidade_compra` e `peso_total`, pelo item do corpo na mesma posicao. Lanca `erro(...)` (400) com
 * os codigos dos itens em `pc`/`m` sem peso. `erro` vem de quem chama (o molde do servico).
 *
 * Etapa 339 (RN-339.01/02, B143, D-330): `{ sugerida: true }` e o modo do pedido GERADO DA COTACAO e do IMPORTADO DE PLANILHA — o item
 * sem unidade de compra no corpo nasce com a SUGERIDA (`classeDaUnidadeDoEstoque` da unidade da linha, a mesma da tela do pedido) e, se
 * pç/m, SEM peso e sem o 400 (so a linha sugerida e isenta; a que trouxe unidade no corpo continua exigindo). Chega por ARGUMENTO de
 * servico, nunca pelo corpo HTTP: a rota `POST /pedidos` chama `criarPedido` sem opcoes e o `POST`/`PUT` da tela seguem a RN-330.01.
 * Descartado: exigir o peso tambem aqui (derrubava o "Gerar pedido" e mandava a planilha inteira para `ignorados`).
 */
function aplicarUnidadeDeCompra(itensDoCorpo, resolvidos, erro, { sugerida = false } = {}) {
  const semPeso = [];
  resolvidos.forEach((r, i) => {
    const doCorpo = itensDoCorpo[i] || {};
    const unidade = normalizarUnidadeDeCompra(doCorpo.unidade_compra);
    let unidadeValida = UNIDADES_DE_COMPRA.includes(unidade) ? unidade : null;
    const foiSugerida = sugerida && !unidadeValida;
    if (foiSugerida) unidadeValida = classeDaUnidadeDoEstoque(r.unidade);
    r.unidade_compra = unidadeValida;
    if (unidadeValida === 'kg') {
      r.peso_total = Number(r.quantidade);
    } else if (pesoInformado(doCorpo.peso_total)) {
      r.peso_total = Number(doCorpo.peso_total);
    } else {
      r.peso_total = null;
      if (unidadeValida && !foiSugerida) semPeso.push(r.codigo || r.descricao || `material ${r.material_id}`);
    }
  });
  if (semPeso.length) throw erro(mensagemItensSemPeso(semPeso));
  return resolvidos;
}

/**
 * Etapa 338 (RN-338.02, B142/B1715, D-330) — a CLASSE da unidade do estoque, na mesma regua da sugestao da tela do pedido
 * (`unidadeDeCompraDoMaterial` em `client/src/components/compras/PedidoCompraForm.js`): KG -> kg; M/MT/MTS/METRO/METROS -> m; qualquer
 * outra -> pc. Vazia/nula -> null (sem unidade nao ha o que comparar).
 *
 * Por classe e nao por texto: comparar `pc` com `UN` avisaria quase todo item novo (a tela sugere pç para UN), e o aviso que aparece em
 * tudo ensina a ignora-lo. Descartado tambem uma tabela de equivalencias (PAR = pç? CX = pç?): e a pergunta da conversao, sem resposta.
 */
function classeDaUnidadeDoEstoque(unidade) {
  if (unidade === undefined || unidade === null) return null;
  const u = String(unidade).trim().toLowerCase();
  if (u === '') return null;
  if (u === 'kg') return 'kg';
  if (['m', 'mt', 'mts', 'metro', 'metros'].includes(u)) return 'm';
  return 'pc';
}

/**
 * Etapa 349 (RN-349.01, D-338 respondida pelo Andre em 14/12/2026, B144/B1749) — as unidades de estoque que contam como PECA. Comprado em
 * pç, so estas sao "a mesma coisa": o resto da classe pç (PAR, CX, L, G, M², JG, BR, ROLO...) comprado em pç AVISA no recebimento.
 * A classe (`classeDaUnidadeDoEstoque`) NAO muda — ela tambem da a unidade SUGERIDA da cotacao e da planilha (Etapa 339). Para mudar
 * quem conta como peca, mexa so nesta lista. Comparacao sem caixa, aparada e sem o ponto final.
 */
const UNIDADES_DE_PECA = ['un', 'und', 'unid', 'unidade', 'unidades', 'pc', 'pç', 'pcs', 'pçs', 'peca', 'peça', 'pecas', 'peças'];

function ehUnidadeDePeca(unidade) {
  if (unidade === undefined || unidade === null) return false;
  const u = String(unidade).trim().toLowerCase().replace(/\.$/, '');
  return UNIDADES_DE_PECA.includes(u);
}

/** RN-338.02 + RN-349.01 — a linha tem unidade de compra valida E ela nao e a classe da unidade do estoque (ou e pç e o estoque nao e
 * peca). Sem uma das duas: `false` (nao avisa). */
function unidadeDeCompraDifereDoEstoque(unidadeCompra, unidadeEstoque) {
  const compra = normalizarUnidadeDeCompra(unidadeCompra);
  if (!UNIDADES_DE_COMPRA.includes(compra)) return false;
  const classe = classeDaUnidadeDoEstoque(unidadeEstoque);
  if (!classe) return false;
  if (compra === 'pc' && classe === 'pc') return !ehUnidadeDePeca(unidadeEstoque);
  return compra !== classe;
}

const positivo = (v) => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)) && Number(v) > 0;

/**
 * Etapa 349 (RN-349.02, D-330 respondida pelo Andre em 14/12/2026, B144/B1749) — A CONVERSAO da unidade de compra para a do estoque, PELO
 * PESO. E a regra inteira, num lugar so: para trocar o jeito de converter, troque esta funcao.
 *
 * - so quando a linha DIFERE (`unidadeDeCompraDifereDoEstoque`); senao `null` (nada a converter);
 * - kg por unidade de compra: 1 em kg; `pesoTotal / quantidade` em pç/m (o peso total do item do pedido, Etapa 330);
 * - kg por unidade do estoque: 1 em KG; o `peso_unitario` do CADASTRO do material (> 0) nas outras;
 * - faltou um dos dois: `null` (sem conversao — fica so o aviso da 338);
 * - `fator` = unidades do estoque por unidade de compra.
 *
 * Devolve `{ fator, peso_do_pedido, peso_unitario }` (os dois ultimos so dizem a tela de onde veio a conta) ou `null`.
 * Descartado: um fator gravado no cadastro (outro campo para o Compras preencher) e a foto `peso_unitario` da linha do pedido.
 */
function conversaoPeloPeso({ unidadeCompra, unidadeEstoque, quantidade, pesoTotal, pesoUnitario }) {
  if (!unidadeDeCompraDifereDoEstoque(unidadeCompra, unidadeEstoque)) return null;
  const compra = normalizarUnidadeDeCompra(unidadeCompra);
  const estoqueEmKg = classeDaUnidadeDoEstoque(unidadeEstoque) === 'kg';
  let kgPorCompra = null;
  if (compra === 'kg') kgPorCompra = 1;
  else if (positivo(pesoTotal) && positivo(quantidade)) kgPorCompra = Number(pesoTotal) / Number(quantidade);
  let kgPorEstoque = null;
  if (estoqueEmKg) kgPorEstoque = 1;
  else if (positivo(pesoUnitario)) kgPorEstoque = Number(pesoUnitario);
  if (kgPorCompra === null || kgPorEstoque === null) return null;
  return {
    fator: kgPorCompra / kgPorEstoque,
    peso_do_pedido: compra !== 'kg',
    peso_unitario: estoqueEmKg ? null : Number(pesoUnitario),
  };
}

const seisCasas = (x) => Number(Number(x).toFixed(6));

/**
 * RN-349.03 — a quantidade na unidade de compra levada a do estoque. Unidade de PECA arredonda para CIMA ao inteiro (folga de 1e-6 contra
 * o ruido de ponto flutuante: 50,0000000001 e 50); as outras ficam com 6 casas. Sem conversao: a propria quantidade.
 * Para cima, e nao o mais proximo: a sobra de menos de meia peca deixaria o pedido aberto com saldo 0 no recebimento.
 */
function quantidadeNoEstoque(quantidadeCompra, conversao, unidadeEstoque) {
  const q = Number(quantidadeCompra);
  if (!conversao || !Number.isFinite(q)) return q;
  const bruto = q * conversao.fator;
  if (ehUnidadeDePeca(unidadeEstoque) && bruto > 0) return Math.ceil(bruto - 1e-6);
  return seisCasas(bruto);
}

/** RN-349.05 — o caminho de volta: a quantidade do estoque (a que entrou ou saiu) na unidade de compra, para baixar na linha do pedido. */
function quantidadeNaCompra(quantidadeEstoque, conversao) {
  const q = Number(quantidadeEstoque);
  if (!conversao || !Number.isFinite(q)) return q;
  return seisCasas(q / conversao.fator);
}

module.exports = {
  UNIDADES_DE_COMPRA, ROTULO_UNIDADE_DE_COMPRA, UNIDADE_COMPRA_INVALIDA, PESO_TOTAL_INVALIDO,
  mensagemItensSemPeso, normalizarUnidadeDeCompra, rotuloDaUnidadeDeCompra, aplicarUnidadeDeCompra,
  classeDaUnidadeDoEstoque, unidadeDeCompraDifereDoEstoque,
  UNIDADES_DE_PECA, ehUnidadeDePeca, conversaoPeloPeso, quantidadeNoEstoque, quantidadeNaCompra,
};
