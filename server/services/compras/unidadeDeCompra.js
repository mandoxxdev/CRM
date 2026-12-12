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
const UNIDADE_COMPRA_INVALIDA = 'unidade_compra deve ser kg, pç ou m';
const PESO_TOTAL_INVALIDO = 'peso_total deve ser maior que zero';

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

/** RN-338.02 — a linha tem unidade de compra valida E ela nao e a classe da unidade do estoque. Sem uma das duas: `false` (nao avisa). */
function unidadeDeCompraDifereDoEstoque(unidadeCompra, unidadeEstoque) {
  const compra = normalizarUnidadeDeCompra(unidadeCompra);
  if (!UNIDADES_DE_COMPRA.includes(compra)) return false;
  const classe = classeDaUnidadeDoEstoque(unidadeEstoque);
  if (!classe) return false;
  return compra !== classe;
}

module.exports = {
  UNIDADES_DE_COMPRA, ROTULO_UNIDADE_DE_COMPRA, UNIDADE_COMPRA_INVALIDA, PESO_TOTAL_INVALIDO,
  mensagemItensSemPeso, normalizarUnidadeDeCompra, rotuloDaUnidadeDeCompra, aplicarUnidadeDeCompra,
  classeDaUnidadeDoEstoque, unidadeDeCompraDifereDoEstoque,
};
