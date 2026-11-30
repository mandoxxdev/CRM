/**
 * Etapa 280 (C423, RN-280.01..08) — as 32 colunas do formulario detalhado da OS (Fabrica -> Ordens de Servico, Editar e Nova OS).
 *
 * O formulario (`client/src/components/operacional/OSForm.js`) sempre mandou estas colunas, mas o PUT e o POST de
 * /api/operacional/ordens-servico so gravavam os campos basicos: a tela dizia "salvo" e, ao reabrir, as datas de entrega e de
 * conferencia (e o resto) estavam vazias; o PDF imprimia a prevista e o dia da geracao.
 *
 * Contrato (B1663): so as chaves PRESENTES no corpo entram na gravacao — chave ausente nao toca a coluna; '' e null apagam.
 * Valor invalido -> `{ erro }` com a mensagem literal (a rota responde 400 antes de ler ou gravar qualquer coisa — RN-280.10).
 * Os textos sao gravados como vieram, sem maiusculas (B1665).
 */

const CAMPOS_DETALHADOS_OS = [
  { coluna: 'revisao', tipo: 'texto' },
  { coluna: 'numero_orcamento_aprovado', tipo: 'texto' },
  { coluna: 'data_entrada_pedido', tipo: 'data', rotulo: 'Data de entrada do pedido' },
  { coluna: 'data_entrega', tipo: 'data', rotulo: 'Data de entrega' },
  { coluna: 'vendedor', tipo: 'texto' },
  { coluna: 'data_ordem_producao', tipo: 'data', rotulo: 'Data da ordem de produção' },
  { coluna: 'documentacoes', tipo: 'json', erro: 'Documentações inválidas. Envie um objeto JSON.' },
  { coluna: 'contrato_numero', tipo: 'texto' },
  { coluna: 'pedido_numero', tipo: 'texto' },
  { coluna: 'frete', tipo: 'texto' },
  { coluna: 'montagem', tipo: 'texto' },
  { coluna: 'nivel_necessidade', tipo: 'texto' },
  { coluna: 'equipamento', tipo: 'texto' },
  { coluna: 'quantidade', tipo: 'inteiro' },
  { coluna: 'nome_equipamento', tipo: 'texto' },
  { coluna: 'area_instalacao', tipo: 'texto' },
  { coluna: 'volume_trabalho', tipo: 'texto' },
  { coluna: 'produto_processado', tipo: 'texto' },
  { coluna: 'densidade', tipo: 'texto' },
  { coluna: 'viscosidade', tipo: 'texto' },
  { coluna: 'temperatura_trabalho', tipo: 'texto' },
  { coluna: 'numero_serie', tipo: 'texto' },
  { coluna: 'pressao_trabalho', tipo: 'texto' },
  { coluna: 'embalagem', tipo: 'texto' },
  { coluna: 'observacao_equipamento', tipo: 'texto' },
  { coluna: 'configuracoes_equipamento', tipo: 'json', erro: 'Configurações do equipamento inválidas. Envie um objeto JSON.' },
  { coluna: 'checklist_inspecao', tipo: 'json', erro: 'Checklist de inspeção inválido. Envie um objeto JSON.' },
  { coluna: 'teste_final_aprovado', tipo: 'booleano' },
  { coluna: 'teste_final_reprovado', tipo: 'booleano' },
  { coluna: 'conferente_nome', tipo: 'texto' },
  { coluna: 'data_conferencia', tipo: 'data', rotulo: 'Data da conferência' },
  { coluna: 'responsavel_assinatura', tipo: 'texto' },
];

const MSG_QUANTIDADE = 'Quantidade inválida. Use um número inteiro maior que zero.';
const MSG_TESTE_FINAL = 'Teste final inválido. Use verdadeiro ou falso.';

function dataValida(v) {
  if (typeof v !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const [a, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  // Fase 5 r1: ano antes de 1900 (o "0202" de quem digita "202" no calendario) o PDF nao imprime (diaLocal.dataDoBancoBR -> '') e o rodape
  // voltava a ser o dia da geracao — a mesma regua do dataDoBancoBR
  if (a < 1900) return false;
  const d = new Date(Date.UTC(a, mes - 1, dia));
  return d.getUTCFullYear() === a && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

/** Converte um valor presente; devolve { valor } ou { erro }. */
function converter(campo, v) {
  const vazio = v === null || v === '';
  switch (campo.tipo) {
    case 'data':
      if (vazio) return { valor: null };
      return dataValida(v) ? { valor: v } : { erro: `${campo.rotulo} inválida. Use uma data no formato AAAA-MM-DD.` };
    case 'inteiro': {
      if (vazio) return { valor: null };
      // Fase 5 r1: inteiro seguro — '99999999999999999999' passava como 1e20 e virava REAL na coluna INTEGER
      const n = typeof v === 'number' ? v : (typeof v === 'string' && /^\s*\d+\s*$/.test(v) ? Number(v) : NaN);
      return Number.isSafeInteger(n) && n >= 1 ? { valor: n } : { erro: MSG_QUANTIDADE };
    }
    case 'booleano':
      if (vazio || v === false || v === 0 || v === '0' || v === 'false') return { valor: 0 };
      if (v === true || v === 1 || v === '1' || v === 'true') return { valor: 1 };
      return { erro: MSG_TESTE_FINAL };
    case 'json': {
      if (vazio) return { valor: null };
      let obj = v;
      if (typeof v === 'string') {
        try { obj = JSON.parse(v); } catch (e) { return { erro: campo.erro }; }
      }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { erro: campo.erro };
      return { valor: JSON.stringify(obj) };
    }
    default: // texto
      if (vazio) return { valor: null };
      if (typeof v === 'string') return { valor: v };
      if (typeof v === 'number' && Number.isFinite(v)) return { valor: String(v) };
      return { erro: `Campo ${campo.coluna} inválido. Envie um texto.` };
  }
}

/**
 * As colunas do formulario detalhado presentes no corpo, ja convertidas, na ordem de CAMPOS_DETALHADOS_OS.
 * @returns {{ colunas: string[], valores: any[] } | { erro: string }}
 */
function camposDetalhadosDoCorpo(corpo) {
  const colunas = [];
  const valores = [];
  if (!corpo || typeof corpo !== 'object') return { colunas, valores };
  for (const campo of CAMPOS_DETALHADOS_OS) {
    if (!Object.prototype.hasOwnProperty.call(corpo, campo.coluna)) continue;
    const v = corpo[campo.coluna];
    if (v === undefined) continue;
    const r = converter(campo, v);
    if (r.erro) return { erro: r.erro };
    colunas.push(campo.coluna);
    valores.push(r.valor);
  }
  return { colunas, valores };
}

module.exports = { CAMPOS_DETALHADOS_OS, camposDetalhadosDoCorpo };
