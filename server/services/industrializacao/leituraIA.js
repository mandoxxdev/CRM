/**
 * Leitura por IA de PDF escaneado, imagem e proposta sem texto legível (Etapa 291, T9 — RN-291.08 e .19).
 *
 * - Só liga com `ANTHROPIC_API_KEY` no ambiente. Sem a chave, `criarLeitorIA()` devolve null e o documento vai para
 *   `precisa_revisao`, para preencher à mão — o resto do módulo funciona igual.
 * - Sem SDK: `fetch` direto na API de Mensagens (o pedido do módulo proíbe dependência nova sem perguntar; o `@anthropic-ai/sdk`
 *   seria a dependência — decisão registrada na letra B).
 * - Saída estruturada (`output_config.format` com JSON Schema): a resposta é JSON validado pela API, nunca texto livre a recortar.
 * - O que a IA lê é SEMPRE `precisa_revisao` (quem chama garante): a máquina sugere, alguém confere.
 */
const URL_API = 'https://api.anthropic.com/v1/messages';
const MODELO = process.env.IND_IA_MODELO || 'claude-opus-5-5';
const TEMPO_LIMITE_MS = 180000;

const texto = { type: 'string' };
const ITEM_NOTA = {
  type: 'object', additionalProperties: false,
  properties: {
    codigo: texto, descricao: texto, ncm: texto, cfop: texto, unidade: texto,
    quantidade: texto, valor_unitario: texto, valor_total: texto, valor_ipi: texto,
  },
  required: ['codigo', 'descricao', 'ncm', 'cfop', 'unidade', 'quantidade', 'valor_unitario', 'valor_total', 'valor_ipi'],
};
const ITEM_PROPOSTA = {
  type: 'object', additionalProperties: false,
  properties: { codigo: texto, descricao: texto, unidade: texto, quantidade: texto, valor_unitario: texto, desconto: texto, valor_total: texto },
  required: ['codigo', 'descricao', 'unidade', 'quantidade', 'valor_unitario', 'desconto', 'valor_total'],
};
const CAMPOS_NOTA = ['chave', 'numero', 'serie', 'data_emissao', 'emitente_cnpj', 'emitente_nome', 'destinatario_cnpj', 'destinatario_nome',
  'natureza', 'valor_produtos', 'valor_desconto', 'valor_ipi', 'valor_frete', 'valor_outros', 'valor_total', 'info_complementar'];
const CAMPOS_PROPOSTA = ['numero', 'fornecedor_cnpj', 'fornecedor_nome', 'data_emissao', 'validade', 'condicao_pagamento', 'valor_ipi', 'valor_total'];

const ESQUEMA = {
  type: 'object', additionalProperties: false,
  properties: {
    finalidade: { type: 'string', enum: ['nota', 'proposta', 'outro'] },
    nota: {
      type: 'object', additionalProperties: false,
      properties: { ...Object.fromEntries(CAMPOS_NOTA.map((c) => [c, texto])), itens: { type: 'array', items: ITEM_NOTA } },
      required: [...CAMPOS_NOTA, 'itens'],
    },
    proposta: {
      type: 'object', additionalProperties: false,
      properties: { ...Object.fromEntries(CAMPOS_PROPOSTA.map((c) => [c, texto])), itens: { type: 'array', items: ITEM_PROPOSTA } },
      required: [...CAMPOS_PROPOSTA, 'itens'],
    },
    campos_duvidosos: { type: 'array', items: texto },
  },
  required: ['finalidade', 'nota', 'proposta', 'campos_duvidosos'],
};

const INSTRUCAO = `Você lê documentos de compra de material de uma indústria brasileira: DANFE (nota fiscal eletrônica impressa) ou proposta/orçamento de fornecedor.
Devolva os dados exatamente como estão no documento.
- finalidade: "nota" para DANFE/nota fiscal, "proposta" para orçamento/proposta comercial, "outro" se não for nenhum dos dois.
- Preencha só o bloco da finalidade (nota OU proposta); no outro, deixe os textos vazios e a lista de itens vazia.
- Números e valores em texto com ponto decimal, sem separador de milhar e sem "R$" (ex.: "1234.56", "520.0000"). Campo que não aparece: "".
- Datas em AAAA-MM-DD. CNPJ só com os dígitos. Chave de acesso: os 44 dígitos, sem espaço.
- Número da nota, série, número da proposta e código do produto: como impressos, com os zeros à esquerda.
- Itens na ordem do documento. Se o mesmo código aparecer duas vezes, são dois itens.
- Proposta com várias páginas que repetem o cabeçalho e o total: junte os itens de todas as páginas, mas o total é um só (não some os totais repetidos).
- desconto do item da proposta: em reais (não em porcentagem); se só houver porcentagem, calcule o valor.
- campos_duvidosos: os nomes dos campos (ex.: "nota.valor_total", "proposta.itens[2].quantidade") que você leu com dúvida (borrado, cortado, ilegível).
Não invente: em caso de dúvida, deixe vazio e cite o campo em campos_duvidosos.`;

const erro = (message, extra = {}) => Object.assign(new Error(message), extra);

/** null quando não há chave configurada; senão a função leitora(buffer, mime) → { finalidade, nota, proposta, campos_duvidosos }. */
function criarLeitorIA({ chave = process.env.ANTHROPIC_API_KEY, fetchImpl = globalThis.fetch } = {}) {
  if (!chave || !fetchImpl) return null;
  return async function lerComIA(buffer, mime) {
    const dados = Buffer.from(buffer).toString('base64');
    const bloco = mime === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: dados } }
      : { type: 'image', source: { type: 'base64', media_type: mime, data: dados } };
    const corpo = {
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: ESQUEMA } },
      // recusa do modelo principal: a API refaz o mesmo pedido num modelo de reserva (o mesmo resultado, sem código nosso)
      fallbacks: 'default',
      system: INSTRUCAO,
      messages: [{ role: 'user', content: [bloco, { type: 'text', text: 'Extraia os dados deste documento.' }] }],
    };
    const ctrl = new AbortController();
    const relogio = setTimeout(() => ctrl.abort(), TEMPO_LIMITE_MS);
    let resp;
    try {
      resp = await fetchImpl(URL_API, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': chave,
          'anthropic-version': '2026-10-21',
          'anthropic-beta': 'server-side-fallback-2026-07-01',
        },
        body: JSON.stringify(corpo),
        signal: ctrl.signal,
      });
    } catch (e) {
      throw erro(e.name === 'AbortError' ? 'A leitura automática demorou demais.' : 'Sem conexão com a leitura automática.', { causa: e.message });
    } finally {
      clearTimeout(relogio);
    }
    const json = await resp.json().catch(() => null);
    if (!resp.ok) {
      const msg = json && json.error && json.error.message;
      throw erro(resp.status === 429 || resp.status >= 500
        ? 'A leitura automática está ocupada agora; tente reprocessar daqui a pouco.'
        : `A leitura automática recusou o arquivo (${resp.status}).`, { causa: msg });
    }
    if (json.stop_reason === 'refusal') throw erro('A leitura automática não leu este documento.');
    if (json.stop_reason === 'max_tokens') throw erro('O documento é grande demais para a leitura automática; preencha à mão.');
    const textoResp = (json.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    try {
      return JSON.parse(textoResp);
    } catch (e) {
      throw erro('A leitura automática devolveu um resultado inválido.');
    }
  };
}

module.exports = { criarLeitorIA, ESQUEMA, MODELO };
